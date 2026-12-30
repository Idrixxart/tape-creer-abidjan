<?php
declare(strict_types=1);

use PHPMailer\PHPMailer\Exception as MailException;
use PHPMailer\PHPMailer\PHPMailer;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$recipient = 'bonjour@tapecreer.art';

function respond(int $status, string $message, array $headers = []): never
{
    http_response_code($status);
    foreach ($headers as $name => $value) {
        header($name . ': ' . $value);
    }
    echo json_encode(['message' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    echo json_encode(['email' => $recipient], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: GET, POST');
    respond(405, 'Cette adresse accepte uniquement l’envoi du formulaire.');
}

if (str_contains(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
    $payload = json_decode((string) file_get_contents('php://input'), true);
} else {
    $payload = $_POST;
}

if (!is_array($payload)) {
    respond(400, 'Le formulaire n’a pas pu être lu. Vérifiez les champs et réessayez.');
}

if (!empty($payload['website'])) {
    respond(200, 'Votre message a bien été envoyé. Merci.');
}

$name = trim((string) ($payload['name'] ?? ''));
$email = trim((string) ($payload['email'] ?? ''));
$subject = trim((string) ($payload['subject'] ?? ''));
$message = trim((string) ($payload['message'] ?? ''));
$startedAt = filter_var($payload['started_at'] ?? null, FILTER_VALIDATE_INT);
$nowMilliseconds = (int) floor(microtime(true) * 1000);
$allowedSubjects = [
    'Proposer un projet artistique',
    'Imaginer une collaboration',
    'Parler d’une production',
    "Parler d'une production",
    'Autre idée'
];

if (
    $name === '' || mb_strlen($name) > 160 ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254 ||
    !in_array($subject, $allowedSubjects, true) ||
    $message === '' || mb_strlen($message) > 10000 ||
    $startedAt === false || $startedAt > $nowMilliseconds - 3000 ||
    $startedAt < $nowMilliseconds - 86400000
) {
    respond(422, 'Vérifiez votre nom, votre adresse e-mail, le sujet et votre message, puis réessayez.');
}

$projectRoot = dirname(__DIR__);
$autoloadPath = $projectRoot . DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR . 'autoload.php';
$configPath = getenv('TAPE_CONTACT_CONFIG')
    ?: dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'config' . DIRECTORY_SEPARATOR . 'tape-creer-mail.php';

if (!is_file($autoloadPath) || !is_readable($autoloadPath) || !is_file($configPath) || !is_readable($configPath)) {
    error_log('Contact SMTP indisponible : dépendances ou configuration externe absentes.');
    respond(503, 'L’envoi e-mail n’est pas encore configuré. Votre application de messagerie peut préparer le message.');
}

require $autoloadPath;

try {
    $config = require $configPath;
} catch (Throwable $exception) {
    error_log('Contact SMTP indisponible : la configuration externe ne peut pas être chargée.');
    respond(503, 'L’envoi e-mail n’est pas encore configuré. Votre application de messagerie peut préparer le message.');
}

$requiredConfig = ['host', 'port', 'username', 'password', 'encryption', 'from_email', 'from_name'];
if (
    !is_array($config) ||
    array_diff($requiredConfig, array_keys($config)) ||
    !is_string($config['host'] ?? null) || trim($config['host']) === '' ||
    !is_int($config['port'] ?? null) || $config['port'] < 1 || $config['port'] > 65535 ||
    !is_string($config['username'] ?? null) || trim($config['username']) === '' ||
    !is_string($config['password'] ?? null) || $config['password'] === '' ||
    !in_array($config['encryption'] ?? null, ['tls', 'ssl'], true) ||
    !is_string($config['from_email'] ?? null) || !filter_var($config['from_email'], FILTER_VALIDATE_EMAIL) ||
    !is_string($config['from_name'] ?? null) || trim($config['from_name']) === ''
) {
    error_log('Contact SMTP indisponible : les paramètres de configuration externe sont incomplets ou invalides.');
    respond(503, 'L’envoi e-mail n’est pas encore configuré. Votre application de messagerie peut préparer le message.');
}

$rateLimitDirectory = $config['rate_limit_directory']
    ?? sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'tape-creer-contact-rate-limit';
if (!is_string($rateLimitDirectory) || trim($rateLimitDirectory) === '') {
    error_log('Contact SMTP indisponible : le dossier de limitation du formulaire est invalide.');
    respond(503, 'Le formulaire est temporairement indisponible. Réessayez plus tard.');
}

if (!is_dir($rateLimitDirectory) && !@mkdir($rateLimitDirectory, 0700, true) && !is_dir($rateLimitDirectory)) {
    error_log('Contact SMTP indisponible : impossible de préparer le dossier de limitation du formulaire.');
    respond(503, 'Le formulaire est temporairement indisponible. Réessayez plus tard.');
}

$clientIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rateLimitFile = rtrim($rateLimitDirectory, DIRECTORY_SEPARATOR)
    . DIRECTORY_SEPARATOR . hash('sha256', $clientIp) . '.json';
$rateLimitHandle = @fopen($rateLimitFile, 'c+');
if ($rateLimitHandle === false || !flock($rateLimitHandle, LOCK_EX)) {
    if (is_resource($rateLimitHandle)) {
        fclose($rateLimitHandle);
    }
    error_log('Contact SMTP indisponible : impossible de vérifier la limite d’envoi du formulaire.');
    respond(503, 'Le formulaire est temporairement indisponible. Réessayez plus tard.');
}

$windowSeconds = 3600;
$maximumSubmissions = 5;
$timestamps = json_decode((string) stream_get_contents($rateLimitHandle), true);
$timestamps = is_array($timestamps)
    ? array_values(array_filter($timestamps, static fn ($timestamp): bool => is_int($timestamp) && $timestamp > time() - $windowSeconds))
    : [];

if (count($timestamps) >= $maximumSubmissions) {
    $retryAfter = max(1, $timestamps[0] + $windowSeconds - time());
    flock($rateLimitHandle, LOCK_UN);
    fclose($rateLimitHandle);
    respond(
        429,
        'La limite de messages est atteinte pour le moment. Réessayez un peu plus tard.',
        ['Retry-After' => (string) $retryAfter]
    );
}

$timestamps[] = time();
$serializedTimestamps = json_encode($timestamps);
rewind($rateLimitHandle);
if (
    !is_string($serializedTimestamps) ||
    !ftruncate($rateLimitHandle, 0) ||
    fwrite($rateLimitHandle, $serializedTimestamps) !== strlen($serializedTimestamps) ||
    !fflush($rateLimitHandle)
) {
    flock($rateLimitHandle, LOCK_UN);
    fclose($rateLimitHandle);
    error_log('Contact SMTP indisponible : impossible d’enregistrer la limite d’envoi du formulaire.');
    respond(503, 'Le formulaire est temporairement indisponible. Réessayez plus tard.');
}
flock($rateLimitHandle, LOCK_UN);
fclose($rateLimitHandle);

$mailer = new PHPMailer(true);

try {
    $mailer->isSMTP();
    $mailer->Host = $config['host'];
    $mailer->SMTPAuth = true;
    $mailer->Username = $config['username'];
    $mailer->Password = $config['password'];
    $mailer->SMTPSecure = $config['encryption'] === 'ssl'
        ? PHPMailer::ENCRYPTION_SMTPS
        : PHPMailer::ENCRYPTION_STARTTLS;
    $mailer->Port = $config['port'];
    $mailer->CharSet = PHPMailer::CHARSET_UTF8;
    $mailer->Timeout = 15;
    $mailer->SMTPDebug = 0;
    $mailer->setFrom($config['from_email'], $config['from_name']);
    $mailer->addAddress($recipient);
    $mailer->addReplyTo($email, $name);
    $mailer->Subject = '[TAPÉ CRÉER] ' . $subject;
    $mailer->Body = "Nom : {$name}\nE-mail : {$email}\n\n{$message}";
    $mailer->AltBody = $mailer->Body;
    $mailer->send();
} catch (MailException $exception) {
    $diagnostic = str_replace(
        [$config['password'], $config['username'], "\r", "\n"],
        ['[masqué]', '[masqué]', ' ', ' '],
        $exception->getMessage()
    );
    error_log('Contact SMTP : échec de remise du message (' . mb_substr($diagnostic, 0, 500) . ').');
    respond(503, 'L’envoi e-mail est momentanément indisponible. Votre application de messagerie peut préparer le message.');
} catch (Throwable $exception) {
    error_log('Contact SMTP : erreur inattendue pendant l’envoi (' . get_class($exception) . ').');
    respond(503, 'L’envoi e-mail est momentanément indisponible. Votre application de messagerie peut préparer le message.');
}

respond(200, 'Votre message a bien été remis au serveur e-mail. Merci.');
