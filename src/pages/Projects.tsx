import { useEffect, useMemo, useState } from 'react';
import DeferredSceneExperience from '../components/DeferredSceneExperience';
import { ContentNotice, EditorialCard, EditorialFilter, EmptyState, PageIntro, SectionHead, useEditorialMotion } from '../components/PagePrimitives';
import SiteLayout from '../components/SiteLayout';
import { configurationMessage, getSupabaseClient, loadProjects, readableDate, siteMediaUrl } from '../services/supabase';
import type { TapeProject } from '../types/content';

const stages: Array<{ key: TapeProject['status']; label: string; description: string }> = [
  { key: 'in_progress', label: 'En cours', description: 'Les idées prennent forme, les équipes se rencontrent et le travail se partage.' },
  { key: 'upcoming', label: 'À venir', description: 'Des pistes en préparation, ouvertes aux prochaines rencontres et aux collaborations.' },
  { key: 'completed', label: 'Réalisés', description: 'Des projets menés à terme et des traces laissées en chemin.' }
];

export default function ProjectsPage() {
  const pageRef = useEditorialMotion();
  const [projects, setProjects] = useState<TapeProject[]>([]);
  const [loadError, setLoadError] = useState('');
  const [activeStage, setActiveStage] = useState<TapeProject['status'] | 'all'>('all');

  useEffect(() => {
    let active = true;
    if (!getSupabaseClient()) {
      setLoadError(configurationMessage());
      return () => { active = false; };
    }

    void loadProjects().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error('Impossible de charger les projets du label :', error);
        setLoadError(configurationMessage());
      } else {
        setProjects(data);
      }
    }).catch((error: unknown) => {
      console.error('Erreur réseau pendant le chargement des projets :', error);
      if (active) setLoadError('Les projets ne peuvent pas être chargés pour le moment.');
    });

    return () => { active = false; };
  }, []);

  const visibleStages = useMemo(
    () => stages.filter((stage) => activeStage === 'all' || stage.key === activeStage),
    [activeStage]
  );

  return (
    <SiteLayout active="projets">
      <DeferredSceneExperience onSceneChange={() => undefined} />
      <div className="editorial-page" ref={pageRef}>
        <PageIntro
          index="03"
          kicker="La création en action"
          title={<>Des idées qui<br /><em>deviennent projets.</em></>}
          description="TAPÉ CRÉER imagine des productions où les pratiques se croisent, les équipes se construisent et les créations rencontrent leurs publics."
        >
          <div className="page-intro-links">
            <a className="site-button" href="#projets-en-vie">Explorer les projets <span aria-hidden="true">↓</span></a>
            <a className="site-text-link" href="#collaborer">Proposer une collaboration ⏎</a>
          </div>
        </PageIntro>

        <section className="stage-panel project-page-stage" id="project-scene-slot" aria-label="Scène tridimensionnelle consacrée aux projets culturels">
          <span className="stage-panel-index">PROJETS / LABORATOIRE COLLECTIF</span>
          <span className="stage-panel-caption">RECHERCHE · RENCONTRE<br />PRODUCTION · PARTAGE</span>
          <span className="stage-panel-note">CHAQUE PROJET<br />OUVRE UN TERRAIN</span>
        </section>

        <section className="project-index page-section" id="projets-en-vie">
          <SectionHead
            index="01"
            eyebrow="PROJETS DU LABEL"
            title={<>Trois temps.<br /><em>Un même mouvement.</em></>}
            description="Suivez chaque proposition de son premier geste aux formes qu’elle prend avec les artistes et le public."
          />
          {loadError && <ContentNotice>{loadError}</ContentNotice>}
          <div className="project-stage-filter" role="group" aria-label="Filtrer par état d’avancement">
            <EditorialFilter selected={activeStage === 'all'} onSelect={() => setActiveStage('all')}>Tous les temps</EditorialFilter>
            {stages.map((stage) => (
              <EditorialFilter key={stage.key} selected={activeStage === stage.key} onSelect={() => setActiveStage(stage.key)}>{stage.label}</EditorialFilter>
            ))}
          </div>
          <div className="project-stage-list">
            {visibleStages.map((stage, stageIndex) => {
              const stageProjects = projects.filter((project) => project.status === stage.key);
              return (
                <section className={`project-stage-section project-stage-${stage.key}`} key={stage.key}>
                  <header className="project-stage-heading">
                    <span className="page-eyebrow">{String(stageIndex + 1).padStart(2, '0')} / {stage.label.toUpperCase()}</span>
                    <h3>{stage.label}</h3>
                    <p>{stage.description}</p>
                  </header>
                  {stageProjects.length ? (
                    <div className="project-card-grid">
                      {stageProjects.map((project, index) => {
                        const cover = siteMediaUrl(project.media_paths[0]);
                        return (
                          <EditorialCard className={`project-card project-card-${index % 3}`} key={project.id}>
                            <a className="project-card-cover" href={`projet.html?slug=${encodeURIComponent(project.slug)}`} aria-label={`Ouvrir le projet ${project.title}`}>
                              {cover
                                ? <img src={cover} alt="" loading="lazy" />
                                : <span aria-hidden="true">{project.discipline.slice(0, 2).toUpperCase()}</span>}
                              <span className="project-cover-index">TC—{String(index + 1).padStart(3, '0')}</span>
                              {project.participation_open && <span className="project-open-label">COLLABORATIONS OUVERTES</span>}
                            </a>
                            <div className="project-card-copy">
                              <span>{project.discipline} · {readableDate(project.created_at)}</span>
                              <h4><a href={`projet.html?slug=${encodeURIComponent(project.slug)}`}>{project.title}</a></h4>
                              <p>{project.excerpt}</p>
                              <a className="site-text-link" href={`projet.html?slug=${encodeURIComponent(project.slug)}`}>Entrer dans le projet ⏎</a>
                            </div>
                          </EditorialCard>
                        );
                      })}
                    </div>
                  ) : (
                    <EmptyState>{projects.length ? 'La prochaine étape de ce parcours se prépare.' : 'Cette sélection sera publiée au fil des projets portés par le label.'}</EmptyState>
                  )}
                </section>
              );
            })}
          </div>
        </section>

        <section className="collective-call page-section" id="collaborer">
          <p className="page-eyebrow">02 / COLLABORATIONS</p>
          <h2>Un projet se construit<br /><em>à plusieurs voix.</em></h2>
          <p>Artistes, collectifs, techniciens, lieux culturels et partenaires : partagez une idée, rejoignez une production en cours ou proposez un terrain commun.</p>
          <div className="collective-actions">
            <a className="site-button" href="art.html#participer">Proposer une idée de projet ⏎</a>
            <a className="site-text-link" href="talents.html#candidature">Rejoindre le réseau de talents ⏎</a>
          </div>
        </section>

        <section className="project-production-note page-section">
          <SectionHead
            index="03"
            eyebrow="DU CONCEPT AU PARTAGE"
            title={<>Les étapes<br /><em>font partie de l’œuvre.</em></>}
            description="Chaque production est structurée autour de la recherche, des rencontres, de la fabrication, de la transmission et d’un temps de partage. Les étapes propres à chaque projet sont détaillées dans son dossier."
          />
          <div className="production-steps">
            {['Écouter le terrain', 'Rassembler les voix', 'Expérimenter ensemble', 'Produire et documenter', 'Partager avec le public'].map((step, index) => (
              <article key={step}><span>0{index + 1}</span><h3>{step}</h3><i aria-hidden="true">⏎</i></article>
            ))}
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
