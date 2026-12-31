<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Méthode non autorisée.']);
    exit;
}

function load_env(string $path): void {
    if (!is_file($path)) return;
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!$lines) return;
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) continue;
        [$name, $value] = array_pad(explode('=', $line, 2), 2, '');
        $name = trim($name);
        $value = trim($value, " \t\n\r\0\x0B\"'");
        if ($name !== '' && getenv($name) === false) {
            putenv("$name=$value");
            $_ENV[$name] = $value;
        }
    }
}

$rootDir = dirname(__DIR__);
$candidates = [dirname(__DIR__), dirname(__DIR__, 2)];
foreach ($candidates as $dir) {
    if (is_dir($dir . '/knowledge')) {
        $rootDir = $dir;
        break;
    }
}
load_env($rootDir . '/.env');

$apiKey = getenv('GEMINI_API_KEY') ?: ($_ENV['GEMINI_API_KEY'] ?? '');
$model = getenv('GEMINI_MODEL') ?: ($_ENV['GEMINI_MODEL'] ?? 'gemini-3.1-flash-lite-preview');
if ($apiKey === '') {
    echo json_encode([
        'reply' => 'Lia est temporairement indisponible (clé API non configurée). Vous pouvez utiliser le menu pour accéder aux Services, au calculateur de devis ou au formulaire de contact.',
        'actions' => [],
        'suggestions' => ['Voir les services', 'Calculer un devis', 'Contacter Tape Créer'],
        'fallback' => true
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$payload = json_decode(file_get_contents('php://input') ?: '{}', true);
$userMessage = trim((string)($payload['message'] ?? ''));
$history = is_array($payload['history'] ?? null) ? $payload['history'] : [];
$currentPage = (string)($payload['currentPage'] ?? 'accueil');
if ($userMessage === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Message vide.']);
    exit;
}

$servicesJson = @file_get_contents($rootDir . '/knowledge/services.json') ?: '[]';
$faqJson = @file_get_contents($rootDir . '/knowledge/faq.json') ?: '[]';
$systemPrompt = <<<PROMPT
Tu es Lia, l'assistante IA officielle du site Tape Créer.
Ton rôle est d'aider les visiteurs en français, de manière claire, chaleureuse, concise et professionnelle.

Règles strictes :
1. Base tes réponses UNIQUEMENT sur les services et FAQ ci-dessous. Si une information manque, dis-le honnêtement et propose le calculateur ou le formulaire de contact.
2. Lorsque l'utilisateur demande de voir les services, se connecter, calculer un devis ou contacter l'équipe, appelle la fonction correspondante.
3. Si l'utilisateur écrit « Je veux me connecter », appelle impérativement open_login et confirme que la fenêtre est ouverte.
4. Adapte tes recommandations aux besoins exprimés.
5. Page actuelle : {$currentPage}.

Services disponibles (JSON) :
{$servicesJson}

FAQ (JSON) :
{$faqJson}
PROMPT;

$contents = [];
foreach (array_slice($history, -10) as $turn) {
    $role = ($turn['role'] ?? 'user') === 'assistant' ? 'model' : 'user';
    $text = trim((string)($turn['text'] ?? ''));
    if ($text !== '') $contents[] = ['role' => $role, 'parts' => [['text' => $text]]];
}
$contents[] = ['role' => 'user', 'parts' => [['text' => $userMessage]]];

$tools = [[
    'functionDeclarations' => [
        ['name' => 'open_services', 'description' => 'Ouvre la page Services.', 'parameters' => ['type' => 'OBJECT', 'properties' => new stdClass()]],
        ['name' => 'open_temps_tab', 'description' => 'Ouvre l’onglet Temps s’il existe.', 'parameters' => ['type' => 'OBJECT', 'properties' => new stdClass()]],
        ['name' => 'open_login', 'description' => 'Ouvre la fenêtre de connexion.', 'parameters' => ['type' => 'OBJECT', 'properties' => new stdClass()]],
        ['name' => 'open_quote_calculator', 'description' => 'Ouvre le calculateur de devis.', 'parameters' => ['type' => 'OBJECT', 'properties' => new stdClass()]],
        ['name' => 'open_contact_form', 'description' => 'Ouvre le formulaire de contact.', 'parameters' => ['type' => 'OBJECT', 'properties' => new stdClass()]]
    ]
]];

$requestBody = [
    'systemInstruction' => ['parts' => [['text' => $systemPrompt]]],
    'contents' => $contents,
    'tools' => $tools,
    'generationConfig' => ['temperature' => 0.4, 'maxOutputTokens' => 450]
];
$url = sprintf('https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s', rawurlencode($model), rawurlencode($apiKey));

$ch = curl_init($url);
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
    CURLOPT_POSTFIELDS => json_encode($requestBody, JSON_UNESCAPED_UNICODE),
    CURLOPT_TIMEOUT => 20,
    CURLOPT_SSL_VERIFYPEER => true
]);
$response = curl_exec($ch);
$httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlError = curl_error($ch);
curl_close($ch);

if ($response === false || $httpCode === 429 || $httpCode >= 500 || $httpCode === 404) {
    $reply = $httpCode === 429
        ? 'Le quota gratuit de Lia est momentanément atteint.'
        : 'Je rencontre une difficulté technique pour joindre Gemini en ce moment.';
    $actions = [];
    if (preg_match('/connect|login|connexion/i', $userMessage)) {
        $actions[] = ['name' => 'open_login', 'args' => []];
        $reply = 'J’ouvre la fenêtre de connexion pour vous.';
    }
    echo json_encode([
        'reply' => $reply,
        'actions' => $actions,
        'suggestions' => ['Voir les services', 'Je veux me connecter', 'Calculer un devis', 'Contacter Tape Créer'],
        'fallback' => true,
        'debug' => $curlError ?: "HTTP $httpCode"
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$data = json_decode($response, true);
$parts = $data['candidates'][0]['content']['parts'] ?? [];
$replyParts = [];
$actions = [];
foreach ($parts as $part) {
    if (isset($part['text']) && trim($part['text']) !== '') $replyParts[] = trim($part['text']);
    if (isset($part['functionCall']['name'])) {
        $actions[] = ['name' => $part['functionCall']['name'], 'args' => $part['functionCall']['args'] ?? []];
    }
}
$reply = implode("\n\n", $replyParts);
if ($reply === '' && $actions) {
    $names = array_column($actions, 'name');
    if (in_array('open_login', $names, true)) $reply = 'J’ouvre la fenêtre de connexion pour vous.';
    elseif (in_array('open_services', $names, true)) $reply = 'Je vous ouvre la page Services.';
    elseif (in_array('open_quote_calculator', $names, true)) $reply = 'J’ouvre le calculateur de devis.';
    elseif (in_array('open_contact_form', $names, true)) $reply = 'J’ouvre le formulaire de contact.';
}
if ($reply === '') $reply = 'Je n’ai pas trouvé de réponse précise. Pouvez-vous reformuler votre question ?';

echo json_encode([
    'reply' => $reply,
    'actions' => $actions,
    'suggestions' => ['Quels sont vos services ?', 'Calculer un devis', 'Contacter Tape Créer'],
    'fallback' => false
], JSON_UNESCAPED_UNICODE);
