<?php
/**
 * Registration, login, e-mail verification and password reset.
 */
final class AuthController extends Controller
{
    public function register(Request $request): void
    {
        if (Setting::get('allow_registration', '1') !== '1') {
            throw new HttpException(403, 'REGISTRATION_CLOSED', 'Les inscriptions sont temporairement fermées.');
        }
        $data = Validator::validate($request->body, [
            'nom'                => 'required|string|min:2|max:100',
            'prenom'             => 'required|string|min:2|max:100',
            'email'              => 'required|email|max:180',
            'password'           => 'required|string|min:8|max:72|confirmed',
            'telephone'          => 'nullable|phone',
            'categorie'          => 'required|in:ETUDIANT,EMPLOYE,ADMINISTRATIF,AUTRE',
            'identifiant_membre' => 'nullable|string|max:100',
            'institution_id'     => 'required|int',
        ]);
        if (User::emailExists($data['email'])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'email' => 'Cette adresse e-mail est déjà utilisée.',
            ]);
        }
        $institution = Institution::find((int) $data['institution_id']);
        if (!$institution || $institution['statut'] !== 'ACTIVE') {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'institution_id' => 'Établissement invalide ou inactif.',
            ]);
        }
        $email = mb_strtolower(trim($data['email']));
        $domain = trim((string) $institution['email_domaine']);
        $matchesDomain = $domain !== '' && str_ends_with($email, mb_strtolower($domain));

        $userId = User::create([
            'nom'                => $data['nom'],
            'prenom'             => $data['prenom'],
            'email'              => $email,
            'password'           => $data['password'],
            'telephone'          => $data['telephone'] ?? null,
            'categorie'          => $data['categorie'],
            'identifiant_membre' => $data['identifiant_membre'] ?? null,
            'account_status'     => 'PENDING',
            'institution_id'     => (int) $institution['id'],
        ]);
        User::addRole($userId, 'MEMBER');

        $token = $this->createEmailToken($userId, $email, $matchesDomain);
        Response::created([
            'user_id'        => $userId,
            'email'          => $email,
            'email_matches_domain' => $matchesDomain,
            'verification_required' => true,
            'dev_token'      => is_local() ? $token : null,
        ]);
    }

    private function createEmailToken(int $userId, string $email, bool $matchesDomain): string
    {
        Database::execute('DELETE FROM email_verifications WHERE user_id = ? AND used_at IS NULL', [$userId]);
        $token = bin2hex(random_bytes(32));
        Database::execute(
            'INSERT INTO email_verifications (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR))',
            [$userId, hash('sha256', $token)]
        );
        $link = Config::get('app.url') . '/verifier-email?token=' . $token;
        mail_log(
            $email,
            'DINI M3AK — Vérifiez votre adresse e-mail',
            "Bonjour,\n\nConfirmez votre inscription en ouvrant ce lien :\n$link\n\n" .
            ($matchesDomain
                ? "Votre adresse correspond au domaine de votre établissement : votre compte sera activé automatiquement après vérification."
                : "Votre adresse ne correspond pas au domaine officiel : un administrateur devra valider votre compte après vérification.") .
            "\n\nL'équipe DINI M3AK"
        );
        return $token;
    }

    public function verifyEmail(Request $request): void
    {
        $token = (string) $request->input('token', '');
        if ($token === '') {
            throw new HttpException(422, 'TOKEN_REQUIRED', 'Jeton de vérification manquant.');
        }
        $row = Database::first(
            'SELECT * FROM email_verifications WHERE token_hash = ? AND used_at IS NULL LIMIT 1',
            [hash('sha256', $token)]
        );
        if (!$row || strtotime($row['expires_at']) < time()) {
            throw new HttpException(400, 'INVALID_TOKEN', 'Ce lien de vérification est invalide ou expiré.');
        }
        $user = User::find((int) $row['user_id']);
        if (!$user) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Compte introuvable.');
        }
        Database::execute('UPDATE email_verifications SET used_at = NOW() WHERE id = ?', [$row['id']]);
        Database::execute('UPDATE users SET email_verified_at = NOW() WHERE id = ?', [$user['id']]);

        $institution = $user['institution_id'] ? Institution::find((int) $user['institution_id']) : null;
        $domain = trim((string) ($institution['email_domaine'] ?? ''));
        $matchesDomain = $domain !== '' && str_ends_with(mb_strtolower($user['email']), mb_strtolower($domain));

        if ($matchesDomain && $user['account_status'] === 'PENDING') {
            Database::execute("UPDATE users SET account_status = 'ACTIVE' WHERE id = ?", [$user['id']]);
            Notification::create(
                (int) $user['id'],
                'ACCOUNT_VERIFIED',
                'Bienvenue sur DINI M3AK',
                'Votre adresse e-mail est vérifiée et votre compte est actif.',
                '/membre'
            );
            Response::ok([
                'verified' => true,
                'account_status' => 'ACTIVE',
                'message' => 'Adresse e-mail vérifiée. Votre compte est maintenant actif.',
            ]);
            return;
        }

        $message = $matchesDomain
            ? 'Adresse e-mail vérifiée.'
            : 'Adresse e-mail vérifiée. Votre compte attend la validation de votre établissement.';
        if ($user['institution_id']) {
            Notification::toAdmins(
                (int) $user['institution_id'],
                'ACCOUNT_PENDING',
                'Nouveau compte à valider',
                sprintf('%s %s (%s) a vérifié son e-mail et attend une validation.', $user['prenom'], $user['nom'], $user['email']),
                '/admin/membres'
            );
        }
        Response::ok([
            'verified' => true,
            'account_status' => $user['account_status'],
            'message' => $message,
        ]);
    }

    public function resendVerification(Request $request): void
    {
        $email = mb_strtolower(trim((string) $request->input('email', '')));
        $user = User::findByEmail($email);
        if (!$user || $user['email_verified_at']) {
            Response::ok(['sent' => true]);
            return;
        }
        $institution = $user['institution_id'] ? Institution::find((int) $user['institution_id']) : null;
        $domain = trim((string) ($institution['email_domaine'] ?? ''));
        $matches = $domain !== '' && str_ends_with($user['email'], mb_strtolower($domain));
        $token = $this->createEmailToken((int) $user['id'], $user['email'], $matches);
        Response::ok(['sent' => true, 'dev_token' => is_local() ? $token : null]);
    }

    public function login(Request $request): void
    {
        $data = Validator::validate($request->body, [
            'email'    => 'required|email',
            'password' => 'required|string',
        ]);
        $email = mb_strtolower(trim($data['email']));
        $ip = $request->ip;
        $window = (int) Config::get('auth.window_minutes', 15);
        $maxAttempts = (int) Config::get('auth.max_attempts', 5);

        $failures = (int) (Database::first(
            'SELECT COUNT(*) n FROM login_attempts
             WHERE email = ? AND ip = ? AND success = 0 AND attempted_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)',
            [$email, $ip, $window]
        )['n'] ?? 0);
        if ($failures >= $maxAttempts) {
            throw new HttpException(429, 'TOO_MANY_ATTEMPTS', 'Trop de tentatives. Réessayez dans quelques minutes.');
        }

        $user = User::findByEmail($email);
        $valid = $user && password_verify($data['password'], $user['password']);
        Database::execute(
            'INSERT INTO login_attempts (email, ip, success) VALUES (?, ?, ?)',
            [$email, $ip, $valid ? 1 : 0]
        );

        if (!$valid) {
            throw new HttpException(401, 'INVALID_CREDENTIALS', 'E-mail ou mot de passe incorrect.');
        }
        if (!$user['email_verified_at']) {
            $institution = $user['institution_id'] ? Institution::find((int) $user['institution_id']) : null;
            $domain = trim((string) ($institution['email_domaine'] ?? ''));
            $matches = $domain !== '' && str_ends_with($user['email'], mb_strtolower($domain));
            $token = $this->createEmailToken((int) $user['id'], $user['email'], $matches);
            throw new HttpException(403, 'EMAIL_NOT_VERIFIED', 'Votre adresse e-mail n\'est pas encore vérifiée.', [
                'email' => $user['email'],
                'dev_token' => is_local() ? $token : null,
            ]);
        }
        if ($user['account_status'] === 'PENDING') {
            throw new HttpException(403, 'ACCOUNT_PENDING', 'Votre compte est en attente de validation par votre établissement.');
        }
        if ($user['account_status'] === 'SUSPENDED') {
            throw new HttpException(403, 'ACCOUNT_SUSPENDED', 'Votre compte a été suspendu. Contactez votre établissement.');
        }
        if ($user['account_status'] === 'REJECTED') {
            throw new HttpException(403, 'ACCOUNT_REJECTED', 'Votre inscription a été refusée.');
        }

        Database::execute('DELETE FROM login_attempts WHERE attempted_at < DATE_SUB(NOW(), INTERVAL 2 DAY)');
        $token = Auth::issueToken((int) $user['id']);
        $profile = Auth::loadUser((int) $user['id']);
        Response::ok([
            'token' => $token,
            'user'  => $profile,
        ]);
    }

    public function me(Request $request): void
    {
        $user = Auth::require();
        $profile = Auth::loadUser((int) $user['id']);
        $profile['unread_notifications'] = Notification::unreadCount((int) $user['id']);
        Response::ok($profile);
    }

    public function logout(Request $request): void
    {
        Auth::require();
        Auth::revokeCurrent();
        Response::ok(['message' => 'Déconnecté.']);
    }

    public function forgotPassword(Request $request): void
    {
        $data = Validator::validate($request->body, ['email' => 'required|email']);
        $user = User::findByEmail($data['email']);
        if ($user && $user['account_status'] !== 'SUSPENDED') {
            Database::execute('DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL', [$user['id']]);
            $token = bin2hex(random_bytes(32));
            Database::execute(
                'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))',
                [$user['id'], hash('sha256', $token)]
            );
            $link = Config::get('app.url') . '/reinitialiser-mot-de-passe?token=' . $token;
            mail_log($user['email'], 'DINI M3AK — Réinitialisation du mot de passe',
                "Bonjour,\n\nRéinitialisez votre mot de passe avec ce lien (valable 1 heure) :\n$link\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.");
            Response::ok([
                'sent' => true,
                'dev_token' => is_local() ? $token : null,
            ]);
            return;
        }
        Response::ok(['sent' => true]);
    }

    public function resetPassword(Request $request): void
    {
        $data = Validator::validate($request->body, [
            'token'    => 'required|string',
            'password' => 'required|string|min:8|max:72|confirmed',
        ]);
        $row = Database::first(
            'SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL LIMIT 1',
            [hash('sha256', $data['token'])]
        );
        if (!$row || strtotime($row['expires_at']) < time()) {
            throw new HttpException(400, 'INVALID_TOKEN', 'Ce lien de réinitialisation est invalide ou expiré.');
        }
        $user = User::find((int) $row['user_id']);
        if (!$user) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Compte introuvable.');
        }
        User::updatePassword((int) $user['id'], $data['password']);
        Database::execute('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [$row['id']]);
        Auth::revokeAll((int) $user['id']);
        Notification::create((int) $user['id'], 'PASSWORD_CHANGED', 'Mot de passe modifié', 'Votre mot de passe a été réinitialisé avec succès.', '/connexion');
        Response::ok(['message' => 'Mot de passe réinitialisé. Vous pouvez vous connecter.']);
    }
}
