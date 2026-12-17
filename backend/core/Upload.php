<?php
/**
 * Secure image upload handling.
 */
final class Upload
{
    public static function image(?array $file, string $subdir, ?int $maxMb = null): string
    {
        if (!$file || ($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            throw new HttpException(422, 'FILE_REQUIRED', 'Aucun fichier reçu.');
        }
        if ($file['error'] !== UPLOAD_ERR_OK) {
            throw new HttpException(422, 'UPLOAD_ERROR', 'Échec du téléversement.');
        }
        $limitMb = $maxMb ?? (int) Config::get('uploads.max_mb', 2);
        $maxBytes = $limitMb * 1024 * 1024;
        if ($file['size'] > $maxBytes) {
            throw new HttpException(422, 'FILE_TOO_LARGE', 'Fichier trop volumineux (max ' . $limitMb . ' Mo).');
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']);
        $allowed = Config::get('uploads.mimes', []);
        if (!in_array($mime, $allowed, true)) {
            throw new HttpException(422, 'FILE_TYPE', 'Format non autorisé (JPG, PNG ou WebP).');
        }
        $extMap = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        $ext = $extMap[$mime] ?? 'jpg';

        $dir = rtrim(Config::get('uploads.dir'), '/\\') . DIRECTORY_SEPARATOR . trim($subdir, '/\\');
        if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
            throw new HttpException(500, 'UPLOAD_DIR', 'Dossier de téléversement indisponible.');
        }
        $name = bin2hex(random_bytes(16)) . '.' . $ext;
        $target = $dir . DIRECTORY_SEPARATOR . $name;
        if (!move_uploaded_file($file['tmp_name'], $target)) {
            throw new HttpException(500, 'UPLOAD_MOVE', 'Impossible d\'enregistrer le fichier.');
        }
        @chmod($target, 0644);
        return rtrim(Config::get('uploads.url'), '/') . '/' . trim($subdir, '/\\') . '/' . $name;
    }

    public static function remove(?string $relativePath): void
    {
        if (!$relativePath) {
            return;
        }
        $prefix = rtrim(Config::get('uploads.url'), '/') . '/';
        if (strpos($relativePath, $prefix) !== 0) {
            return;
        }
        $rel = substr($relativePath, strlen($prefix));
        $full = rtrim(Config::get('uploads.dir'), '/\\') . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
        if (is_file($full)) {
            @unlink($full);
        }
    }
}
