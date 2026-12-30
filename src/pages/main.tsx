import React from 'react';
import { createRoot } from 'react-dom/client';
import '../../supabase-config.js';
import '../../styles.css';
import './content-site.css';
import '../components/navigation.css';
import ArtPage from './Art';
import NewsPage from './Actualites';
import { ArticleDetailPage, ProjectDetailPage, TalentDetailPage } from './Details';
import AdminPage from './Admin';
import ProjectsPage from './Projects';
import TalentsPage from './Talents';

const rootElement = document.querySelector<HTMLDivElement>('#public-page-root');

if (!rootElement) {
  throw new Error('Le point de montage de la page TAPÉ CRÉER est introuvable.');
}

const page = window.location.pathname.replace(/\/+$/, '').split('/').pop()?.toLowerCase();
const routes: Record<string, React.ComponentType> = {
  'art.html': ArtPage,
  art: ArtPage,
  'talents.html': TalentsPage,
  talents: TalentsPage,
  'projets.html': ProjectsPage,
  projets: ProjectsPage,
  'actualites.html': NewsPage,
  actualites: NewsPage,
  'projet.html': ProjectDetailPage,
  'article.html': ArticleDetailPage,
  'talent.html': TalentDetailPage,
  'admin.html': AdminPage
};
const Page = routes[page ?? ''] ?? ArtPage;

createRoot(rootElement).render(
  <React.StrictMode>
    <Page />
  </React.StrictMode>
);
