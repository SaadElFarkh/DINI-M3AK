<?php
/**
 * Bearer-token authentication and role helpers.
 */
final class Auth
{
    private static ?array $user = null;
    private static bool $resolved = false;
    private static ?int $tokenId = null;

    public static function resolve(): ?array
    {
        // Stateless per call: PHP built-in server keeps worker process alive,
        // so static request auth cache can leak across requests.
        $request = new Request();
        $token = $request->bearerToken();
        self::$user = null;
        self::$tokenId = null;
        self::$resolved = true;

        if ($token === null) {
            return null;
        }
        $hash = hash('sha256', $token);
        $row = Database::first(
            'SELECT id, user_id, expires_at FROM auth_tokens WHERE token_hash = ? LIMIT 1',
            [$hash]
        );
        if (!$row) {
            return null;
        }
        if (strtotime($row['expires_at']) < time()) {
            Database::execute('DELETE FROM auth_tokens WHERE id = ?', [$row['id']]);
            return null;
        }
        self::$tokenId = (int) $row['id'];
        self::$user = self::loadUser((int) $row['user_id']);
        Database::execute('UPDATE auth_tokens SET last_used_at = NOW() WHERE id = ?', [$row['id']]);
        return self::$user;
    }

    public static function loadUser(int $id): ?array
    {
        $user = Database::first(
            'SELECT u.*, i.nom AS institution_nom, i.ville AS institution_ville,
                    i.email_domaine AS institution_email_domaine, i.statut AS institution_statut,
                    dp.statut AS driver_status, dp.motif_rejet AS driver_rejet
             FROM users u
             LEFT JOIN institutions i ON i.id = u.institution_id
             LEFT JOIN driver_profiles dp ON dp.user_id = u.id
             WHERE u.id = ? LIMIT 1',
            [$id]
        );
        if (!$user) {
            return null;
        }
        unset($user['password']);
        $roles = Database::select(
            'SELECT r.nom_role FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ?',
            [$id]
        );
        $roleNames = array_column($roles, 'nom_role');
        // Compatibilite: ancien nom DRIVER -> CONDUCTOR
        $normalized = [];
        foreach ($roleNames as $roleName) {
            $normalized[] = ($roleName === 'DRIVER') ? 'CONDUCTOR' : $roleName;
        }
        $user['roles'] = array_values(array_unique($normalized));
        $user['institution'] = $user['institution_id'] ? [
            'id'    => (int) $user['institution_id'],
            'nom'   => $user['institution_nom'],
            'ville' => $user['institution_ville'],
            'email_domaine' => $user['institution_email_domaine'],
            'statut' => $user['institution_statut'],
        ] : null;
        unset($user['institution_nom'], $user['institution_ville'], $user['institution_email_domaine'], $user['institution_statut']);

        $stats = Database::first(
            "SELECT
               COALESCE(AVG(CASE WHEN rv.statut='VISIBLE' THEN rv.note END), 0) AS note_moyenne,
               (SELECT COUNT(*) FROM reservations r2 JOIN trips t2 ON t2.id = r2.trip_id
                 WHERE r2.passager_id = ? AND r2.statut = 'COMPLETED') AS trajets_passager,
               (SELECT COUNT(*) FROM trips t3 WHERE t3.conducteur_id = ? AND t3.statut = 'COMPLETED') AS trajets_conducteur
             FROM reviews rv WHERE rv.cible_id = ?",
            [$id, $id, $id]
        );
        $user['note_moyenne']     = round((float) ($stats['note_moyenne'] ?? 0), 1);
        $user['trajets_effectues'] = (int) ($stats['trajets_passager'] ?? 0) + (int) ($stats['trajets_conducteur'] ?? 0);
        $user['is_driver_verified'] = ($user['driver_status'] ?? null) === 'VERIFIED';
        return $user;
    }

    public static function user(): ?array
    {
        return self::resolve();
    }

    public static function check(): bool
    {
        return self::user() !== null;
    }

    public static function require(): array
    {
        $u = self::user();
        if (!$u) {
            throw new HttpException(401, 'UNAUTHENTICATED', 'Authentification requise.');
        }
        if ($u['account_status'] !== 'ACTIVE') {
            throw new HttpException(403, 'ACCOUNT_' . $u['account_status'], 'Ce compte n\'est pas actif.');
        }
        // Chaque membre/conducteur doit etre associe a un etablissement.
        if (!self::isAdmin() && empty($u['institution_id'])) {
            throw new HttpException(403, 'NO_INSTITUTION', 'Aucun etablissement associe a ce compte.');
        }
        return $u;
    }

    public static function hasRole(string $role): bool
    {
        $u = self::user();
        return $u !== null && in_array($role, $u['roles'], true);
    }

    public static function requireRole(string ...$roles): array
    {
        $u = self::require();
        foreach ($roles as $role) {
            if (in_array($role, $u['roles'], true)) {
                return $u;
            }
        }
        throw new HttpException(403, 'FORBIDDEN', 'Accès interdit pour ce rôle.');
    }

    public static function isAdmin(): bool
    {
        return self::hasRole('ADMIN');
    }

    public static function institutionId(): ?int
    {
        $u = self::user();
        return $u && $u['institution_id'] ? (int) $u['institution_id'] : null;
    }

    /**
     * L'ADMIN global peut acceder a tous les etablissements.
     * Les autres utilisateurs doivent rester dans leur propre etablissement.
     */
    public static function assertInstitution(int $institutionId): void
    {
        if (self::isAdmin()) {
            return;
        }
        if (self::institutionId() !== $institutionId) {
            throw new HttpException(403, 'CROSS_INSTITUTION', 'Acces limite a votre etablissement.');
        }
    }
    public static function issueToken(int $userId): string
    {
        $token = bin2hex(random_bytes(32));
        $ttlDays = (int) Config::get('auth.token_ttl_days', 30);
        Database::execute(
            'INSERT INTO auth_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))',
            [$userId, hash('sha256', $token), $ttlDays]
        );
        return $token;
    }

    public static function revokeCurrent(): void
    {
        if (self::$tokenId !== null) {
            Database::execute('DELETE FROM auth_tokens WHERE id = ?', [self::$tokenId]);
        }
    }

    public static function revokeAll(int $userId): void
    {
        Database::execute('DELETE FROM auth_tokens WHERE user_id = ?', [$userId]);
    }

    public static function requireDriver(): array
    {
        $u = self::require();
        if (!in_array('CONDUCTOR', $u['roles'], true) || !$u['is_driver_verified']) {
            throw new HttpException(403, 'DRIVER_NOT_VERIFIED', 'Profil conducteur non vérifié.');
        }
        return $u;
    }
}
