<?php
/**
 * Immutable request wrapper.
 */
final class Request
{
    public string $method;
    public string $path;
    public array $query;
    public array $body;
    public array $files;
    public string $ip;

    public function __construct()
    {
        $this->method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        // Support deployment in a sub-directory: keep everything from /api.
        $pos = strpos($uri, '/api');
        if ($pos !== false) {
            $uri = substr($uri, $pos);
        }
        $this->path = rtrim($uri, '/') ?: '/';
        $this->query = $_GET ?? [];
        $this->files = $_FILES ?? [];

        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        if (stripos($contentType, 'application/json') !== false) {
            $raw = file_get_contents('php://input');
            $decoded = json_decode($raw ?: 'null', true);
            $this->body = is_array($decoded) ? $decoded : [];
        } else {
            $this->body = $_POST ?? [];
        }

        $this->ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        $this->ip = trim(explode(',', $this->ip)[0]);
    }

    public function input(string $key, $default = null)
    {
        if (array_key_exists($key, $this->body)) {
            return $this->body[$key];
        }
        if (array_key_exists($key, $this->query)) {
            return $this->query[$key];
        }
        return $default;
    }

    public function queryParam(string $key, $default = null)
    {
        return $this->query[$key] ?? $default;
    }

    public function all(): array
    {
        return array_merge($this->query, $this->body);
    }

    public function file(string $key): ?array
    {
        return $this->files[$key] ?? null;
    }

    public function bearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? '';
        if ($header === '' && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            foreach ($headers as $name => $value) {
                if (strcasecmp($name, 'Authorization') === 0) {
                    $header = $value;
                    break;
                }
            }
        }
        if (preg_match('/^Bearer\s+([A-Fa-f0-9]{32,128})$/', trim($header), $m)) {
            return $m[1];
        }
        return null;
    }

    public function page(int $default = 1): int
    {
        return max(1, (int) $this->input('page', $default));
    }

    public function perPage(int $default = 12, int $max = 100): int
    {
        $v = (int) $this->input('per_page', $default);
        return max(1, min($max, $v));
    }
}
