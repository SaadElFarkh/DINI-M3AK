<?php
final class Vehicle
{
    public static function forUser(int $userId): array
    {
        return Database::select(
            'SELECT v.*,
                    (SELECT COUNT(*) FROM trips t WHERE t.vehicle_id = v.id) AS trips_count
             FROM vehicles v WHERE v.user_id = ? ORDER BY v.actif DESC, v.created_at DESC',
            [$userId]
        );
    }

    public static function find(int $id): ?array
    {
        return Database::first(
            'SELECT v.*, u.prenom, u.nom, u.photo AS owner_photo, u.institution_id
             FROM vehicles v JOIN users u ON u.id = v.user_id WHERE v.id = ? LIMIT 1',
            [$id]
        );
    }

    public static function create(int $userId, array $data): int
    {
        Database::execute(
            'INSERT INTO vehicles (user_id, marque, modele, couleur, matricule, nombre_places, photo, statut_verification)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $userId,
                $data['marque'], $data['modele'], $data['couleur'],
                strtoupper(trim($data['matricule'])),
                (int) $data['nombre_places'],
                $data['photo'] ?? null,
                $data['statut_verification'] ?? 'PENDING',
            ]
        );
        return Database::lastId();
    }

    public static function update(int $id, array $data): void
    {
        Database::execute(
            'UPDATE vehicles SET marque = ?, modele = ?, couleur = ?, matricule = ?, nombre_places = ?, actif = ?
             WHERE id = ?',
            [
                $data['marque'], $data['modele'], $data['couleur'],
                strtoupper(trim($data['matricule'])),
                (int) $data['nombre_places'],
                (int) ($data['actif'] ?? 1),
                $id,
            ]
        );
    }

    public static function setActive(int $id, bool $active): void
    {
        Database::execute('UPDATE vehicles SET actif = ? WHERE id = ?', [$active ? 1 : 0, $id]);
    }

    public static function verify(int $id, string $statut, ?string $motif = null): void
    {
        Database::execute(
            'UPDATE vehicles SET statut_verification = ?, motif_rejet = ? WHERE id = ?',
            [$statut, $statut === 'REJECTED' ? $motif : null, $id]
        );
    }

    public static function setPhoto(int $id, string $path): void
    {
        Database::execute('UPDATE vehicles SET photo = ? WHERE id = ?', [$path, $id]);
    }

    public static function adminList(int $institutionId, array $filters): array
    {
        $where = ['u.institution_id = ?'];
        $params = [$institutionId];
        if (!empty($filters['search'])) {
            $where[] = '(v.marque LIKE ? OR v.modele LIKE ? OR v.matricule LIKE ? OR u.nom LIKE ? OR u.prenom LIKE ?)';
            $like = '%' . $filters['search'] . '%';
            array_push($params, $like, $like, $like, $like, $like);
        }
        if (!empty($filters['statut'])) {
            $where[] = 'v.statut_verification = ?';
            $params[] = $filters['statut'];
        }
        $wsql = 'WHERE ' . implode(' AND ', $where);
        return Database::select(
            "SELECT v.*, u.prenom, u.nom, u.email, u.photo AS owner_photo
             FROM vehicles v JOIN users u ON u.id = v.user_id
             $wsql
             ORDER BY FIELD(v.statut_verification,'PENDING','REJECTED','VERIFIED'), v.created_at DESC",
            $params
        );
    }

    public static function activeForDriver(int $userId): array
    {
        return Database::select(
            "SELECT * FROM vehicles WHERE user_id = ? AND actif = 1 ORDER BY created_at DESC",
            [$userId]
        );
    }
}
