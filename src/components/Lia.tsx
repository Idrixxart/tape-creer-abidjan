import React, { useEffect, useRef, useState } from 'react';
import { askLia, LiaAction, LiaMessage } from '../services/lia';

const STORAGE_KEY = 'tape_creer_lia_history_v1';
const INITIAL_MESSAGE: LiaMessage = {
  id: 'welcome',
  role: 'assistant',
  text: "Bonjour ! Je suis Lia, l'assistante IA de Tape Créer. Comment puis-je vous aider ?",
  timestamp: Date.now()
};

export default function Lia() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState([
    'Voir les services',
    'Calculer un devis',
    'Je veux me connecter',
    'Contacter Tape Créer'
  ]);
  const [messages, setMessages] = useState<LiaMessage[]>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as LiaMessage[];
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch {}
    return [INITIAL_MESSAGE];
  });
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {}
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  function executeActions(actions: LiaAction[]) {
    actions.forEach((action) => {
      switch (action.name) {
        case 'open_services':
          window.location.hash = 'services';
          break;
        case 'open_login': {
          const dialog = document.getElementById('login-dialog') as HTMLDialogElement | null;
          if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
          break;
        }
        case 'open_quote_calculator': {
          window.location.hash = 'services';
          window.setTimeout(() => {
            document.querySelector<HTMLElement>('[data-service-id="elaboration"]')?.click();
          }, 100);
          break;
        }
        case 'open_contact_form':
          window.location.hash = 'contact';
          break;
        case 'open_temps_tab':
          window.location.hash = 'services';
          break;
      }
    });
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || loading) return;
    const userMessage: LiaMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: message,
      timestamp: Date.now()
    };
    const history = [...messages, userMessage];
    setMessages(history);
    setLoading(true);
    const response = await askLia({
      message,
      history,
      currentPage: window.location.hash.slice(1) || 'accueil'
    });
    executeActions(response.actions);
    setMessages((current) => [
      ...current,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: response.reply,
        timestamp: Date.now()
      }
    ]);
    setSuggestions(response.suggestions);
    setLoading(false);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!input.trim()) return;
    void send(input);
    setInput('');
  }

  return (
    <div className={`lia ${open ? 'lia-open' : ''}`}>
      {open && (
        <section className="lia-panel" role="dialog" aria-label="Discussion avec Lia">
          <header className="lia-header">
            <div>
              <strong>Lia</strong>
              <span>Assistante Tape Créer</span>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer la discussion">×</button>
          </header>
          <div className="lia-messages" aria-live="polite">
            {messages.map((message) => (
              <p className={`lia-message lia-message-${message.role}`} key={message.id}>
                {message.text}
              </p>
            ))}
            {loading && <p className="lia-message lia-message-assistant">Lia écrit…</p>}
            <div ref={endRef} />
          </div>
          {!loading && suggestions.length > 0 && (
            <div className="lia-suggestions" aria-label="Suggestions">
              {suggestions.map((suggestion) => (
                <button type="button" key={suggestion} onClick={() => void send(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          )}
          <form className="lia-form" onSubmit={submit}>
            <label>
              <span>Votre message</span>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Posez une question à Lia..."
                maxLength={1000}
                aria-label="Message pour Lia"
              />
            </label>
            <button type="submit" disabled={loading || !input.trim()} aria-label="Envoyer">↗</button>
          </form>
        </section>
      )}
      <button
        className="lia-trigger"
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Fermer Lia' : 'Ouvrir Lia, assistante IA'}
      >
        <span>LIA</span>
      </button>
    </div>
  );
}
