<?php
final class Contact
{
    public static function create(array $data): int
    {
        Database::execute(
            'INSERT INTO contact_messages (nom, email, sujet, message) VALUES (?, ?, ?, ?)',
            [$data['nom'], mb_strtolower(trim($data['email'])), $data['sujet'], $data['message']]
        );
        return Database::lastId();
    }

    public static function paginate(array $filters, int $page, int $perPage): array
    {
        $where = [];
        $params = [];
        if (!empty($filters['statut']) && $filters['statut'] !== 'ALL') {
            $where[] = 'statut = ?';
            $params[] = $filters['statut'];
        }
        if (!empty($filters['q'])) {
            $where[] = '(nom LIKE ? OR email LIKE ? OR sujet LIKE ? OR message LIKE ?)';
            $like = '%' . $filters['q'] . '%';
            array_push($params, $like, $like, $like, $like);
        }
        $wsql = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $count = (int) (Database::first("SELECT COUNT(*) n FROM contact_messages $wsql", $params)['n'] ?? 0);
        $offset = ($page - 1) * $perPage;
        $rows = Database::select(
            "SELECT * FROM contact_messages $wsql ORDER BY FIELD(statut,'NEW','READ','ARCHIVED'), created_at DESC LIMIT $perPage OFFSET $offset",
            $params
        );
        return ['data' => $rows, 'total' => $count];
    }

    public static function updateStatus(int $id, string $status): void
    {
        Database::execute('UPDATE contact_messages SET statut = ? WHERE id = ?', [$status, $id]);
    }

    public static function newCount(): int
    {
        return (int) (Database::first("SELECT COUNT(*) n FROM contact_messages WHERE statut = 'NEW'")['n'] ?? 0);
    }
}
