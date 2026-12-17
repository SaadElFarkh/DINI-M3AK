<?php
final class ReviewController extends Controller
{
    public function forUser(Request $request, array $params): void
    {
        $id = (int) $params['id'];
        $user = Database::first(
            "SELECT u.id, u.prenom, u.nom, u.photo, i.nom AS institution_nom
             FROM users u LEFT JOIN institutions i ON i.id = u.institution_id
             WHERE u.id = ? AND u.account_status <> 'REJECTED' LIMIT 1",
            [$id]
        );
        if (!$user) {
            throw new HttpException(404, 'USER_NOT_FOUND', 'Profil introuvable.');
        }
        $page = $request->page();
        $perPage = $request->perPage(10, 50);
        $result = Review::forUser($id, $page, $perPage);
        Response::ok([
            'user'    => public_user($user),
            'summary' => Review::summary($id),
            'reviews' => $result['data'],
        ], array_merge(Response::pagination($page, $perPage, $result['total'])));
    }
}
