<?php
/**
 * Consistent JSON responses.
 */
final class Response
{
    public static function json($data, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function ok($data = null, ?array $meta = null, int $status = 200): void
    {
        $body = ['success' => true, 'data' => $data];
        if ($meta !== null) {
            $body['meta'] = $meta;
        }
        self::json($body, $status);
    }

    public static function created($data = null, ?array $meta = null): void
    {
        self::ok($data, $meta, 201);
    }

    public static function error(string $code, string $message, int $status, ?array $fields = null): void
    {
        $body = [
            'success' => false,
            'error'   => ['code' => $code, 'message' => $message],
        ];
        if ($fields !== null) {
            $body['error']['fields'] = $fields;
        }
        self::json($body, $status);
    }

    public static function noContent(): void
    {
        http_response_code(204);
        exit;
    }

    public static function pagination(int $page, int $perPage, int $total): array
    {
        return [
            'page'        => $page,
            'per_page'    => $perPage,
            'total'       => $total,
            'total_pages' => $perPage > 0 ? (int) ceil($total / $perPage) : 0,
        ];
    }
}
