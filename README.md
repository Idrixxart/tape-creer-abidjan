# TAPÉ CRÉER

Site culturel interactif et espace de création indépendant pour le label TAPÉ CRÉER. L'interface conserve ses parcours publics et membres, tandis que ses scènes 3D temps réel utilisent React, TypeScript, Three.js et React Three Fiber. Les comptes, l'authentification sociale, les profils, les médias et les créations sont gérés par Supabase.

## Développement local

Installer les dépendances puis démarrer Vite :

```sh
npm install
npm run dev
```

Ouvrir l'adresse locale affichée par Vite. Générer la version optimisée avec `npm run build`, puis la prévisualiser avec `npm run preview`. La vitrine et les scènes 3D fonctionnent sans configuration Supabase ; les comptes et la galerie partagée nécessitent les réglages ci-dessous.

## Utiliser TAPÉ CRÉER avec WAMP

Apache sert la version compilée dans `C:\wamp64\www\TAPER-CREER`. Les visiteurs n'ont besoin ni de Node.js ni de Vite : ces outils servent uniquement à produire les fichiers du site après une modification du code source.

Depuis le dossier source `C:\wamp64\www\tape-creer`, reconstruire et publier les fichiers dans WAMP avec PowerShell :

```powershell
composer install --no-dev --optimize-autoloader
npm run build -- --base=/TAPER-CREER/
robocopy .\dist C:\wamp64\www\TAPER-CREER /E
robocopy .\wamp C:\wamp64\www\TAPER-CREER /E
robocopy .\vendor C:\wamp64\www\TAPER-CREER\vendor /E
```

Ouvrir ensuite `http://localhost/TAPER-CREER/`. Les pages sans extension (`/art`, `/projets`, `/talents`, `/actualites`) et leurs versions `.html` sont prises en charge par `.htaccess`; Apache doit autoriser `AllowOverride All` et `mod_rewrite`.

Le formulaire de contact utilise PHPMailer et SMTP authentifié avec TLS (`587`) ou SSL (`465`). PHP 8.2 doit avoir OpenSSL et mbstring activés. Pour installer PHPMailer, exécuter `composer install --no-dev --optimize-autoloader` à la racine des sources, puis recopier aussi `vendor` dans le dossier WAMP (commande ci-dessus).

Les identifiants SMTP ne sont pas dans le dépôt. Créer le dossier `C:\wamp64\config` et le fichier `C:\wamp64\config\tape-creer-mail.php` en reprenant la structure de [`examples/tape-creer-mail.php`](./examples/tape-creer-mail.php), puis remplacer les valeurs d’exemple par celles du fournisseur. Ce fichier est hors de `www` : ne pas le placer dans le site ni le publier. Le compte SMTP doit autoriser l’adresse `from_email`; il est préférable d’utiliser un mot de passe d’application. Le champ facultatif `rate_limit_directory` doit pointer vers un dossier accessible en écriture par Apache, hors du site. Par défaut, la limite est de cinq messages par adresse IP et par heure.

Après avoir installé la configuration externe et les dépendances, redémarrer Apache. Si le serveur SMTP est absent ou refuse l’envoi, le formulaire explique l’indisponibilité et prépare un message dans l’application e-mail du visiteur. Une réponse de succès confirme seulement la remise au serveur SMTP ; vérifier la réception effective d’un e-mail de test avant de considérer la livraison comme validée.

## Pages éditoriales et administration

Le site comporte des pages autonomes pour [Art](./art.html), [Talents](./talents.html), [Projets](./projets.html) et [Actualités](./actualites.html), ainsi que des pages de détail pour les œuvres éditoriales, profils, projets et articles. Les disciplines artistiques sont détaillées dans la page Art ; les contenus publiés sont chargés depuis Supabase. Sans configuration Supabase, les pages et leurs appels à participation restent accessibles, mais les contenus partagés ne sont pas disponibles.

L'interface de gestion se trouve dans [`admin.html`](./admin.html). Après avoir créé un compte dans Supabase Auth et exécuté le schéma, accorder les droits à un compte depuis l'éditeur SQL Supabase en remplaçant l'adresse :

```sql
insert into public.tape_admins (user_id)
select id from auth.users where email = 'admin@example.com'
on conflict (user_id) do nothing;
```

Le compte autorisé peut ensuite se connecter à l'administration pour publier, modifier ou supprimer les profils de talents, projets, articles et créations, téléverser leurs médias et traiter les propositions reçues. L'autorisation est également vérifiée par les politiques RLS de Supabase ; masquer la page n'est pas le mécanisme de sécurité.

Pour les médias éditoriaux et leurs politiques de stockage, réexécuter le schéma après toute mise à jour : [`supabase/schema.sql`](./supabase/schema.sql). Ce schéma met également à jour le profil créé à l’inscription pour enregistrer le pseudo et les droits nécessaires à sa modification. Les formulaires publics enregistrent les coordonnées et propositions dans des tables privées, consultables par les administrateurs autorisés.

## Architecture

- `src/App.tsx` et `src/main.tsx` : montage React et orchestration des scènes.
- `src/scenes/` : scènes 3D de la maison, de la galerie d'art et des projets, ainsi que les transitions GSAP.
- `src/components/DeferredSceneExperience.tsx` et `src/components/3d/SceneExperience.tsx` : chargement différé du Canvas WebGL2 partagé, mis en pause lorsqu'il est hors écran.
- `src/hooks/` : suivi du pointeur et préférence de réduction des animations.
- `public/assets/` : identité visuelle et métadonnées graphiques.
- `app.js` et `platform.js` : comportements existants de la vitrine et de l'espace Supabase.
- `src/pages/` : pages éditoriales, pages de détail et interface d'administration.
- `src/services/supabase.ts` et `src/types/content.ts` : accès typé aux contenus partagés.
- `supabase/schema.sql` : tables éditoriales, candidatures, propositions, RLS et stockage.

Le rendu 3D n'emploie pas de modèle ou de texture externe : les formes sont générées à partir de géométries Three.js légères. La qualité de rendu est plafonnée, les animations se suspendent lorsque l'onglet est masqué et une solution de repli reste visible lorsque WebGL2 est indisponible.

## Préparer Supabase

1. Créer un projet Supabase.
2. Exécuter [`supabase/schema.sql`](./supabase/schema.sql) dans l'éditeur SQL Supabase. Ce script crée les profils, les créations, les favoris, les demandes de collaboration, les contenus éditoriaux, les formulaires de participation, les règles RLS et les espaces de stockage.
3. Copier [`.env.example`](./.env.example) en `.env.local`, puis renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec l'URL du projet et sa **clé publishable (ou sa clé anon historique)**. Cette clé est destinée au navigateur ; ne jamais y mettre la clé `service_role`, une clé secrète ou un mot de passe. Pour GitHub Pages, créer ces deux variables dans **Settings → Secrets and variables → Actions → Variables**.
4. Dans Supabase Auth, activer les fournisseurs Google, Apple et Facebook souhaités, puis saisir leurs identifiants OAuth dans les réglages du tableau de bord Supabase — jamais dans ce dépôt public.
5. Ajouter à la liste **URL Configuration → Redirect URLs** l'adresse locale (`http://localhost:5173/`) et l'adresse Pages finale (`https://<compte>.github.io/tape-creer/`). Configurer chaque fournisseur OAuth avec l'URL de rappel affichée par Supabase (`https://<référence-du-projet>.supabase.co/auth/v1/callback`).
6. Vérifier la configuration e-mail de Supabase pour la confirmation des nouveaux comptes.

La publication des œuvres est immédiate, conformément au choix de produit : sélectionner « Publier maintenant » rend l'œuvre visible dans la galerie publique. Les brouillons et les médias associés restent protégés par les politiques RLS et Storage.

## GitHub Pages

Le workflow [`.github/workflows/pages.yml`](./.github/workflows/pages.yml) installe les dépendances, construit `dist/`, puis publie le site sur GitHub Pages à chaque push vers `main`. Dans le dépôt GitHub, choisir **Settings → Pages → Source: GitHub Actions**. Les identifiants OAuth se configurent séparément dans Supabase et chez les fournisseurs.

## Fonctionnalités

- Connexion Google, Apple, Facebook, inscription et connexion par e-mail/mot de passe, lorsque ces fournisseurs sont configurés.
- Le même accès au compte est disponible sur l'accueil, les pages éditoriales et l'administration ; la session Supabase reste partagée pendant la navigation.
- Le menu de compte affiche le profil, son adresse e-mail et sa photo ; le formulaire de profil permet aussi de modifier le pseudo, la photo et le mot de passe.
- Profils publics ou privés, biographie, pseudonyme et photo.
- Créations de type œuvre ou projet, disciplines culturelles, brouillons, publication, modification, suppression et envoi de médias (limite 20 Mo).
- Galerie publique, favoris persistants, demandes de collaboration et notifications.
- Le formulaire de contact transmet les messages par PHPMailer/SMTP sur Apache ; en attendant la configuration SMTP, il prépare le message dans l'application de messagerie du visiteur.

## Contact et réseaux

L'adresse de contact est provisoire et centralisée dans [`src/constants.ts`](./src/constants.ts). Les liens Instagram, YouTube et TikTok seront ajoutés lorsque les comptes officiels seront connus.
# TAPÉ CRÉER

Site vitrine, catalogue créatif et outil d’estimation pour l’agence TAPÉ CRÉER.

## Lancement

```bash
npm install
npm run dev
```

Le site est disponible sur l’adresse affichée par Vite.

## Production

```bash
npm run build
npm run preview
```

Les fichiers prêts à être déployés sont générés dans `dist/`.

## Structure principale

- `index.html` : accueil, boutique, labels, contact et moteur d’interfaces
- `public/assets/styles.css` : charte graphique, responsive et animations légères
- `public/assets/app.js` : navigation, galerie, formulaire et interactions
- `src/estimate.ts` : catalogue, conversions FCFA/euro et factures PDF
- `public/assets/images/` : images de couverture
- `public/assets/videos/` : séquences vidéo optimisées
- `api/` et `wamp/api/` : endpoints PHP de contact
- `supabase/` : schéma de données

## Configuration optionnelle Supabase

Copiez `.env.example` vers `.env` puis renseignez :

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Les connexions et inscriptions utilisent Supabase lorsque ces variables sont configurées.

## Assistant LIA

LIA utilise d’abord `api/assistant.php` ou `wamp/api/assistant.php` avec les bases locales
`knowledge/faq.json` et `knowledge/services.json`. Aucune clé IA n’est nécessaire pour
fonctionner sur GitHub Pages : les réponses sont alors calculées depuis les données locales.
Ne stockez jamais de clé secrète dans les fichiers JavaScript ou dans `public/`.
