import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

export type SitePage = 'maison' | 'art' | 'talents' | 'projets' | 'actualites';

const links: Array<{ href: string; label: string; page: SitePage }> = [
  { href: 'index.html#accueil', label: 'Ma maison', page: 'maison' },
  { href: 'art.html', label: 'Art', page: 'art' },
  { href: 'projets.html', label: 'Projets', page: 'projets' },
  { href: 'talents.html', label: 'Talents', page: 'talents' },
  { href: 'actualites.html', label: 'Actualités', page: 'actualites' }
];

interface SiteNavigationProps {
  active?: SitePage;
  children?: ReactNode;
}

export default function SiteNavigation({ active, children }: SiteNavigationProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, []);

  return (
    <>
      <button
        className="menu-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="site-navigation"
        aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
        onClick={() => setOpen((value) => !value)}
      >
        <span />
        <span />
      </button>
      <nav
        className={`primary-nav site-page-nav${open ? ' is-open' : ''}`}
        id="site-navigation"
        aria-label="Navigation principale"
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a')) setOpen(false);
        }}
      >
        {links.map((link) => (
          <a
            className="site-navigation-link"
            key={link.page}
            href={link.href}
            aria-current={link.page === active ? 'page' : undefined}
          >
            {link.label}
          </a>
        ))}
        {children}
      </nav>
    </>
  );
}
