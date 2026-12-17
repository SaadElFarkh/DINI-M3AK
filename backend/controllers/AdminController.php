<?php
/**
 * Establishment administration. Super admins may reuse every endpoint
 * with a global scope (institution filter optional).
 */
final class AdminController extends Controller
{
    private function guard(): array
    {
        // Un seul ADMIN global gere toute la plateforme.
        return Auth::requireRole('ADMIN');
    }

    private function scope(Request $request): ?int
    {
        // L'ADMIN peut voir tous les etablissements, ou filtrer un seul etablissement.
        $requested = $request->input('institution_id');
        if ($requested === null || $requested === '') {
            return null;
        }
        return (int) $requested;
    }

    private function assertInstitution(?int $institutionId): void
    {
        // L'ADMIN global a acces a tous les etablissements.
        // On garde la methode pour la clarte du code.
        if ($institutionId === null) {
            return;
        }
        // Pas de restriction par etablissement pour l'ADMIN global.
        return;
    }
    public function dashboard(Request $request): void
    {
        $this->guard();
        $scope = $this->scope($request);
        $stats = $scope !== null ? Institution::stats($scope) : Institution::platformStats();
        $institution = $scope !== null ? Institution::find($scope) : null;
        $recentUsers = User::paginate($scope, [], 1, 5);
        $recentTrips = Trip::adminPaginate($scope, [], 1, 5);
        $openReports = Report::adminPaginate($scope, ['statut' => 'OPEN'], 1, 5);
        $reportStats = Report::stats($scope);
        $reviewStats = Review::adminStats($scope);

        // 7-day series
        $series = [];
        for ($i = 6; $i >= 0; $i--) {
            $day = date('Y-m-d', strtotime("-$i day"));
            $series[] = ['date' => $day, 'label' => date('d/m', strtotime($day)), 'reservations' => 0, 'membres' => 0, 'trajets' => 0];
        }
        $index = array_column($series, null, 'date');
        $whereScope = $scope !== null ? ' AND t.institution_id = ' . (int) $scope : '';
        foreach (Database::select(
            "SELECT DATE(r.date_reservation) d, COUNT(*) n FROM reservations r JOIN trips t ON t.id = r.trip_id
             WHERE r.date_reservation >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) $whereScope GROUP BY DATE(r.date_reservation)"
        ) as $row) {
            if (isset($index[$row['d']])) { $index[$row['d']]['reservations'] = (int) $row['n']; }
        }
        foreach (Database::select(
            "SELECT DATE(created_at) d, COUNT(*) n FROM users
             WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) " . ($scope !== null ? 'AND institution_id = ' . (int) $scope : '') . ' GROUP BY DATE(created_at)'
        ) as $row) {
            if (isset($index[$row['d']])) { $index[$row['d']]['membres'] = (int) $row['n']; }
        }
        foreach (Database::select(
            "SELECT DATE(created_at) d, COUNT(*) n FROM trips t
             WHERE t.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) $whereScope GROUP BY DATE(t.created_at)"
        ) as $row) {
            if (isset($index[$row['d']])) { $index[$row['d']]['trajets'] = (int) $row['n']; }
        }
        $series = array_values($index);

        $tripsByStatus = [];
        foreach (Database::select(
            "SELECT statut, COUNT(*) n FROM trips t WHERE 1=1 $whereScope GROUP BY statut"
        ) as $row) {
            $tripsByStatus[$row['statut']] = (int) $row['n'];
        }
        $topRoutes = Database::select(
            "SELECT t.depart, t.destination, COUNT(*) n FROM trips t WHERE 1=1 $whereScope
             GROUP BY t.depart, t.destination ORDER BY n DESC LIMIT 5"
        );
        $recentActions = $this->auditRows($scope, 8);

        Response::ok([
            'scope'          => $scope === null ? 'global' : 'institution',
            'institution'    => $institution,
            'stats'          => $stats,
            'report_stats'   => $reportStats,
            'review_stats'   => $reviewStats,
            'pending_members'=> User::pendingCount($scope),
            'pending_requests' => (int) (Database::first(
                "SELECT COUNT(*) n FROM reservations r JOIN trips t ON t.id = r.trip_id WHERE r.statut='PENDING' $whereScope"
            )['n'] ?? 0),
            'series'         => $series,
            'trips_by_status'=> $tripsByStatus,
            'top_routes'     => $topRoutes,
            'recent_users'   => $recentUsers['data'],
            'recent_trips'   => $recentTrips['data'],
            'open_reports'   => $openReports['data'],
            'recent_actions' => $recentActions,
            'new_messages'   => Contact::newCount(),
        ]);
    }

    public function users(Request $request): void
    {
        $this->guard();
        $page = $request->page();
        $perPage = $request->perPage(15, 100);
        $filters = [
            'search'    => trim((string) $request->input('search', '')),
            'statut'    => $request->input('statut'),
            'categorie' => $request->input('categorie'),
            'role'      => $request->input('role'),
        ];
        $result = User::paginate($this->scope($request), $filters, $page, $perPage);
        $this->paginated($result, $page, $perPage);
    }

    public function user(Request $request, array $params): void
    {
        $this->guard();
        $id = (int) $params['id'];
        $user = Database::first(
            'SELECT u.*, i.nom AS institution_nom FROM users u LEFT JOIN institutions i ON i.id = u.institution_id WHERE u.id = ?',
            [$id]
        );
        if (!$user) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
        }
        $this->assertInstitution($user['institution_id'] !== null ? (int) $user['institution_id'] : null);
        unset($user['password']);
        $user['roles'] = User::roles($id);
        $user['driver_profile'] = Database::first('SELECT * FROM driver_profiles WHERE user_id = ?', [$id]);
        $user['vehicles'] = Vehicle::forUser($id);
        $user['reservations'] = Reservation::forPassenger($id, [], 1, 5)['data'];
        $user['trips'] = Trip::forDriver($id, [], 1, 5)['data'];
        $user['reports_against'] = Database::select('SELECT * FROM reports WHERE cible_id = ? ORDER BY created_at DESC LIMIT 5', [$id]);
        Response::ok($user);
    }

    public function setUserStatus(Request $request, array $params): void
    {
        $admin = $this->guard();
        $id = (int) $params['id'];
        $target = User::find($id);
        if (!$target) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
        }
        $this->assertInstitution($target['institution_id'] !== null ? (int) $target['institution_id'] : null);
        if ($id === (int) $admin['id']) {
            throw new HttpException(422, 'SELF_ACTION', 'Vous ne pouvez pas modifier votre propre compte.');
        }
        if (in_array('SUPER_ADMIN', User::roles($id), true)) {
            throw new HttpException(403, 'FORBIDDEN', 'Un super administrateur ne peut pas être modifié ici.');
        }
        $data = Validator::validate($request->body, [
            'statut' => 'required|in:ACTIVE,SUSPENDED,REJECTED,PENDING',
            'motif'  => 'nullable|string|max:500',
        ]);
        $status = $data['statut'];
        Database::execute('UPDATE users SET account_status = ? WHERE id = ?', [$status, $id]);
        if ($status === 'ACTIVE') {
            User::addRole($id, 'MEMBER');
            Database::execute('UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?', [$id]);
        } else {
            Auth::revokeAll($id);
        }
        $labels = ['ACTIVE' => 'activé', 'SUSPENDED' => 'suspendu', 'REJECTED' => 'refusé', 'PENDING' => 'remis en attente'];
        Notification::create(
            $id,
            'ACCOUNT_STATUS',
            'Statut de votre compte',
            sprintf('Votre compte a été %s.%s', $labels[$status], !empty($data['motif']) ? ' Motif : ' . $data['motif'] : ''),
            '/membre/profil'
        );
        audit_log('MEMBER_' . $status, 'user', $id, $data['motif'] ?? null);
        Response::ok(['statut' => $status]);
    }

    public function setUserRole(Request $request, array $params): void
    {
        $admin = $this->guard();
        $id = (int) $params['id'];
        $target = User::find($id);
        if (!$target) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
        }
        $this->assertInstitution($target['institution_id'] !== null ? (int) $target['institution_id'] : null);
        if ($id === (int) $admin['id']) {
            throw new HttpException(422, 'SELF_ACTION', 'Action impossible sur votre propre compte.');
        }
        $data = Validator::validate($request->body, [
            'role'   => 'required|in:DRIVER',
            'action' => 'required|in:add,remove',
        ]);
        if ($data['action'] === 'add') {
            User::addRole($id, 'CONDUCTOR');
            Database::execute(
                "INSERT INTO driver_profiles (user_id, statut, verified_at, verified_by) VALUES (?, 'VERIFIED', NOW(), ?)
                 ON DUPLICATE KEY UPDATE statut = 'VERIFIED', verified_at = NOW(), verified_by = VALUES(verified_by), motif_rejet = NULL",
                [$id, $admin['id']]
            );
            Notification::create($id, 'DRIVER_VERIFIED', 'Profil conducteur vérifié', 'Votre profil conducteur a été vérifié par votre établissement.', '/conducteur');
            audit_log('DRIVER_VERIFIED', 'user', $id, 'Vérification manuelle.');
        } else {
            User::removeRole($id, 'CONDUCTOR');
            Database::execute("UPDATE driver_profiles SET statut = 'REJECTED', motif_rejet = 'Statut conducteur retiré par l\\'administration.' WHERE user_id = ?", [$id]);
            Notification::create($id, 'DRIVER_REVOKED', 'Statut conducteur retiré', 'Votre statut de conducteur a été retiré par votre établissement.', '/membre');
            audit_log('DRIVER_REVOKED', 'user', $id, 'Retrait du statut conducteur.');
        }
        Response::ok(['roles' => User::roles($id)]);
    }

    public function drivers(Request $request): void
    {
        $this->guard();
        $scope = $this->scope($request);
        if ($scope === null) {
            $rows = Database::select(
                "SELECT u.id, u.nom, u.prenom, u.email, u.telephone, u.photo, u.account_status, u.created_at, u.institution_id,
                        i.nom AS institution_nom,
                        dp.statut AS driver_status, dp.submitted_at, dp.verified_at, dp.motif_rejet,
                        (SELECT COUNT(*) FROM vehicles v WHERE v.user_id = u.id AND v.actif = 1) AS vehicles_count,
                        (SELECT COUNT(*) FROM trips t WHERE t.conducteur_id = u.id) AS trips_count,
                        (SELECT ROUND(AVG(rv.note),1) FROM reviews rv WHERE rv.cible_id = u.id AND rv.statut='VISIBLE') AS note_moyenne
                 FROM driver_profiles dp
                 JOIN users u ON u.id = dp.user_id
                 LEFT JOIN institutions i ON i.id = u.institution_id
                 ORDER BY FIELD(dp.statut,'UNDER_REVIEW','VERIFIED','REJECTED'), dp.submitted_at DESC"
            );
        } else {
            $rows = User::driverList($scope);
        }
        Response::ok($rows);
    }

    public function verifyDriver(Request $request, array $params): void
    {
        $admin = $this->guard();
        $id = (int) $params['id'];
        $user = User::find($id);
        if (!$user) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
        }
        $this->assertInstitution($user['institution_id'] !== null ? (int) $user['institution_id'] : null);
        Database::execute(
            "INSERT INTO driver_profiles (user_id, statut, verified_at, verified_by) VALUES (?, 'VERIFIED', NOW(), ?)
             ON DUPLICATE KEY UPDATE statut = 'VERIFIED', verified_at = NOW(), verified_by = VALUES(verified_by), motif_rejet = NULL",
            [$id, $admin['id']]
        );
        User::addRole($id, 'CONDUCTOR');
        Notification::create(
            $id,
            'DRIVER_VERIFIED',
            'Profil conducteur vérifié',
            'Félicitations, votre profil conducteur est vérifié. Vous pouvez publier des trajets.',
            '/conducteur'
        );
        audit_log('DRIVER_VERIFIED', 'user', $id, 'Demande conducteur validée.');
        Response::ok(['statut' => 'VERIFIED']);
    }

    public function rejectDriver(Request $request, array $params): void
    {
        $admin = $this->guard();
        $id = (int) $params['id'];
        $user = User::find($id);
        if (!$user) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
        }
        $this->assertInstitution($user['institution_id'] !== null ? (int) $user['institution_id'] : null);
        $data = Validator::validate($request->body, ['motif' => 'required|string|min:5|max:500']);
        Database::execute(
            "INSERT INTO driver_profiles (user_id, statut, motif_rejet, verified_by) VALUES (?, 'REJECTED', ?, ?)
             ON DUPLICATE KEY UPDATE statut = 'REJECTED', motif_rejet = VALUES(motif_rejet), verified_by = VALUES(verified_by), verified_at = NULL",
            [$id, $data['motif'], $admin['id']]
        );
        User::removeRole($id, 'CONDUCTOR');
        Notification::create(
            $id,
            'DRIVER_REJECTED',
            'Demande conducteur refusée',
            'Votre demande conducteur a été refusée. Motif : ' . $data['motif'],
            '/membre/profil'
        );
        audit_log('DRIVER_REJECTED', 'user', $id, 'Motif : ' . $data['motif']);
        Response::ok(['statut' => 'REJECTED']);
    }

    public function vehicles(Request $request): void
    {
        $this->guard();
        $scope = $this->scope($request);
        if ($scope === null) {
            $rows = Database::select(
                "SELECT v.*, u.prenom, u.nom, u.email, u.institution_id, i.nom AS institution_nom, u.photo AS owner_photo
                 FROM vehicles v JOIN users u ON u.id = v.user_id
                 LEFT JOIN institutions i ON i.id = u.institution_id
                 ORDER BY FIELD(v.statut_verification,'PENDING','REJECTED','VERIFIED'), v.created_at DESC"
            );
        } else {
            $rows = Vehicle::adminList($scope, [
                'search' => trim((string) $request->input('search', '')),
                'statut' => $request->input('statut'),
            ]);
        }
        Response::ok($rows);
    }

    public function verifyVehicle(Request $request, array $params): void
    {
        $this->guard();
        $id = (int) $params['id'];
        $vehicle = Vehicle::find($id);
        if (!$vehicle) {
            throw new HttpException(404, 'VEHICLE_NOT_FOUND', 'Véhicule introuvable.');
        }
        $this->assertInstitution((int) $vehicle['institution_id']);
        $data = Validator::validate($request->body, [
            'statut' => 'required|in:VERIFIED,REJECTED',
            'motif'  => 'nullable|string|max:500',
        ]);
        if ($data['statut'] === 'REJECTED' && empty($data['motif'])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'motif' => 'Un motif est requis pour refuser un véhicule.',
            ]);
        }
        Vehicle::verify($id, $data['statut'], $data['motif'] ?? null);
        Notification::create(
            (int) $vehicle['user_id'],
            'VEHICLE_' . $data['statut'],
            $data['statut'] === 'VERIFIED' ? 'Véhicule vérifié' : 'Véhicule refusé',
            sprintf('Votre véhicule %s %s (%s) a été %s.%s',
                $vehicle['marque'], $vehicle['modele'], $vehicle['matricule'],
                $data['statut'] === 'VERIFIED' ? 'vérifié' : 'refusé',
                !empty($data['motif']) ? ' Motif : ' . $data['motif'] : ''),
            '/conducteur/vehicules'
        );
        audit_log('VEHICLE_' . $data['statut'], 'vehicle', $id, $data['motif'] ?? null);
        Response::ok(Vehicle::find($id));
    }

    public function trips(Request $request): void
    {
        $this->guard();
        $page = $request->page();
        $perPage = $request->perPage(15, 100);
        $result = Trip::adminPaginate($this->scope($request), [
            'statut' => $request->input('statut', 'ALL'),
            'q'      => trim((string) $request->input('q', '')),
        ], $page, $perPage);
        $this->paginated($result, $page, $perPage);
    }

    public function cancelTrip(Request $request, array $params): void
    {
        $admin = $this->guard();
        $trip = Trip::find((int) $params['id']);
        if (!$trip) {
            throw new HttpException(404, 'TRIP_NOT_FOUND', 'Trajet introuvable.');
        }
        $this->assertInstitution((int) $trip['institution_id']);
        if (!in_array($trip['statut'], ['SCHEDULED', 'IN_PROGRESS'], true)) {
            throw new HttpException(409, 'INVALID_STATUS', 'Ce trajet ne peut plus être annulé.');
        }
        $data = Validator::validate($request->body, ['raison' => 'required|string|min:5|max:500']);
        Reservation::cancelTrip((int) $trip['id'], (int) $admin['id'], $data['raison']);
        Trip::setStatus((int) $trip['id'], 'CANCELLED', (int) $admin['id'], $data['raison']);
        foreach (Reservation::forTrip((int) $trip['id']) as $reservation) {
            Notification::create(
                (int) $reservation['passager_id'],
                'TRIP_CANCELLED',
                'Trajet annulé par l\'administration',
                sprintf('Le trajet %s → %s du %s a été annulé. Motif : %s',
                    $trip['depart'], $trip['destination'], $trip['date_depart'], $data['raison']),
                '/membre/reservations'
            );
        }
        Notification::create(
            (int) $trip['conducteur_id'],
            'TRIP_CANCELLED',
            'Votre trajet a été annulé',
            sprintf('Votre trajet %s → %s a été annulé par l\'administration. Motif : %s',
                $trip['depart'], $trip['destination'], $data['raison']),
            '/conducteur/trajets'
        );
        audit_log('TRIP_CANCELLED_ADMIN', 'trip', (int) $trip['id'], 'Motif : ' . $data['raison']);
        Response::ok(Trip::find((int) $trip['id']));
    }

    public function reservations(Request $request): void
    {
        $this->guard();
        $page = $request->page();
        $perPage = $request->perPage(15, 100);
        $result = Reservation::adminPaginate($this->scope($request), [
            'statut' => $request->input('statut', 'ALL'),
            'q'      => trim((string) $request->input('q', '')),
        ], $page, $perPage);
        $this->paginated($result, $page, $perPage);
    }

    public function reports(Request $request): void
    {
        $this->guard();
        $page = $request->page();
        $perPage = $request->perPage(15, 100);
        $result = Report::adminPaginate($this->scope($request), [
            'statut' => $request->input('statut', 'ALL'),
            'type'   => $request->input('type'),
            'q'      => trim((string) $request->input('q', '')),
        ], $page, $perPage);
        $this->paginated($result, $page, $perPage, ['stats' => Report::stats($this->scope($request))]);
    }

    public function updateReport(Request $request, array $params): void
    {
        $admin = $this->guard();
        $report = Report::find((int) $params['id']);
        if (!$report) {
            throw new HttpException(404, 'REPORT_NOT_FOUND', 'Signalement introuvable.');
        }
        $this->assertInstitution((int) $report['institution_id']);
        $data = Validator::validate($request->body, [
            'statut'   => 'required|in:OPEN,UNDER_REVIEW,RESOLVED,REJECTED',
            'decision' => 'nullable|string|max:3000',
        ]);
        if (in_array($data['statut'], ['RESOLVED', 'REJECTED'], true) && empty($data['decision'])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'decision' => 'Une décision est requise pour clôturer le signalement.',
            ]);
        }
        Report::updateStatus((int) $report['id'], $data['statut'], $data['decision'] ?? null, (int) $admin['id']);
        $labels = ['OPEN' => 'ouvert', 'UNDER_REVIEW' => 'en cours d\'examen', 'RESOLVED' => 'résolu', 'REJECTED' => 'rejeté'];
        Notification::create(
            (int) $report['auteur_id'],
            'REPORT_UPDATE',
            'Mise à jour de votre signalement',
            sprintf('Votre signalement est désormais %s.%s', $labels[$data['statut']], !empty($data['decision']) ? ' Décision : ' . $data['decision'] : ''),
            '/membre/signalements'
        );
        if ($report['cible_id']) {
            Notification::create(
                (int) $report['cible_id'],
                'REPORT_UPDATE',
                'Signalement vous concernant',
                sprintf('Le signalement vous concernant est désormais %s.%s', $labels[$data['statut']], !empty($data['decision']) ? ' Décision : ' . $data['decision'] : ''),
                '/membre/reservations'
            );
        }
        audit_log('REPORT_' . $data['statut'], 'report', (int) $report['id'], $data['decision'] ?? null);
        Response::ok(Report::find((int) $report['id']));
    }

    public function reviews(Request $request): void
    {
        $this->guard();
        $page = $request->page();
        $perPage = $request->perPage(15, 100);
        $result = Review::adminPaginate($this->scope($request), [
            'statut' => $request->input('statut'),
            'note'   => $request->input('note'),
            'q'      => trim((string) $request->input('q', '')),
        ], $page, $perPage);
        $this->paginated($result, $page, $perPage, ['stats' => Review::adminStats($this->scope($request))]);
    }

    public function moderateReview(Request $request, array $params): void
    {
        $admin = $this->guard();
        $row = Database::first(
            "SELECT rv.*, t.institution_id FROM reviews rv
             JOIN reservations r ON r.id = rv.reservation_id JOIN trips t ON t.id = r.trip_id
             WHERE rv.id = ?",
            [$params['id']]
        );
        if (!$row) {
            throw new HttpException(404, 'REVIEW_NOT_FOUND', 'Avis introuvable.');
        }
        $this->assertInstitution((int) $row['institution_id']);
        $data = Validator::validate($request->body, ['statut' => 'required|in:VISIBLE,HIDDEN']);
        Review::moderate((int) $row['id'], $data['statut'], (int) $admin['id']);
        Notification::create(
            (int) $row['auteur_id'],
            'REVIEW_MODERATED',
            'Avis modéré',
            $data['statut'] === 'HIDDEN' ? 'Votre avis a été masqué par votre établissement.' : 'Votre avis a été republié.',
            '/membre/profil'
        );
        audit_log('REVIEW_' . $data['statut'], 'review', (int) $row['id'], null);
        Response::ok(['statut' => $data['statut']]);
    }

    public function audit(Request $request): void
    {
        $this->guard();
        $scope = $this->scope($request);
        $page = $request->page();
        $perPage = $request->perPage(20, 100);
        $total = 0;
        $rows = $this->auditRows($scope, $perPage, ($page - 1) * $perPage, $request->input('action'), $total);
        Response::ok($rows, Response::pagination($page, $perPage, $total));
    }

    private function auditRows(?int $scope, int $limit = 20, int $offset = 0, ?string $action = null, int &$total = 0): array
    {
        $where = [];
        $params = [];
        if ($scope !== null) {
            $where[] = 'aa.institution_id = ?';
            $params[] = $scope;
        }
        if ($action) {
            $where[] = 'aa.action LIKE ?';
            $params[] = '%' . $action . '%';
        }
        $wsql = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $total = (int) (Database::first("SELECT COUNT(*) n FROM admin_actions aa $wsql", $params)['n'] ?? 0);
        return Database::select(
            "SELECT aa.*, u.prenom AS admin_prenom, u.nom AS admin_nom, i.nom AS institution_nom
             FROM admin_actions aa
             JOIN users u ON u.id = aa.admin_id
             LEFT JOIN institutions i ON i.id = aa.institution_id
             $wsql ORDER BY aa.created_at DESC LIMIT $limit OFFSET $offset",
            $params
        );
    }

    public function institution(Request $request): void
    {
        $this->guard();
        $scope = Auth::isAdmin()
            ? ($request->input('institution_id') !== null ? (int) $request->input('institution_id') : null)
            : (int) Auth::institutionId();
        if ($scope === null) {
            throw new HttpException(400, 'INSTITUTION_REQUIRED', 'Précisez un établissement.');
        }
        $institution = Institution::find($scope);
        if (!$institution) {
            throw new HttpException(404, 'INSTITUTION_NOT_FOUND', 'Établissement introuvable.');
        }
        $institution['stats'] = Institution::stats($scope);
        Response::ok($institution);
    }

    public function updateInstitution(Request $request): void
    {
        $this->guard();
        $scope = Auth::isAdmin()
            ? ($request->input('institution_id') !== null ? (int) $request->input('institution_id') : null)
            : (int) Auth::institutionId();
        if ($scope === null) {
            throw new HttpException(400, 'INSTITUTION_REQUIRED', 'Précisez un établissement.');
        }
        $institution = Institution::find($scope);
        if (!$institution) {
            throw new HttpException(404, 'INSTITUTION_NOT_FOUND', 'Établissement introuvable.');
        }
        $rules = [
            'nom'         => 'required|string|min:2|max:120',
            'adresse'     => 'required|string|max:255',
            'ville'       => 'required|string|max:100',
            'description' => 'nullable|string|max:3000',
            'email_domaine' => 'nullable|string|max:150',
        ];
        if (Auth::isAdmin()) {
            $rules['statut'] = 'required|in:ACTIVE,INACTIVE';
        }
        $data = Validator::validate($request->body, $rules);
        if (!empty($data['email_domaine']) && !preg_match('/^@?[a-z0-9.-]+\.[a-z]{2,}$/i', $data['email_domaine'])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'email_domaine' => 'Format attendu : @etablissement.ma',
            ]);
        }
        if (!empty($data['email_domaine']) && $data['email_domaine'][0] !== '@') {
            $data['email_domaine'] = '@' . $data['email_domaine'];
        }
        $data['statut'] = Auth::isAdmin() ? $data['statut'] : $institution['statut'];
        $data['logo'] = null;
        Institution::update($scope, $data);
        audit_log('INSTITUTION_UPDATED', 'institution', $scope, 'Mise à jour des informations de l\'établissement.');
        Response::ok(Institution::find($scope));
    }

    public function broadcast(Request $request): void
    {
        $this->guard();
        $institutionId = Auth::isAdmin()
            ? ($request->input('institution_id') !== null ? (int) $request->input('institution_id') : null)
            : (int) Auth::institutionId();
        if ($institutionId === null) {
            throw new HttpException(400, 'INSTITUTION_REQUIRED', 'Précisez un établissement.');
        }
        $data = Validator::validate($request->body, [
            'titre'    => 'required|string|min:3|max:150',
            'message'  => 'required|string|min:5|max:500',
            'audience' => 'required|in:MEMBERS,DRIVERS,ALL',
        ]);
        $roles = $data['audience'] === 'DRIVERS' ? ['CONDUCTOR'] : [];
        $where = ["institution_id = ?", "account_status = 'ACTIVE'"];
        $params = [$institutionId];
        if ($roles) {
            $where[] = 'EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = users.id AND r.nom_role = ?)';
            $params[] = $roles[0];
        }
        $recipients = Database::select('SELECT id FROM users WHERE ' . implode(' AND ', $where), $params);
        foreach ($recipients as $recipient) {
            Notification::create((int) $recipient['id'], 'ANNOUNCEMENT', $data['titre'], $data['message'], '/membre/notifications');
        }
        audit_log('ANNOUNCEMENT_SENT', 'institution', $institutionId, 'Audience : ' . $data['audience']);
        Response::ok(['sent' => count($recipients)]);
    }
}
