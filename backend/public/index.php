<?php
/**
 * DINI M3AK — front controller.
 * Development :  php -S 127.0.0.1:8000 -t backend/public backend/public/index.php
 * Production  :  Apache document root -> backend/public
 */
declare(strict_types=1);

define('BASE_PATH', dirname(__DIR__));

// ------------------------------------------------------------------
// Static uploads (PHP built-in server router mode / Apache fallback)
// ------------------------------------------------------------------
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (preg_match('#^/uploads/[A-Za-z0-9_./-]+$#', $uriPath)) {
    $file = __DIR__ . $uriPath;
    if (is_file($file)) {
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file) ?: 'application/octet-stream';
        if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'], true)) {
            $mime = 'application/octet-stream';
        }
        header('Content-Type: ' . $mime);
        header('Cache-Control: public, max-age=86400');
        header('X-Content-Type-Options: nosniff');
        readfile($file);
        exit;
    }
    http_response_code(404);
    exit;
}

// ------------------------------------------------------------------
// CORS
// ------------------------------------------------------------------
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = (require BASE_PATH . '/config/config.php')['cors'] ?? [];
if ($origin !== '' && in_array($origin, $allowed, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With, Accept');
header('Access-Control-Max-Age: 86400');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: strict-origin-when-cross-origin');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// ------------------------------------------------------------------
// Bootstrap
// ------------------------------------------------------------------
require BASE_PATH . '/core/Config.php';
Config::load(BASE_PATH . '/config/config.php');

require BASE_PATH . '/core/helpers.php';
require BASE_PATH . '/core/HttpException.php';
require BASE_PATH . '/core/Database.php';
require BASE_PATH . '/core/Request.php';
require BASE_PATH . '/core/Response.php';
require BASE_PATH . '/core/Validator.php';
require BASE_PATH . '/core/Upload.php';
require BASE_PATH . '/core/Auth.php';
require BASE_PATH . '/core/Router.php';

foreach (glob(BASE_PATH . '/models/*.php') as $file) {
    require $file;
}
require BASE_PATH . '/controllers/Controller.php';
foreach (glob(BASE_PATH . '/controllers/*.php') as $file) {
    if (basename($file) === 'Controller.php') {
        continue;
    }
    require $file;
}

// ------------------------------------------------------------------
// Error handling
// ------------------------------------------------------------------
set_exception_handler(function (Throwable $e): void {
    if ($e instanceof HttpException) {
        $payload = null;
        if ($e->fields !== null) {
            $payload = $e->fields;
        }
        Response::error($e->errorCode, $e->getMessage(), $e->status, $payload);
        return;
    }
    error_log('[DINI M3AK] ' . $e->getMessage() . "\n" . $e->getTraceAsString());
    $detail = Config::get('app.debug') ? $e->getMessage() : null;
    Response::error('SERVER_ERROR', 'Une erreur interne est survenue.', 500, $detail ? ['debug' => $detail] : null);
});

set_error_handler(function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});

// ------------------------------------------------------------------
// Routing
// ------------------------------------------------------------------
try {
    $request = new Request();

    // ------------------------------------------------------------------
    // Maintenance mode: staff keeps access, visitors see the maintenance UI.
    // ------------------------------------------------------------------
    $maintenance = Setting::get('maintenance_mode', '0') === '1';
    if ($maintenance) {
        $openPaths = ['/api/public/settings', '/api/auth/login', '/api/auth/me', '/api/auth/logout'];
        if (!in_array($request->path, $openPaths, true)) {
            $staff = false;
            try {
                $current = Auth::user();
                $staff = $current !== null
                    && in_array('ADMIN', $current['roles'], true);
            } catch (Throwable $ignored) {
                $staff = false;
            }
            if (!$staff) {
                Response::error(
                    'MAINTENANCE',
                    'La plateforme est en maintenance. Merci de réessayer dans quelques instants.',
                    503
                );
            }
        }
    }

    $router = require BASE_PATH . '/routes/api.php';
    $router->dispatch($request);
} catch (Throwable $e) {
    $handler = set_exception_handler(null);
    if ($handler) {
        $handler($e);
    } else {
        Response::error('SERVER_ERROR', 'Une erreur interne est survenue.', 500);
    }
}
