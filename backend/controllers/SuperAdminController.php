<?php
/**
 * Platform-wide administration (super admin only).
 */
final class SuperAdminController extends Controller
{
    private function guard(): array
    {
        return Auth::requireRole('ADMIN');
    }

    public function dashboard(Request $request): void
    {
        $this->guard();
        $stats = Institution::platformStats();
        $perInstitution = Institution::perInstitutionStats();
        $recentActions = Database::select(
            "SELECT aa.*, u.prenom AS admin_prenom, u.nom AS admin_nom, i.nom AS institution_nom
             FROM admin_actions aa JOIN users u ON u.id = aa.admin_id
             LEFT JOIN institutions i ON i.id = aa.institution_id
             ORDER BY aa.created_at DESC LIMIT 10"
        );
        $recentUsers = Database::select(
            "SELECT u.id, u.nom, u.prenom, u.email, u.account_status, u.created_at, i.nom AS institution_nom
             FROM users u LEFT JOIN institutions i ON i.id = u.institution_id
             ORDER BY u.created_at DESC LIMIT 6"
        );
        $series = [];
        for ($i = 6; $i >= 0; $i--) {
            $day = date('Y-m-d', strtotime("-$i day"));
            $series[$day] = ['date' => $day, 'label' => date('d/m', strtotime($day)), 'membres' => 0, 'trajets' => 0, 'reservations' => 0];
        }
        foreach (Database::select("SELECT DATE(created_at) d, COUNT(*) n FROM users WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(created_at)") as $row) {
            if (isset($series[$row['d']])) { $series[$row['d']]['membres'] = (int) $row['n']; }
        }
        foreach (Database::select("SELECT DATE(created_at) d, COUNT(*) n FROM trips WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(created_at)") as $row) {
            if (isset($series[$row['d']])) { $series[$row['d']]['trajets'] = (int) $row['n']; }
        }
        foreach (Database::select("SELECT DATE(date_reservation) d, COUNT(*) n FROM reservations WHERE date_reservation >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(date_reservation)") as $row) {
            if (isset($series[$row['d']])) { $series[$row['d']]['reservations'] = (int) $row['n']; }
        }
        $statusCounts = [];
        foreach (Database::select("SELECT statut, COUNT(*) n FROM trips GROUP BY statut") as $row) {
            $statusCounts[$row['statut']] = (int) $row['n'];
        }
        Response::ok([
            'stats'            => $stats,
            'per_institution'  => $perInstitution,
            'recent_actions'   => $recentActions,
            'recent_users'     => $recentUsers,
            'series'           => array_values($series),
            'trips_by_status'  => $statusCounts,
            'pending_members'  => User::pendingCount(null),
            'open_reports'     => Report::openCount(null),
            'new_messages'     => Contact::newCount(),
        ]);
    }

    public function institutions(Request $request): void
    {
        $this->guard();
        Response::ok(Institution::perInstitutionStats());
    }

    public function institution(Request $request, array $params): void
    {
        $this->guard();
        $institution = Institution::find((int) $params['id']);
        if (!$institution) {
            throw new HttpException(404, 'INSTITUTION_NOT_FOUND', 'Établissement introuvable.');
        }
        $institution['stats'] = Institution::stats((int) $institution['id']);
        $institution['admins'] = Database::select(
            "SELECT u.id, u.nom, u.prenom, u.email, u.account_status
             FROM users u
             WHERE u.institution_id = ?
               AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.nom_role='ADMIN')",
            [$institution['id']]
        );
        Response::ok($institution);
    }

    private function institutionData(Request $request): array
    {
        $data = Validator::validate($request->body, [
            'nom'           => 'required|string|min:2|max:120',
            'adresse'       => 'required|string|max:255',
            'ville'         => 'required|string|max:100',
            'description'   => 'nullable|string|max:3000',
            'email_domaine' => 'nullable|string|max:150',
            'statut'        => 'nullable|in:ACTIVE,INACTIVE',
        ]);
        if (!empty($data['email_domaine'])) {
            if (!preg_match('/^@?[a-z0-9.-]+\.[a-z]{2,}$/i', $data['email_domaine'])) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                    'email_domaine' => 'Format attendu : @etablissement.ma',
                ]);
            }
            if ($data['email_domaine'][0] !== '@') {
                $data['email_domaine'] = '@' . $data['email_domaine'];
            }
        }
        $data['statut'] = $data['statut'] ?? 'ACTIVE';
        return $data;
    }

    public function storeInstitution(Request $request): void
    {
        $this->guard();
        $data = $this->institutionData($request);
        $id = Institution::create($data);
        audit_log('INSTITUTION_CREATED', 'institution', $id, 'Création de l\'établissement ' . $data['nom'], $id);
        Response::created(Institution::find($id));
    }

    public function updateInstitution(Request $request, array $params): void
    {
        $this->guard();
        $id = (int) $params['id'];
        if (!Institution::find($id)) {
            throw new HttpException(404, 'INSTITUTION_NOT_FOUND', 'Établissement introuvable.');
        }
        $data = $this->institutionData($request);
        Institution::update($id, $data);
        audit_log('INSTITUTION_UPDATED', 'institution', $id, 'Mise à jour de l\'établissement.', $id);
        Response::ok(Institution::find($id));
    }

    public function toggleInstitution(Request $request, array $params): void
    {
        $this->guard();
        $status = Institution::toggle((int) $params['id']);
        audit_log('INSTITUTION_' . $status, 'institution', (int) $params['id'], 'Statut changé en ' . $status);
        Response::ok(['statut' => $status]);
    }

    public function admins(Request $request): void
    {
        $this->guard();
        $rows = User::adminAccounts();
        if ($request->input('institution_id')) {
            $rows = array_values(array_filter($rows, fn ($r) => (int) $r['institution_id'] === (int) $request->input('institution_id')));
        }
        if ($search = trim((string) $request->input('search', ''))) {
            $rows = array_values(array_filter($rows, function ($r) use ($search) {
                return stripos($r['nom'], $search) !== false || stripos($r['prenom'], $search) !== false || stripos($r['email'], $search) !== false;
            }));
        }
        Response::ok($rows);
    }

    public function storeAdmin(Request $request): void
    {
        $this->guard();
        throw new HttpException(403, 'SINGLE_ADMIN_ONLY', 'Un seul compte ADMIN global est autorise.');
        $data = Validator::validate($request->body, [
            'nom'            => 'required|string|min:2|max:100',
            'prenom'         => 'required|string|min:2|max:100',
            'email'          => 'required|email|max:180',
            'password'       => 'required|string|min:8|max:72|confirmed',
            'telephone'      => 'nullable|phone',
            'institution_id' => 'required|int',
        ]);
        if (User::emailExists($data['email'])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'email' => 'Cette adresse e-mail est déjà utilisée.',
            ]);
        }
        $institution = Institution::find((int) $data['institution_id']);
        if (!$institution) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'institution_id' => 'Établissement invalide.',
            ]);
        }
        $id = User::create([
            'nom'            => $data['nom'],
            'prenom'         => $data['prenom'],
            'email'          => $data['email'],
            'password'       => $data['password'],
            'telephone'      => $data['telephone'] ?? null,
            'categorie'      => 'ADMINISTRATIF',
            'account_status' => 'ACTIVE',
            'institution_id' => (int) $institution['id'],
            'email_verified_at' => date('Y-m-d H:i:s'),
        ]);
        User::addRole($id, 'MEMBER');
        User::addRole($id, 'ADMIN');
        Notification::create($id, 'ACCOUNT_CREATED', 'Bienvenue sur DINI M3AK', 'Un compte administrateur a été créé pour vous par le super administrateur.', '/admin');
        audit_log('ADMIN_CREATED', 'user', $id, 'Compte administrateur créé pour ' . $institution['nom'], (int) $institution['id']);
        $created = User::find($id);
        unset($created['password']);
        $created['roles'] = User::roles($id);
        Response::created($created);
    }

    public function setAdminStatus(Request $request, array $params): void
    {
        $admin = $this->guard();
        throw new HttpException(403, 'SINGLE_ADMIN_ONLY', 'Le compte ADMIN global unique ne peut pas etre modifie ici.');
        $id = (int) $params['id'];
        $target = User::find($id);
        if (!$target) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
        }
        if ($id === (int) $admin['id']) {
            throw new HttpException(422, 'SELF_ACTION', 'Vous ne pouvez pas modifier votre propre compte.');
        }
        $roles = User::roles($id);
        if (!in_array('ADMIN', $roles, true)) {
            throw new HttpException(422, 'NOT_ADMIN', 'Ce compte n\'est pas administrateur.');
        }
        $data = Validator::validate($request->body, [
            'statut' => 'required|in:ACTIVE,SUSPENDED',
            'motif'  => 'nullable|string|max:500',
        ]);
        Database::execute('UPDATE users SET account_status = ? WHERE id = ?', [$data['statut'], $id]);
        if ($data['statut'] === 'SUSPENDED') {
            Auth::revokeAll($id);
        }
        Notification::create(
            $id,
            'ACCOUNT_STATUS',
            'Statut de votre compte administrateur',
            sprintf('Votre compte administrateur est désormais %s.%s',
                $data['statut'] === 'ACTIVE' ? 'actif' : 'suspendu',
                !empty($data['motif']) ? ' Motif : ' . $data['motif'] : ''),
            '/admin'
        );
        audit_log('ADMIN_' . $data['statut'], 'user', $id, $data['motif'] ?? null);
        Response::ok(['statut' => $data['statut']]);
    }

    public function settings(Request $request): void
    {
        $this->guard();
        Response::ok(Setting::all());
    }

    public function updateSettings(Request $request): void
    {
        $this->guard();
        $data = Validator::validate($request->body, [
            'platform_name'       => 'required|string|min:2|max:80',
            'contact_email'       => 'required|email|max:180',
            'support_phone'       => 'nullable|string|max:30',
            'default_locale'      => 'required|in:fr,ar',
            'maintenance_mode'    => 'required|in:0,1',
            'allow_registration'  => 'required|in:0,1',
            'max_vehicle_photo_mb'=> 'required|int|min:1|max:10',
        ]);
        Setting::setMany($data);
        audit_log('SETTINGS_UPDATED', 'settings', null, 'Paramètres de la plateforme mis à jour.');
        Response::ok(Setting::all());
    }

    public function contacts(Request $request): void
    {
        $this->guard();
        $page = $request->page();
        $perPage = $request->perPage(20, 100);
        $result = Contact::paginate([
            'statut' => $request->input('statut', 'ALL'),
            'q'      => trim((string) $request->input('q', '')),
        ], $page, $perPage);
        $this->paginated($result, $page, $perPage, ['new_count' => Contact::newCount()]);
    }

    public function updateContact(Request $request, array $params): void
    {
        $this->guard();
        $data = Validator::validate($request->body, ['statut' => 'required|in:NEW,READ,ARCHIVED']);
        if (!Database::first('SELECT id FROM contact_messages WHERE id = ?', [$params['id']])) {
            throw new HttpException(404, 'MESSAGE_NOT_FOUND', 'Message introuvable.');
        }
        Contact::updateStatus((int) $params['id'], $data['statut']);
        Response::ok(['statut' => $data['statut']]);
    }
}
