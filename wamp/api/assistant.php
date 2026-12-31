<?php
declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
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
$payload = is_string($raw) ? json_decode($raw, true) : null;
$message = is_array($payload) ? trim((string)($payload['message'] ?? '')) : '';
if ($message === '' || mb_strlen($message) > 1000) {
    http_response_code(422);
    echo json_encode(['error' => 'Écrivez un message compris entre 1 et 1000 caractères.']);
    exit;
}

$projectRoot = dirname(__DIR__, 2);
$faqPath = $projectRoot . DIRECTORY_SEPARATOR . 'knowledge' . DIRECTORY_SEPARATOR . 'faq.json';
$servicesPath = $projectRoot . DIRECTORY_SEPARATOR . 'knowledge' . DIRECTORY_SEPARATOR . 'services.json';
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
        if (mb_strlen($term) >= 4 && mb_stripos($normalized, $term) !== false) $score++;
    }
    if ($score >= 2) $matchedFaq[] = [(int)$score, (string)($item['answer'] ?? '')];
}

if ($matchedFaq) {
    usort($matchedFaq, static fn($a, $b) => $b[0] <=> $a[0]);
    $answer = $matchedFaq[0][1];
}

if (!$answer) {
    $lines = [];
    foreach (is_array($services) ? $services : [] as $service) {
        $name = mb_strtolower((string)($service['name'] ?? ''));
        if ($name !== '' && mb_stripos($normalized, $name) !== false) {
            $minimum = $service['minimum'];
            $price = $minimum === null ? 'Tarif sur demande' : number_format((float)$minimum, 0, ',', ' ') . ' FCFA et plus';
            $availability = !empty($service['availability']) ? ' — ' . $service['availability'] : '';
            $lines[] = $service['name'] . ' : ' . $price . $availability;
        }
    }
    if ($lines) $answer = "Voici les prestations correspondantes :\n" . implode("\n", array_slice($lines, 0, 4));
}

if (!$answer) {
    if (preg_match('/(prix|tarif|co[uû]te|budget)/u', $normalized)) {
        $answer = 'Les prestations visuelles commencent généralement entre 9 990 FCFA et 45 000 FCFA. Les prestations vidéo commencent à 10 000 FCFA. Indiquez-moi le service souhaité pour vous orienter.';
    } elseif (preg_match('/(label|artiste|musicien|rappeur|talent)/u', $normalized)) {
        $answer = 'TAPÉ CRÉER accompagne les artistes et labels dans l’identité artistique, le développement, la communication, la coproduction et la visibilité.';
    } elseif (preg_match('/(contact|brief|projet|collaboration|entreprise|marque)/u', $normalized)) {
        $answer = 'Pour lancer une collaboration, utilisez la page Contact et indiquez votre profil, vos objectifs, vos délais et les livrables souhaités.';
    } else {
        $answer = 'Je peux vous aider à découvrir les services, tarifs, accompagnements et possibilités de collaboration de TAPÉ CRÉER. Quel est votre besoin précis ?';
    }
}

echo json_encode(['answer' => $answer, 'source' => 'knowledge-base'], JSON_UNESCAPED_UNICODE);
