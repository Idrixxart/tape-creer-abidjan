export type LiaAnswer = {
  answer: string;
  source: 'api' | 'knowledge-base';
};

export async function askLia(message: string): Promise<LiaAnswer> {
  const hostname = window.location.hostname;
  const canUsePhpApi = hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.local');
  if (canUsePhpApi) {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/assistant.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
      });
      if (response.ok) {
        const data = await response.json();
        if (typeof data.answer === 'string') {
          return { answer: data.answer, source: 'api' };
        }
      }
    } catch {
      // Static or unavailable PHP hosting falls back to public knowledge files.
    }
  }

  const normalized = message.toLocaleLowerCase('fr');
  try {
    const [faqResponse, servicesResponse] = await Promise.all([
      fetch(`${import.meta.env.BASE_URL}knowledge/faq.json`, { headers: { Accept: 'application/json' } }),
      fetch(`${import.meta.env.BASE_URL}knowledge/services.json`, { headers: { Accept: 'application/json' } })
    ]);
    if (faqResponse.ok && servicesResponse.ok) {
      const faq = await faqResponse.json();
      const services = await servicesResponse.json();
      const match = faq.find((item: { question: string }) =>
        item.question.toLocaleLowerCase('fr').split(/\W+/).filter((word: string) => word.length > 4).some((word: string) => normalized.includes(word))
      );
      if (match) return { answer: match.answer, source: 'knowledge-base' };
      const serviceMatch = services.find((service: { name: string }) => {
        const name = service.name.toLocaleLowerCase('fr');
        if (normalized.includes(name)) return true;
        const keyWords = name.split(/\W+/).filter((word: string) => word.length >= 4);
        return keyWords.some((word: string) => normalized.includes(word));
      });
      if (serviceMatch) {
        const answer = serviceMatch.minimum === null
          ? `${serviceMatch.name} est disponible sur demande. ${serviceMatch.availability ? 'Information : ' + serviceMatch.availability + '.' : ''}`
          : `${serviceMatch.name} commence à ${serviceMatch.minimum.toLocaleString('fr-FR')} FCFA. Vous pouvez consulter une estimation détaillée dans la page Services.`;
        return { answer, source: 'knowledge-base' };
      }
    }
  } catch {
    // Keep a final built-in fallback.
  }

  if (/prix|tarif|co[uû]te|budget/.test(normalized)) {
    return { answer: 'Les prestations visuelles commencent entre 9 990 FCFA et 45 000 FCFA selon la complexité. Les prestations vidéo commencent à 10 000 FCFA.', source: 'knowledge-base' };
  }
  if (/label|artiste|musicien|rappeur|talent/.test(normalized)) {
    return { answer: 'TAPÉ CRÉER accompagne les artistes et labels dans leur identité artistique, leur développement, leur communication, leur coproduction et leur visibilité.', source: 'knowledge-base' };
  }
  return { answer: 'Je peux vous aider à découvrir nos services, tarifs, accompagnements et possibilités de collaboration. Quel est votre besoin précis ?', source: 'knowledge-base' };
}
