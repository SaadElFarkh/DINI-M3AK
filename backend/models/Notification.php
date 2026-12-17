<?php
final class Notification
{
    public static function create(int $userId, string $type, string $titre, string $message, ?string $lien = null): void
    {
        Database::execute(
            'INSERT INTO notifications (user_id, type, titre, message, lien) VALUES (?, ?, ?, ?, ?)',
            [$userId, $type, $titre, mb_substr($message, 0, 500), $lien]
        );
    }

    /** Notify the global ADMIN account(s). */
    public static function toAdmins(int $institutionId, string $type, string $titre, string $message, ?string $lien = null): void
    {
        $admins = User::globalAdmins();
        foreach ($admins as $admin) {
            self::create((int) $admin['id'], $type, $titre, $message, $lien);
        }
    }

    public static function paginate(int $userId, int $page, int $perPage, ?bool $unreadOnly = null): array
    {
        $where = 'WHERE user_id = ?';
        $params = [$userId];
        if ($unreadOnly === true) {
            $where .= ' AND is_read = 0';
        }
        $total = (int) (Database::first("SELECT COUNT(*) n FROM notifications $where", $params)['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            "SELECT * FROM notifications $where ORDER BY created_at DESC LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $total];
    }

    public static function unreadCount(int $userId): int
    {
        return (int) (Database::first('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND is_read = 0', [$userId])['n'] ?? 0);
    }

    public static function markRead(int $userId, int $id): void
    {
        Database::execute(
            'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND user_id = ?',
            [$id, $userId]
        );
    }

    public static function markAllRead(int $userId): void
    {
        Database::execute(
            'UPDATE notifications SET is_read = 1, read_at = NOW() WHERE user_id = ? AND is_read = 0',
            [$userId]
        );
    }

    /**
     * Lazily creates "departure soon" reminders (idempotent per user/trip).
     * Runs when the member lists notifications.
     */
    public static function generateReminders(int $userId): void
    {
        $rows = Database::select(
            "SELECT r.id, t.id AS trip_id, t.depart, t.destination, t.date_depart, t.heure_depart
             FROM reservations r
             JOIN trips t ON t.id = r.trip_id
             WHERE r.passager_id = ? AND r.statut = 'ACCEPTED' AND t.statut = 'SCHEDULED'
               AND TIMESTAMP(t.date_depart, t.heure_depart) BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 24 HOUR)
               AND NOT EXISTS (
                 SELECT 1 FROM notifications n
                 WHERE n.user_id = ? AND n.type = 'TRIP_REMINDER' AND n.lien = CONCAT('/membre/reservations/', r.id)
               )",
            [$userId, $userId]
        );
        foreach ($rows as $r) {
            self::create(
                $userId,
                'TRIP_REMINDER',
                'Rappel de départ',
                sprintf('Votre trajet %s → %s part le %s à %s.', $r['depart'], $r['destination'], $r['date_depart'], substr($r['heure_depart'], 0, 5)),
                '/membre/reservations/' . $r['id']
            );
        }
    }
}
