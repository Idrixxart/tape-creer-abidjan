import type { ReactNode } from 'react';
import ConnectPanel from './ConnectPanel';
import SiteNavigation from './SiteNavigation';
import type { SitePage } from './SiteNavigation';

interface SiteLayoutProps {
  active: SitePage;
  children: ReactNode;
}

export default function SiteLayout({ active, children }: SiteLayoutProps) {
  return (
    <div className="site-page">
      <a className="site-skip" href="#page-content">Aller au contenu</a>
      <header className="site-page-header">
        <a className="site-brand" href="index.html#accueil" aria-label="TAPÉ CRÉER, accueil">
          <img src="./assets/mark.svg" alt="" width="42" height="42" />
          <span>TAPÉ<br />CRÉER<span>.</span></span>
        </a>
        <SiteNavigation active={active}>
          <ConnectPanel />
        </SiteNavigation>
      </header>
      <main id="page-content">{children}</main>
      <footer className="site-page-footer">
        <a className="site-footer-brand" href="index.html#accueil">TAPÉ CRÉER<span>.</span></a>
        <span>Les idées prennent corps.</span>
        <a href="admin.html">Espace administration ↗</a>
        <small>© {new Date().getFullYear()} TAPÉ CRÉER · Abidjan, Côte d’Ivoire</small>
      </footer>
    </div>
  );
}
