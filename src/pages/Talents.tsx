import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import DeferredSceneExperience from '../components/DeferredSceneExperience';
import { ContentNotice, EditorialCard, EmptyState, PageIntro, SectionHead, useEditorialMotion } from '../components/PagePrimitives';
import SiteLayout from '../components/SiteLayout';
import { configurationMessage, getSupabaseClient, loadTalents, readableDate, siteMediaUrl, submitTalentApplication } from '../services/supabase';
import type { Talent } from '../types/content';

export default function TalentsPage() {
  const pageRef = useEditorialMotion();
  const [talents, setTalents] = useState<Talent[]>([]);
  const [discipline, setDiscipline] = useState('Toutes les disciplines');
  const [loadError, setLoadError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (!getSupabaseClient()) {
      setLoadError(configurationMessage());
      return () => { active = false; };
    }

    void loadTalents().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error('Impossible de charger l’annuaire des talents :', error);
        setLoadError(configurationMessage());
        return;
      }
      setTalents(data);
    }).catch((error: unknown) => {
      console.error('Erreur réseau pendant le chargement des talents :', error);
      if (active) setLoadError('Les profils ne peuvent pas être chargés pour le moment.');
    });

    return () => { active = false; };
  }, []);

  const disciplines = useMemo(
    () => ['Toutes les disciplines', ...new Set(talents.map((talent) => talent.discipline))],
    [talents]
  );
  const visibleTalents = discipline === 'Toutes les disciplines'
    ? talents
    : talents.filter((talent) => talent.discipline === discipline);

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const portfolioUrl = String(data.get('portfolio_url') ?? '').trim();
    const instagram = String(data.get('instagram') ?? '').trim();
    if ([portfolioUrl, instagram].some((url) => url && !/^https?:\/\//i.test(url))) {
      setStatus('Les liens doivent commencer par https:// ou http://.');
      return;
    }

    setBusy(true);
    setStatus('Envoi de la candidature…');
    try {
      await submitTalentApplication({
        name: String(data.get('name')).trim(),
        email: String(data.get('email')).trim(),
        discipline: String(data.get('discipline')).trim(),
        biography: String(data.get('biography')).trim(),
        portfolio_url: portfolioUrl || null,
        social_links: instagram ? { instagram } : {}
      });
      form.reset();
      setStatus('Candidature reçue. Merci de faire partie du mouvement — l’équipe TAPÉ CRÉER reviendra vers vous.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'La candidature n’a pas pu être envoyée.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout active="talents">
      <DeferredSceneExperience onSceneChange={() => undefined} />
      <div className="editorial-page" ref={pageRef}>
        <PageIntro
          index="02"
          kicker="Les voix derrière les idées"
          title={<>Les talents font<br /><em>la scène.</em></>}
          description="Artistes, danseurs, musiciens, créatrices, techniciens et collaborateurs : TAPÉ CRÉER est un espace pour se rencontrer, progresser et imaginer à plusieurs."
        >
          <div className="page-intro-links">
            <a className="site-button" href="#communaute">Rencontrer la communauté <span aria-hidden="true">↓</span></a>
            <a className="site-text-link" href="#candidature">Rejoindre TAPÉ CRÉER ↗</a>
          </div>
        </PageIntro>

        <section className="stage-panel talent-page-stage" id="talent-scene-slot" aria-label="Composition 3D dédiée aux talents de TAPÉ CRÉER">
          <span className="stage-panel-index">TALENTS / COMMUNAUTÉ CRÉATIVE</span>
          <span className="stage-panel-caption">UNE PLACE POUR<br />CHAQUE VOIX</span>
          <span className="stage-panel-note">ARTISTES · CRÉATEURS<br />COLLABORATEURS</span>
        </section>

        <section className="community-section page-section" id="communaute">
          <SectionHead
            index="01"
            eyebrow="LA COMMUNAUTÉ"
            title={<>Des parcours singuliers.<br /><em>Un même élan.</em></>}
            description="Découvrez les profils publiés, leurs spécialités, leurs réalisations et les liens vers leurs univers."
          />
          {loadError && <ContentNotice>{loadError}</ContentNotice>}
          {talents.length > 0 && (
            <div className="talent-filters">
              <label htmlFor="talent-discipline-filter">Discipline</label>
              <select id="talent-discipline-filter" value={discipline} onChange={(event) => setDiscipline(event.target.value)}>
                {disciplines.map((item) => <option key={item}>{item}</option>)}
              </select>
            </div>
          )}
          <div className="talent-cards">
            {visibleTalents.map((talent, index) => {
              const photo = siteMediaUrl(talent.photo_path);
              return (
                <EditorialCard className={`talent-card talent-card-${index % 3}`} key={talent.id}>
                  <a className="talent-card-photo" href={`talent.html?slug=${encodeURIComponent(talent.slug)}`} aria-label={`Découvrir le profil de ${talent.display_name}`}>
                    {photo
                      ? <img src={photo} alt="" loading="lazy" />
                      : <span aria-hidden="true">{talent.display_name.slice(0, 1).toUpperCase()}</span>}
                    <span className="talent-photo-mark">T·C / {String(index + 1).padStart(2, '0')}</span>
                  </a>
                  <div className="talent-card-info">
                    <span className="talent-discipline">{talent.discipline}</span>
                    <h3>{talent.display_name}</h3>
                    <p>{talent.biography || 'Artiste et membre de la communauté TAPÉ CRÉER.'}</p>
                    <div className="talent-skill-tags">{talent.skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}</div>
                    <div className="talent-card-actions">
                      <a className="site-text-link" href={`talent.html?slug=${encodeURIComponent(talent.slug)}`}>Portfolio &amp; réalisations ↗</a>
                      <span>{talent.achievements.length} réalisation{talent.achievements.length === 1 ? '' : 's'}</span>
                    </div>
                    <small>Dans la communauté depuis le {readableDate(talent.created_at)}</small>
                  </div>
                </EditorialCard>
              );
            })}
            {!visibleTalents.length && !loadError && (
              <EmptyState>
                {talents.length
                  ? 'Aucun profil ne correspond à cette discipline. Essayez un autre filtre.'
                  : 'Les premiers profils seront publiés ici par l’équipe du label. Vous pouvez déjà proposer votre candidature.'}
              </EmptyState>
            )}
          </div>
        </section>

        <section className="talent-invitation page-section">
          <p className="page-eyebrow">UN ESPACE POUR ÉCLORE</p>
          <h2>Votre voix a sa place.<br /><em>La suite s’écrit ensemble.</em></h2>
          <p>Un talent ne se résume pas à un parcours déjà achevé. Nous sommes aussi à l’écoute des recherches en cours, des premières scènes et des collaborations qui commencent.</p>
          <a className="site-button" href="#candidature">Présentez votre candidature ↗</a>
        </section>

        <section className="application-section page-section" id="candidature">
          <div className="application-copy">
            <p className="page-eyebrow">02 / APPEL À TALENTS</p>
            <h2>Faisons connaissance.</h2>
            <p>Présentez votre discipline, ce que vous aimez créer et le genre de rencontre que vous recherchez. L’équipe du label étudie chaque proposition.</p>
            <p className="application-privacy">Les candidatures sont consultables uniquement par l’équipe TAPÉ CRÉER et ne sont jamais publiées sans votre accord.</p>
          </div>
          <form className="editorial-form" onSubmit={(event) => void submitApplication(event)}>
            <label>Nom ou pseudonyme<input name="name" autoComplete="name" maxLength={100} required /></label>
            <label>E-mail de contact<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
            <label>Discipline principale<input name="discipline" maxLength={100} placeholder="Ex. danse, rap, illustration…" required /></label>
            <label>Parlez-nous de votre parcours<textarea name="biography" rows={5} maxLength={3000} required /></label>
            <label>Portfolio <span>(facultatif, URL)</span><input name="portfolio_url" type="url" placeholder="https://" /></label>
            <label>Instagram <span>(facultatif, URL)</span><input name="instagram" type="url" placeholder="https://instagram.com/…" /></label>
            <button className="site-button" type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer ma candidature ↗'}</button>
            <p className="site-form-status" role="status">{status}</p>
          </form>
        </section>
      </div>
    </SiteLayout>
  );
}
