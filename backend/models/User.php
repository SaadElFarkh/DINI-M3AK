<?php
final class User
{
    public static function findByEmail(string $email): ?array
    {
        return Database::first('SELECT * FROM users WHERE email = ? LIMIT 1', [mb_strtolower(trim($email))]);
    }

    public static function find(int $id): ?array
    {
        return Database::first(
            'SELECT u.*, i.nom AS institution_nom, i.ville AS institution_ville
             FROM users u LEFT JOIN institutions i ON i.id = u.institution_id
             WHERE u.id = ? LIMIT 1',
            [$id]
        );
    }

    public static function emailExists(string $email, ?int $exceptId = null): bool
    {
        $sql = 'SELECT id FROM users WHERE email = ?';
        $params = [mb_strtolower(trim($email))];
        if ($exceptId) {
            $sql .= ' AND id <> ?';
            $params[] = $exceptId;
        }
        return (bool) Database::first($sql . ' LIMIT 1', $params);
    }

    public static function create(array $data): int
    {
        Database::execute(
            'INSERT INTO users (nom, prenom, email, password, telephone, categorie, identifiant_membre, account_status, institution_id, email_verified_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $data['nom'],
                $data['prenom'],
                mb_strtolower(trim($data['email'])),
                password_hash($data['password'], PASSWORD_DEFAULT),
                $data['telephone'] ?? null,
                $data['categorie'] ?? 'ETUDIANT',
                $data['identifiant_membre'] ?? null,
                $data['account_status'] ?? 'PENDING',
                $data['institution_id'] ?? null,
                $data['email_verified_at'] ?? null,
            ]
        );
        return Database::lastId();
    }

    public static function update(int $id, array $fields): void
    {
        $allowed = ['nom', 'prenom', 'telephone', 'categorie', 'identifiant_membre', 'photo', 'account_status', 'email_verified_at'];
        $sets = [];
        $params = [];
        foreach ($allowed as $col) {
            if (array_key_exists($col, $fields)) {
                $sets[] = "$col = ?";
                $params[] = $fields[$col];
            }
        }
        if (!$sets) {
            return;
        }
        $params[] = $id;
        Database::execute('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?', $params);
    }

    public static function updatePassword(int $id, string $password): void
    {
        Database::execute('UPDATE users SET password = ? WHERE id = ?', [password_hash($password, PASSWORD_DEFAULT), $id]);
    }

    public static function roles(int $id): array
    {
        $rows = Database::select(
            'SELECT r.nom_role FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ?',
            [$id]
        );
        $names = array_column($rows, 'nom_role');
        $out = [];
        foreach ($names as $name) {
            $out[] = ($name === 'DRIVER') ? 'CONDUCTOR' : $name;
        }
        return array_values(array_unique($out));
    }

    public static function addRole(int $id, string $role): void
    {
        // Compatibilite: accepter CONDUCTOR ou DRIVER selon la base.
        $roleNames = [$role];
        if ($role === 'CONDUCTOR') {
            $roleNames[] = 'DRIVER';
        }
        Database::execute(
            'INSERT IGNORE INTO user_roles (user_id, role_id)
             SELECT ?, id FROM roles WHERE nom_role = ? OR nom_role = ?',
            [$id, $roleNames[0], $roleNames[1] ?? $roleNames[0]]
        );
    }

    public static function removeRole(int $id, string $role): void
    {
        $roleNames = [$role];
        if ($role === 'CONDUCTOR') {
            $roleNames[] = 'DRIVER';
        }
        Database::execute(
            'DELETE ur FROM user_roles ur
             JOIN roles r ON r.id = ur.role_id
             WHERE ur.user_id = ? AND (r.nom_role = ? OR r.nom_role = ?)',
            [$id, $roleNames[0], $roleNames[1] ?? $roleNames[0]]
        );
    }

    /** Paginated, filterable list scoped to one institution (or global for super admin). */
    public static function paginate(?int $institutionId, array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if ($institutionId !== null) {
            $where[] = 'u.institution_id = ?';
            $params[] = $institutionId;
        }
        if (!empty($filters['search'])) {
            $where[] = '(u.nom LIKE ? OR u.prenom LIKE ? OR u.email LIKE ? OR u.identifiant_membre LIKE ?)';
            $like = '%' . $filters['search'] . '%';
            array_push($params, $like, $like, $like, $like);
        }
        if (!empty($filters['statut'])) {
            $where[] = 'u.account_status = ?';
            $params[] = $filters['statut'];
        }
        if (!empty($filters['categorie'])) {
            $where[] = 'u.categorie = ?';
            $params[] = $filters['categorie'];
        }
        if (!empty($filters['role'])) {
            $where[] = 'EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.nom_role = ?)';
            $params[] = $filters['role'];
        }
        $wsql = $where ? 'WHERE ' . implode(' AND ', $where) : '';

        $count = Database::first("SELECT COUNT(*) AS n FROM users u $wsql", $params)['n'] ?? 0;
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            "SELECT u.id, u.nom, u.prenom, u.email, u.telephone, u.categorie, u.identifiant_membre,
                    u.photo, u.account_status, u.created_at, u.institution_id,
                    i.nom AS institution_nom,
                    dp.statut AS driver_status,
                    GROUP_CONCAT(r.nom_role ORDER BY r.nom_role) AS roles,
                    (SELECT ROUND(AVG(rv.note),1) FROM reviews rv WHERE rv.cible_id = u.id AND rv.statut='VISIBLE') AS note_moyenne
             FROM users u
             LEFT JOIN institutions i ON i.id = u.institution_id
             LEFT JOIN driver_profiles dp ON dp.user_id = u.id
             LEFT JOIN user_roles ur ON ur.user_id = u.id
             LEFT JOIN roles r ON r.id = ur.role_id
             $wsql
             GROUP BY u.id
             ORDER BY u.created_at DESC
             LIMIT $perPage OFFSET $offset",
            $params
        );
        foreach ($rows as &$r) {
            $r['roles'] = $r['roles'] ? explode(',', $r['roles']) : [];
            $r['note_moyenne'] = $r['note_moyenne'] !== null ? round((float) $r['note_moyenne'], 1) : 0.0;
        }
        return ['data' => $rows, 'total' => (int) $count];
    }

    public static function pendingCount(?int $institutionId): int
    {
        if ($institutionId === null) {
            return (int) (Database::first("SELECT COUNT(*) n FROM users WHERE account_status='PENDING'")['n'] ?? 0);
        }
        return (int) (Database::first("SELECT COUNT(*) n FROM users WHERE account_status='PENDING' AND institution_id=?", [$institutionId])['n'] ?? 0);
    }

    public static function driverList(int $institutionId): array
    {
        return Database::select(
            "SELECT u.id, u.nom, u.prenom, u.email, u.telephone, u.photo, u.account_status, u.created_at,
                    dp.statut AS driver_status, dp.submitted_at, dp.verified_at, dp.motif_rejet,
                    (SELECT COUNT(*) FROM vehicles v WHERE v.user_id = u.id AND v.actif = 1) AS vehicles_count,
                    (SELECT COUNT(*) FROM trips t WHERE t.conducteur_id = u.id) AS trips_count,
                    (SELECT ROUND(AVG(rv.note),1) FROM reviews rv WHERE rv.cible_id = u.id AND rv.statut='VISIBLE') AS note_moyenne
             FROM driver_profiles dp
             JOIN users u ON u.id = dp.user_id
             WHERE u.institution_id = ?
             ORDER BY FIELD(dp.statut,'UNDER_REVIEW','VERIFIED','REJECTED'), dp.submitted_at DESC",
            [$institutionId]
        );
    }

    public static function adminsOf(int $institutionId): array
    {
        // Compatibilite: il n'y a plus d'admin par etablissement.
        return self::globalAdmins();
    }

    public static function globalAdmins(): array
    {
        return Database::select(
            "SELECT u.id FROM users u
             WHERE u.account_status = 'ACTIVE'
               AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.nom_role='ADMIN')"
        );
    }

    public static function activeAdminCount(): int
    {
        $row = Database::first(
            "SELECT COUNT(*) AS n FROM users u
             WHERE u.account_status = 'ACTIVE'
               AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.nom_role='ADMIN')"
        );
        return (int) ($row['n'] ?? 0);
    }
    public static function adminAccounts(): array
    {
        return Database::select(
            "SELECT u.id, u.nom, u.prenom, u.email, u.telephone, u.account_status, u.institution_id, u.created_at,
                    i.nom AS institution_nom, i.ville AS institution_ville,
                    (SELECT COUNT(*) FROM admin_actions aa WHERE aa.admin_id = u.id) AS actions_count
             FROM users u
             LEFT JOIN institutions i ON i.id = u.institution_id
             WHERE EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.nom_role='ADMIN')
             ORDER BY u.created_at DESC"
        );
    }
}
