<?php
/**
 * DINI M3AK — application configuration.
 * All values can be overridden with environment variables (production).
 */
return [
    'app' => [
        'name'  => 'DINI M3AK',
        'env'   => getenv('APP_ENV') ?: 'local',        // local | production
        'debug' => (getenv('APP_DEBUG') ?: '1') === '1',
        'url'   => getenv('APP_URL') ?: 'http://127.0.0.1:8000',
    ],
    'db' => [
        'host'    => getenv('DB_HOST') ?: '127.0.0.1',
        'port'    => getenv('DB_PORT') ?: '3306',
        'name'    => getenv('DB_NAME') ?: 'dini_m3ak',
        'user'    => getenv('DB_USER') ?: 'root',
        'pass'    => getenv('DB_PASS') ?: '',
        'charset' => 'utf8mb4',
    ],
    'cors' => [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:4173',
        'http://127.0.0.1:4173',
        'http://localhost',
        'http://127.0.0.1',
    ],
    'auth' => [
        'token_ttl_days' => 30,
        'max_attempts'   => 5,
        'window_minutes' => 15,
    ],
    'uploads' => [
        'dir'     => __DIR__ . '/../public/uploads',
        'url'     => '/uploads',
        'max_mb'  => 2,
        'mimes'   => ['image/jpeg', 'image/png', 'image/webp'],
    ],
    'mail' => [
        'log' => __DIR__ . '/../storage/mail.log',
    ],
];
