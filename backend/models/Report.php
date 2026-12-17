<?php
final class Report
{
    public static function selectSql(): string
    {
        return "SELECT rp.*,
                       i.nom AS institution_nom,
                       a.prenom AS auteur_prenom, a.nom AS auteur_nom, a.photo AS auteur_photo, a.email AS auteur_email,
                       c.prenom AS cible_prenom, c.nom AS cible_nom, c.photo AS cible_photo, c.email AS cible_email,
                       t.depart, t.destination, t.date_depart, t.heure_depart,
                       p.prenom AS passager_prenom, p.nom AS passager_nom
                FROM reports rp
                JOIN institutions i ON i.id = rp.institution_id
                JOIN users a ON a.id = rp.auteur_id
                LEFT JOIN users c ON c.id = rp.cible_id
                JOIN reservations r ON r.id = rp.reservation_id
                JOIN trips t ON t.id = r.trip_id
                JOIN users p ON p.id = r.passager_id";
    }

    public static function find(int $id): ?array
    {
        return Database::first(self::selectSql() . ' WHERE rp.id = ? LIMIT 1', [$id]);
    }

    public static function create(array $data): int
    {
        Database::execute(
            'INSERT INTO reports (reservation_id, auteur_id, cible_id, institution_id, type, description)
             VALUES (?, ?, ?, ?, ?, ?)',
            [
                (int) $data['reservation_id'],
                (int) $data['auteur_id'],
                $data['cible_id'] !== null ? (int) $data['cible_id'] : null,
                (int) $data['institution_id'],
                $data['type'],
                $data['description'],
            ]
        );
        return Database::lastId();
    }

    public static function forAuthor(int $authorId): array
    {
        return Database::select(
            self::selectSql() . ' WHERE rp.auteur_id = ? ORDER BY rp.created_at DESC',
            [$authorId]
        );
    }

    public static function adminPaginate(?int $institutionId, array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if ($institutionId !== null) {
            $where[] = 'rp.institution_id = ?';
            $params[] = $institutionId;
        }
        if (!empty($filters['statut']) && $filters['statut'] !== 'ALL') {
            $where[] = 'rp.statut = ?';
            $params[] = $filters['statut'];
        }
        if (!empty($filters['type'])) {
            $where[] = 'rp.type = ?';
            $params[] = $filters['type'];
        }
        if (!empty($filters['institution_id']) && $institutionId === null) {
            $where[] = 'rp.institution_id = ?';
            $params[] = (int) $filters['institution_id'];
        }
        if (!empty($filters['q'])) {
            $where[] = '(rp.description LIKE ? OR a.nom LIKE ? OR a.prenom LIKE ? OR i.nom LIKE ?)';
            $like = '%' . $filters['q'] . '%';
            array_push($params, $like, $like, $like, $like);
        }
        $wsql = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $count = (int) (Database::first(
            "SELECT COUNT(*) n FROM reports rp
             JOIN users a ON a.id = rp.auteur_id
             JOIN institutions i ON i.id = rp.institution_id $wsql",
            $params
        )['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            self::selectSql() . " $wsql ORDER BY FIELD(rp.statut,'OPEN','UNDER_REVIEW','RESOLVED','REJECTED'), rp.created_at DESC LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $count];
    }

    public static function updateStatus(int $id, string $status, ?string $decision, int $adminId): void
    {
        $resolved = in_array($status, ['RESOLVED', 'REJECTED'], true);
        Database::execute(
            'UPDATE reports SET statut = ?, decision = ?, traite_par = ?, resolved_at = ? WHERE id = ?',
            [$status, $decision, $adminId, $resolved ? date('Y-m-d H:i:s') : null, $id]
        );
    }

    public static function stats(?int $institutionId): array
    {
        $where = '';
        $params = [];
        if ($institutionId !== null) {
            $where = 'WHERE institution_id = ?';
            $params[] = $institutionId;
        }
        $row = Database::first(
            "SELECT COUNT(*) total,
                    SUM(CASE WHEN statut = 'OPEN' THEN 1 ELSE 0 END) ouverts,
                    SUM(CASE WHEN statut = 'UNDER_REVIEW' THEN 1 ELSE 0 END) en_cours,
                    SUM(CASE WHEN statut IN ('RESOLVED','REJECTED') THEN 1 ELSE 0 END) traites
             FROM reports $where",
            $params
        );
        return [
            'total'    => (int) ($row['total'] ?? 0),
            'ouverts'  => (int) ($row['ouverts'] ?? 0),
            'en_cours' => (int) ($row['en_cours'] ?? 0),
            'traites'  => (int) ($row['traites'] ?? 0),
        ];
    }

    public static function openCount(?int $institutionId): int
    {
        if ($institutionId === null) {
            return (int) (Database::first("SELECT COUNT(*) n FROM reports WHERE statut IN ('OPEN','UNDER_REVIEW')")['n'] ?? 0);
        }
        return (int) (Database::first(
            "SELECT COUNT(*) n FROM reports WHERE institution_id = ? AND statut IN ('OPEN','UNDER_REVIEW')",
            [$institutionId]
        )['n'] ?? 0);
    }

    public static function hasForReservation(int $reservationId): bool
    {
        return (bool) Database::first(
            "SELECT id FROM reports WHERE reservation_id = ? AND statut IN ('OPEN','UNDER_REVIEW') LIMIT 1",
            [$reservationId]
        );
    }
}
