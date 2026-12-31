import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import DeferredSceneExperience from '../components/DeferredSceneExperience';
import { ContentNotice, EditorialCard, EditorialFilter, EmptyState, PageIntro, SectionHead, useEditorialMotion } from '../components/PagePrimitives';
import SiteLayout from '../components/SiteLayout';
import { creationMediaUrl, configurationMessage, getSupabaseClient, loadPublishedArtworks, readableDate, submitCreativeProposal } from '../services/supabase';
import type { CreativeEntry } from '../types/content';

const disciplines = [
  {
    name: 'Chant, rap & performance musicale',
    short: '01 / MUSIQUE',
    symbol: '◉',
    hue: 'red',
    practices: ['Chant et interprétation', 'Rap, spoken word et scène', 'Écriture de textes et toplines', 'Composition et arrangements', 'Beatmaking et production', 'Prise de son et performance live'],
    techniques: 'Respiration et placement de voix, écriture rythmique, harmonie, construction d’un morceau, programmation de rythmes, échantillonnage, écoute critique et présence scénique.',
    possibilities: 'Créer un titre, composer un jingle, enregistrer une session live, construire une identité sonore ou donner corps à une performance collective.',
    examples: 'Un morceau original né d’une session d’écriture; une maquette produite en équipe; une performance rap ou chant filmée en public.'
  },
  {
    name: 'Danse urbaine & chorégraphie',
    short: '02 / MOUVEMENT',
    symbol: '→',
    hue: 'paper',
    practices: ['Danse urbaine et freestyle', 'Chorégraphie et composition', 'Danse contemporaine', 'Improvisation et battles', 'Performances pour la scène et l’image'],
    techniques: 'Travail du rythme, isolations, ancrage, écoute collective, improvisation, composition dans l’espace et recherche du geste.',
    possibilities: 'Imaginer une chorégraphie, une performance de rue, un clip dansé ou une rencontre entre danse et musique live.',
    examples: 'Une séquence chorégraphique pensée pour la caméra; une recherche gestuelle à plusieurs; une performance dans un lieu inattendu.'
  },
  {
    name: 'Dessin, illustration & peinture',
    short: '03 / ARTS VISUELS',
    symbol: '✳',
    hue: 'red',
    practices: ['Dessin d’observation et recherche', 'Illustration et narration', 'Peinture et matière', 'Carnets et affiches d’artiste', 'Direction artistique'],
    techniques: 'Croquis, composition, couleur, gestes picturaux, techniques mixtes, narration par l’image et recherche d’un vocabulaire visuel.',
    possibilities: 'Créer une série, une couverture musicale, une fresque, une identité visuelle ou un univers original pour une production.',
    examples: 'Une série de portraits illustrés; une affiche peinte pour un spectacle; des recherches visuelles pour un projet collectif.'
  },
  {
    name: 'Photographie & direction artistique',
    short: '04 / IMAGE FIXE',
    symbol: '◎',
    hue: 'paper',
    practices: ['Portrait et photographie documentaire', 'Photographie de scène', 'Lumière et cadrage', 'Éditorial et mode', 'Direction artistique d’image'],
    techniques: 'Lecture de la lumière, choix d’optique et de focale, cadre, séquençage, intention, retouche raisonnée et cohérence d’une série.',
    possibilities: 'Composer un reportage, réaliser un portrait d’artiste, documenter une création ou concevoir une campagne photographique.',
    examples: 'Une série de portraits en studio; les coulisses d’une répétition; une narration photographique autour d’un quartier.'
  },
  {
    name: 'Design graphique & édition',
    short: '05 / GRAPHISME',
    symbol: '▧',
    hue: 'red',
    practices: ['Identité visuelle et typographie', 'Affiche et couverture', 'Mise en page et édition', 'Image de campagne', 'Signalétique culturelle'],
    techniques: 'Grille, hiérarchie, systèmes typographiques, composition, couleur, préparation de fichiers et déclinaisons imprimées ou numériques.',
    possibilities: 'Construire l’identité d’un artiste ou d’un événement, concevoir un objet éditorial ou déployer une campagne visuelle.',
    examples: 'Une affiche de concert; une pochette imaginée avec un musicien; un mini-journal consacré à un projet collectif.'
  },
  {
    name: 'Motion design',
    short: '06 / IMAGE EN MOUVEMENT',
    symbol: '◌',
    hue: 'paper',
    practices: ['Typographie animée', 'Génériques et habillage', 'Animation de formes', 'Visuals de scène', 'Formats courts pour le web'],
    techniques: 'Timing, interpolation, rythme, compositing, animation de formes, transitions et synchronisation à la musique.',
    possibilities: 'Créer un générique, donner du mouvement à une identité ou imaginer des visuels projetés pour un spectacle.',
    examples: 'Une identité animée pour un collectif; un générique expérimental; des formes synchronisées à une performance musicale.'
  },
  {
    name: 'Animation 2D & 3D',
    short: '07 / ANIMATION',
    symbol: '◇',
    hue: 'red',
    practices: ['Animation dessinée et image par image', 'Animation de personnages', 'Modélisation et matière 3D', 'Animation d’objets et de décors', 'Compositing et rendu'],
    techniques: 'Storyboard, poses clés, timing, mouvement, modèles, matières, éclairage, caméra virtuelle et intégration des images.',
    possibilities: 'Concevoir un film court, un personnage, un décor numérique, une boucle animée ou une sculpture virtuelle.',
    examples: 'Une séquence dessinée image par image; un objet 3D en mouvement; un court récit animé imaginé à plusieurs.'
  },
  {
    name: 'Cinéma & réalisation audiovisuelle',
    short: '08 / CINÉMA',
    symbol: '▣',
    hue: 'paper',
    practices: ['Documentaire et fiction', 'Écriture et réalisation', 'Mise en scène et jeu', 'Image et prise de son', 'Production et tournage'],
    techniques: 'Écriture de séquences, découpage, préparation du tournage, cadre, lumière, direction, son direct et travail avec les interprètes.',
    possibilities: 'Réaliser un portrait, un documentaire, une fiction courte, un clip ou un journal de création.',
    examples: 'Le portrait filmé d’un artisan; une fiction tournée dans un lieu de vie; les étapes d’une création suivies en images.'
  },
  {
    name: 'Montage vidéo & postproduction',
    short: '09 / MONTAGE',
    symbol: '⏵',
    hue: 'red',
    practices: ['Montage narratif et rythmique', 'Clip et format court', 'Étalonnage', 'Mixage et design sonore', 'Sous-titrage et livraison'],
    techniques: 'Sélection et assemblage, rythme des plans, continuité, couleur, synchronisation, mixage, titres et formats de diffusion.',
    possibilities: 'Transformer les rushes en récit, donner son rythme à un clip ou construire une capsule de présentation.',
    examples: 'Une séquence de répétition montée comme un récit; un clip découpé au rythme du morceau; un portrait court sous-titré.'
  },
  {
    name: 'Mode & stylisme',
    short: '10 / MODE',
    symbol: '⌁',
    hue: 'paper',
    practices: ['Stylisme et silhouettes', 'Recherche textile', 'Costume de scène', 'Upcycling et assemblage', 'Image de mode'],
    techniques: 'Moodboards, silhouette, volume, choix des matières, accessoires, essayages, narration et mouvement du vêtement.',
    possibilities: 'Imaginer une tenue de scène, une série éditoriale, un costume ou une recherche de style pour un clip.',
    examples: 'Une silhouette réalisée à partir de matières réemployées; des costumes pour une pièce dansée; un éditorial avec des créateurs locaux.'
  },
  {
    name: 'Arts numériques & création interactive',
    short: '11 / NUMÉRIQUE',
    symbol: '⌘',
    hue: 'red',
    practices: ['Image générative et code créatif', 'Expériences interactives', 'Son et image en temps réel', 'Réalité augmentée', 'Interfaces narratives'],
    techniques: 'Systèmes visuels, interaction, prototypage, programmation créative, spatialisation et dialogue entre corps et interface.',
    possibilities: 'Inventer une œuvre qui réagit au public, un récit interactif, une expérience web ou une installation sonore.',
    examples: 'Une image qui se transforme au rythme d’une voix; un récit déclenché par le mouvement; une œuvre web collective.'
  },
  {
    name: 'Installations & scénographie',
    short: '12 / ESPACE',
    symbol: '▱',
    hue: 'paper',
    practices: ['Installation immersive', 'Scénographie d’exposition', 'Lumière et projection', 'Assemblage et sculpture', 'Parcours du public'],
    techniques: 'Échelle, matériaux, circulation, lumière, accroche, projection, son spatialisé et sécurité des espaces partagés.',
    possibilities: 'Transformer un lieu, inventer un décor vivant ou faire dialoguer œuvres, architecture et visiteurs.',
    examples: 'Un espace d’écoute habité par des images; une scénographie démontable; une installation créée avec les habitantes et habitants.'
  },
  {
    name: 'Performance artistique & art vivant',
    short: '13 / PERFORMANCE',
    symbol: '✳',
    hue: 'red',
    practices: ['Performance solo et collective', 'Corps, voix et présence', 'Arts vivants et pratiques hybrides', 'Improvisation publique', 'Rencontre et médiation'],
    techniques: 'Présence, score, durée, adresse au public, répétition, improvisation, écoute et relation au lieu.',
    possibilities: 'Créer une œuvre éphémère, faire se rencontrer plusieurs disciplines ou partager une recherche en public.',
    examples: 'Une performance mêlant voix et mouvement; un protocole activé avec le public; une rencontre artistique dans l’espace urbain.'
  },
  {
    name: 'Événementiel & production culturelle',
    short: '14 / TRANSMISSION',
    symbol: '→',
    hue: 'paper',
    practices: ['Concerts et showcases', 'Expositions et rencontres', 'Production et coordination', 'Médiation culturelle', 'Programmation collective'],
    techniques: 'Conception, repérage, budget, coordination d’équipe, technique, accueil, communication et attention aux publics.',
    possibilities: 'Faire exister une création en public, construire une rencontre artistique ou imaginer un événement ancré dans son territoire.',
    examples: 'Une scène ouverte aux nouvelles voix; une exposition collective; un atelier suivi d’une performance partagée.'
  }
];

const filters = ['Toutes les disciplines', 'Musique', 'Mouvement', 'Arts visuels', 'Image', 'Graphisme', 'Mode', 'Numérique', 'Scène'];

function categoryFor(discipline: string) {
  const normalized = discipline.toLocaleLowerCase('fr');
  if (normalized.includes('musique') || normalized.includes('musical')) return 'Musique';
  if (normalized.includes('danse')) return 'Mouvement';
  if (normalized.includes('dessin') || normalized.includes('photographie')) return 'Arts visuels';
  if (normalized.includes('graphique')) return 'Graphisme';
  if (normalized.includes('mode') || normalized.includes('stylisme')) return 'Mode';
  if (normalized.includes('numérique')) return 'Numérique';
  if (normalized.includes('performance') || normalized.includes('événementiel') || normalized.includes('installation')) return 'Scène';
  return 'Image';
}

export default function ArtPage() {
  const pageRef = useEditorialMotion();
  const [filter, setFilter] = useState(filters[0]);
  const [artworks, setArtworks] = useState<CreativeEntry[]>([]);
  const [artworkUrls, setArtworkUrls] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState('');
  const [formStatus, setFormStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const visibleDisciplines = useMemo(
    () => disciplines.filter((discipline) => filter === filters[0] || categoryFor(discipline.name) === filter),
    [filter]
  );

  useEffect(() => {
    let active = true;
    if (!getSupabaseClient()) {
      setLoadError(configurationMessage());
      return () => { active = false; };
    }

    void loadPublishedArtworks().then(async ({ data, error }) => {
      if (error) {
        console.error('Impossible de charger le portfolio partagé :', error);
        if (active) setLoadError(configurationMessage());
        return;
      }
      if (!active) return;
      setArtworks(data);
      const urls = await Promise.all(data.map(async (artwork) => [
        artwork.id,
        await creationMediaUrl(artwork.media_path)
      ] as const));
      if (active) setArtworkUrls(Object.fromEntries(urls.filter((item): item is readonly [string, string] => Boolean(item[1]))));
    }).catch((error: unknown) => {
      console.error('Erreur réseau pendant le chargement du portfolio :', error);
      if (active) setLoadError('Le portfolio ne peut pas être chargé pour le moment. Réessayez plus tard.');
    });

    return () => { active = false; };
  }, []);

  async function submitProposal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const mediaUrl = String(data.get('media_url') ?? '').trim();
    if (mediaUrl && !/^https?:\/\//i.test(mediaUrl)) {
      setFormStatus('Le lien de création doit commencer par https:// ou http://.');
      return;
    }

    setSubmitting(true);
    setFormStatus('Envoi de la proposition…');
    try {
      await submitCreativeProposal({
        name: String(data.get('name')).trim(),
        email: String(data.get('email')).trim(),
        title: String(data.get('title')).trim(),
        discipline: String(data.get('discipline')),
        description: String(data.get('description')).trim(),
        media_url: mediaUrl || null
      });
      form.reset();
      setFormStatus('Votre proposition est bien arrivée. L’équipe TAPÉ CRÉER vous remercie.');
    } catch (error) {
      setFormStatus(error instanceof Error ? error.message : 'La proposition n’a pas pu être envoyée.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SiteLayout active="art">
      <DeferredSceneExperience onSceneChange={() => undefined} />
      <div className="editorial-page" ref={pageRef}>
        <PageIntro
          index="01"
          kicker="Un terrain de création vivant"
          title={<>Les disciplines<br /><em>se rencontrent.</em></>}
          description="TAPÉ CRÉER accompagne les gestes, les voix, les images et les idées. Chaque pratique a son langage — et tout commence quand les langages se répondent."
        >
          <div className="page-intro-links">
            <a className="site-button" href="#disciplines">Parcourir les disciplines <span aria-hidden="true">↓</span></a>
            <a className="site-text-link" href="talents.html#candidature">Proposer une création →</a>
          </div>
        </PageIntro>

        <section className="stage-panel art-page-stage" id="art-scene-slot" aria-label="Scène artistique tridimensionnelle">
          <span className="stage-panel-index">ART / PRATIQUES EN MOUVEMENT</span>
          <span className="stage-panel-caption">CORPS · SON · IMAGE<br />MATIÈRE · ESPACE</span>
          <span className="stage-panel-note">UNE SCÈNE QUI<br />VOUS APPARTIENT</span>
        </section>

        <section className="discipline-section page-section" id="disciplines">
          <SectionHead
            index="01"
            eyebrow="LES PRATIQUES"
            title={<>Une pratique,<br /><em>mille possibilités.</em></>}
            description="Explorez les disciplines, leurs outils et les formes d’expression qu’elles ouvrent. Chaque espace est une invitation à essayer, approfondir et créer avec d’autres."
          />
          <div className="discipline-filters" role="group" aria-label="Filtrer les disciplines">
            {filters.map((item) => (
              <EditorialFilter key={item} selected={filter === item} onSelect={() => setFilter(item)}>{item}</EditorialFilter>
            ))}
          </div>
          <div className="discipline-grid">
            {visibleDisciplines.map((discipline, index) => (
              <details className={`editorial-card discipline-card discipline-${discipline.hue} editorial-reveal`} key={discipline.name}>
                <summary>
                  <span className="discipline-symbol" aria-hidden="true">{discipline.symbol}</span>
                  <span className="discipline-card-top">{discipline.short} / {(index + 1).toString().padStart(2, '0')}</span>
                  <h3>{discipline.name}</h3>
                  <span className="discipline-expand" aria-hidden="true">＋</span>
                </summary>
                <div className="discipline-detail">
                  <div><h4>Les pratiques</h4><ul>{discipline.practices.map((practice) => <li key={practice}>{practice}</li>)}</ul></div>
                  <div><h4>Techniques &amp; recherche</h4><p>{discipline.techniques}</p></div>
                  <div><h4>Ce que l’on peut créer</h4><p>{discipline.possibilities}</p></div>
                  <div className="discipline-example"><h4>Pistes de création</h4><p>{discipline.examples}</p></div>
                  <a className="site-text-link" href="#participer">Imaginer quelque chose dans cet univers →</a>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="creation-wall page-section" id="creations">
          <SectionHead
            index="02"
            eyebrow="LE MUR DES CRÉATIONS"
            title={<>Les idées prennent<br /><em>forme ensemble.</em></>}
            description="Œuvres partagées par la communauté. Chaque création publiée a été mise en ligne par son auteur."
          />
          {loadError && <ContentNotice>{loadError}</ContentNotice>}
          <div className="creation-wall-grid">
            {artworks.map((artwork, index) => (
              <EditorialCard className={`creation-wall-card creation-wall-card-${index % 4}`} key={artwork.id}>
                <div className="creation-wall-media">
                  {artworkUrls[artwork.id] && artwork.media_type?.startsWith('image/')
                    ? <a href={`talent.html?creator=${encodeURIComponent(artwork.creator_id)}`} aria-label={`Voir le profil de l’artiste pour ${artwork.title}`}><img src={artworkUrls[artwork.id]} alt="" loading="lazy" /></a>
                    : artworkUrls[artwork.id] && artwork.media_type?.startsWith('video/')
                      ? <a href={`talent.html?creator=${encodeURIComponent(artwork.creator_id)}`} aria-label={`Voir le profil de l’artiste pour ${artwork.title}`}><video src={artworkUrls[artwork.id]} muted playsInline preload="none" aria-label={artwork.title} /></a>
                      : artworkUrls[artwork.id] && artwork.media_type?.startsWith('audio/')
                        ? <audio src={artworkUrls[artwork.id]} controls preload="none" aria-label={artwork.title} />
                        : <a href={`talent.html?creator=${encodeURIComponent(artwork.creator_id)}`} aria-label={`Voir le profil de l’artiste pour ${artwork.title}`}><span aria-hidden="true">{artwork.category.slice(0, 2).toUpperCase()}</span></a>}
                </div>
                <div className="creation-wall-copy">
                  <span>{artwork.category} · {readableDate(artwork.created_at)}</span>
                  <h3>{artwork.title}</h3>
                  <p>{artwork.description || 'Une création partagée avec TAPÉ CRÉER.'}</p>
                </div>
              </EditorialCard>
            ))}
            {!artworks.length && !loadError && (
              <EmptyState>La galerie collective se construit. Les premières créations apparaîtront ici dès leur publication.</EmptyState>
            )}
          </div>
        </section>

        <section className="participation-panel page-section" id="participer">
          <div className="participation-copy">
            <p className="page-eyebrow">03 / PARTICIPER</p>
            <h2>Une idée en tête ?<br /><em>Faisons-la exister.</em></h2>
            <p>Partagez une création, une recherche en cours ou une proposition de collaboration. Les propositions reçues sont examinées par l’équipe du label.</p>
            <a className="site-text-link" href="talents.html#candidature">Découvrir l’appel à talents →</a>
          </div>
          <form className="editorial-form" onSubmit={(event) => void submitProposal(event)}>
            <label>Votre nom<input name="name" autoComplete="name" maxLength={100} required /></label>
            <label>Votre e-mail<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
            <label>Titre ou nom de la proposition<input name="title" maxLength={140} required /></label>
            <label>Discipline<select name="discipline" required defaultValue=""><option value="" disabled>Choisir une discipline</option>{disciplines.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>
            <label>Quelques mots sur votre idée<textarea name="description" rows={4} maxLength={3000} required /></label>
            <label>Lien vers une création ou un portfolio <span>(facultatif, URL)</span><input name="media_url" type="url" placeholder="https://" /></label>
            <button className="site-button" type="submit" disabled={submitting}>{submitting ? 'Envoi…' : 'Envoyer ma proposition →'}</button>
            <p className="site-form-status" role="status">{formStatus}</p>
          </form>
        </section>
      </div>
    </SiteLayout>
  );
}
