export type LiaActionName =
  | 'open_services'
  | 'open_temps_tab'
  | 'open_login'
  | 'open_quote_calculator'
  | 'open_contact_form';

export interface LiaAction {
  name: LiaActionName;
  args?: Record<string, unknown>;
}

export interface LiaMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

export interface LiaResponse {
  reply: string;
  actions: LiaAction[];
  suggestions: string[];
  fallback?: boolean;
}

const API_URL = import.meta.env.VITE_LIA_API_URL || '/api/assistant.php';

export async function askLia(params: {
  message: string;
  history: LiaMessage[];
  currentPage?: string;
}): Promise<LiaResponse> {
  const hostname = window.location.hostname;
  const canUsePhpApi = hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.local');
  if (canUsePhpApi) {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: params.message,
          history: params.history.slice(-10).map((message) => ({
            role: message.role,
            text: message.text
          })),
          currentPage: params.currentPage ?? 'accueil'
        })
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as Partial<LiaResponse>;
      return {
        reply: typeof data.reply === 'string' ? data.reply : 'Je suis temporairement indisponible.',
        actions: Array.isArray(data.actions) ? data.actions : [],
        suggestions: Array.isArray(data.suggestions)
          ? data.suggestions
          : ['Voir les services', 'Calculer un devis', 'Je veux me connecter'],
        fallback: Boolean(data.fallback)
      };
    } catch {
      return askLocalKnowledge(params.message);
    }
  }
  return askLocalKnowledge(params.message);
}

async function askLocalKnowledge(message: string): Promise<LiaResponse> {
  const normalized = message.toLocaleLowerCase('fr');
  if (/connect|connexion|se connecter|espace client|login/.test(normalized)) {
    return fallbackResponse('Je peux ouvrir la fenêtre de connexion pour vous.', [{ name: 'open_login', args: {} }]);
  }
  if (/devis|prix|tarif|budget/.test(normalized)) {
    return fallbackResponse('Je vous ouvre le calculateur de devis pour estimer votre projet.', [{ name: 'open_quote_calculator', args: {} }]);
  }
  if (/contact|contacter|email|téléphone/.test(normalized)) {
    return fallbackResponse('Je vous ouvre le formulaire de contact.', [{ name: 'open_contact_form', args: {} }]);
  }
  if (/service|design|graphique|motion|vidéo|web|application/.test(normalized)) {
    return fallbackResponse('Je vous ouvre les services Tape Créer.', [{ name: 'open_services', args: {} }]);
  }
  try {
    const [faqResponse, servicesResponse] = await Promise.all([
      fetch(`${import.meta.env.BASE_URL}knowledge/faq.json`),
      fetch(`${import.meta.env.BASE_URL}knowledge/services.json`)
    ]);
    if (faqResponse.ok && servicesResponse.ok) {
      const faq = await faqResponse.json() as Array<{ question: string; reponse: string }>;
      const services = await servicesResponse.json() as Array<{ nom: string; description: string; delai_moyen: string }>;

      const faqMatch = faq.find((item) =>
        item.question.toLocaleLowerCase('fr').split(/\W+/)
          .filter((word) => word.length > 4)
          .some((word) => normalized.includes(word))
      );
      if (faqMatch) {
        return fallbackResponse(faqMatch.reponse);
      }

      const serviceMatch = services.find((service) =>
        normalized.includes(service.nom.toLocaleLowerCase('fr')) ||
        service.nom.toLocaleLowerCase('fr').split(/\W+/).some((word) => word.length > 4 && normalized.includes(word))
      );
      if (serviceMatch) {
        return fallbackResponse(`${serviceMatch.nom} : ${serviceMatch.description} Délai moyen : ${serviceMatch.delai_moyen}.`);
      }
    }
  } catch {
    // The final built-in fallback remains below.
  }

  if (/devis|prix|tarif|budget/.test(normalized)) {
    return fallbackResponse('Vous pouvez utiliser le calculateur de devis directement sur le site pour obtenir une estimation rapide.');
  }
  if (/connect|connexion|espace client/.test(normalized)) {
    return fallbackResponse('Je peux ouvrir la fenêtre de connexion pour vous.', [{ name: 'open_login', args: {} }]);
  }
  if (/contact|contacter|email|téléphone/.test(normalized)) {
    return fallbackResponse('Je vous ouvre le formulaire de contact.', [{ name: 'open_contact_form', args: {} }]);
  }
  if (/service|design|graphique|motion|vidéo|web|application/.test(normalized)) {
    return fallbackResponse('Je vous ouvre les services Tape Créer.', [{ name: 'open_services', args: {} }]);
  }
  return fallbackResponse('Je peux vous aider à découvrir nos services, à obtenir un devis ou à vous mettre en relation avec l’équipe Tape Créer.');
}

function fallbackResponse(reply: string, actions: LiaAction[] = []): LiaResponse {
  return {
    reply,
    actions,
    suggestions: ['Voir les services', 'Calculer un devis', 'Je veux me connecter', 'Contacter Tape Créer'],
    fallback: true
  };
}
