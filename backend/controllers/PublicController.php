<?php
final class PublicController extends Controller
{
    public function stats(Request $request): void
    {
        $row = Database::first(
            "SELECT
               (SELECT COUNT(*) FROM institutions WHERE statut = 'ACTIVE') AS etablissements,
               (SELECT COUNT(*) FROM users WHERE account_status = 'ACTIVE' AND institution_id IS NOT NULL) AS membres,
               (SELECT COUNT(*) FROM trips WHERE statut = 'COMPLETED') AS trajets_termines,
               (SELECT COUNT(*) FROM trips WHERE statut = 'SCHEDULED' AND date_depart >= CURDATE()) AS trajets_a_venir,
               (SELECT COALESCE(SUM(nombre_places_proposees), 0) FROM trips WHERE statut = 'COMPLETED') AS places_partagees
             FROM DUAL"
        );
        $stats = array_map('intval', $row ?? []);
        $stats['co2_evite_kg'] = (int) round($stats['places_partagees'] * 12.5);
        Response::ok($stats);
    }

    public function institutions(Request $request): void
    {
        $rows = Database::select(
            "SELECT i.id, i.nom, i.ville, i.description, i.logo, i.email_domaine, i.statut,
                    (SELECT COUNT(*) FROM users u WHERE u.institution_id = i.id AND u.account_status = 'ACTIVE') AS membres,
                    (SELECT COUNT(*) FROM trips t WHERE t.institution_id = i.id AND t.statut = 'SCHEDULED' AND t.date_depart >= CURDATE()) AS trajets_a_venir
             FROM institutions i
             WHERE i.statut = 'ACTIVE'
             ORDER BY i.nom"
        );
        Response::ok($rows);
    }

    public function trips(Request $request): void
    {
        $filters = [
            'q'                   => trim((string) $request->input('q', '')),
            'depart'              => trim((string) $request->input('depart', '')),
            'destination'         => trim((string) $request->input('destination', '')),
            'date'                => $request->input('date'),
            'institution_id'      => $request->input('institution_id'),
            'max_price'           => $request->input('max_price'),
            'free'                => $request->input('free'),
            'places'              => max(1, (int) $request->input('places', 1)),
            'available'           => $request->input('available'),
            'statut'              => 'SCHEDULED',
            'include_past'        => '0',
        ];
        $page = $request->page();
        $perPage = $request->perPage(9, 30);
        $result = Trip::search($filters, $page, $perPage);
        foreach ($result['data'] as &$trip) {
            unset($trip['conducteur_telephone'], $trip['matricule']);
        }
        unset($trip);
        $this->paginated($result, $page, $perPage, ['filters' => array_filter($filters)]);
    }

    public function trip(Request $request, array $params): void
    {
        $trip = Trip::find((int) $params['id']);
        if (!$trip) {
            throw new HttpException(404, 'TRIP_NOT_FOUND', 'Trajet introuvable.');
        }
        // Contact details and plate number are private until a reservation is accepted.
        $viewer = Auth::user();
        $allowed = false;
        if ($viewer) {
            $allowed = (int) $trip['conducteur_id'] === (int) $viewer['id']
                || in_array('ADMIN', $viewer['roles'], true);

            if (!$allowed) {
                $accepted = Database::first(
                    "SELECT id FROM reservations WHERE trip_id = ? AND passager_id = ?
                     AND statut IN ('ACCEPTED','COMPLETED') LIMIT 1",
                    [$trip['id'], $viewer['id']]
                );
                $allowed = (bool) $accepted;
            }
        }
        if (!$allowed) {
            unset($trip['conducteur_telephone'], $trip['matricule']);
        }
        Response::ok($trip);
    }

    public function routes(Request $request): void
    {
        Response::ok(Trip::popularRoutes((int) $request->input('limit', 4)));
    }

    public function driver(Request $request, array $params): void
    {
        $id = (int) $params['id'];
        $driver = Database::first(
            "SELECT u.id, u.prenom, u.nom, u.photo, u.created_at,
                    i.nom AS institution_nom, i.ville AS institution_ville,
                    dp.statut AS driver_status, dp.verified_at,
                    (SELECT COUNT(*) FROM trips t WHERE t.conducteur_id = u.id AND t.statut = 'COMPLETED') AS trajets_termines,
                    (SELECT COUNT(*) FROM trips t WHERE t.conducteur_id = u.id AND t.statut = 'SCHEDULED' AND t.date_depart >= CURDATE()) AS trajets_a_venir,
                    (SELECT ROUND(AVG(rv.note), 1) FROM reviews rv WHERE rv.cible_id = u.id AND rv.statut = 'VISIBLE') AS note_moyenne,
                    (SELECT COUNT(*) FROM reviews rv WHERE rv.cible_id = u.id AND rv.statut = 'VISIBLE') AS avis_count
             FROM users u
             LEFT JOIN institutions i ON i.id = u.institution_id
             JOIN driver_profiles dp ON dp.user_id = u.id
             WHERE u.id = ? AND u.account_status = 'ACTIVE' LIMIT 1",
            [$id]
        );
        if (!$driver) {
            throw new HttpException(404, 'DRIVER_NOT_FOUND', 'Conducteur introuvable.');
        }
        $reviews = Review::forUser($id, 1, 10);
        Response::ok([
            'driver'  => $driver,
            'reviews' => $reviews['data'],
            'rating'  => Review::summary($id),
        ]);
    }

    public function contact(Request $request): void
    {
        $data = Validator::validate($request->body, [
            'nom'     => 'required|string|min:2|max:150',
            'email'   => 'required|email|max:180',
            'sujet'   => 'required|string|min:3|max:180',
            'message' => 'required|string|min:10|max:4000',
        ]);
        Contact::create($data);
        Response::created(['message' => 'Votre message a bien été envoyé. Notre équipe vous répondra rapidement.']);
    }

    public function settings(Request $request): void
    {
        $all = Setting::all();
        Response::ok([
            'platform_name'  => $all['platform_name'] ?? 'DINI M3AK',
            'contact_email'  => $all['contact_email'] ?? 'contact@dinim3ak.ma',
            'support_phone'  => $all['support_phone'] ?? null,
            'default_locale' => $all['default_locale'] ?? 'fr',
            'allow_registration' => ($all['allow_registration'] ?? '1') === '1',
            'maintenance_mode' => ($all['maintenance_mode'] ?? '0') === '1',
        ]);
    }
}
