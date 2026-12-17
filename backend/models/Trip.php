<?php
/**
 * Trips: search, driver/admin management and seat availability.
 */
final class Trip
{
    /** SQL fragment: seats still bookable (accepted reservations only). */
    public static function remainingSeatsSql(string $alias = 't'): string
    {
        return "GREATEST(0, {$alias}.nombre_places_proposees - COALESCE((
            SELECT SUM(r.nombre_places) FROM reservations r
            WHERE r.trip_id = {$alias}.id AND r.statut = 'ACCEPTED'
        ), 0))";
    }

    public static function selectSql(): string
    {
        $remaining = self::remainingSeatsSql('t');
        return "SELECT t.*,
                       i.nom AS institution_nom, i.ville AS institution_ville,
                       u.prenom AS conducteur_prenom, u.nom AS conducteur_nom,
                       u.photo AS conducteur_photo, u.telephone AS conducteur_telephone,
                       dp.statut AS conducteur_statut,
                       (SELECT ROUND(AVG(rv.note), 1) FROM reviews rv
                         WHERE rv.cible_id = u.id AND rv.statut = 'VISIBLE') AS conducteur_note,
                       v.marque, v.modele, v.couleur, v.matricule, v.photo AS vehicle_photo,
                       v.nombre_places AS vehicle_places,
                       {$remaining} AS places_restantes,
                       (SELECT COUNT(*) FROM reservations r2 WHERE r2.trip_id = t.id AND r2.statut IN ('PENDING','ACCEPTED')) AS demandes_count,
                       (SELECT COUNT(*) FROM reservations r3 WHERE r3.trip_id = t.id AND r3.statut = 'ACCEPTED') AS passagers_count
                FROM trips t
                JOIN institutions i ON i.id = t.institution_id
                JOIN users u ON u.id = t.conducteur_id
                LEFT JOIN driver_profiles dp ON dp.user_id = u.id
                JOIN vehicles v ON v.id = t.vehicle_id";
    }

    public static function find(int $id): ?array
    {
        return Database::first(self::selectSql() . ' WHERE t.id = ? LIMIT 1', [$id]);
    }

    public static function findRaw(int $id): ?array
    {
        return Database::first('SELECT * FROM trips WHERE id = ? LIMIT 1', [$id]);
    }

    /**
     * Public/dashboard search. Only scheduled future trips by default.
     */
    public static function search(array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];

        $status = $filters['statut'] ?? 'SCHEDULED';
        if ($status !== 'ALL') {
            $where[] = 't.statut = ?';
            $params[] = $status;
        }
        if (!empty($filters['institution_id'])) {
            $where[] = 't.institution_id = ?';
            $params[] = (int) $filters['institution_id'];
        }
        if (!empty($filters['conducteur_id'])) {
            $where[] = 't.conducteur_id = ?';
            $params[] = (int) $filters['conducteur_id'];
        }
        if (!empty($filters['depart'])) {
            $where[] = 't.depart LIKE ?';
            $params[] = '%' . $filters['depart'] . '%';
        }
        if (!empty($filters['destination'])) {
            $where[] = 't.destination LIKE ?';
            $params[] = '%' . $filters['destination'] . '%';
        }
        if (!empty($filters['date'])) {
            $where[] = 't.date_depart = ?';
            $params[] = $filters['date'];
        } elseif (($filters['include_past'] ?? '0') !== '1' && $status === 'SCHEDULED') {
            $where[] = 't.date_depart >= CURDATE()';
        }
        if (!empty($filters['date_from'])) {
            $where[] = 't.date_depart >= ?';
            $params[] = $filters['date_from'];
        }
        if (!empty($filters['date_to'])) {
            $where[] = 't.date_depart <= ?';
            $params[] = $filters['date_to'];
        }
        if (!empty($filters['q'])) {
            $where[] = '(t.depart LIKE ? OR t.destination LIKE ? OR t.description LIKE ? OR u.prenom LIKE ? OR u.nom LIKE ?)';
            $like = '%' . $filters['q'] . '%';
            array_push($params, $like, $like, $like, $like, $like);
        }
        if (($filters['free'] ?? '') === '1') {
            $where[] = 't.prix = 0';
        }
        if (!empty($filters['max_price']) && is_numeric($filters['max_price'])) {
            $where[] = 't.prix <= ?';
            $params[] = (float) $filters['max_price'];
        }
        if (($filters['available'] ?? '') === '1') {
            $where[] = self::remainingSeatsSql('t') . ' >= ' . max(1, (int) ($filters['places'] ?? 1));
        }
        if (!empty($filters['exclude_user'])) {
            $where[] = 't.conducteur_id <> ?';
            $params[] = (int) $filters['exclude_user'];
        }
        if (empty($filters['include_inactive_institutions'])) {
            $where[] = "i.statut = 'ACTIVE'";
        }

        $wsql = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $count = (int) (Database::first(
            "SELECT COUNT(*) AS n FROM trips t
             JOIN institutions i ON i.id = t.institution_id
             JOIN users u ON u.id = t.conducteur_id
             $wsql",
            $params
        )['n'] ?? 0);

        $offset = ($page - 1) * $perPage;
        $order = ($status === 'SCHEDULED' && empty($filters['date']))
            ? 't.date_depart ASC, t.heure_depart ASC'
            : 't.date_depart DESC, t.heure_depart DESC';
        $rows = Database::select(
            self::selectSql() . " $wsql ORDER BY $order LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $count];
    }

    public static function create(array $data): int
    {
        Database::execute(
            'INSERT INTO trips
               (institution_id, conducteur_id, vehicle_id, depart, adresse_depart, destination, adresse_arrivee,
                date_depart, heure_depart, date_arrivee, heure_arrivee, nombre_places_proposees, prix, description, conditions, statut)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                (int) $data['institution_id'],
                (int) $data['conducteur_id'],
                (int) $data['vehicle_id'],
                $data['depart'],
                $data['adresse_depart'] ?? null,
                $data['destination'],
                $data['adresse_arrivee'] ?? null,
                $data['date_depart'],
                $data['heure_depart'],
                $data['date_arrivee'] ?? null,
                $data['heure_arrivee'] ?? null,
                (int) $data['nombre_places_proposees'],
                (float) ($data['prix'] ?? 0),
                $data['description'] ?? null,
                $data['conditions'] ?? null,
                $data['statut'] ?? 'SCHEDULED',
            ]
        );
        return Database::lastId();
    }

    public static function update(int $id, array $data): void
    {
        Database::execute(
            'UPDATE trips SET
                vehicle_id = ?, depart = ?, adresse_depart = ?, destination = ?, adresse_arrivee = ?,
                date_depart = ?, heure_depart = ?, date_arrivee = ?, heure_arrivee = ?,
                nombre_places_proposees = ?, prix = ?, description = ?, conditions = ?
             WHERE id = ?',
            [
                (int) $data['vehicle_id'],
                $data['depart'],
                $data['adresse_depart'] ?? null,
                $data['destination'],
                $data['adresse_arrivee'] ?? null,
                $data['date_depart'],
                $data['heure_depart'],
                $data['date_arrivee'] ?? null,
                $data['heure_arrivee'] ?? null,
                (int) $data['nombre_places_proposees'],
                (float) ($data['prix'] ?? 0),
                $data['description'] ?? null,
                $data['conditions'] ?? null,
                $id,
            ]
        );
    }

    public static function setStatus(int $id, string $status, ?int $by = null, ?string $reason = null): void
    {
        if ($status === 'CANCELLED') {
            Database::execute(
                'UPDATE trips SET statut = ?, cancelled_by = ?, cancel_reason = ? WHERE id = ?',
                [$status, $by, $reason, $id]
            );
            return;
        }
        Database::execute('UPDATE trips SET statut = ? WHERE id = ?', [$status, $id]);
    }

    /** Driver trips, including demand counters. */
    public static function forDriver(int $driverId, array $filters, int $page, int $perPage): array
    {
        $where = ['t.conducteur_id = ?'];
        $params = [$driverId];
        if (!empty($filters['statut']) && $filters['statut'] !== 'ALL') {
            $where[] = 't.statut = ?';
            $params[] = $filters['statut'];
        }
        if (($filters['upcoming'] ?? '') === '1') {
            $where[] = "t.statut = 'SCHEDULED' AND t.date_depart >= CURDATE()";
        }
        if (!empty($filters['q'])) {
            $where[] = '(t.depart LIKE ? OR t.destination LIKE ?)';
            $like = '%' . $filters['q'] . '%';
            array_push($params, $like, $like);
        }
        $wsql = 'WHERE ' . implode(' AND ', $where);
        $count = (int) (Database::first("SELECT COUNT(*) n FROM trips t $wsql", $params)['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            self::selectSql() . " $wsql ORDER BY FIELD(t.statut,'SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED'), t.date_depart DESC, t.heure_depart DESC LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $count];
    }

    /** Admin list, scoped to institution unless null (super admin). */
    public static function adminPaginate(?int $institutionId, array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if ($institutionId !== null) {
            $where[] = 't.institution_id = ?';
            $params[] = $institutionId;
        }
        if (!empty($filters['statut']) && $filters['statut'] !== 'ALL') {
            $where[] = 't.statut = ?';
            $params[] = $filters['statut'];
        }
        if (!empty($filters['q'])) {
            $where[] = '(t.depart LIKE ? OR t.destination LIKE ? OR u.nom LIKE ? OR u.prenom LIKE ?)';
            $like = '%' . $filters['q'] . '%';
            array_push($params, $like, $like, $like, $like);
        }
        if (!empty($filters['institution_id']) && $institutionId === null) {
            $where[] = 't.institution_id = ?';
            $params[] = (int) $filters['institution_id'];
        }
        $wsql = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $count = (int) (Database::first(
            "SELECT COUNT(*) n FROM trips t JOIN users u ON u.id = t.conducteur_id $wsql",
            $params
        )['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            self::selectSql() . " $wsql ORDER BY t.date_depart DESC, t.heure_depart DESC LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $count];
    }

    public static function driverStats(int $driverId): array
    {
        $row = Database::first(
            "SELECT
               (SELECT COUNT(*) FROM trips WHERE conducteur_id = :id1) AS total,
               (SELECT COUNT(*) FROM trips WHERE conducteur_id = :id2 AND statut = 'SCHEDULED') AS planifies,
               (SELECT COUNT(*) FROM trips WHERE conducteur_id = :id3 AND statut = 'COMPLETED') AS termines,
               (SELECT COALESCE(SUM(r.nombre_places), 0) FROM reservations r JOIN trips t ON t.id = r.trip_id
                 WHERE t.conducteur_id = :id4 AND r.statut IN ('ACCEPTED','COMPLETED')) AS passagers,
               (SELECT COUNT(*) FROM reservations r JOIN trips t ON t.id = r.trip_id
                 WHERE t.conducteur_id = :id5 AND r.statut = 'PENDING') AS demandes,
               (SELECT ROUND(AVG(rv.note), 1) FROM reviews rv WHERE rv.cible_id = :id6 AND rv.statut = 'VISIBLE') AS note",
            ['id1' => $driverId, 'id2' => $driverId, 'id3' => $driverId, 'id4' => $driverId, 'id5' => $driverId, 'id6' => $driverId]
        );
        return array_map(fn ($v) => $v === null ? 0 : (is_numeric($v) ? $v + 0 : $v), $row ?? []);
    }

    /** Next scheduled trips for the public homepage / dashboards. */
    public static function upcoming(?int $institutionId = null, int $limit = 6): array
    {
        $where = "t.statut = 'SCHEDULED' AND t.date_depart >= CURDATE() AND i.statut = 'ACTIVE'";
        $params = [];
        if ($institutionId !== null) {
            $where .= ' AND t.institution_id = ?';
            $params[] = $institutionId;
        }
        $limit = max(1, min(20, $limit));
        return Database::select(
            self::selectSql() . " WHERE $where ORDER BY t.date_depart ASC, t.heure_depart ASC LIMIT $limit",
            $params
        );
    }

    public static function popularRoutes(int $limit = 4): array
    {
        $limit = max(1, min(12, $limit));
        return Database::select(
            "SELECT t.depart, t.destination, COUNT(*) AS trajets,
                    MIN(t.prix) AS prix_min
             FROM trips t
             WHERE t.statut = 'SCHEDULED' AND t.date_depart >= CURDATE()
             GROUP BY t.depart, t.destination
             ORDER BY trajets DESC, t.depart ASC
             LIMIT $limit"
        );
    }

    public static function upcomingForUser(int $userId, int $limit = 3): array
    {
        $limit = max(1, min(20, $limit));
        return Database::select(
            self::selectSql() . "
             JOIN reservations r ON r.trip_id = t.id
             WHERE r.passager_id = ? AND r.statut = 'ACCEPTED'
               AND t.statut = 'SCHEDULED' AND t.date_depart >= CURDATE()
             ORDER BY t.date_depart ASC, t.heure_depart ASC LIMIT $limit",
            [$userId]
        );
    }

    /** Driver's pending acceptances for the next departures. */
    public static function pendingRequestsForDriver(int $driverId): int
    {
        return (int) (Database::first(
            "SELECT COUNT(*) n FROM reservations r JOIN trips t ON t.id = r.trip_id
             WHERE t.conducteur_id = ? AND r.statut = 'PENDING' AND t.statut = 'SCHEDULED'",
            [$driverId]
        )['n'] ?? 0);
    }

    public static function hasAcceptedReservations(int $tripId): bool
    {
        return (bool) Database::first(
            "SELECT id FROM reservations WHERE trip_id = ? AND statut IN ('ACCEPTED','COMPLETED') LIMIT 1",
            [$tripId]
        );
    }
}
