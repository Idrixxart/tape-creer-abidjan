<?php
declare(strict_types=1);

const MAX_BODY_BYTES = 12000;
const RATE_LIMIT_REQUESTS = 4;
const RATE_LIMIT_WINDOW = 900;

ini_set('display_errors', '0');

function respond(int $status, string $message): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => $message], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function env_value(string $key): string
{
    $value = getenv($key);
    return $value === false ? '' : trim($value);
}

function consume_rate_limit(string $ip, string $salt): bool
{
    $directory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'tape-creer-contact-limit';
    if (!is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Cannot initialize rate limiter.');
    }

    $file = $directory . DIRECTORY_SEPARATOR . hash('sha256', $salt . $ip) . '.json';
    $handle = fopen($file, 'c+');
    if ($handle === false) {
        throw new RuntimeException('Cannot open rate limit record.');
    }

    try {
        if (!flock($handle, LOCK_EX)) {
            throw new RuntimeException('Cannot lock rate limit record.');
        }
        $raw = stream_get_contents($handle);
        $record = is_string($raw) ? json_decode($raw, true) : null;
        $now = time();
        $activeWindow = is_array($record) && isset($record['start'], $record['count'])
            && is_int($record['start']) && is_int($record['count'])
            && ($now - $record['start']) >= 0
            && ($now - $record['start']) < RATE_LIMIT_WINDOW;
        $windowStart = $activeWindow ? $record['start'] : $now;
        $count = $activeWindow ? $record['count'] : 0;
        if ($count >= RATE_LIMIT_REQUESTS) {
            return false;
        }

        $next = json_encode(['start' => $windowStart, 'count' => $count + 1]);
        if (!is_string($next) || !rewind($handle) || !ftruncate($handle, 0) || fwrite($handle, $next) !== strlen($next)) {
            throw new RuntimeException('Cannot update rate limit record.');
        }
        return true;
    } finally {
        flock($handle, LOCK_UN);
        fclose($handle);
    }
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$originParts = is_string($origin) ? parse_url($origin) : false;
$allowedOrigins = array_values(array_filter(array_map('trim', explode(',', env_value('CONTACT_ALLOWED_ORIGINS')))));
if ($origin === '' || $originParts === false
    || ($originParts['scheme'] ?? '') !== 'https'
    || !isset($originParts['host'])
    || array_intersect(['user', 'pass', 'path', 'query', 'fragment'], array_keys($originParts)) !== []
    || !in_array($origin, $allowedOrigins, true)) {
    respond(403, 'Origine non autorisée.');
}

header('Access-Control-Allow-Origin: ' . $origin);
header('Vary: Origin');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Max-Age: 600');

$isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
if (!$isHttps) {
    respond(426, 'La connexion sécurisée HTTPS est requise.');
}
header('Strict-Transport-Security: max-age=31536000');

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if ($method !== 'POST') {
    header('Allow: POST, OPTIONS');
    respond(405, 'Méthode non autorisée.');
}

$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
if ($contentType !== 'application/json') {
    respond(415, 'Format de requête non pris en charge.');
}
$contentLength = filter_var($_SERVER['CONTENT_LENGTH'] ?? '0', FILTER_VALIDATE_INT);
if ($contentLength === false || $contentLength > MAX_BODY_BYTES) {
    respond(413, 'La demande est trop volumineuse.');
}
$rawBody = file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
if (!is_string($rawBody) || strlen($rawBody) > MAX_BODY_BYTES) {
    respond(413, 'La demande est trop volumineuse.');
}
$data = json_decode($rawBody, true);
if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
    respond(400, 'La demande est invalide.');
}

$name = trim(is_string($data['name'] ?? null) ? $data['name'] : '');
$email = trim(is_string($data['email'] ?? null) ? $data['email'] : '');
$phone = trim(is_string($data['phone'] ?? null) ? $data['phone'] : '');
$service = trim(is_string($data['service'] ?? null) ? $data['service'] : '');
$profile = trim(is_string($data['profile'] ?? null) ? $data['profile'] : '');
$requestSubject = trim(is_string($data['subject'] ?? null) ? $data['subject'] : '');
$message = trim(is_string($data['message'] ?? null) ? $data['message'] : '');
$honeypot = trim(is_string($data['company_website'] ?? null) ? $data['company_website'] : '');

if ($honeypot !== '') {
    respond(400, 'La demande n’a pas pu être traitée.');
}
if (strlen($name) < 2 || strlen($name) > 240
    || strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false
    || preg_match('/^[+0-9().\s-]{6,30}$/D', $phone) !== 1
    || strlen($requestSubject) < 2 || strlen($requestSubject) > 140
    || !in_array($profile, ['Entreprise', 'Artiste', 'Organisateur d’événements', 'Autre'], true)
    || strlen($message) < 10 || strlen($message) > 8000) {
    respond(422, 'Vérifie les champs du formulaire et réessaie.');
}
$recipient = env_value('CONTACT_TO');
$sender = env_value('CONTACT_FROM');
$salt = env_value('CONTACT_RATE_LIMIT_SALT');
if ($recipient === '' || filter_var($recipient, FILTER_VALIDATE_EMAIL) === false
    || $sender === '' || filter_var($sender, FILTER_VALIDATE_EMAIL) === false
    || strlen($salt) < 32 || !function_exists('mail')) {
    respond(503, 'Le service de contact n’est pas encore configuré.');
}

$ip = $_SERVER['REMOTE_ADDR'] ?? '';
if ($ip === '') {
    respond(400, 'La demande n’a pas pu être traitée.');
}
try {
    if (!consume_rate_limit($ip, $salt)) {
        header('Retry-After: ' . RATE_LIMIT_WINDOW);
        respond(429, 'Trop de demandes. Réessaie un peu plus tard.');
    }
} catch (RuntimeException $error) {
    error_log($error->getMessage());
    respond(503, 'Le service de contact est temporairement indisponible.');
}

$subject = '=?UTF-8?B?' . base64_encode('Nouvelle demande via Tapé Créer') . '?=';
$body = implode("\n", [
    'Nouvelle demande reçue depuis le site Tapé Créer.',
    '',
    'Nom : ' . $name,
    'E-mail : ' . $email,
    'Téléphone : ' . ($phone !== '' ? $phone : 'Non renseigné'),
    'Profil : ' . $profile,
    'Objet : ' . $requestSubject,
    '',
    'Projet :',
    $message,
]);
$headers = implode("\r\n", [
    'From: Tapé Créer <' . $sender . '>',
    'Reply-To: ' . $email,
    'Content-Type: text/plain; charset=UTF-8',
]);

if (!mail($recipient, $subject, $body, $headers)) {
    error_log('Tapé Créer contact message could not be handed to the configured mail transport.');
    respond(502, 'Le message n’a pas pu être transmis. Réessaie plus tard.');
}
respond(200, 'Merci, ta demande a bien été envoyée.');
