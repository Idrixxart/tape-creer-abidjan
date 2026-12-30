import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { ReactNode } from 'react';
import useReducedMotion from '../hooks/useReducedMotion';

export function PageIntro({
  index,
  kicker,
  title,
  description,
  children
}: {
  index: string;
  kicker: string;
  title: ReactNode;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section className="page-intro editorial-reveal">
      <span className="page-intro-index">{index} / TAPÉ CRÉER</span>
      <p className="page-eyebrow">{kicker}</p>
      <h1>{title}</h1>
      <p className="page-intro-copy">{description}</p>
      {children}
    </section>
  );
}

export function SectionHead({
  index,
  eyebrow,
  title,
  description
}: {
  index: string;
  eyebrow: string;
  title: ReactNode;
  description?: string;
}) {
  return (
    <header className="content-section-head editorial-reveal">
      <p className="page-eyebrow">{index} / {eyebrow}</p>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </header>
  );
}

export function EditorialCard({
  className,
  children
}: {
  className: string;
  children: ReactNode;
}) {
  return <article className={`editorial-card editorial-reveal ${className}`}>{children}</article>;
}

export function EditorialFilter({
  selected,
  onSelect,
  children
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`editorial-filter${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      {children}
    </button>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="content-empty">
      <span aria-hidden="true">✳</span>
      <p>{children}</p>
    </div>
  );
}

export function ContentNotice({ children }: { children: ReactNode }) {
  return <p className="content-notice" role="status">{children}</p>;
}

export function useEditorialMotion<T extends HTMLElement = HTMLDivElement>() {
  const rootRef = useRef<T>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const root = rootRef.current;
    if (!root || reducedMotion) return;
    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.editorial-reveal', root).forEach((element) => {
        gsap.fromTo(
          element,
          { autoAlpha: 0, y: 25 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.75,
            ease: 'power2.out',
            scrollTrigger: { trigger: element, start: 'top 90%', once: true }
          }
        );
      });
    }, root);

    return () => context.revert();
  }, [reducedMotion]);

  return rootRef;
}

export function safeExternalUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

export function splitLines(value: string) {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}
