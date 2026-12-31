import { jsPDF } from 'jspdf';
import { getSupabaseClient } from './services/supabase';

const FCFA_PER_EUR = 655.957;

type Service = {
  id: string;
  name: string;
  category: 'Création visuelle' | 'Vidéo et Motion Design' | 'Création audio' | 'Mode et création vestimentaire' | 'Billetterie';
  description: string;
  fcfa: number;
  image: string;
  work: string[];
  available?: boolean;
};

const image = (name: string) => `${import.meta.env.BASE_URL}assets/images/${name}`;
const video = (name: string) => `${import.meta.env.BASE_URL}assets/videos/${name}`;

const services: Service[] = [
  { id:'logo', name:'Création de logo', category:'Création visuelle', description:'Construction d’une signature graphique unique, durable et adaptée à votre marque.', fcfa:30000, image:image('arts-visuels.jpg'), work:['Recherche créative','3 propositions','Sélection finale','Logo principal','Mini-guide d’utilisation'] },
  { id:'identity', name:'Identité visuelle', category:'Création visuelle', description:'Un univers complet pour rendre votre marque reconnaissable sur tous les supports.', fcfa:45000, image:image('arts-visuels.jpg'), work:['Direction artistique','Logo et variantes','Palette','Typographie','Supports essentiels'] },
  { id:'affiche', name:'Affiche publicitaire ou événementielle', category:'Création visuelle', description:'Une affiche impactante conçue pour attirer l’attention et transmettre clairement votre message.', fcfa:14990, image:image('concert.jpg'), work:['Analyse du message','Mise en page','Direction artistique','Version print','Version numérique'] },
  { id:'flyer', name:'Flyer ou dépliant', category:'Création visuelle', description:'Un support compact et efficace pour présenter une offre, un événement ou une marque.', fcfa:14990, image:image('concert.jpg'), work:['Structure du contenu','Maquette','Création graphique','Correction','Fichiers prêts à imprimer'] },
  { id:'card', name:'Carte de visite', category:'Création visuelle', description:'Une carte professionnelle claire, mémorable et cohérente avec votre identité.', fcfa:9900, image:image('arts-visuels.jpg'), work:['Format sélectionné','Composition','Typographie','Recto verso','Préparation impression'] },
  { id:'social', name:'Visuels réseaux sociaux', category:'Création visuelle', description:'Des visuels réguliers et harmonisés pour renforcer votre présence digitale.', fcfa:14990, image:image('cultures-urbaines.jpg'), work:['Adaptation à la plateforme','Mise en page','Création graphique','Exports optimisés','Variantes'] },
  { id:'shooting', name:'Shooting et retouche', category:'Création visuelle', description:'Préparation visuelle, prise de vue et retouche pour valoriser votre image ou vos produits.', fcfa:30000, image:image('cinema.jpg'), work:['Préparatifs','Conseil artistique','Sélection des images','Retouche','Livraison optimisée'] },
  { id:'compo2d', name:'Création graphique 2D', category:'Création visuelle', description:'Illustration, composition et visuel sur mesure pour vos besoins créatifs.', fcfa:19990, image:image('danse.jpg'), work:['Brief créatif','Recherche graphique','Composition','Corrections','Livraison finale'] },
  { id:'compo3d', name:'Création graphique 3D', category:'Création visuelle', description:'Une image ou une scène 3D originale pour donner du relief à votre communication.', fcfa:30000, image:image('cinema.jpg'), work:['Concept 3D','Modélisation','Éclairage','Rendu','Corrections'] },
  { id:'montage', name:'Montage vidéo', category:'Vidéo et Motion Design', description:'Un assemblage fluide et rythmé adapté à votre audience et à votre message.', fcfa:10000, image:image('cinema.jpg'), work:['Organisation des rushes','Montage','Raccords','Étalonnage léger','Export'] },
  { id:'editing', name:'Editing et assemblage', category:'Vidéo et Motion Design', description:'Nettoyage, structure et finalisation d’un contenu vidéo prêt à publier.', fcfa:10000, image:image('cinema.jpg'), work:['Sélection des plans','Assemblage','Jingles simples','Sous-titrage léger','Export'] },
  { id:'motion', name:'Motion design', category:'Vidéo et Motion Design', description:'Mise en mouvement typographique et graphique pour une communication dynamique.', fcfa:15000, image:image('danse.jpg'), work:['Storyboard','Animation','Typographie','Transitions','Export adapté'] },
  { id:'logoanim', name:'Animation de logo', category:'Vidéo et Motion Design', description:'Une introduction animée qui rend votre logo mémorable.', fcfa:15000, image:image('arts-visuels.jpg'), work:['Concept d’animation','Mouvement du logo','Sons simples','Boucle courte','Exports PNG/MP4'] },
  { id:'anim2d', name:'Animation 2D', category:'Vidéo et Motion Design', description:'Animation graphique 2D pour expliquer, promouvoir ou raconter.', fcfa:15000, image:image('cultures-urbaines.jpg'), work:['Découpage','Storyboard','Animation','Rythme','Export'] },
  { id:'anim3d', name:'Animation 3D', category:'Vidéo et Motion Design', description:'Une séquence 3D personnalisée pour produire une image forte et immersive.', fcfa:30000, image:image('cinema.jpg'), work:['Concept','Modélisation','Animation','Éclairage','Rendu final'] },
  { id:'pubvideo', name:'Vidéo publicitaire', category:'Vidéo et Motion Design', description:'Une vidéo courte conçue pour présenter une offre et susciter l’intérêt.', fcfa:30000, image:image('concert.jpg'), work:['Angle créatif','Montage','Motion graphique','Habillage','Exports réseaux'] },
  { id:'mix', name:'Mixage audio', category:'Création audio', description:'Equilibre, dynamique et cohérence pour une piste prête à être diffusée.', fcfa:0, image:image('musique.jpg'), work:['Équilibrage','Compression','Spatialisation','Contrôle final','Export'] },
  { id:'premix', name:'Pré-mixage', category:'Création audio', description:'Préparation technique des pistes avant le mixage final.', fcfa:0, image:image('musique.jpg'), work:['Nettoyage','Organisation','Gain staging','Préparation','Export stems'] },
  { id:'sound', name:'Création sonore', category:'Création audio', description:'Univers sonore sur mesure pour une marque, une vidéo ou une expérience.', fcfa:0, image:image('musique.jpg'), work:['Recherche musicale','Composition','Adaptation','Mix léger','Export'] },
  { id:'beat', name:'Création de beat', category:'Création audio', description:'Production rythmique originale adaptée à votre univers.', fcfa:0, image:image('musique.jpg'), work:['Direction musicale','Composition','Arrangement','Pré-mixage','Version finale'], available:false },
  { id:'fashion', name:'Identité vestimentaire', category:'Mode et création vestimentaire', description:'Construction d’un univers mode cohérent, contemporain et reconnaissable.', fcfa:0, image:image('cultures-urbaines.jpg'), work:['Direction artistique','Recherche matière','Signature graphique','Déclinaisons','Préparation éditoriale'] },
  { id:'collection', name:'Conception de collection', category:'Mode et création vestimentaire', description:'Structuration artistique d’une collection et de ses supports de présentation.', fcfa:0, image:image('cultures-urbaines.jpg'), work:['Concept collection','Moodboard','Sélection visuelle','Planche de collection','Déroulé de lancement'] },
  { id:'event-ticketing', name:'Billetterie & événements', category:'Billetterie', description:'Conception visuelle et organisation éditoriale des informations liées à vos événements.', fcfa:0, image:image('concert.jpg'), work:['Architecture de l’annonce','Visuels événementiels','Calendrier éditorial','Dispositif d’information','Coordination des formats'] },
  { id:'elaboration', name:'ÉLABORATION', category:'Création visuelle', description:'Accompagnement créatif et stratégique récurrent pour accompagner la croissance de votre marque ou label.', fcfa:35000, image:image('arts-visuels.jpg'), work:['Suivi de l’identité','Gestion de la communication digitale','Création régulière de contenus','Visuels publicitaires','Conseils stratégiques','Accompagnement des réseaux sociaux','Développement des labels'] }
];

function euros(fcfa: number) {
  return Math.round(fcfa / FCFA_PER_EUR);
}

function priceFcfa(fcfa: number) {
  return fcfa === 0 ? 'Sur devis' : `${fcfa.toLocaleString('fr-FR')} FCFA`;
}

function priceEur(fcfa: number) {
  return fcfa === 0 ? 'Prix à convenir' : `≈ ${euros(fcfa).toLocaleString('fr-FR')} €`;
}

function mediaFor(service: Service) {
  if (service.category === 'Vidéo et Motion Design') {
    return `<video muted autoplay loop playsinline preload="metadata" poster="${service.image}" aria-hidden="true"><source src="${video(service.id === 'montage' || service.id === 'editing' ? 'tournage.mp4' : 'concert.mp4')}" type="video/mp4"></video>`;
  }
  return `<img src="${service.image}" alt="" loading="lazy">`;
}

function renderCatalog() {
  const root = document.getElementById('service-catalog');
  if (!root) return;
  const categories: Service['category'][] = ['Création visuelle', 'Vidéo et Motion Design', 'Création audio', 'Mode et création vestimentaire', 'Billetterie'];
  const descriptions: Record<Service['category'], string> = {
    'Création visuelle': 'Identités, supports print, contenus digitaux et compositions pour rendre votre image reconnaissable.',
    'Vidéo et Motion Design': 'Montage, animation, effets visuels et formats publicitaires pensés pour retenir l’attention.',
    'Création audio': 'Accompagnement sonore pour donner une présence unique à vos productions.',
    'Mode et création vestimentaire': 'Direction artistique, univers vestimentaire, collections et lancement éditorial.',
    'Billetterie': 'Dispositifs visuels, contenus et organisation éditoriale autour des événements.'
  };
  root.innerHTML = categories.map((category, index) => `
    <details class="catalog-section" ${index === 0 ? 'open' : ''}>
      <summary class="catalog-heading">
        <h2 id="catalog-${index}">${category}</h2>
        <p>${descriptions[category]} <span aria-hidden="true">＋</span></p>
      </summary>
      <div class="catalog-grid">
        ${services.filter((item) => item.category === category && item.id !== 'elaboration').map((item) => `
          <article class="catalog-card ${item.available === false ? 'is-unavailable' : ''}">
            <div class="catalog-media">${mediaFor(item)}${item.available === false ? '<span class="availability">BIENTÔT DISPONIBLE</span>' : ''}</div>
            <div class="catalog-body">
              <h3>${item.name}</h3>
              <p>${item.description}</p>
              ${item.fcfa > 0 ? `<div class="catalog-price"><strong>À partir de ${priceFcfa(item.fcfa)}</strong><span>${priceEur(item.fcfa)}</span></div>` : '<div class="catalog-price"><strong>Tarif sur demande</strong></div>'}
              ${item.available === false ? '' : `<div class="catalog-actions"><button class="button button-dark" type="button" data-service-id="${item.id}">Voir l’estimation</button></div>`}
            </div>
          </article>
        `).join('')}
      </div>
    </details>
  `).join('') + `
    <section class="realizations" aria-labelledby="realizations-title">
      <header class="catalog-heading">
        <h2 id="realizations-title">RÉALISATIONS</h2>
        <p>Études de cas fictives pour illustrer notre méthode.</p>
      </header>
      <div class="case-grid">
        <article><span>Démonstration créative</span><h3>Identité culturelle</h3><dl><div><dt>Le besoin</dt><dd>Créer une marque lisible et mémorable.</dd></div><div><dt>La réponse</dt><dd>Une identité contrastée, modulaire et culturelle.</dd></div><div><dt>Le résultat</dt><dd>Une présence cohérente sur tous les supports.</dd></div></dl></article>
        <article><span>Démonstration créative</span><h3>Campagne audiovisuelle</h3><dl><div><dt>Le besoin</dt><dd>Présenter une offre en quelques secondes.</dd></div><div><dt>La réponse</dt><dd>Un rythme éditorial, des plans et une animation précise.</dd></div><div><dt>Le résultat</dt><dd>Un contenu adapté aux formats numériques.</dd></div></dl></article>
        <article><span>Démonstration créative</span><h3>Dispositif événementiel</h3><dl><div><dt>Le besoin</dt><dd>Structurer l’information d’une programmation.</dd></div><div><dt>La réponse</dt><dd>Une affiche, une grille et des visuels cohérents.</dd></div><div><dt>Le résultat</dt><dd>Un parcours visuel clair avant et pendant l’événement.</dd></div></dl></article>
      </div>
    </section>
  `;
}

const dialog = document.getElementById('estimate-dialog') as HTMLDialogElement | null;
const closeEstimate = document.getElementById('close-estimate');
let activeService: Service | null = null;

function openEstimate(id: string) {
  const service = services.find((item) => item.id === id);
  if (!service || !dialog) return;
  activeService = service;
  (document.getElementById('estimate-title') as HTMLElement).textContent = service.name;
  (document.getElementById('estimate-description') as HTMLElement).textContent = service.description;
  (document.getElementById('estimate-fcfa') as HTMLElement).textContent = priceFcfa(service.fcfa);
  (document.getElementById('estimate-eur') as HTMLElement).textContent = priceEur(service.fcfa);
  const estimateImage = document.getElementById('estimate-image') as HTMLImageElement;
  estimateImage.src = service.image;
  estimateImage.alt = `Aperçu pour ${service.name}`;
  (document.getElementById('estimate-work-list') as HTMLElement).innerHTML = service.work.map((work) => `<li>${work}</li>`).join('');
  dialog.showModal();
}

closeEstimate?.addEventListener('click', () => dialog?.close());
dialog?.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

document.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;
  const button = target.closest('[data-service-id]') as HTMLElement | null;
  if (button?.dataset.serviceId) openEstimate(button.dataset.serviceId);
});

document.getElementById('download-estimate')?.addEventListener('click', () => {
  if (!activeService) return;
  const pdf = new jsPDF({ unit:'mm', format:'a4' });
  const orange = '#f06b2d';
  const dark = '#232526';
  const white = '#faf9f5';
  const gray = '#646769';
  pdf.setFillColor(dark);
  pdf.rect(0, 0, 210, 30, 'F');
  pdf.setTextColor(white);
  pdf.setFont('helvetica','bold');
  pdf.setFontSize(18);
  pdf.text('TAPE CREER', 14, 18);
  pdf.setTextColor(dark);
  pdf.setFontSize(10);
  pdf.text(`Estimation — Réf. TC-${activeService.id.toUpperCase()}-${new Date().toISOString().slice(0,10).replaceAll('-','')}`, 14, 42);
  pdf.text(`Date d’émission : ${new Date().toLocaleDateString('fr-FR')}`, 14, 48);
  pdf.setFillColor(orange);
  pdf.roundedRect(14, 55, 182, 30, 2, 2, 'F');
  pdf.setTextColor(dark);
  pdf.setFontSize(16);
  pdf.text(activeService.name, 20, 68);
  pdf.setFontSize(12);
  pdf.text(`${priceFcfa(activeService.fcfa)}  |  ${priceEur(activeService.fcfa)}`, 20, 76);
  pdf.setTextColor(dark);
  pdf.setFontSize(11);
  pdf.text('Travaux compris', 14, 98);
  pdf.setFontSize(10);
  pdf.setTextColor(gray);
  let y = 106;
  activeService.work.forEach((work, index) => {
    pdf.text(`${index + 1}. ${work}`, 16, y);
    y += 7;
  });
  pdf.setDrawColor(dark);
  pdf.line(14, 185, 196, 185);
  pdf.setTextColor(dark);
  pdf.setFontSize(11);
  pdf.text('MONTANT ESTIMÉ', 14, 194);
  pdf.setFont('helvetica','bold');
  pdf.text(priceFcfa(activeService.fcfa), 196, 194, { align:'right' });
  pdf.setFont('helvetica','normal');
  pdf.setTextColor(gray);
  pdf.setFontSize(9);
  pdf.text('Document à caractère estimatif. Le montant final dépend du brief, du niveau de complexité et des validations.', 14, 205);
  pdf.text('TAPÉ CRÉER — Agence créative · Abidjan', 14, 212);
  pdf.save(`Estimation-TAPE-CREER-${activeService.id}.pdf`);
});

renderCatalog();

const authTabs = [...document.querySelectorAll<HTMLElement>('[data-auth-mode]')];
const loginTitle = document.getElementById('login-title');
const authDescription = document.getElementById('auth-description');
authTabs.forEach((tab) => tab.addEventListener('click', () => {
  const signup = tab.dataset.authMode === 'signup';
  authTabs.forEach((item) => {
    const active = item === tab;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll<HTMLElement>('.signup-only').forEach((field) => { field.hidden = !signup; });
  const nameInput = document.querySelector<HTMLInputElement>('input[name="name"]');
  if (nameInput) nameInput.required = signup;
  if (loginTitle) loginTitle.textContent = signup ? 'Créer un compte' : 'Se connecter';
  if (authDescription) authDescription.textContent = signup
    ? 'Rejoignez TAPÉ CRÉER pour suivre vos projets, favoris et demandes.'
    : 'Accédez à votre espace Tapé Créer pour retrouver vos projets et favoris.';
  const submit = document.querySelector<HTMLElement>('.login-submit');
  if (submit) submit.firstChild!.textContent = signup ? 'Créer mon compte ' : 'Connexion ';
}));

const loginForm = document.getElementById('login-form') as HTMLFormElement | null;
loginForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = document.getElementById('login-status');
  const activeTab = document.querySelector<HTMLElement>('[data-auth-mode].is-active');
  const signup = activeTab?.dataset.authMode === 'signup';
  const form = new FormData(loginForm);
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  const name = String(form.get('name') ?? '').trim();
  const supabase = getSupabaseClient();
  if (!supabase) {
    if (status) status.textContent = 'L’authentification sera active dès la configuration du compte Supabase.';
    return;
  }
  if (status) status.textContent = signup ? 'Création du compte…' : 'Connexion…';
  const result = signup
    ? await supabase.auth.signUp({
        email,
        password,
        options: name ? { data: { full_name: name } } : undefined
      })
    : await supabase.auth.signInWithPassword({ email, password });
  if (result.error) {
    if (status) status.textContent = result.error.message;
  } else if (signup) {
    if (status) status.textContent = 'Compte créé. Consultez votre e-mail pour confirmer votre inscription.';
  } else {
    if (status) status.textContent = 'Connexion réussie.';
  }
});
