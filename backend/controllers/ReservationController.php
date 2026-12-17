<?php
final class ReservationController extends Controller
{
    public function store(Request $request, array $params): void
    {
        $user = Auth::require();
        $trip = Trip::find((int) $params['id']);
        if (!$trip) {
            throw new HttpException(404, 'TRIP_NOT_FOUND', 'Trajet introuvable.');
        }
        if (!Auth::isAdmin() && (int) $trip['institution_id'] !== (int) $user['institution_id']) {
            throw new HttpException(403, 'CROSS_INSTITUTION', 'Vous ne pouvez réserver que dans votre établissement.');
        }
        $data = Validator::validate($request->body, [
            'nombre_places' => 'required|int|min:1|max:9',
            'message'       => 'nullable|string|max:500',
        ]);
        $id = Reservation::create((int) $trip['id'], (int) $user['id'], (int) $data['nombre_places'], $data['message'] ?? null);
        Notification::create(
            (int) $trip['conducteur_id'],
            'RESERVATION_NEW',
            'Nouvelle demande de réservation',
            sprintf('%s %s demande %d place(s) pour %s → %s.', $user['prenom'], $user['nom'], (int) $data['nombre_places'], $trip['depart'], $trip['destination']),
            '/conducteur/demandes'
        );
        audit_log('RESERVATION_CREATED', 'reservation', $id, 'Demande de réservation envoyée.');
        Response::created(Reservation::find($id));
    }

    public function index(Request $request): void
    {
        $user = Auth::require();
        $page = $request->page();
        $perPage = $request->perPage(10, 50);
        $result = Reservation::forPassenger((int) $user['id'], [
            'statut' => $request->input('statut', 'ALL'),
        ], $page, $perPage);
        foreach ($result['data'] as &$reservation) {
            $reservation = $this->sanitizeForPassenger($reservation, (int) $user['id']);
        }
        unset($reservation);
        $this->paginated($result, $page, $perPage, [
            'stats' => Reservation::statsForPassenger((int) $user['id']),
        ]);
    }

    private function sanitizeForPassenger(array $reservation, int $userId): array
    {
        if ((int) $reservation['passager_id'] === $userId
            && !in_array($reservation['statut'], ['ACCEPTED', 'COMPLETED'], true)) {
            unset($reservation['conducteur_telephone'], $reservation['matricule']);
        }
        return $reservation;
    }

    public function show(Request $request, array $params): void
    {
        $user = Auth::require();
        $reservation = $this->authorized((int) $params['id'], $user);
        $reservation = $this->sanitizeForPassenger($reservation, (int) $user['id']);
        Response::ok($reservation);
    }

    private function authorized(int $id, array $user): array
    {
        $reservation = Reservation::find($id);
        if (!$reservation) {
            throw new HttpException(404, 'RESERVATION_NOT_FOUND', 'Réservation introuvable.');
        }
        $allowed = (int) $reservation['passager_id'] === (int) $user['id']
            || (int) $reservation['conducteur_id'] === (int) $user['id']
            || (Auth::isAdmin() && (Auth::isAdmin() || (int) $reservation['institution_id'] === (int) $user['institution_id']));
        if (!$allowed) {
            throw new HttpException(403, 'FORBIDDEN', 'Cette réservation ne vous concerne pas.');
        }
        return $reservation;
    }

    public function cancel(Request $request, array $params): void
    {
        $user = Auth::require();
        $reservation = $this->authorized((int) $params['id'], $user);
        if ((int) $reservation['passager_id'] !== (int) $user['id']) {
            throw new HttpException(403, 'FORBIDDEN', 'Vous ne pouvez annuler que vos propres réservations.');
        }
        if (!in_array($reservation['statut'], ['PENDING', 'ACCEPTED'], true)) {
            throw new HttpException(409, 'INVALID_STATUS', 'Cette réservation ne peut plus être annulée.');
        }
        if ($reservation['trip_statut'] !== 'SCHEDULED') {
            throw new HttpException(409, 'TRIP_LOCKED', 'Le trajet n\'est plus planifié.');
        }
        if (strtotime($reservation['date_depart'] . ' ' . $reservation['heure_depart']) <= time()) {
            throw new HttpException(409, 'TRIP_DEPARTED', 'Le trajet est déjà parti.');
        }
        $data = Validator::validate($request->body, ['raison' => 'nullable|string|max:500']);
        $reason = $data['raison'] ?? 'Annulée par le passager.';
        Reservation::cancel((int) $reservation['id'], (int) $user['id'], $reason);
        Notification::create(
            (int) $reservation['conducteur_id'],
            'RESERVATION_CANCELLED',
            'Réservation annulée',
            sprintf('%s %s a annulé sa réservation pour %s → %s.', $user['prenom'], $user['nom'], $reservation['depart'], $reservation['destination']),
            '/conducteur/trajets/' . $reservation['trip_id']
        );
        audit_log('RESERVATION_CANCELLED', 'reservation', (int) $reservation['id'], 'Motif : ' . $reason);
        Response::ok(Reservation::find((int) $reservation['id']));
    }

    public function toReview(Request $request): void
    {
        $user = Auth::require();
        Response::ok(Reservation::toReview((int) $user['id']));
    }

    public function review(Request $request, array $params): void
    {
        $user = Auth::require();
        $reservation = Reservation::find((int) $params['id']);
        if (!$reservation) {
            throw new HttpException(404, 'RESERVATION_NOT_FOUND', 'Réservation introuvable.');
        }
        if ((int) $reservation['passager_id'] !== (int) $user['id']) {
            throw new HttpException(403, 'FORBIDDEN', 'Seul le passager peut évaluer le conducteur.');
        }
        if ($reservation['statut'] !== 'COMPLETED') {
            throw new HttpException(409, 'NOT_COMPLETED', 'Vous pourrez évaluer après la fin du trajet.');
        }
        if (Review::existsForReservation((int) $reservation['id'])) {
            throw new HttpException(409, 'ALREADY_REVIEWED', 'Vous avez déjà évalué ce trajet.');
        }
        $data = Validator::validate($request->body, [
            'note'        => 'required|int|min:1|max:5',
            'commentaire' => 'nullable|string|max:1000',
        ]);
        $id = Review::create(
            (int) $reservation['id'],
            (int) $user['id'],
            (int) $reservation['conducteur_id'],
            (int) $data['note'],
            $data['commentaire'] ?? null
        );
        Notification::create(
            (int) $reservation['conducteur_id'],
            'REVIEW_RECEIVED',
            'Nouvel avis reçu',
            sprintf('%s %s vous a attribué %d/5 pour le trajet %s → %s.',
                $user['prenom'], $user['nom'], (int) $data['note'], $reservation['depart'], $reservation['destination']),
            '/conducteur/avis'
        );
        audit_log('REVIEW_CREATED', 'review', $id, 'Avis passager déposé.');
        Response::created(['id' => $id, 'message' => 'Merci pour votre évaluation.']);
    }

    public function report(Request $request, array $params): void
    {
        $user = Auth::require();
        $reservation = $this->authorized((int) $params['id'], $user);
        if (!in_array($reservation['statut'], ['ACCEPTED', 'COMPLETED'], true)) {
            throw new HttpException(409, 'INVALID_STATUS', 'Vous ne pouvez signaler qu\'un trajet accepté ou terminé.');
        }
        if (Report::hasForReservation((int) $reservation['id'])) {
            throw new HttpException(409, 'REPORT_EXISTS', 'Un signalement est déjà en cours pour cette réservation.');
        }
        $data = Validator::validate($request->body, [
            'type'        => 'required|in:VEHICULE_NON_CONFORME,CONDUCTEUR_ABSENT,COMPORTEMENT,SECURITE,AUTRE',
            'description' => 'required|string|min:10|max:3000',
        ]);
        $isPassenger = (int) $reservation['passager_id'] === (int) $user['id'];
        $targetId = $isPassenger ? (int) $reservation['conducteur_id'] : (int) $reservation['passager_id'];
        $id = Report::create([
            'reservation_id' => (int) $reservation['id'],
            'auteur_id'      => (int) $user['id'],
            'cible_id'       => $targetId,
            'institution_id' => (int) $reservation['institution_id'],
            'type'           => $data['type'],
            'description'    => $data['description'],
        ]);
        Notification::toAdmins(
            (int) $reservation['institution_id'],
            'REPORT_NEW',
            'Nouveau signalement',
            sprintf('Signalement %s sur le trajet %s → %s.', $data['type'], $reservation['depart'], $reservation['destination']),
            '/admin/signalements'
        );
        Notification::create(
            $targetId,
            'REPORT_TARGET',
            'Un signalement vous concerne',
            'Un signalement a été déposé concernant une réservation. Votre établissement va l\'examiner.',
            '/membre/reservations/' . $reservation['id']
        );
        audit_log('REPORT_CREATED', 'report', $id, 'Signalement ' . $data['type']);
        Response::created(['id' => $id, 'message' => 'Signalement transmis à votre établissement.']);
    }

    public function confirmVehicle(Request $request, array $params): void
    {
        $user = Auth::require();
        $reservation = Reservation::find((int) $params['id']);
        if (!$reservation || (int) $reservation['passager_id'] !== (int) $user['id']) {
            throw new HttpException(404, 'RESERVATION_NOT_FOUND', 'Réservation introuvable.');
        }
        if (!in_array($reservation['statut'], ['ACCEPTED', 'COMPLETED'], true)) {
            throw new HttpException(409, 'INVALID_STATUS', 'La réservation doit être acceptée.');
        }
        $data = Validator::validate($request->body, [
            'statut' => 'required|in:CONFIRMED,MISMATCH',
            'note'   => 'nullable|string|max:500',
        ]);
        Reservation::confirmVehicle((int) $reservation['id'], $data['statut'], $data['note'] ?? null);
        if ($data['statut'] === 'MISMATCH') {
            Notification::toAdmins(
                (int) $reservation['institution_id'],
                'VEHICLE_MISMATCH',
                'Véhicule non conforme signalé',
                sprintf('Un passager signale un véhicule non conforme sur le trajet %s → %s.', $reservation['depart'], $reservation['destination']),
                '/admin/signalements'
            );
        }
        Response::ok(Reservation::find((int) $reservation['id']));
    }
}
