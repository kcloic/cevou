# Cévou

<img src="web/public/logo.svg" alt="" width="140">

La commande et le dossier du code gardent le nom `cv-outil`.

Un CV adapté à chaque offre, sans coder et 100 % en local.

On saisit **une fois** tout ce qui peut figurer sur le CV (formations, projets, expériences avec leurs puces).
Pour chaque offre, une **version** choisit ce qui figure, dans quel ordre, avec quelles puces.
Le rendu passe par [Typst](https://typst.app), embarqué dans l'outil : PDF propres et lisibles par les ATS,
une page, rien à installer, aucune donnée envoyée sur le réseau.

> État : le cœur, la ligne de commande et la page web (formulaires, versions, offre, aperçu en direct)
> fonctionnent. La suite est dans la [Feuille de route](#feuille-de-route).

## Essayer

### Dans le navigateur

La page fait tout sur votre ordinateur : le profil et la photo ne sont envoyés nulle part.

- **Avec Docker ou Podman** : `podman build -t cv-outil .` puis `podman run --rm -p 8080:8080 cv-outil`
  (ou `docker` à la place de `podman`), et ouvrir http://localhost:8080.
- **Depuis les sources** (Rust, Node ≥ 22, pnpm ; une fois : `rustup target add wasm32-unknown-unknown`
  et `cargo install wasm-bindgen-cli --version 0.2.130 --locked`) :
  `pnpm --dir web install && pnpm --dir web wasm && pnpm --dir web dev`.

« Créer mon CV », « Voir un exemple » ou « Importez-le » : un fichier CV déjà fait ici, ou un CV en PDF (à relire ensuite). « Mes informations » se remplit une
fois ; « Mes versions » contient une version par offre, avec ses onglets « Offre » (annonce et score),
« Contenu » et « Mise en page ». L'aperçu suit à droite, puis « Télécharger le PDF ».
Dans Chrome et Edge, le profil s'enregistre tout seul dans le fichier ouvert (une seconde après la
dernière frappe, seulement s'il est valide ; un nouveau CV passe d'abord par « Enregistrer mon
CV », affiché en haut de la page). Dans Firefox et Safari, le même bouton télécharge le `mon-cv.json` à garder. Le fichier
peut aussi se modifier dans un éditeur à côté : la page le relit (« Recharger mon CV » dans Firefox et
Safari) et demande lequel garder si les deux ont changé. La photo (`basics.image`) est
choisie une fois dans la rubrique « Identité » et gardée dans le navigateur ; rien d'autre n'y est stocké.

### En ligne de commande

Prérequis : Rust (`cargo`).

```bash
cargo run -q -p cv-outil -- pdf example/profile.json                       # chaque version dans son modèle -> pdf/
cargo run -q -p cv-outil -- pdf example/profile.json --tous                # chaque version dans les 12 modèles
cargo run -q -p cv-outil -- modeles                                        # liste des modèles
cargo run -q -p cv-outil -- score example/profile.json backend offre.txt   # compétences de l'offre présentes / absentes
cargo run -q -p cv-outil -- suggest example/profile.json offre.txt acme    # ajoute une version adaptée à l'offre
```

Pour votre propre CV : copier `example/profile.json` ailleurs (il contient vos données personnelles,
ne le commitez pas dans ce dépôt) et le modifier.

## Le profil (`profile.json`)

Le profil est un [JSON Resume](https://jsonresume.org/schema) standard : un fichier exporté d'un autre
outil se charge tel quel, et nos ajouts sont ignorés par les autres outils. Les champs et sections non
affichés sont conservés quand l'outil réécrit le fichier. Sections affichées : `education`, `projects`,
`work`, `skills`, `languages`, `certificates`, `volunteer`, `awards`, `publications`, `interests`.

| Clé | Utilisé pour |
| --- | --- |
| `basics` | `name` (nom complet), `x-givenName` (prénom, au début de `name` ; vide si aucun ; absent : le dernier mot de `name` est le nom), `label`, `email`, `phone`, `url`, `image` (photo, chemin relatif au profil), `location.city`, `profiles` (`network`, `url`) |
| `education` | `studyType` + `area` (titre), `institution`, dates |
| `projects` | `name`, `description`, `highlights` (puces), dates |
| `work` | `position` (titre), `name` + `location` (lieu), `highlights`, dates |
| `skills` (`name`, `keywords`), `languages` (`language`, `fluency`) | Affichés tels quels ; la page web propose pour `fluency` : Langue maternelle, Bilingue, Courant (C2), Courant (C1), Intermédiaire (B2), Intermédiaire (B1), Notions (A2), Débutant (A1) |
| `x-cv` | Nos ajouts : `format`, `summaries` (résumés, `id` + `text`), `versions`, `jobs` (métiers visés, codes ROME), `settings` (mise en page) |

- Chaque entrée de `education`, `projects` et `work` a un `id` (généré s'il manque : `project-1`…).
- Dates : `startDate` / `endDate` au format `2025`, `2025-04` ou `2025-04-01` ; sans `endDate` :
  « aujourd'hui ».
- Sans `x-cv`, `basics.summary` devient le résumé `summary` et une version `default` est créée.
- `cv-outil schema` donne le JSON Schema (`schema/profile.schema.json`) pour l'autocomplétion des éditeurs.

Une version :

```json
{
  "id": "acme",
  "base": "default",
  "notes": "Stage backend chez Acme, réf 4521",
  "summary": "backend",
  "projects": [{ "id": "biblio" }, { "id": "meteo", "bullets": [1, 3] }],
  "photo": false
}
```

- `name` (nom affiché dans la page), `offer` (lien de l'offre), `offerText` (texte de l'annonce) : facultatifs,
  jamais imprimés.
- `base` : un champ absent est repris de cette version. Une liste réécrite remplace celle de la base.
- `education`, `projects`, `work` : entrées retenues, dans l'ordre ; `"bullets": [1, 3]` : seulement
  les puces 1 et 3 (numérotées à partir de 1) ; toutes si absent.
- Dans les textes, un seul balisage : `[texte](https://lien)`. Tout le reste est affiché tel quel.

## Modèles

| Modèle | Style | Photo | Quand l'utiliser |
| --- | --- | --- | --- |
| `simple` | Une colonne, titres soulignés | non | Portails RH / ATS (défaut) |
| `moderne` | Colonne étroite à gauche, expériences à droite | oui | Envoi direct à un recruteur |
| `creatif` | Barre de couleur à gauche : photo, coordonnées, compétences | oui | Startups, métiers créatifs |
| `professionnel` | Nom et coordonnées dans un bandeau de couleur | oui | Usage général |
| `chronologique` | Frise verticale, dates en marge | non | Parcours à mettre en avant |
| `elegant` | Source Serif 4, centré, très sobre | non | Profils académiques, cadres |
| `minimaliste` | Noir et gris, sans filet, beaucoup de blanc | non | Candidatures sobres, design |
| `technique` | Compétences en tête dans une grille, détails en JetBrains Mono | non | Développeurs, ingénieurs |
| `bandes` | Titres sur une bande de couleur pleine largeur | oui | Usage général, envoi direct |
| `doux` | Rubriques sur des cartes pastel arrondies | oui | Social, santé, éducation |
| `encadre` | Chaque rubrique dans un cadre fin de couleur | oui | Commerce, gestion |
| `monogramme` | Initiales dans un rond, colonne étroite à gauche | non | Envoi direct, profils créatifs |

Chaque modèle affiche toutes les rubriques remplies, dans son propre ordre ; tout se règle dans `x-cv.settings` (tout le profil)
ou dans `settings` d'une version (hérité par `base`), une valeur absente reprenant le niveau du dessous
(modèle < profil < version) :

```json
"settings": {
  "template": "creatif",
  "accent": "#1a4fa0",
  "font": "Inter",
  "size": 10,
  "margins": { "x": 1.4, "y": 1.1 },
  "sections": ["experience", "projects", "education", "skills", "languages"],
  "titles": { "projects": "Réalisations" }
}
```

`size` va de 8 à 12 (pt), les marges de 0,5 à 3 (cm). `sections` donne les rubriques visibles, dans
l'ordre, parmi `education`, `projects`, `experience`, `skills`, `languages`, `certificates`, `volunteer`,
`awards`, `publications`, `interests`. Une valeur invalide est refusée au chargement.

Un modèle est un dossier `templates/<id>/` : `main.typ` (mise en page, lit `/cv.json`, la version déjà
appliquée) et `settings.json` (nom, description, photo, réglages par défaut). Les briques communes
(en-tête, rubrique, entrée, frise…) sont dans `templates/lib/`. Ses `sections` citent toutes les rubriques
(un test le vérifie). Pour ajouter un modèle : créer le dossier,
l'ajouter à `TEMPLATES` et ses fichiers à `FILES` dans `core/src/render/mod.rs`.

## Analyse ATS

Comparaison par mots-clés et synonymes, comme la première étape d'un ATS. `score` range les compétences
de l'offre en quatre groupes, pondère les mots cœur de métier des métiers du profil (`x-cv.jobs`), liste
les mots du métier absents du CV et les « termes à vérifier » : mots de l'offre qui ressemblent à un
outil ou un sigle mais que le référentiel ne connaît pas (à ajouter dans `skills/keywords.txt` si besoin ;
un outil qui ouvre une phrase ou une puce n'est pas repéré).

Le référentiel (`skills/`) réunit :

| Fichier | Contenu | Source et licence |
| --- | --- | --- |
| `keywords.txt` | Ajouts et corrections à la main : un concept et ses variantes par ligne | Ce dépôt |
| `jobalign-*.tsv` | Mots-clés de CV, métiers ROME et intitulés de poste | [JobAlign](https://www.data.gouv.fr/datasets/mots-cles-de-cv-par-metier), d'après le ROME 4.0 de France Travail, Licence Ouverte 2.0 |
| `esco*.tsv` | Connaissances (outils, domaines) | [ESCO](https://esco.ec.europa.eu) v1.2.1 de la Commission européenne, réutilisation libre ; seules les « connaissances » en français sont reprises |

Les fichiers générés se mettent à jour par `./skills/update.sh` (seul accès réseau du projet, ~8 min).
Ce sont des tables en forme normale (une valeur par cellule, une ligne d'en-tête) ; `skills/schema.sql`
déclare leurs clés et les charge pour les interroger en SQL : `duckdb -c ".read skills/schema.sql"`.
Limites : pas de compréhension du sens ; une compétence absente du référentiel est ignorée ;
les URL des liens `[texte](url)` comptent dans le texte analysé.

## Organisation

| Dossier | Rôle |
| --- | --- |
| `core/` | Bibliothèque : profil, versions et validation (`profile/`), rendu Typst embarqué (`render/`), ATS (`ats/`), erreurs (`error.rs`) |
| `cli/` | Ligne de commande |
| `wasm/` | Le cœur compilé en WebAssembly pour la page |
| `web/` | Page Svelte 5 (aperçu, export) ; `Dockerfile` à la racine pour la servir en conteneur |
| `templates/` | Modèles Typst (un dossier par modèle) et briques communes (`lib/`) |
| `skills/` | Compétences, synonymes et métiers pour l'ATS |
| `example/` | Profil fictif, sert aussi aux tests |
| `assets/fonts/` | Lato, Source Serif 4, Inter et JetBrains Mono (licence OFL, fichiers `LICENSE-*`), intégrées au binaire |

`cargo test` vérifie entre autres que chaque version de l'exemple tient sur 1 page dans chaque modèle.
Au chargement, un profil est entièrement validé : identifiants uniques et sans caractère spécial,
chaque version se génère sans erreur.

## Publication

À chaque envoi sur `main`, `.github/workflows/pages.yml` lance les tests, puis publie la page sur GitHub Pages
si tout est vert. `security.yml` cherche les failles connues des bibliothèques à chaque envoi et chaque lundi.
À régler une fois sur GitHub : Settings → Pages → Source : « GitHub Actions ».

## Licence

Code sous licence [MIT](LICENSE). Les polices (`assets/fonts/`) et le référentiel (`skills/`) gardent la leur.
Les licences des bibliothèques incluses dans la page sont dans `web/public/licences.txt`, généré par
`python3 web/licenses.py` (à relancer après un changement de dépendance, la CI le vérifie).
This service uses the ESCO classification of the European Commission (extrait modifié).

## Feuille de route

Décisions prises :

1. **Cœur Rust + CLI** : fait.
2. **Page web** Svelte 5 (TypeScript) sur le cœur compilé en WebAssembly, sans serveur ni installation :
   aperçu en direct, export PDF, formulaires, enregistrement, versions et réglages : fait. Image Docker/Podman pour la servir en local.
   Une application de bureau (Tauri, même page) reste possible plus tard si l'on a besoin de fichiers
   natifs ou de l'IA locale.
3. **Écran ATS** en deux colonnes : offre collée avec compétences surlignées (présentes / absentes), score,
   et pour chaque manquante « Je l'ai » (où l'ajouter) : fait.
4. **Matching par le sens** : embeddings locaux (petit modèle multilingue) pour classer projets et puces
   par proximité avec l'offre, en plus des mots-clés. Contrôle de la lecture du PDF façon ATS
   (ordre du texte, rubriques, coordonnées).
5. **Aligner le vocabulaire sans IA générative** : proposer le terme exact de l'offre quand une puce
   utilise un synonyme du référentiel.
6. **Reformulation par IA locale (Ollama), en option et en dernier** : uniquement des puces existantes,
   jamais de compétence inventée, avant/après à accepter ou refuser.
7. **Installeurs** (Windows, macOS, Linux) générés par la CI. Sans signature de code, les systèmes affichent
   un avertissement « éditeur inconnu ».
