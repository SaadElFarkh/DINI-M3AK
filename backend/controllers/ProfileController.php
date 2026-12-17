<?php
final class ProfileController extends Controller
{
    public function show(Request $request): void
    {
        $user = Auth::require();
        $profile = Auth::loadUser((int) $user['id']);
        $profile['vehicules'] = Vehicle::forUser((int) $user['id']);
        $profile['stats_reservations'] = Reservation::statsForPassenger((int) $user['id']);
        $profile['stats_conducteur'] = in_array('CONDUCTOR', $profile['roles'], true)
            ? Trip::driverStats((int) $user['id'])
            : null;
        $profile['driver_profile'] = Database::first(
            'SELECT * FROM driver_profiles WHERE user_id = ? LIMIT 1',
            [$user['id']]
        );
        Response::ok($profile);
    }

    public function update(Request $request): void
    {
        $user = Auth::require();
        $data = Validator::validate($request->body, [
            'nom'                => 'required|string|min:2|max:100',
            'prenom'             => 'required|string|min:2|max:100',
            'telephone'          => 'nullable|phone',
            'categorie'          => 'required|in:ETUDIANT,EMPLOYE,ADMINISTRATIF,AUTRE',
            'identifiant_membre' => 'nullable|string|max:100',
        ]);
        User::update((int) $user['id'], $data);
        audit_log('PROFILE_UPDATED', 'user', (int) $user['id'], 'Mise à jour du profil par le membre.');
        Response::ok(Auth::loadUser((int) $user['id']));
    }

    public function uploadPhoto(Request $request): void
    {
        $user = Auth::require();
        $url = Upload::image($request->file('photo'), 'avatars');
        Upload::remove($user['photo'] ?? null);
        User::update((int) $user['id'], ['photo' => $url]);
        Response::ok(['photo' => $url]);
    }

    public function deletePhoto(Request $request): void
    {
        $user = Auth::require();
        Upload::remove($user['photo'] ?? null);
        User::update((int) $user['id'], ['photo' => null]);
        Response::noContent();
    }

    public function changePassword(Request $request): void
    {
        $user = Auth::require();
        $data = Validator::validate($request->body, [
            'current_password' => 'required|string',
            'password'         => 'required|string|min:8|max:72|confirmed',
        ]);
        $row = Database::first('SELECT password FROM users WHERE id = ?', [$user['id']]);
        if (!$row || !password_verify($data['current_password'], $row['password'])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'current_password' => 'Mot de passe actuel incorrect.',
            ]);
        }
        if ($data['current_password'] === $data['password']) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'password' => 'Choisissez un mot de passe différent.',
            ]);
        }
        User::updatePassword((int) $user['id'], $data['password']);
        Notification::create((int) $user['id'], 'PASSWORD_CHANGED', 'Mot de passe modifié', 'Votre mot de passe a été mis à jour.', '/membre/profil');
        audit_log('PASSWORD_CHANGED', 'user', (int) $user['id'], 'Changement de mot de passe.');
        Response::ok(['message' => 'Mot de passe mis à jour.']);
    }

    /** Submit (or resubmit) a driver verification request. */
    public function driverApplication(Request $request): void
    {
        $user = Auth::require();
        if (!$user['institution_id']) {
            throw new HttpException(403, 'NO_INSTITUTION', 'Un établissement est requis pour devenir conducteur.');
        }
        $data = Validator::validate($request->body, [
            'motivation' => 'nullable|string|max:500',
        ]);
        $existing = Database::first('SELECT * FROM driver_profiles WHERE user_id = ? LIMIT 1', [$user['id']]);
        if ($existing && $existing['statut'] === 'UNDER_REVIEW') {
            throw new HttpException(409, 'APPLICATION_PENDING', 'Votre demande est déjà en cours d\'examen.');
        }
        if ($existing && $existing['statut'] === 'VERIFIED') {
            throw new HttpException(409, 'ALREADY_DRIVER', 'Vous êtes déjà conducteur vérifié.');
        }
        if ($existing) {
            Database::execute(
                "UPDATE driver_profiles SET statut = 'UNDER_REVIEW', motif_rejet = NULL, submitted_at = NOW(), verified_at = NULL, verified_by = NULL WHERE user_id = ?",
                [$user['id']]
            );
        } else {
            Database::execute('INSERT INTO driver_profiles (user_id, statut) VALUES (?, ?)', [$user['id'], 'UNDER_REVIEW']);
        }
        Notification::toAdmins(
            (int) $user['institution_id'],
            'DRIVER_APPLICATION',
            'Nouvelle demande conducteur',
            sprintf('%s %s souhaite devenir conducteur.%s', $user['prenom'], $user['nom'],
                !empty($data['motivation']) ? ' Motivation : ' . mb_substr($data['motivation'], 0, 200) : ''),
            '/admin/conducteurs'
        );
        audit_log('DRIVER_APPLICATION', 'user', (int) $user['id'], 'Demande de statut conducteur.');
        Response::created(['message' => 'Votre demande a été transmise à votre établissement.']);
    }

    public function myReports(Request $request): void
    {
        $user = Auth::require();
        Response::ok(Report::forAuthor((int) $user['id']));
    }

    public function deleteAccount(Request $request): void
    {
        $user = Auth::require();
        $data = Validator::validate($request->body, [
            'password' => 'required|string',
            'confirmation' => 'required|in:SUPPRIMER',
        ]);
        $row = Database::first('SELECT password FROM users WHERE id = ?', [$user['id']]);
        if (!$row || !password_verify($data['password'], $row['password'])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'password' => 'Mot de passe incorrect.',
            ]);
        }
        // Protection: le seul ADMIN global ne peut pas supprimer son compte.
        if (in_array('ADMIN', $user['roles'] ?? [], true) && User::activeAdminCount() <= 1) {
            throw new HttpException(403, 'LAST_ADMIN', 'Le compte ADMIN global unique ne peut pas etre supprime.');
        }
        $activeTrips = (int) (Database::first(
            "SELECT COUNT(*) n FROM trips WHERE conducteur_id = ? AND statut IN ('SCHEDULED','IN_PROGRESS')",
            [$user['id']]
        )['n'] ?? 0);
        if ($activeTrips > 0) {
            throw new HttpException(409, 'ACTIVE_TRIPS', 'Annulez vos trajets à venir avant de supprimer votre compte.');
        }
        Auth::revokeAll((int) $user['id']);
        Upload::remove($user['photo'] ?? null);

        // Accounts with history cannot be hard-deleted because trips,
        // reservations, reviews and reports keep a RESTRICT foreign key.
        // Anonymise them instead so the activity history stays consistent.
        $related = (int) (Database::first(
            'SELECT
                (SELECT COUNT(*) FROM trips WHERE conducteur_id = ?) +
                (SELECT COUNT(*) FROM reservations WHERE passager_id = ?) +
                (SELECT COUNT(*) FROM reviews WHERE auteur_id = ? OR cible_id = ?) +
                (SELECT COUNT(*) FROM reports WHERE auteur_id = ?) AS n',
            [$user['id'], $user['id'], $user['id'], $user['id'], $user['id']]
        )['n'] ?? 0);

        if ($related > 0) {
            Database::execute(
                "UPDATE users
                 SET nom = 'Compte', prenom = 'Supprimé', email = ?, password = ?,
                     telephone = NULL, photo = NULL, identifiant_membre = NULL,
                     account_status = 'SUSPENDED', institution_id = NULL,
                     email_verified_at = NULL
                 WHERE id = ?",
                [
                    'deleted-' . $user['id'] . '@dinim3ak.local',
                    password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT),
                    $user['id'],
                ]
            );
            Database::execute('DELETE FROM driver_profiles WHERE user_id = ?', [$user['id']]);
            Database::execute('DELETE FROM user_roles WHERE user_id = ?', [$user['id']]);
        } else {
            Database::execute('DELETE FROM users WHERE id = ?', [$user['id']]);
        }
        Response::ok(['message' => 'Compte supprimé.']);
    }
}
