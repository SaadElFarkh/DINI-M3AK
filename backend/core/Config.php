<?php
/**
 * Lightweight application config accessor.
 */
final class Config
{
    private static ?array $data = null;

    public static function load(string $path): void
    {
        self::$data = require $path;
    }

    public static function all(): array
    {
        if (self::$data === null) {
            self::$data = require __DIR__ . '/../config/config.php';
        }
        return self::$data;
    }

    public static function get(string $key, $default = null)
    {
        $segments = explode('.', $key);
        $value = self::all();
        foreach ($segments as $segment) {
            if (!is_array($value) || !array_key_exists($segment, $value)) {
                return $default;
            }
            $value = $value[$segment];
        }
        return $value;
    }
}
