import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ContentNotice, EditorialCard, EmptyState, SectionHead, safeExternalUrl, splitLines, useEditorialMotion } from '../components/PagePrimitives';
import SiteLayout from '../components/SiteLayout';
import {
  configurationMessage,
  creationMediaUrl,
  getSupabaseClient,
  loadArticle,
  loadCommunityProfile,
  loadProject,
  loadTalent,
  readableDate,
  siteMediaUrl,
  submitCreativeProposal,
  submitCollaborationIntent
} from '../services/supabase';
import type { CreativeEntry, TapeArticle, TapeProject, Talent } from '../types/content';

function MediaWall({ paths, title }: { paths: string[]; title: string }) {
  const [urls, setUrls] = useState<Array<{ path: string; url: string }>>([]);

  useEffect(() => {
    let active = true;
    const resolved = paths.map((path) => ({ path, url: siteMediaUrl(path) })).filter(
      (item): item is { path: string; url: string } => Boolean(item.url)
    );
    if (active) setUrls(resolved);
    return () => { active = false; };
  }, [paths]);

  if (!urls.length) return null;
  return (
    <div className="detail-media-wall">
      {urls.map((item, index) => (
        item.path.match(/\.(mp4|webm)$/i)
          ? <video key={item.path} src={item.url} controls playsInline preload="none" aria-label={`${title}, vidéo ${index + 1}`} />
          : <img key={item.path} src={item.url} alt={`${title} — image ${index + 1}`} loading="lazy" />
      ))}
    </div>
  );
}

export function ProjectDetailPage() {
  const pageRef = useEditorialMotion();
  const [project, setProject] = useState<TapeProject | null>(null);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const slug = new URLSearchParams(window.location.search).get('slug');

  useEffect(() => {
    let active = true;
    if (!slug || !getSupabaseClient()) {
      setMessage(configurationMessage());
      return () => { active = false; };
    }
    void loadProject(slug).then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error('Impossible de charger ce projet :', error);
        setMessage('Le dossier du projet ne peut pas être chargé. Réessayez plus tard.');
      } else if (!data) {
        setMessage('Ce projet n’existe pas ou n’est pas encore publié.');
      } else {
        setProject(data);
        document.title = `${data.title} — TAPÉ CRÉER`;
      }
    }).catch((error: unknown) => {
      console.error('Erreur réseau pendant le chargement du projet :', error);
      if (active) setMessage('Le dossier du projet ne peut pas être chargé. Réessayez plus tard.');
    });
    return () => { active = false; };
  }, [slug]);

  async function submitCollaboration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity() || !project) return;
    const data = new FormData(form);
    setBusy(true);
    setStatus('Envoi de la proposition…');
    try {
      await submitCreativeProposal({
        name: String(data.get('name')).trim(),
        email: String(data.get('email')).trim(),
        title: `Collaboration — ${project.title}`,
        discipline: project.discipline,
        description: String(data.get('message')).trim(),
        media_url: null
      });
      form.reset();
      setStatus('Votre proposition a été transmise à l’équipe du projet. Merci !');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'La proposition n’a pas pu être envoyée.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout active="projets">
      <div className="editorial-page detail-page" ref={pageRef}>
        {project ? (
          <>
            <header className="detail-heading page-section editorial-reveal">
              <a className="site-text-link" href="projets.html">← Retour aux projets</a>
              <p className="page-eyebrow">{project.discipline} / {project.status.replace('_', ' ')} / {readableDate(project.created_at)}</p>
              <h1>{project.title}</h1>
              <p>{project.excerpt}</p>
              <span className={project.participation_open ? 'project-open-label' : 'detail-status'}>
                {project.participation_open ? 'COLLABORATIONS OUVERTES' : 'PROJET TAPÉ CRÉER'}
              </span>
            </header>
            <MediaWall paths={project.media_paths} title={project.title} />
            <section className="detail-content-grid page-section">
              <article>
                <SectionHead index="01" eyebrow="LE CONCEPT" title={<>Le point de<br /><em>départ.</em></>} />
                <div className="detail-rich-text">{splitLines(project.concept).map((paragraph, index) => <p key={`${index}-${paragraph}`}>{paragraph}</p>)}</div>
              </article>
              <aside className="detail-facts">
                <h2>Fiche du projet</h2>
                <dl><dt>Discipline</dt><dd>{project.discipline}</dd><dt>Artistes impliqués</dt><dd>{project.artists.length ? project.artists.join(', ') : 'Équipe en construction'}</dd><dt>État</dt><dd>{project.status === 'in_progress' ? 'En cours' : project.status === 'completed' ? 'Réalisé' : 'À venir'}</dd></dl>
                {project.objectives.length > 0 && <><h3>Les intentions</h3><ul>{project.objectives.map((objective) => <li key={objective}>{objective}</li>)}</ul></>}
              </aside>
            </section>
            <section className="project-timeline page-section">
              <SectionHead index="02" eyebrow="ÉTAPES DE RÉALISATION" title={<>Le projet<br /><em>en mouvement.</em></>} description="Les étapes racontent aussi la manière dont la création s’invente et se transforme." />
              {project.milestones.length
                ? <ol>{project.milestones.map((milestone, index) => <li key={`${milestone.title}-${index}`}><span>{milestone.date || `0${index + 1}`}</span><div><h3>{milestone.title}</h3>{milestone.description && <p>{milestone.description}</p>}</div></li>)}</ol>
                : <EmptyState>Les étapes détaillées de cette production seront publiées au fil de son évolution.</EmptyState>}
            </section>
            {project.results && <section className="project-result page-section"><p className="page-eyebrow">03 / RÉSULTATS &amp; TRACES</p><h2>Ce que le projet<br /><em>a rendu possible.</em></h2><p>{project.results}</p></section>}
            {project.participation_open && (
              <section className="project-contact page-section" id="collaborer">
                <div><p className="page-eyebrow">LA COLLABORATION EST OUVERTE</p><h2>Vous avez envie<br /><em>d’en être ?</em></h2><p>Présentez votre proposition. L’équipe du projet vous répondra.</p></div>
                <form className="editorial-form" onSubmit={(event) => void submitCollaboration(event)}>
                  <label>Nom ou pseudonyme<input name="name" maxLength={100} required /></label>
                  <label>E-mail<input name="email" type="email" maxLength={254} required /></label>
                  <label>Votre idée de collaboration<textarea name="message" rows={5} minLength={10} maxLength={3000} required /></label>
                  <button className="site-button" type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Proposer ma participation →'}</button>
                  <p className="site-form-status" role="status">{status}</p>
                </form>
              </section>
            )}
          </>
        ) : <ContentNotice>{message || 'Chargement du projet…'}</ContentNotice>}
      </div>
    </SiteLayout>
  );
}

export function ArticleDetailPage() {
  const pageRef = useEditorialMotion();
  const [article, setArticle] = useState<TapeArticle | null>(null);
  const [message, setMessage] = useState('');
  const slug = new URLSearchParams(window.location.search).get('slug');

  useEffect(() => {
    let active = true;
    if (!slug || !getSupabaseClient()) {
      setMessage(configurationMessage());
      return () => { active = false; };
    }
    void loadArticle(slug).then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error('Impossible de charger cet article :', error);
        setMessage('L’article ne peut pas être chargé pour le moment.');
      } else if (!data) {
        setMessage('Cet article n’existe pas ou n’est pas encore publié.');
      } else {
        setArticle(data);
        document.title = `${data.title} — TAPÉ CRÉER`;
        document.querySelector('meta[name="description"]')?.setAttribute('content', data.excerpt);
      }
    }).catch((error: unknown) => {
      console.error('Erreur réseau pendant le chargement de l’article :', error);
      if (active) setMessage('L’article ne peut pas être chargé pour le moment.');
    });
    return () => { active = false; };
  }, [slug]);

  return (
    <SiteLayout active="actualites">
      <article className="editorial-page detail-page article-detail" ref={pageRef}>
        {article ? (
          <>
            <header className="detail-heading page-section editorial-reveal">
              <a className="site-text-link" href="actualites.html">← Retour au journal</a>
              <p className="page-eyebrow">{article.category} / {readableDate(article.published_at || article.created_at)}</p>
              <h1>{article.title}</h1>
              <p>{article.excerpt}</p>
            </header>
            <MediaWall paths={article.media_paths} title={article.title} />
            <div className="article-content page-section">
              {splitLines(article.content).map((paragraph, index) => <p key={`${index}-${paragraph}`}>{paragraph}</p>)}
              {safeExternalUrl(article.related_url) && <a className="site-text-link" href={safeExternalUrl(article.related_url) ?? undefined} target="_blank" rel="noreferrer">En savoir plus →</a>}
            </div>
            <section className="editorial-call page-section"><p className="page-eyebrow">LE JOURNAL CONTINUE</p><h2>Les nouvelles<br /><em>se partagent.</em></h2><a className="site-button" href="actualites.html">Retour aux actualités →</a></section>
          </>
        ) : <ContentNotice>{message || 'Chargement de l’article…'}</ContentNotice>}
      </article>
    </SiteLayout>
  );
}

function CommunityCreationGrid({ creations }: { creations: CreativeEntry[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    void Promise.all(creations.map(async (creation) => [creation.id, await creationMediaUrl(creation.media_path)] as const))
      .then((items) => {
        if (active) setUrls(Object.fromEntries(items.filter((item): item is readonly [string, string] => Boolean(item[1]))));
      }).catch((error: unknown) => console.error('Impossible de charger les créations de ce profil :', error));
    return () => { active = false; };
  }, [creations]);

  return (
    <div className="profile-creation-grid">
      {creations.map((creation) => (
        <EditorialCard className="profile-creation" key={creation.id}>
          <div className="profile-creation-media">
            {urls[creation.id] && creation.media_type?.startsWith('image/')
              ? <img src={urls[creation.id]} alt="" loading="lazy" />
              : urls[creation.id] && creation.media_type?.startsWith('video/')
                ? <video src={urls[creation.id]} controls playsInline preload="none" aria-label={creation.title} />
                : urls[creation.id] && creation.media_type?.startsWith('audio/')
                  ? <audio src={urls[creation.id]} controls preload="none" aria-label={creation.title} />
                  : <span aria-hidden="true">{creation.category.slice(0, 2).toUpperCase()}</span>}
          </div>
          <p className="page-eyebrow">{creation.category} · {readableDate(creation.created_at)}</p>
          <h3>{creation.title}</h3>
          <p>{creation.description}</p>
        </EditorialCard>
      ))}
    </div>
  );
}

export function TalentDetailPage() {
  const pageRef = useEditorialMotion();
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug');
  const creatorId = params.get('creator');
  const [talent, setTalent] = useState<Talent | null>(null);
  const [profile, setProfile] = useState<{ display_name: string; username: string | null; bio: string; avatar_path: string | null } | null>(null);
  const [creations, setCreations] = useState<CreativeEntry[]>([]);
  const [portrait, setPortrait] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [formStatus, setFormStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (!getSupabaseClient()) {
      setMessage(configurationMessage());
      return () => { active = false; };
    }

    const request = slug
      ? loadTalent(slug).then(async (result) => ({ talent: result.data, profile: null, creations: [] as CreativeEntry[], error: result.error }))
      : creatorId
        ? loadCommunityProfile(creatorId).then((result) => ({ talent: null, profile: result.profile, creations: result.creations, error: result.error }))
        : Promise.resolve({ talent: null, profile: null, creations: [] as CreativeEntry[], error: null });

    void request.then(async (result) => {
      if (!active) return;
      if (result.error) {
        console.error('Impossible de charger ce profil :', result.error);
        setMessage('Ce profil ne peut pas être chargé pour le moment.');
        return;
      }
      if (!result.talent && !result.profile) {
        setMessage('Ce talent n’existe pas ou n’a pas de profil public.');
        return;
      }
      setTalent(result.talent);
      setProfile(result.profile);
      setCreations(result.creations);
      const currentName = result.talent?.display_name || result.profile?.display_name || result.profile?.username || 'Talent';
      document.title = `${currentName} — TAPÉ CRÉER`;
      if (result.talent?.photo_path) setPortrait(siteMediaUrl(result.talent.photo_path));
      else if (result.profile?.avatar_path) {
        const client = getSupabaseClient();
        if (client) {
          const { data, error } = await client.storage.from('tap-avatars').createSignedUrl(result.profile.avatar_path, 3600);
          if (error) console.error('Impossible de charger le portrait public de ce talent :', error);
          if (active) setPortrait(data?.signedUrl ?? null);
        }
      }
    }).catch((error: unknown) => {
      console.error('Erreur réseau pendant le chargement du talent :', error);
      if (active) setMessage('Ce profil ne peut pas être chargé pour le moment.');
    });
    return () => { active = false; };
  }, [creatorId, slug]);

  async function submitCollaboration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity() || !talent) return;
    const data = new FormData(form);
    setBusy(true);
    setFormStatus('Envoi de la proposition…');
    try {
      await submitCollaborationIntent({
        talent_id: talent.id,
        requester_name: String(data.get('name')).trim(),
        requester_email: String(data.get('email')).trim(),
        message: String(data.get('message')).trim()
      });
      form.reset();
      setFormStatus('Votre proposition a été transmise à l’équipe TAPÉ CRÉER, qui la fera suivre au talent.');
    } catch (error) {
      setFormStatus(error instanceof Error ? error.message : 'La proposition n’a pas pu être envoyée.');
    } finally {
      setBusy(false);
    }
  }

  const displayName = talent?.display_name || profile?.display_name || (profile?.username ? `@${profile.username}` : '');
  const biography = talent?.biography || profile?.bio || '';

  return (
    <SiteLayout active="talents">
      <div className="editorial-page detail-page talent-detail" ref={pageRef}>
        {displayName ? (
          <>
            <header className="talent-profile-hero page-section editorial-reveal">
              <a className="site-text-link" href="talents.html">← Retour aux talents</a>
              <div className="talent-profile-heading">
                <div className="talent-profile-portrait">{portrait ? <img src={portrait} alt="" /> : <span aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</span>}</div>
                <div>
                  <p className="page-eyebrow">{talent?.discipline || 'ARTISTE TAPÉ CRÉER'}</p>
                  <h1>{displayName}</h1>
                  <p>{biography || 'Artiste et membre de la communauté de création TAPÉ CRÉER.'}</p>
                  {talent?.portfolio_url && safeExternalUrl(talent.portfolio_url) && <a className="site-text-link" href={safeExternalUrl(talent.portfolio_url) ?? undefined} target="_blank" rel="noreferrer">Portfolio externe →</a>}
                  {talent?.social_links && Object.entries(talent.social_links).map(([name, url]) => safeExternalUrl(url) && <a className="profile-social-link" key={name} href={safeExternalUrl(url) ?? undefined} target="_blank" rel="noreferrer">{name} →</a>)}
                </div>
              </div>
            </header>
            <section className="profile-highlights page-section">
              <SectionHead index="01" eyebrow="PRATIQUES & RÉALISATIONS" title={<>Un univers en<br /><em>construction.</em></>} />
              <div className="profile-highlight-columns">
                <article><h2>Compétences</h2>{talent?.skills.length ? <ul>{talent.skills.map((skill) => <li key={skill}>{skill}</li>)}</ul> : <p>Les compétences de ce profil seront précisées prochainement.</p>}</article>
                <article><h2>Réalisations</h2>{talent?.achievements.length ? <ul>{talent.achievements.map((achievement) => <li key={achievement}>{achievement}</li>)}</ul> : <p>Les réalisations seront ajoutées au portfolio au fil du parcours.</p>}</article>
              </div>
              {creations.length ? <CommunityCreationGrid creations={creations} /> : <EmptyState>Les créations publiées par ce talent apparaîtront ici.</EmptyState>}
            </section>
            {talent && (
              <section className="profile-collaboration page-section">
                <div><p className="page-eyebrow">02 / COLLABORER</p><h2>Une idée de<br /><em>rencontre ?</em></h2><p>Votre proposition est transmise à l’équipe TAPÉ CRÉER, qui la relaie au talent sans afficher son adresse personnelle.</p></div>
                <form className="editorial-form" onSubmit={(event) => void submitCollaboration(event)}>
                  <label>Votre nom<input name="name" maxLength={100} required /></label>
                  <label>Votre e-mail<input name="email" type="email" maxLength={254} required /></label>
                  <label>Votre proposition<textarea name="message" rows={5} minLength={10} maxLength={3000} required /></label>
                  <button className="site-button" type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Proposer une collaboration →'}</button>
                  <p className="site-form-status" role="status">{formStatus}</p>
                </form>
              </section>
            )}
          </>
        ) : <ContentNotice>{message || 'Chargement du profil…'}</ContentNotice>}
      </div>
    </SiteLayout>
  );
}
