<?php
final class NotificationController extends Controller
{
    public function index(Request $request): void
    {
        $user = Auth::require();
        Notification::generateReminders((int) $user['id']);
        $page = $request->page();
        $perPage = $request->perPage(20, 50);
        $unread = $request->input('unread');
        $result = Notification::paginate(
            (int) $user['id'],
            $page,
            $perPage,
            $unread === '1' || $unread === 1 || $unread === true ? true : null
        );
        $this->paginated($result, $page, $perPage, [
            'unread_count' => Notification::unreadCount((int) $user['id']),
        ]);
    }

    public function unreadCount(Request $request): void
    {
        $user = Auth::require();
        Notification::generateReminders((int) $user['id']);
        Response::ok(['count' => Notification::unreadCount((int) $user['id'])]);
    }

    public function read(Request $request, array $params): void
    {
        $user = Auth::require();
        $exists = Database::first('SELECT id FROM notifications WHERE id = ? AND user_id = ?', [$params['id'], $user['id']]);
        if (!$exists) {
            throw new HttpException(404, 'NOTIFICATION_NOT_FOUND', 'Notification introuvable.');
        }
        Notification::markRead((int) $user['id'], (int) $params['id']);
        Response::ok(['count' => Notification::unreadCount((int) $user['id'])]);
    }

    public function readAll(Request $request): void
    {
        $user = Auth::require();
        Notification::markAllRead((int) $user['id']);
        Response::ok(['count' => 0]);
    }

    public function destroy(Request $request, array $params): void
    {
        $user = Auth::require();
        Database::execute('DELETE FROM notifications WHERE id = ? AND user_id = ?', [$params['id'], $user['id']]);
        Response::noContent();
    }
}
