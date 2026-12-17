<?php
final class DriverController extends Controller
{
    public function dashboard(Request $request): void
    {
        $user = Auth::require();
        if (!in_array('CONDUCTOR', $user['roles'], true)) {
            Response::ok(['is_driver' => false, 'driver_profile' => Database::first('SELECT * FROM driver_profiles WHERE user_id = ?', [$user['id']])]);
            return;
        }
        $driverProfile = Database::first('SELECT * FROM driver_profiles WHERE user_id = ? LIMIT 1', [$user['id']]);
        $stats = Trip::driverStats((int) $user['id']);
        $upcoming = Trip::forDriver((int) $user['id'], ['statut' => 'SCHEDULED', 'upcoming' => '1'], 1, 3);
        $pending = Reservation::pendingForDriver((int) $user['id']);
        $reviews = Review::forUser((int) $user['id'], 1, 3);
        Response::ok([
            'is_driver'       => true,
            'verified'        => ($driverProfile['statut'] ?? '') === 'VERIFIED',
            'driver_profile'  => $driverProfile,
            'stats'           => $stats,
            'rating'          => Review::summary((int) $user['id']),
            'pending_count'   => count($pending),
            'pending'         => array_slice($pending, 0, 5),
            'upcoming_trips'  => $upcoming['data'],
            'recent_reviews'  => $reviews['data'],
            'vehicles'        => Vehicle::forUser((int) $user['id']),
        ]);
    }

    public function trips(Request $request): void
    {
        $user = Auth::requireDriver();
        $page = $request->page();
        $perPage = $request->perPage(10, 50);
        $result = Trip::forDriver((int) $user['id'], [
            'statut'   => $request->input('statut', 'ALL'),
            'upcoming' => $request->input('upcoming'),
            'q'        => trim((string) $request->input('q', '')),
        ], $page, $perPage);
        $this->paginated($result, $page, $perPage, ['stats' => Trip::driverStats((int) $user['id'])]);
    }

    public function requests(Request $request): void
    {
        $user = Auth::requireDriver();
        Response::ok(Reservation::pendingForDriver((int) $user['id']));
    }

    public function tripReservations(Request $request, array $params): void
    {
        $user = Auth::requireDriver();
        $trip = Trip::find((int) $params['id']);
        if (!$trip || (int) $trip['conducteur_id'] !== (int) $user['id']) {
            throw new HttpException(404, 'TRIP_NOT_FOUND', 'Trajet introuvable.');
        }
        Response::ok([
            'trip'         => $trip,
            'reservations' => Reservation::forTrip((int) $trip['id']),
            'accepted_seats' => Reservation::countAcceptedForTrip((int) $trip['id']),
        ]);
    }

    public function accept(Request $request, array $params): void
    {
        $user = Auth::requireDriver();
        $reservation = Reservation::find((int) $params['id']);
        if (!$reservation || (int) $reservation['conducteur_id'] !== (int) $user['id']) {
            throw new HttpException(404, 'RESERVATION_NOT_FOUND', 'Réservation introuvable.');
        }
        [$raw, $trip] = Reservation::accept((int) $reservation['id'], (int) $user['id']);
        Notification::create(
            (int) $reservation['passager_id'],
            'RESERVATION_ACCEPTED',
            'Réservation acceptée',
            sprintf('Votre réservation pour %s → %s a été acceptée. Contact conducteur : %s.',
                $trip['depart'], $trip['destination'], $user['telephone'] ?: 'via messagerie de la plateforme'),
            '/membre/reservations/' . $reservation['id']
        );
        audit_log('RESERVATION_ACCEPTED', 'reservation', (int) $reservation['id'], 'Demande acceptée par le conducteur.');
        Response::ok(Reservation::find((int) $reservation['id']));
    }

    public function reject(Request $request, array $params): void
    {
        $user = Auth::requireDriver();
        $reservation = Reservation::find((int) $params['id']);
        if (!$reservation || (int) $reservation['conducteur_id'] !== (int) $user['id']) {
            throw new HttpException(404, 'RESERVATION_NOT_FOUND', 'Réservation introuvable.');
        }
        if ($reservation['statut'] !== 'PENDING') {
            throw new HttpException(409, 'INVALID_STATUS', 'Cette demande a déjà été traitée.');
        }
        $data = Validator::validate($request->body, ['raison' => 'nullable|string|max:500']);
        Reservation::reject((int) $reservation['id']);
        if (!empty($data['raison'])) {
            Database::execute('UPDATE reservations SET cancel_reason = ? WHERE id = ?', [mb_substr($data['raison'], 0, 500), $reservation['id']]);
        }
        Notification::create(
            (int) $reservation['passager_id'],
            'RESERVATION_REJECTED',
            'Réservation refusée',
            sprintf('Votre demande pour %s → %s n\'a pas été acceptée.%s',
                $reservation['depart'], $reservation['destination'],
                !empty($data['raison']) ? ' Motif : ' . $data['raison'] : ''),
            '/membre/reservations/' . $reservation['id']
        );
        audit_log('RESERVATION_REJECTED', 'reservation', (int) $reservation['id'], $data['raison'] ?? 'Refusée par le conducteur.');
        Response::ok(Reservation::find((int) $reservation['id']));
    }

    public function reviews(Request $request): void
    {
        $user = Auth::require();
        $page = $request->page();
        $perPage = $request->perPage(10, 50);
        $result = Review::forUser((int) $user['id'], $page, $perPage);
        $this->paginated($result, $page, $perPage, ['summary' => Review::summary((int) $user['id'])]);
    }
}
