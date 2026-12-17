<?php
final class Setting
{
    public static function all(): array
    {
        $rows = Database::select('SELECT cle, valeur FROM settings ORDER BY cle');
        $out = [];
        foreach ($rows as $row) {
            $out[$row['cle']] = $row['valeur'];
        }
        return $out;
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        $row = Database::first('SELECT valeur FROM settings WHERE cle = ? LIMIT 1', [$key]);
        return $row ? $row['valeur'] : $default;
    }

    public static function set(string $key, ?string $value): void
    {
        Database::execute(
            'INSERT INTO settings (cle, valeur) VALUES (?, ?) ON DUPLICATE KEY UPDATE valeur = VALUES(valeur)',
            [$key, $value]
        );
    }

    public static function setMany(array $values): void
    {
        foreach ($values as $key => $value) {
            self::set((string) $key, $value === null ? null : (string) $value);
        }
    }
}
