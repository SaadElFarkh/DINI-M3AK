<?php
final class VehicleController extends Controller
{
    public function index(Request $request): void
    {
        $user = Auth::require();
        Response::ok(Vehicle::forUser((int) $user['id']));
    }

    public function store(Request $request): void
    {
        $user = Auth::require();
        $data = $this->validated($request);
        if (Database::first('SELECT id FROM vehicles WHERE matricule = ? LIMIT 1', [strtoupper(trim($data['matricule']))])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'matricule' => 'Ce matricule est déjà enregistré.',
            ]);
        }
        $photo = null;
        if ($request->file('photo')) {
            $photo = Upload::image($request->file('photo'), 'vehicles', $this->photoMaxMb());
        }
        $id = Vehicle::create((int) $user['id'], array_merge($data, ['photo' => $photo]));
        audit_log('VEHICLE_CREATED', 'vehicle', $id, 'Ajout d\'un véhicule.');
        Response::created(Vehicle::find($id));
    }

    private function validated(Request $request): array
    {
        $data = Validator::validate($request->body, [
            'marque'        => 'required|string|min:2|max:80',
            'modele'        => 'required|string|min:1|max:100',
            'couleur'       => 'required|string|min:2|max:50',
            'matricule'     => 'required|string|min:4|max:30',
            'nombre_places' => 'required|int|min:1|max:9',
        ]);
        return $data;
    }

    public function update(Request $request, array $params): void
    {
        $user = Auth::require();
        $vehicle = Vehicle::find((int) $params['id']);
        if (!$vehicle) {
            throw new HttpException(404, 'VEHICLE_NOT_FOUND', 'Véhicule introuvable.');
        }
        if ((int) $vehicle['user_id'] !== (int) $user['id']) {
            $owner = Database::first('SELECT institution_id FROM users WHERE id = ?', [$vehicle['user_id']]);
            $ownerInstitution = $owner && $owner['institution_id'] !== null ? (int) $owner['institution_id'] : null;
            $sameInstitution = $ownerInstitution !== null && $ownerInstitution === (int) ($user['institution_id'] ?? 0);
            if (!Auth::isAdmin() || (!$sameInstitution && !Auth::isAdmin())) {
                throw new HttpException(403, 'FORBIDDEN', 'Ce véhicule ne vous appartient pas.');
            }
        }
        $data = $this->validated($request);
        $matricule = strtoupper(trim($data['matricule']));
        if (Database::first('SELECT id FROM vehicles WHERE matricule = ? AND id <> ? LIMIT 1', [$matricule, $vehicle['id']])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'matricule' => 'Ce matricule est déjà enregistré.',
            ]);
        }
        $maxUsed = (int) (Database::first(
            "SELECT COALESCE(MAX(nombre_places_proposees),0) n FROM trips WHERE vehicle_id = ? AND statut IN ('SCHEDULED','IN_PROGRESS')",
            [$vehicle['id']]
        )['n'] ?? 0);
        if ((int) $data['nombre_places'] < $maxUsed) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Veuillez corriger les champs indiqués.', [
                'nombre_places' => "Ce véhicule est engagé sur un trajet de $maxUsed places.",
            ]);
        }
        $data['actif'] = (int) $vehicle['actif'];
        Vehicle::update((int) $vehicle['id'], $data);
        audit_log('VEHICLE_UPDATED', 'vehicle', (int) $vehicle['id'], 'Mise à jour d\'un véhicule.');
        Response::ok(Vehicle::find((int) $vehicle['id']));
    }

    public function photo(Request $request, array $params): void
    {
        $user = Auth::require();
        $vehicle = Vehicle::find((int) $params['id']);
        if (!$vehicle || (int) $vehicle['user_id'] !== (int) $user['id']) {
            throw new HttpException(404, 'VEHICLE_NOT_FOUND', 'Véhicule introuvable.');
        }
        $url = Upload::image($request->file('photo'), 'vehicles', $this->photoMaxMb());
        Upload::remove($vehicle['photo'] ?? null);
        Vehicle::setPhoto((int) $vehicle['id'], $url);
        Response::ok(['photo' => $url]);
    }

    /**
     * The super-admin configures the vehicle photo limit in platform settings.
     */
    private function photoMaxMb(): int
    {
        $setting = (int) (Setting::get('max_vehicle_photo_mb', (string) Config::get('uploads.max_mb', 2)) ?? 2);
        return max(1, min(10, $setting));
    }

    public function toggle(Request $request, array $params): void
    {
        $user = Auth::require();
        $vehicle = Vehicle::find((int) $params['id']);
        if (!$vehicle || (int) $vehicle['user_id'] !== (int) $user['id']) {
            throw new HttpException(404, 'VEHICLE_NOT_FOUND', 'Véhicule introuvable.');
        }
        if ((int) $vehicle['actif'] === 1) {
            $upcoming = (int) (Database::first(
                "SELECT COUNT(*) n FROM trips WHERE vehicle_id = ? AND statut = 'SCHEDULED' AND date_depart >= CURDATE()",
                [$vehicle['id']]
            )['n'] ?? 0);
            if ($upcoming > 0) {
                throw new HttpException(409, 'VEHICLE_IN_USE', 'Ce véhicule est utilisé par un trajet à venir.');
            }
        }
        Vehicle::setActive((int) $vehicle['id'], (int) $vehicle['actif'] !== 1);
        Response::ok(Vehicle::find((int) $vehicle['id']));
    }

    public function destroy(Request $request, array $params): void
    {
        $user = Auth::require();
        $vehicle = Vehicle::find((int) $params['id']);
        if (!$vehicle || (int) $vehicle['user_id'] !== (int) $user['id']) {
            throw new HttpException(404, 'VEHICLE_NOT_FOUND', 'Véhicule introuvable.');
        }
        $used = (int) (Database::first('SELECT COUNT(*) n FROM trips WHERE vehicle_id = ?', [$vehicle['id']])['n'] ?? 0);
        if ($used > 0) {
            Vehicle::setActive((int) $vehicle['id'], false);
            audit_log('VEHICLE_ARCHIVED', 'vehicle', (int) $vehicle['id'], 'Véhicule archivé (utilisé par des trajets).');
            Response::ok(['archived' => true, 'message' => 'Véhicule archivé car utilisé par des trajets.']);
            return;
        }
        Upload::remove($vehicle['photo'] ?? null);
        Database::execute('DELETE FROM vehicles WHERE id = ?', [$vehicle['id']]);
        audit_log('VEHICLE_DELETED', 'vehicle', (int) $vehicle['id'], 'Suppression d\'un véhicule.');
        Response::ok(['deleted' => true]);
    }
}
