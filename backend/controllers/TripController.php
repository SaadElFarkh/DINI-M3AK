<?php
final class TripController extends Controller
{
    public function index(Request $request): void
    {
        $user = Auth::require();
        $institutionId = Auth::isAdmin()
            ? ($request->input('institution_id') !== null ? (int) $request->input('institution_id') : null)
            : $this->requireInstitution();

        $filters = [
            'q'              => trim((string) $request->input('q', '')),
            'depart'         => trim((string) $request->input('depart', '')),
            'destination'    => trim((string) $request->input('destination', '')),
            'date'           => $request->input('date') ?: null,
            'date_from'      => $request->input('date_from') ?: null,
            'date_to'        => $request->input('date_to') ?: null,
            'institution_id' => $institutionId,
            'max_price'      => $request->input('max_price'),
            'free'           => $request->input('free'),
            'places'         => max(1, (int) $request->input('places', 1)),
            'available'      => $request->input('available'),
            'statut'         => $request->input('statut', 'SCHEDULED'),
            'exclude_user'   => $user['id'],
        ];
        $page = $request->page();
        $perPage = $request->perPage(9, 30);
        $result = Trip::search($filters, $page, $perPage);
        foreach ($result['data'] as &$trip) {
            unset($trip['conducteur_telephone']);
        }
        unset($trip);
        $this->paginated($result, $page, $perPage);
    }

    public function show(Request $request, array $params): void
    {
        $user = Auth::require();
        $trip = Trip::find((int) $params['id']);
        if (!$trip) {
            throw new HttpException(404, 'TRIP_NOT_FOUND', 'Trajet introuvable.');
        }
        if (!Auth::isAdmin()
            && (int) $trip['institution_id'] !== (int) $user['institution_id']
            && (int) $trip['conducteur_id'] !== (int) $user['id']) {
            $participant = Database::first(
                'SELECT id FROM reservations WHERE trip_id = ? AND passager_id = ? LIMIT 1',
                [$trip['id'], $user['id']]
            );
            if (!$participant) {
                throw new HttpException(403, 'CROSS_INSTITUTION', 'Ce trajet appartient à un autre établissement.');
            }
        }
        $trip['reservations'] = [];
        if ((int) $trip['conducteur_id'] === (int) $user['id'] || Auth::isAdmin()) {
            $trip['reservations'] = Reservation::forTrip((int) $trip['id']);
        }
        $trip['can_reserve'] = $trip['statut'] === 'SCHEDULED'
            && strtotime($trip['date_depart'] . ' ' . $trip['heure_depart']) > time()
            && (int) $trip['conducteur_id'] !== (int) $user['id']
            && (int) $trip['places_restantes'] > 0;
        $trip['my_reservation'] = Database::first(
            "SELECT * FROM reservations WHERE trip_id = ? AND passager_id = ? ORDER BY id DESC LIMIT 1",
            [$trip['id'], $user['id']]
        );
        $contactAllowed = (int) $trip['conducteur_id'] === (int) $user['id']
            || Auth::isAdmin()
            || ($trip['my_reservation'] && in_array($trip['my_reservation']['statut'], ['ACCEPTED', 'COMPLETED'], true));
        if (!$contactAllowed) {
            unset($trip['conducteur_telephone'], $trip['matricule']);
        }
        Response::ok($trip);
    }

    public function store(Request $request): void
    {
        $user = Auth::requireDriver();
        $institutionId = $this->requireInstitution();
        $data = $this->validateTrip($request);
        $vehicle = $this->assertVehicle((int) $data['vehicle_id'], (int) $user['id']);
        $this->assertFutureDeparture($data);
        $this->assertSeats($data['nombre_places_proposees'], (int) $vehicle['nombre_places']);

        $id = Trip::create(array_merge($data, [
            'institution_id' => $institutionId,
            'conducteur_id'  => (int) $user['id'],
        ]));
        audit_log('TRIP_CREATED', 'trip', $id, sprintf('%s → %s le %s', $data['depart'], $data['destination'], $data['date_depart']));
        Response::created(Trip::find($id));
    }

    public function update(Request $request, array $params): void
    {
        $user = Auth::requireDriver();
        $trip = $this->ownedTrip((int) $params['id'], (int) $user['id']);
        if ($trip['statut'] !== 'SCHEDULED') {
            throw new HttpException(409, 'TRIP_LOCKED', 'Seul un trajet planifié peut être modifié.');
        }
        $data = $this->validateTrip($request);
        $vehicle = $this->assertVehicle((int) $data['vehicle_id'], (int) $user['id']);
        $this->assertFutureDeparture($data);
        $this->assertSeats($data['nombre_places_proposees'], (int) $vehicle['nombre_places']);
        $accepted = Reservation::countAcceptedForTrip((int) $trip['id']);
        if ((int) $data['nombre_places_proposees'] < $accepted) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'nombre_places_proposees' => "Déjà $accepted place(s) acceptée(s) sur ce trajet.",
            ]);
        }
        Trip::update((int) $trip['id'], $data);
        audit_log('TRIP_UPDATED', 'trip', (int) $trip['id'], 'Mise à jour du trajet.');

        $timeChanged = substr((string) $data['heure_depart'], 0, 5) !== substr((string) $trip['heure_depart'], 0, 5);
        if ($data['date_depart'] !== $trip['date_depart'] || $timeChanged
            || $data['depart'] !== $trip['depart'] || $data['destination'] !== $trip['destination']) {
            foreach (Reservation::forTrip((int) $trip['id']) as $reservation) {
                if (in_array($reservation['statut'], ['PENDING', 'ACCEPTED'], true)) {
                    Notification::create(
                        (int) $reservation['passager_id'],
                        'TRIP_UPDATED',
                        'Trajet modifié',
                        sprintf('Le trajet %s → %s a été modifié : départ le %s à %s.',
                            $data['depart'], $data['destination'], $data['date_depart'], substr($data['heure_depart'], 0, 5)),
                        '/membre/reservations/' . $reservation['id']
                    );
                }
            }
        }
        Response::ok(Trip::find((int) $trip['id']));
    }

    public function cancel(Request $request, array $params): void
    {
        $user = Auth::requireDriver();
        $trip = $this->ownedTrip((int) $params['id'], (int) $user['id']);
        $data = Validator::validate($request->body, [
            'raison' => 'required|string|min:5|max:500',
        ]);
        if (!in_array($trip['statut'], ['SCHEDULED', 'IN_PROGRESS'], true)) {
            throw new HttpException(409, 'INVALID_STATUS', 'Ce trajet ne peut plus être annulé.');
        }
        Reservation::cancelTrip((int) $trip['id'], (int) $user['id'], $data['raison']);
        Trip::setStatus((int) $trip['id'], 'CANCELLED', (int) $user['id'], $data['raison']);
        foreach (Reservation::forTrip((int) $trip['id']) as $reservation) {
            if ((int) $reservation['passager_id'] !== (int) $user['id']) {
                Notification::create(
                    (int) $reservation['passager_id'],
                    'TRIP_CANCELLED',
                    'Trajet annulé par le conducteur',
                    sprintf('Le trajet %s → %s du %s a été annulé. Motif : %s',
                        $trip['depart'], $trip['destination'], $trip['date_depart'], $data['raison']),
                    '/membre/reservations'
                );
            }
        }
        audit_log('TRIP_CANCELLED', 'trip', (int) $trip['id'], 'Motif : ' . $data['raison']);
        Response::ok(Trip::find((int) $trip['id']));
    }

    public function start(Request $request, array $params): void
    {
        $user = Auth::requireDriver();
        $trip = $this->ownedTrip((int) $params['id'], (int) $user['id']);
        if ($trip['statut'] !== 'SCHEDULED') {
            throw new HttpException(409, 'INVALID_STATUS', 'Ce trajet ne peut pas démarrer.');
        }
        Trip::setStatus((int) $trip['id'], 'IN_PROGRESS');
        foreach (Reservation::forTrip((int) $trip['id']) as $reservation) {
            if ($reservation['statut'] === 'ACCEPTED') {
                Notification::create(
                    (int) $reservation['passager_id'],
                    'TRIP_STARTED',
                    'Trajet en cours',
                    sprintf('Votre trajet %s → %s a démarré.', $trip['depart'], $trip['destination']),
                    '/membre/reservations/' . $reservation['id']
                );
            }
        }
        audit_log('TRIP_STARTED', 'trip', (int) $trip['id'], 'Trajet démarré.');
        Response::ok(Trip::find((int) $trip['id']));
    }

    public function complete(Request $request, array $params): void
    {
        $user = Auth::requireDriver();
        $trip = $this->ownedTrip((int) $params['id'], (int) $user['id']);
        if (!in_array($trip['statut'], ['SCHEDULED', 'IN_PROGRESS'], true)) {
            throw new HttpException(409, 'INVALID_STATUS', 'Ce trajet ne peut pas être terminé.');
        }
        Trip::setStatus((int) $trip['id'], 'COMPLETED');
        Reservation::completeTrip((int) $trip['id']);
        foreach (Reservation::forTrip((int) $trip['id']) as $reservation) {
            if ($reservation['statut'] === 'COMPLETED' && (int) $reservation['passager_id'] !== (int) $user['id']) {
                Notification::create(
                    (int) $reservation['passager_id'],
                    'TRIP_COMPLETED',
                    'Trajet terminé — laissez un avis',
                    sprintf('Votre trajet %s → %s est terminé. Partagez votre expérience.', $trip['depart'], $trip['destination']),
                    '/membre/evaluations?reservation=' . $reservation['id']
                );
            }
        }
        audit_log('TRIP_COMPLETED', 'trip', (int) $trip['id'], 'Trajet terminé.');
        Response::ok(Trip::find((int) $trip['id']));
    }

    private function ownedTrip(int $id, int $driverId): array
    {
        $trip = Trip::find($id);
        if (!$trip) {
            throw new HttpException(404, 'TRIP_NOT_FOUND', 'Trajet introuvable.');
        }
        if ((int) $trip['conducteur_id'] !== $driverId) {
            throw new HttpException(403, 'FORBIDDEN', 'Ce trajet ne vous appartient pas.');
        }
        return $trip;
    }

    private function validateTrip(Request $request): array
    {
        $data = Validator::validate($request->body, [
            'vehicle_id'              => 'required|int',
            'depart'                  => 'required|string|min:2|max:180',
            'adresse_depart'          => 'nullable|string|max:255',
            'destination'             => 'required|string|min:2|max:180',
            'adresse_arrivee'         => 'nullable|string|max:255',
            'date_depart'             => 'required|date|after_or_equal:today',
            'heure_depart'            => 'required|time',
            'date_arrivee'            => 'nullable|date',
            'heure_arrivee'           => 'nullable|time',
            'nombre_places_proposees' => 'required|int|min:1|max:9',
            'prix'                    => 'nullable|numeric|min:0|max:1000',
            'description'             => 'nullable|string|max:2000',
            'conditions'              => 'nullable|string|max:2000',
        ]);
        $data['prix'] = isset($data['prix']) ? round((float) $data['prix'], 2) : 0;

        if (!empty($data['date_arrivee'])) {
            $start = strtotime($data['date_depart'] . ' ' . $data['heure_depart']);
            $end = strtotime($data['date_arrivee'] . ' ' . (!empty($data['heure_arrivee']) ? $data['heure_arrivee'] : '23:59'));
            if ($end <= $start) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                    'date_arrivee' => 'L\'arrivée doit être postérieure au départ.',
                ]);
            }
        }
        return $data;
    }

    private function assertVehicle(int $vehicleId, int $ownerId): array
    {
        $vehicle = Vehicle::find($vehicleId);
        if (!$vehicle || (int) $vehicle['user_id'] !== $ownerId) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'vehicle_id' => 'Véhicule invalide.',
            ]);
        }
        if ((int) $vehicle['actif'] !== 1) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'vehicle_id' => 'Ce véhicule est désactivé.',
            ]);
        }
        if ($vehicle['statut_verification'] !== 'VERIFIED') {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'vehicle_id' => 'Ce véhicule n\'est pas encore vérifié par votre établissement.',
            ]);
        }
        return $vehicle;
    }

    private function assertFutureDeparture(array $data): void
    {
        if (strtotime($data['date_depart'] . ' ' . $data['heure_depart']) <= time()) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'heure_depart' => 'Le départ doit être dans le futur.',
            ]);
        }
    }

    private function assertSeats($seats, int $vehiclePlaces): void
    {
        if ((int) $seats > $vehiclePlaces) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'nombre_places_proposees' => "Ce véhicule ne possède que $vehiclePlaces places.",
            ]);
        }
    }
}
