<?php
/**
 * Small shared helpers.
 */
function app_env(): string
{
    return Config::get('app.env', 'local');
}

function is_local(): bool
{
    return app_env() !== 'production';
}

/**
 * Development mail outbox. In production replace with a real SMTP sender.
 */
function mail_log(string $to, string $subject, string $body): void
{
    $path = Config::get('mail.log');
    $dir = dirname($path);
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
    $line = sprintf("[%s] TO: %s | SUBJECT: %s\n%s\n%s\n", date('c'), $to, $subject, $body, str_repeat('-', 60));
    @file_put_contents($path, $line, FILE_APPEND);
}

function request_ip(): string
{
    return (new Request())->ip;
}

function paginate(int $page, int $perPage, int $total, array $rows, array $extra = []): array
{
    return [
        'data' => $rows,
        'meta' => array_merge(Response::pagination($page, $perPage, $total), $extra),
    ];
}

function audit_log(string $action, ?string $entityType, ?int $entityId, ?string $details = null, ?int $institutionId = null): void
{
    $user = Auth::user();
    if (!$user) {
        return;
    }
    Database::execute(
        'INSERT INTO admin_actions (admin_id, institution_id, action, entity_type, entity_id, details, ip)
         VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
            $user['id'],
            $institutionId ?? $user['institution_id'],
            $action,
            $entityType,
            $entityId,
            $details,
            request_ip(),
        ]
    );
}

/** Map a DB user row to a safe public payload. */
function public_user(array $u): array
{
    return [
        'id'              => (int) $u['id'],
        'prenom'          => $u['prenom'],
        'nom'             => $u['nom'],
        'photo'           => $u['photo'] ?? null,
        'categorie'       => $u['categorie'] ?? null,
        'institution_id'  => isset($u['institution_id']) ? (int) $u['institution_id'] : null,
        'institution_nom' => $u['institution_nom'] ?? null,
        'note_moyenne'    => isset($u['note_moyenne']) ? round((float) $u['note_moyenne'], 1) : null,
        'driver_status'   => $u['driver_status'] ?? null,
        'created_at'      => $u['created_at'] ?? null,
    ];
}
