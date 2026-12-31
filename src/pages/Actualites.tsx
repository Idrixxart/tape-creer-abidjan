import { useEffect, useMemo, useState } from 'react';
import DeferredSceneExperience from '../components/DeferredSceneExperience';
import { ContentNotice, EditorialCard, EditorialFilter, EmptyState, PageIntro, SectionHead, useEditorialMotion } from '../components/PagePrimitives';
import SiteLayout from '../components/SiteLayout';
import { configurationMessage, getSupabaseClient, loadArticles, readableDate, siteMediaUrl } from '../services/supabase';
import type { TapeArticle } from '../types/content';

export default function NewsPage() {
  const pageRef = useEditorialMotion();
  const [articles, setArticles] = useState<TapeArticle[]>([]);
  const [category, setCategory] = useState('Tout');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    if (!getSupabaseClient()) {
      setLoadError(configurationMessage());
      return () => { active = false; };
    }

    void loadArticles().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error('Impossible de charger les actualités :', error);
        setLoadError(configurationMessage());
      } else {
        setArticles(data);
      }
    }).catch((error: unknown) => {
      console.error('Erreur réseau pendant le chargement des actualités :', error);
      if (active) setLoadError('Les actualités ne peuvent pas être chargées pour le moment.');
    });

    return () => { active = false; };
  }, []);

  const categories = useMemo(
    () => ['Tout', ...new Set(articles.map((article) => article.category))],
    [articles]
  );
  const visibleArticles = category === 'Tout'
    ? articles
    : articles.filter((article) => article.category === category);
  const featured = visibleArticles[0];
  const rest = featured ? visibleArticles.filter((article) => article.id !== featured.id) : [];

  return (
    <SiteLayout active="actualites">
      <DeferredSceneExperience onSceneChange={() => undefined} />
      <div className="editorial-page" ref={pageRef}>
        <PageIntro
          index="04"
          kicker="La vie du label, en mouvement"
          title={<>Les idées circulent.<br /><em>Les nouvelles aussi.</em></>}
          description="Rencontres, productions, sorties, expositions, portraits et coulisses : suivez les histoires qui s’écrivent au sein de TAPÉ CRÉER et de sa scène."
        >
          <a className="site-button" href="#journal">Entrer dans le journal <span aria-hidden="true">↓</span></a>
        </PageIntro>

        <section className="stage-panel news-page-stage" id="news-scene-slot" aria-label="Composition 3D de l’espace éditorial">
          <span className="stage-panel-index">JOURNAL / TRACES DU PRÉSENT</span>
          <span className="stage-panel-caption">RENCONTRES · SCÈNE<br />COULISSES · IDÉES</span>
          <span className="stage-panel-note">LE MOUVEMENT<br />SE RACONTE</span>
        </section>

        <section className="news-journal page-section" id="journal">
          <SectionHead
            index="01"
            eyebrow="LE JOURNAL"
            title={<>Ce qui se crée,<br /><em>se partage.</em></>}
            description="Des rendez-vous artistiques aux regards intimes sur le processus de création : le journal garde la trace des voix du label."
          />
          {loadError && <ContentNotice>{loadError}</ContentNotice>}
          {!!articles.length && (
            <div className="news-categories" role="group" aria-label="Filtrer les articles par catégorie">
              {categories.map((item) => (
                <EditorialFilter key={item} selected={category === item} onSelect={() => setCategory(item)}>{item}</EditorialFilter>
              ))}
            </div>
          )}
          {featured ? (
            <div className="news-feature-grid">
              <a className="news-feature-media" href={`article.html?slug=${encodeURIComponent(featured.slug)}`}>
                {siteMediaUrl(featured.media_paths[0])
                  ? <img src={siteMediaUrl(featured.media_paths[0]) ?? undefined} alt="" />
                  : <span aria-hidden="true">T·C</span>}
                <span>À LA UNE · {featured.category}</span>
              </a>
              <article className="news-feature-copy">
                <p className="page-eyebrow">{featured.category} / {readableDate(featured.published_at || featured.created_at)}</p>
                <h2><a href={`article.html?slug=${encodeURIComponent(featured.slug)}`}>{featured.title}</a></h2>
                <p>{featured.excerpt}</p>
                <a className="site-text-link" href={`article.html?slug=${encodeURIComponent(featured.slug)}`}>Lire l’article →</a>
              </article>
            </div>
          ) : !loadError ? (
            <EmptyState>Le journal se prépare. Les prochaines histoires apparaîtront ici.</EmptyState>
          ) : null}
          <div className="news-list-grid">
            {rest.map((article, index) => (
              <EditorialCard className={`news-list-card news-list-card-${index % 3}`} key={article.id}>
                <a className="news-list-image" href={`article.html?slug=${encodeURIComponent(article.slug)}`}>
                  {siteMediaUrl(article.media_paths[0])
                    ? <img src={siteMediaUrl(article.media_paths[0]) ?? undefined} alt="" loading="lazy" />
                    : <span aria-hidden="true">{article.category.slice(0, 2).toUpperCase()}</span>}
                </a>
                <p className="page-eyebrow">{article.category} · {readableDate(article.published_at || article.created_at)}</p>
                <h3><a href={`article.html?slug=${encodeURIComponent(article.slug)}`}>{article.title}</a></h3>
                <p>{article.excerpt}</p>
                <a className="site-text-link" href={`article.html?slug=${encodeURIComponent(article.slug)}`}>Continuer la lecture →</a>
              </EditorialCard>
            ))}
          </div>
        </section>

        <section className="editorial-call page-section">
          <p className="page-eyebrow">02 / CONTRIBUER AU JOURNAL</p>
          <h2>Envie de prendre part<br /><em>à la suite ?</em></h2>
          <p>Présentez votre parcours et vos envies à l’équipe du label sur la page Talents.</p>
          <a className="site-button" href="talents.html#candidature">Découvrir l’appel à talents →</a>
        </section>
      </div>
    </SiteLayout>
  );
}
