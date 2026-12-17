<?php
final class Institution
{
    public static function all(bool $activeOnly = false): array
    {
        $where = $activeOnly ? "WHERE statut = 'ACTIVE'" : '';
        return Database::select("SELECT * FROM institutions $where ORDER BY nom ASC");
    }

    public static function find(int $id): ?array
    {
        return Database::first('SELECT * FROM institutions WHERE id = ?', [$id]);
    }

    public static function create(array $data): int
    {
        Database::execute(
            'INSERT INTO institutions (nom, adresse, ville, description, logo, email_domaine, statut)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $data['nom'], $data['adresse'], $data['ville'],
                $data['description'] ?? null, $data['logo'] ?? null,
                $data['email_domaine'] ?? null, $data['statut'] ?? 'ACTIVE',
            ]
        );
        return Database::lastId();
    }

    public static function update(int $id, array $data): void
    {
        Database::execute(
            'UPDATE institutions SET nom = ?, adresse = ?, ville = ?, description = ?, email_domaine = ?, statut = ?, logo = COALESCE(?, logo)
             WHERE id = ?',
            [
                $data['nom'], $data['adresse'], $data['ville'],
                $data['description'] ?? null, $data['email_domaine'] ?? null,
                $data['statut'] ?? 'ACTIVE', $data['logo'] ?? null, $id,
            ]
        );
    }

    public static function toggle(int $id): string
    {
        $current = Database::first('SELECT statut FROM institutions WHERE id = ?', [$id]);
        if (!$current) {
            throw new HttpException(404, 'INSTITUTION_NOT_FOUND', 'Établissement introuvable.');
        }
        $next = $current['statut'] === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
        Database::execute('UPDATE institutions SET statut = ? WHERE id = ?', [$next, $id]);
        return $next;
    }

    /** Aggregate counters used by admin and super-admin dashboards. */
    public static function stats(int $id): array
    {
        $row = Database::first(
            "SELECT
               (SELECT COUNT(*) FROM users WHERE institution_id = :id1) AS membres,
               (SELECT COUNT(*) FROM users WHERE institution_id = :id2 AND categorie = 'ETUDIANT') AS etudiants,
               (SELECT COUNT(*) FROM users WHERE institution_id = :id3 AND categorie = 'EMPLOYE') AS employes,
               (SELECT COUNT(*) FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
                 WHERE u.institution_id = :id4 AND r.nom_role IN ('CONDUCTOR','DRIVER')) AS conducteurs,
               (SELECT COUNT(*) FROM trips WHERE institution_id = :id5) AS trajets,
               (SELECT COUNT(*) FROM reservations r JOIN trips t ON t.id = r.trip_id WHERE t.institution_id = :id6) AS reservations,
               (SELECT COUNT(*) FROM reports WHERE institution_id = :id7 AND statut IN ('OPEN','UNDER_REVIEW')) AS signalements,
               (SELECT COUNT(*) FROM users WHERE institution_id = :id8 AND account_status = 'PENDING') AS en_attente,
               (SELECT COUNT(*) FROM trips WHERE institution_id = :id9 AND statut = 'COMPLETED') AS trajets_termines",
            ['id1' => $id, 'id2' => $id, 'id3' => $id, 'id4' => $id, 'id5' => $id,
             'id6' => $id, 'id7' => $id, 'id8' => $id, 'id9' => $id]
        );
        return array_map('intval', $row ?? []);
    }

    public static function platformStats(): array
    {
        $row = Database::first(
            "SELECT
               (SELECT COUNT(*) FROM institutions) AS etablissements,
               (SELECT COUNT(*) FROM institutions WHERE statut='ACTIVE') AS etablissements_actifs,
               (SELECT COUNT(*) FROM users WHERE institution_id IS NOT NULL) AS membres,
               (SELECT COUNT(*) FROM users) AS utilisateurs,
               (SELECT COUNT(*) FROM trips) AS trajets,
               (SELECT COUNT(*) FROM trips WHERE statut='COMPLETED') AS trajets_termines,
               (SELECT COUNT(*) FROM reservations) AS reservations,
               (SELECT COUNT(*) FROM reports WHERE statut IN ('OPEN','UNDER_REVIEW')) AS signalements"
        );
        return array_map('intval', $row ?? []);
    }

    public static function perInstitutionStats(): array
    {
        return Database::select(
            "SELECT i.id, i.nom, i.ville, i.statut,
                    (SELECT COUNT(*) FROM users u WHERE u.institution_id = i.id) AS membres,
                    (SELECT COUNT(*) FROM trips t WHERE t.institution_id = i.id) AS trajets,
                    (SELECT COUNT(*) FROM reservations r JOIN trips t ON t.id = r.trip_id WHERE t.institution_id = i.id) AS reservations
             FROM institutions i ORDER BY i.nom ASC"
        );
    }
}
