# Tapé Créer

Site vitrine mobile-first pour une agence de communication et de création à Abidjan. Le site statique est dans `site/`; l’API de contact PHP est indépendante et se déploie sur un hébergement PHP. Le portfolio est explicitement présenté comme un ensemble d’explorations graphiques, pas comme des références clients.

## Prévisualisation locale

Depuis la racine du projet :

```sh
python3 -m http.server 8000 --directory site
```

Ouvre ensuite `http://localhost:8000`. Le formulaire restera volontairement inactif tant que l’URL publique de l’API PHP n’aura pas été configurée.

## Remplacer le logo

Le logo fourni `LOGO_TAPER_CREER-01.svg` est utilisé dans l’en-tête et le pied de page sous `site/assets/logo-tape-creer.svg`. Pour le remplacer plus tard, garde ce chemin et remplace le fichier ; ajuste `.brand-logo` ou `.footer-brand img` dans `site/assets/styles.css` si ses proportions changent. La même image est appelée dans les deux emplacements pour simplifier le remplacement.

## Mise en ligne du site sur GitHub Pages

1. Crée un dépôt GitHub vide, puis ajoute et pousse les fichiers de ce dossier sur la branche `main`.
2. Dans **Settings → Pages**, choisis **GitHub Actions** comme source de publication.
3. Le workflow `.github/workflows/pages.yml` publie automatiquement le contenu de `site/` à chaque mise à jour de `main`. GitHub Pages fournit HTTPS pour l’adresse publiée ; un domaine personnalisé peut être ajouté dans les réglages Pages.
4. Note l’origine exacte du site publié, par exemple `https://COMPTE.github.io` ou `https://www.ton-domaine.ci`. Cette origine sera utilisée dans la configuration CORS du PHP.

## Héberger le formulaire PHP

GitHub Pages ne peut pas exécuter PHP. Une option simple est un hébergement mutualisé PHP avec certificat TLS et fonction `mail()` disponible, par exemple l’offre d’entrée de gamme **OVHcloud Hébergement Web**. Vérifie le tarif, le renouvellement et la disponibilité depuis la Côte d’Ivoire au moment de la souscription : les prix et les options varient selon le pays et la période.

1. Souscris un hébergement PHP et active HTTPS sur un sous-domaine dédié, par exemple `api.ton-domaine.ci`.
2. Crée une adresse e-mail sur ton domaine, par exemple `contact@ton-domaine.ci`. Vérifie auprès de l’hébergeur que `mail()` est activé pour cette boîte et configure SPF/DKIM si l’hébergeur le propose.
3. Déploie `api/contact.php` dans le dossier public de l’hébergement, par exemple à l’adresse `https://api.ton-domaine.ci/contact.php`.
4. Dans le panneau de l’hébergeur, renseigne ces variables d’environnement (ou utilise son mécanisme de configuration privé, hors du dossier public) :

   | Variable | Exemple |
   | --- | --- |
   | `CONTACT_TO` | adresse qui reçoit les demandes |
   | `CONTACT_FROM` | adresse d’envoi du même domaine |
   | `CONTACT_ALLOWED_ORIGINS` | `https://COMPTE.github.io,https://www.ton-domaine.ci` |
   | `CONTACT_RATE_LIMIT_SALT` | chaîne aléatoire d’au moins 32 caractères |

   Génére le sel avec un gestionnaire de mots de passe ou `python3 -c 'import secrets; print(secrets.token_urlsafe(32))'`, puis colle-le uniquement dans la configuration privée de l’hébergeur. Ne le mets jamais dans GitHub, le HTML ou JavaScript.
5. Si ton hébergeur ne permet pas de définir des variables d’environnement, demande-lui son mécanisme de configuration privé. Ne place pas un fichier contenant les adresses de réception ou le sel dans le dossier public.
6. Dans `site/index.html`, renseigne l’URL publique de l’API sur l’élément `<html>` : `data-contact-endpoint="https://api.ton-domaine.ci/contact.php"`. Cette URL est publique, ce n’est pas un secret. Pousse la modification ; GitHub Pages republiera le site.
7. Teste le formulaire depuis l’URL finale et vérifie la réception, les courriers indésirables et les journaux du fournisseur. Si `mail()` n’est pas pris en charge ou si les messages n’arrivent pas, utilise le relais SMTP fourni par l’hébergeur avec une bibliothèque maintenue, sans intégrer les identifiants au dépôt.

L’API accepte uniquement l’origine autorisée, exige HTTPS, limite la taille et le débit, valide les champs côté serveur et utilise un champ piège anti-robot. La fonction `mail()` ne garantit pas à elle seule la délivrabilité : le domaine d’envoi, les enregistrements DNS et les règles de l’hébergeur doivent être configurés.

## Contrôles de sécurité

Le site n’ajoute aucune bibliothèque JavaScript, dépendance Composer ou paquet Python. Le script Python standard vérifie les motifs de secrets, la présence de protections attendues dans l’API et la syntaxe PHP quand `php` est installé :

```sh
python3 tools/security_check.py
```

Si `composer.lock`, `package-lock.json` ou un fichier `requirements*.txt` avec des dépendances est ajouté plus tard, le script lance aussi `composer audit`, `npm audit` ou `pip-audit`. Installe l’auditeur correspondant pour exécuter ce contrôle. Exécute les vérifications avant chaque publication. L’API ne contient aucun mot de passe, clé ou adresse de destination en dur.
