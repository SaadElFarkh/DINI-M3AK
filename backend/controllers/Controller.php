<?php
/**
 * Shared controller helpers.
 */
abstract class Controller
{
    protected function paginated(array $result, int $page, int $perPage, array $extra = []): void
    {
        Response::ok($result['data'], array_merge(
            Response::pagination($page, $perPage, (int) $result['total']),
            $extra
        ));
    }

    protected function institutionScope(): ?int
    {
        if (Auth::isAdmin()) {
            return null;
        }
        return Auth::institutionId();
    }

    protected function requireInstitution(): int
    {
        $id = Auth::institutionId();
        if (!$id) {
            throw new HttpException(403, 'NO_INSTITUTION', 'Aucun établissement associé à ce compte.');
        }
        return $id;
    }
}
