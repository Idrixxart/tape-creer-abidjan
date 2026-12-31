import React, { useEffect, useRef, useState } from 'react';
import { askLia as askLiaService } from '../services/lia';

type LiaMessage = {
  role: 'lia' | 'user';
  text: string;
};


export default function Lia() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<LiaMessage[]>([
    { role: 'lia', text: 'Bonjour, je suis LIA. Comment puis-je vous orienter dans les univers TAPÉ CRÉER ?' }
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [messages, open]);

  async function send(event?: React.FormEvent) {
    event?.preventDefault();
    const message = input.trim();
    if (!message || loading) return;
    setMessages((current) => [...current, { role: 'user', text: message }]);
    setInput('');
    setLoading(true);
    const result = await askLiaService(message);
    setMessages((current) => [...current, { role: 'lia', text: result.answer }]);
    setLoading(false);
  }

  return (
    <div className={`lia ${open ? 'lia-open' : ''}`}>
      {open && (
        <section className="lia-panel" role="dialog" aria-label="Assistant LIA">
          <header className="lia-header">
            <div>
              <strong>LIA</strong>
              <span>Assistante TAPÉ CRÉER</span>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer LIA">×</button>
          </header>
          <div className="lia-messages" aria-live="polite">
            {messages.map((message, index) => (
              <p className={`lia-message lia-message-${message.role}`} key={`${message.role}-${index}`}>
                {message.text}
              </p>
            ))}
            {loading && <p className="lia-message lia-message-lia">LIA réfléchit…</p>}
            <div ref={endRef} />
          </div>
          <form className="lia-form" onSubmit={send}>
            <label>
              <span>Votre message</span>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ex. Quel est le tarif d’un logo ?"
                maxLength={1000}
              />
            </label>
            <button type="submit" aria-label="Envoyer">↗</button>
          </form>
        </section>
      )}
      <button className="lia-trigger" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? 'Fermer LIA' : 'Ouvrir LIA'}>
        <span>LIA</span>
      </button>
    </div>
  );
}
