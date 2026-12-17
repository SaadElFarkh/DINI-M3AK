<?php
final class Review
{
    public static function selectSql(): string
    {
        return "SELECT rv.*,
                       a.prenom AS auteur_prenom, a.nom AS auteur_nom, a.photo AS auteur_photo,
                       c.prenom AS cible_prenom, c.nom AS cible_nom, c.photo AS cible_photo,
                       t.depart, t.destination, t.date_depart
                FROM reviews rv
                JOIN users a ON a.id = rv.auteur_id
                JOIN users c ON c.id = rv.cible_id
                JOIN reservations r ON r.id = rv.reservation_id
                JOIN trips t ON t.id = r.trip_id";
    }

    public static function forUser(int $userId, int $page = 1, int $perPage = 10): array
    {
        $count = (int) (Database::first(
            "SELECT COUNT(*) n FROM reviews WHERE cible_id = ? AND statut = 'VISIBLE'",
            [$userId]
        )['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            self::selectSql() . " WHERE rv.cible_id = ? AND rv.statut = 'VISIBLE'
             ORDER BY rv.date_evaluation DESC LIMIT $perPage OFFSET $offset",
            [$userId]
        );
        return ['data' => $rows, 'total' => $count];
    }

    public static function summary(int $userId): array
    {
        $row = Database::first(
            "SELECT COUNT(*) AS total, ROUND(AVG(note), 1) AS moyenne,
                    SUM(CASE WHEN note = 5 THEN 1 ELSE 0 END) AS n5,
                    SUM(CASE WHEN note = 4 THEN 1 ELSE 0 END) AS n4,
                    SUM(CASE WHEN note = 3 THEN 1 ELSE 0 END) AS n3,
                    SUM(CASE WHEN note = 2 THEN 1 ELSE 0 END) AS n2,
                    SUM(CASE WHEN note = 1 THEN 1 ELSE 0 END) AS n1
             FROM reviews WHERE cible_id = ? AND statut = 'VISIBLE'",
            [$userId]
        );
        return [
            'total'   => (int) ($row['total'] ?? 0),
            'moyenne' => round((float) ($row['moyenne'] ?? 0), 1),
            'repartition' => [
                5 => (int) ($row['n5'] ?? 0),
                4 => (int) ($row['n4'] ?? 0),
                3 => (int) ($row['n3'] ?? 0),
                2 => (int) ($row['n2'] ?? 0),
                1 => (int) ($row['n1'] ?? 0),
            ],
        ];
    }

    public static function create(int $reservationId, int $authorId, int $targetId, int $note, ?string $comment): int
    {
        Database::execute(
            'INSERT INTO reviews (reservation_id, auteur_id, cible_id, note, commentaire, statut)
             VALUES (?, ?, ?, ?, ?, ?)',
            [$reservationId, $authorId, $targetId, $note, $comment, 'VISIBLE']
        );
        return Database::lastId();
    }

    public static function existsForReservation(int $reservationId): bool
    {
        return (bool) Database::first('SELECT id FROM reviews WHERE reservation_id = ? LIMIT 1', [$reservationId]);
    }

    public static function adminPaginate(?int $institutionId, array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if ($institutionId !== null) {
            $where[] = 't.institution_id = ?';
            $params[] = $institutionId;
        }
        if (!empty($filters['statut'])) {
            $where[] = 'rv.statut = ?';
            $params[] = $filters['statut'];
        }
        if (!empty($filters['note'])) {
            $where[] = 'rv.note = ?';
            $params[] = (int) $filters['note'];
        }
        if (!empty($filters['q'])) {
            $where[] = '(a.nom LIKE ? OR a.prenom LIKE ? OR c.nom LIKE ? OR c.prenom LIKE ? OR rv.commentaire LIKE ?)';
            $like = '%' . $filters['q'] . '%';
            array_push($params, $like, $like, $like, $like, $like);
        }
        $wsql = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $count = (int) (Database::first(
            "SELECT COUNT(*) n FROM reviews rv
             JOIN reservations r ON r.id = rv.reservation_id
             JOIN trips t ON t.id = r.trip_id
             JOIN users a ON a.id = rv.auteur_id
             JOIN users c ON c.id = rv.cible_id $wsql",
            $params
        )['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            self::selectSql() . " $wsql ORDER BY rv.date_evaluation DESC LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $count];
    }

    public static function moderate(int $id, string $status, int $adminId): void
    {
        Database::execute(
            'UPDATE reviews SET statut = ?, moderated_by = ?, moderated_at = NOW() WHERE id = ?',
            [$status, $adminId, $id]
        );
    }

    public static function adminStats(?int $institutionId): array
    {
        $where = '';
        $params = [];
        if ($institutionId !== null) {
            $where = 'WHERE t.institution_id = ?';
            $params[] = $institutionId;
        }
        $row = Database::first(
            "SELECT COUNT(*) total, ROUND(AVG(rv.note), 1) moyenne,
                    SUM(CASE WHEN rv.statut = 'HIDDEN' THEN 1 ELSE 0 END) masques
             FROM reviews rv
             JOIN reservations r ON r.id = rv.reservation_id
             JOIN trips t ON t.id = r.trip_id $where",
            $params
        );
        return [
            'total'   => (int) ($row['total'] ?? 0),
            'moyenne' => round((float) ($row['moyenne'] ?? 0), 1),
            'masques' => (int) ($row['masques'] ?? 0),
        ];
    }
}
