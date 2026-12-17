<?php
/**
 * Reservations with atomic seat accounting.
 */
final class Reservation
{
    public static function selectSql(): string
    {
        return "SELECT r.*,
                       t.depart, t.destination, t.adresse_depart, t.adresse_arrivee,
                       t.date_depart, t.heure_depart, t.date_arrivee, t.heure_arrivee,
                       t.prix, t.statut AS trip_statut, t.conducteur_id, t.institution_id,
                       i.nom AS institution_nom,
                       p.prenom AS passager_prenom, p.nom AS passager_nom, p.photo AS passager_photo,
                       p.email AS passager_email, p.telephone AS passager_telephone, p.identifiant_membre,
                       c.prenom AS conducteur_prenom, c.nom AS conducteur_nom, c.photo AS conducteur_photo,
                       c.telephone AS conducteur_telephone,
                       v.marque, v.modele, v.couleur, v.matricule,
                       (SELECT rv.id FROM reviews rv WHERE rv.reservation_id = r.id LIMIT 1) AS review_id,
                       (SELECT rv.note FROM reviews rv WHERE rv.reservation_id = r.id LIMIT 1) AS review_note,
                       (SELECT vc.statut FROM vehicle_confirmations vc WHERE vc.reservation_id = r.id LIMIT 1) AS confirmation_statut
                FROM reservations r
                JOIN trips t ON t.id = r.trip_id
                JOIN institutions i ON i.id = t.institution_id
                JOIN users p ON p.id = r.passager_id
                JOIN users c ON c.id = t.conducteur_id
                JOIN vehicles v ON v.id = t.vehicle_id";
    }

    public static function find(int $id): ?array
    {
        return Database::first(self::selectSql() . ' WHERE r.id = ? LIMIT 1', [$id]);
    }

    public static function findRaw(int $id): ?array
    {
        return Database::first('SELECT * FROM reservations WHERE id = ? LIMIT 1', [$id]);
    }

    /** Reserve seats. Locks the trip row so two passengers cannot overtake capacity. */
    public static function create(int $tripId, int $passengerId, int $seats, ?string $message): int
    {
        return Database::transaction(function () use ($tripId, $passengerId, $seats, $message) {
            $pdo = Database::pdo();
            $stmt = $pdo->prepare('SELECT * FROM trips WHERE id = ? FOR UPDATE');
            $stmt->execute([$tripId]);
            $trip = $stmt->fetch();
            if (!$trip) {
                throw new HttpException(404, 'TRIP_NOT_FOUND', 'Trajet introuvable.');
            }
            if ($trip['statut'] !== 'SCHEDULED') {
                throw new HttpException(409, 'TRIP_NOT_OPEN', 'Ce trajet n\'accepte plus de réservations.');
            }
            if (strtotime($trip['date_depart'] . ' ' . $trip['heure_depart']) <= time()) {
                throw new HttpException(409, 'TRIP_DEPARTED', 'Ce trajet est déjà parti.');
            }
            if ((int) $trip['conducteur_id'] === $passengerId) {
                throw new HttpException(422, 'OWN_TRIP', 'Vous ne pouvez pas réserver votre propre trajet.');
            }
            $existing = $pdo->prepare(
                "SELECT id FROM reservations WHERE trip_id = ? AND passager_id = ? AND statut IN ('PENDING','ACCEPTED') LIMIT 1"
            );
            $existing->execute([$tripId, $passengerId]);
            if ($existing->fetch()) {
                throw new HttpException(409, 'ALREADY_RESERVED', 'Vous avez déjà une réservation active pour ce trajet.');
            }
            $takenStmt = $pdo->prepare(
                "SELECT COALESCE(SUM(nombre_places), 0) AS taken FROM reservations WHERE trip_id = ? AND statut = 'ACCEPTED'"
            );
            $takenStmt->execute([$tripId]);
            $taken = (int) $takenStmt->fetch()['taken'];
            if ($taken + $seats > (int) $trip['nombre_places_proposees']) {
                throw new HttpException(409, 'NO_SEATS', 'Plus assez de places disponibles pour ce trajet.');
            }
            $insert = $pdo->prepare(
                "INSERT INTO reservations (trip_id, passager_id, nombre_places, statut, message)
                 VALUES (?, ?, ?, 'PENDING', ?)"
            );
            $insert->execute([$tripId, $passengerId, $seats, $message]);
            return (int) $pdo->lastInsertId();
        });
    }

    /** Driver accepts: re-locks trip and re-checks capacity. */
    public static function accept(int $reservationId, int $driverId): array
    {
        return Database::transaction(function () use ($reservationId, $driverId) {
            $pdo = Database::pdo();
            $stmt = $pdo->prepare('SELECT * FROM reservations WHERE id = ? FOR UPDATE');
            $stmt->execute([$reservationId]);
            $reservation = $stmt->fetch();
            if (!$reservation) {
                throw new HttpException(404, 'RESERVATION_NOT_FOUND', 'Réservation introuvable.');
            }
            $tripStmt = $pdo->prepare('SELECT * FROM trips WHERE id = ? FOR UPDATE');
            $tripStmt->execute([$reservation['trip_id']]);
            $trip = $tripStmt->fetch();
            if (!$trip || (int) $trip['conducteur_id'] !== $driverId) {
                throw new HttpException(403, 'FORBIDDEN', 'Cette réservation ne concerne pas votre trajet.');
            }
            if ($reservation['statut'] !== 'PENDING') {
                throw new HttpException(409, 'INVALID_STATUS', 'Cette demande a déjà été traitée.');
            }
            if ($trip['statut'] !== 'SCHEDULED') {
                throw new HttpException(409, 'TRIP_NOT_OPEN', 'Ce trajet n\'est plus planifié.');
            }
            $takenStmt = $pdo->prepare(
                "SELECT COALESCE(SUM(nombre_places), 0) AS taken FROM reservations WHERE trip_id = ? AND statut = 'ACCEPTED'"
            );
            $takenStmt->execute([$trip['id']]);
            $taken = (int) $takenStmt->fetch()['taken'];
            if ($taken + (int) $reservation['nombre_places'] > (int) $trip['nombre_places_proposees']) {
                throw new HttpException(409, 'NO_SEATS', 'Capacité dépassée : refusez ou réduisez cette demande.');
            }
            $pdo->prepare("UPDATE reservations SET statut = 'ACCEPTED', decided_at = NOW() WHERE id = ?")
                ->execute([$reservationId]);
            return [$reservation, $trip];
        });
    }

    public static function reject(int $reservationId): void
    {
        Database::execute(
            "UPDATE reservations SET statut = 'REJECTED', decided_at = NOW() WHERE id = ? AND statut = 'PENDING'",
            [$reservationId]
        );
    }

    public static function cancel(int $reservationId, int $byUserId, string $reason): void
    {
        Database::execute(
            "UPDATE reservations SET statut = 'CANCELLED', cancelled_by = ?, cancel_reason = ?, decided_at = COALESCE(decided_at, NOW())
             WHERE id = ? AND statut IN ('PENDING','ACCEPTED')",
            [$byUserId, mb_substr($reason, 0, 500), $reservationId]
        );
    }

    public static function forPassenger(int $passengerId, array $filters, int $page, int $perPage): array
    {
        $where = ['r.passager_id = ?'];
        $params = [$passengerId];
        if (!empty($filters['statut']) && $filters['statut'] !== 'ALL') {
            if ($filters['statut'] === 'UPCOMING') {
                $where[] = "r.statut = 'ACCEPTED' AND t.statut = 'SCHEDULED' AND t.date_depart >= CURDATE()";
            } elseif ($filters['statut'] === 'HISTORY') {
                $where[] = "(r.statut IN ('COMPLETED','REJECTED','CANCELLED') OR t.statut IN ('COMPLETED','CANCELLED'))";
            } else {
                $where[] = 'r.statut = ?';
                $params[] = $filters['statut'];
            }
        }
        $wsql = 'WHERE ' . implode(' AND ', $where);
        $count = (int) (Database::first(
            "SELECT COUNT(*) n FROM reservations r JOIN trips t ON t.id = r.trip_id $wsql",
            $params
        )['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            self::selectSql() . " $wsql ORDER BY t.date_depart DESC, t.heure_depart DESC LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $count];
    }

    /** Pending requests received by a driver. */
    public static function pendingForDriver(int $driverId): array
    {
        return Database::select(
            self::selectSql() . "
             WHERE t.conducteur_id = ? AND r.statut = 'PENDING' AND t.statut = 'SCHEDULED'
             ORDER BY r.date_reservation ASC",
            [$driverId]
        );
    }

    public static function forTrip(int $tripId): array
    {
        return Database::select(
            self::selectSql() . ' WHERE r.trip_id = ? ORDER BY FIELD(r.statut, \'PENDING\',\'ACCEPTED\',\'COMPLETED\',\'REJECTED\',\'CANCELLED\'), r.date_reservation ASC',
            [$tripId]
        );
    }

    public static function adminPaginate(?int $institutionId, array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if ($institutionId !== null) {
            $where[] = 't.institution_id = ?';
            $params[] = $institutionId;
        }
        if (!empty($filters['statut']) && $filters['statut'] !== 'ALL') {
            $where[] = 'r.statut = ?';
            $params[] = $filters['statut'];
        }
        if (!empty($filters['q'])) {
            $where[] = '(p.nom LIKE ? OR p.prenom LIKE ? OR p.email LIKE ? OR t.depart LIKE ? OR t.destination LIKE ?)';
            $like = '%' . $filters['q'] . '%';
            array_push($params, $like, $like, $like, $like, $like);
        }
        $wsql = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $count = (int) (Database::first(
            "SELECT COUNT(*) n FROM reservations r
             JOIN trips t ON t.id = r.trip_id JOIN users p ON p.id = r.passager_id $wsql",
            $params
        )['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            self::selectSql() . " $wsql ORDER BY r.date_reservation DESC LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $count];
    }

    /** Completed accepted rides whose trip is over and which lack a review. */
    public static function toReview(int $passengerId): array
    {
        return Database::select(
            self::selectSql() . "
             WHERE r.passager_id = ? AND r.statut = 'COMPLETED'
               AND NOT EXISTS (SELECT 1 FROM reviews rv WHERE rv.reservation_id = r.id)
             ORDER BY t.date_depart DESC LIMIT 10",
            [$passengerId]
        );
    }

    public static function statsForPassenger(int $passengerId): array
    {
        $row = Database::first(
            "SELECT
               COUNT(*) AS total,
               SUM(CASE WHEN r.statut = 'ACCEPTED' AND t.statut = 'SCHEDULED' AND t.date_depart >= CURDATE() THEN 1 ELSE 0 END) AS a_venir,
               SUM(CASE WHEN r.statut = 'PENDING' THEN 1 ELSE 0 END) AS en_attente,
               SUM(CASE WHEN r.statut = 'COMPLETED' THEN 1 ELSE 0 END) AS effectues
             FROM reservations r JOIN trips t ON t.id = r.trip_id
             WHERE r.passager_id = ?",
            [$passengerId]
        );
        return array_map('intval', $row ?? []);
    }

    public static function countAcceptedForTrip(int $tripId): int
    {
        return (int) (Database::first(
            "SELECT COALESCE(SUM(nombre_places), 0) n FROM reservations WHERE trip_id = ? AND statut = 'ACCEPTED'",
            [$tripId]
        )['n'] ?? 0);
    }

    /** Called when a driver completes a trip. */
    public static function completeTrip(int $tripId): void
    {
        Database::execute(
            "UPDATE reservations SET statut = 'COMPLETED', decided_at = COALESCE(decided_at, NOW())
             WHERE trip_id = ? AND statut = 'ACCEPTED'",
            [$tripId]
        );
    }

    /** Called when a trip is cancelled: every still-open reservation is cancelled. */
    public static function cancelTrip(int $tripId, int $byUserId, string $reason): void
    {
        Database::execute(
            "UPDATE reservations SET statut = 'CANCELLED', cancelled_by = ?, cancel_reason = ?, decided_at = COALESCE(decided_at, NOW())
             WHERE trip_id = ? AND statut IN ('PENDING','ACCEPTED')",
            [$byUserId, mb_substr($reason, 0, 500), $tripId]
        );
    }

    public static function confirmVehicle(int $reservationId, string $status, ?string $note): void
    {
        Database::execute(
            "INSERT INTO vehicle_confirmations (reservation_id, statut, note)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE statut = VALUES(statut), note = VALUES(note), date_confirmation = NOW()",
            [$reservationId, $status, $note]
        );
    }
}
