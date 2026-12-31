<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    echo json_encode(['error' => 'Méthode non autorisée.']);
    exit;
}

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Headers: Content-Type');

$raw = file_get_contents('php://input', false, null, 0, 8001);
if (!is_string($raw) || strlen($raw) > 8000) {
    http_response_code(413);
    echo json_encode(['error' => 'Votre message est trop long.']);
    exit;
}
$payload = json_decode($raw, true);
$message = is_array($payload) ? trim((string)($payload['message'] ?? '')) : '';
if ($message === '' || mb_strlen($message) > 1000) {
    http_response_code(422);
    echo json_encode(['error' => 'Écrivez un message compris entre 1 et 1000 caractères.']);
    exit;
}

$faqPath = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'knowledge' . DIRECTORY_SEPARATOR . 'faq.json';
$servicesPath = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'knowledge' . DIRECTORY_SEPARATOR . 'services.json';
$faq = is_file($faqPath) ? json_decode((string)file_get_contents($faqPath), true) : [];
$services = is_file($servicesPath) ? json_decode((string)file_get_contents($servicesPath), true) : [];

$normalized = mb_strtolower(trim(preg_replace('/[^\pL\pN\s]/u', ' ', $message)));
$answer = null;
$matchedFaq = [];

foreach (is_array($faq) ? $faq : [] as $item) {
    $question = mb_strtolower((string)($item['question'] ?? ''));
    $terms = array_values(array_filter(explode(' ', preg_replace('/[^\pL\pN\s]/u', ' ', $question))));
    $score = 0;
    foreach ($terms as $term) {
        if (mb_strlen($term) >= 4 && mb_stripos($normalized, $term) !== false) {
            $score++;
        }
    }
    if ($score >= 2) {
        $matchedFaq[] = [(int)$score, (string)($item['answer'] ?? '')];
    }
}

if ($matchedFaq) {
    usort($matchedFaq, static fn($a, $b) => $b[0] <=> $a[0]);
    $answer = $matchedFaq[0][1];
}

if (!$answer) {
    $matchedServices = [];
    foreach (is_array($services) ? $services : [] as $service) {
        $name = mb_strtolower((string)($service['name'] ?? ''));
        if ($name !== '' && mb_stripos($normalized, $name) !== false) {
            $matchedServices[] = $service;
        }
    }
    if ($matchedServices) {
        $lines = [];
        foreach (array_slice($matchedServices, 0, 4) as $service) {
            $minimum = $service['minimum'];
            $price = $minimum === null
                ? 'Tarif sur demande'
                : number_format((float)$minimum, 0, ',', ' ') . ' FCFA et plus';
            $availability = !empty($service['availability']) ? ' — ' . $service['availability'] : '';
            $lines[] = $service['name'] . ' : ' . $price . $availability;
        }
        $answer = "Voici les prestations correspondantes :\n" . implode("\n", $lines);
    }
}

if (!$answer) {
    if (preg_match('/(prix|tarif|co[uû]te|budget)/u', $normalized)) {
        $answer = 'Les prestations visuelles commencent généralement entre 9 990 FCFA et 45 000 FCFA selon la complexité. Les prestations vidéo commencent à 10 000 FCFA. Pour un prix précis, dites-moi le service souhaité.';
    } elseif (preg_match('/(label|artiste|musicien|rappeur|talent)/u', $normalized)) {
        $answer = 'TAPÉ CRÉER accompagne les artistes et labels dans l’identité artistique, le développement, la communication, la coproduction et la visibilité.';
    } elseif (preg_match('/(contact|brief|projet|collaboration|entreprise|marque)/u', $normalized)) {
        $answer = 'Pour lancer une collaboration, utilisez la page Contact. Indiquez votre profil, le type de projet, vos objectifs et vos délais.';
    } else {
        $answer = 'Je peux vous aider à découvrir les services, tarifs, accompagnements, prestations et possibilités de collaboration de TAPÉ CRÉER. Quel est votre besoin précis ?';
    }
}

echo json_encode(['answer' => $answer, 'source' => 'knowledge-base'], JSON_UNESCAPED_UNICODE);
