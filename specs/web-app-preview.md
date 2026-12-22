# Spec : application web, étape 1 (aperçu et export)

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Aujourd'hui, seule la ligne de commande permet de faire un PDF, ce qui écarte les personnes qui ne
codent pas. Cette étape crée une page web qui fait tout dans le navigateur :
- elle ouvre un `profile.json` ;
- elle montre l'aperçu d'une version dans un modèle ;
- elle exporte le PDF.

Le cœur Rust est compilé en WebAssembly (WASM) : aucun serveur, rien n'est installé, et le CV ne
quitte jamais l'ordinateur. Une image Docker/Podman sert la même page en local pour ceux qui
l'utilisent. L'édition du profil dans la page vient à l'étape suivante. Ici, on modifie le JSON dans
un éditeur à côté, et l'aperçu suit.

## Hors périmètre

- Formulaires et toute écriture dans le profil : le fichier n'est jamais modifié par la page.
- Enregistrer dans le profil le modèle ou la version choisis.
- Écran ATS (score, offre), suggestion de version, recherche de métiers.
- Publication en ligne (GitHub Pages, CI) : prévue avec l'étape des installeurs.
- Tauri, l'IA locale, Playwright et les tests dans un vrai navigateur.
- Photo intégrée au JSON (data URL) et photo distante (`http…`) : elle reste ignorée, comme dans la CLI.
- Rendre la page installable (PWA) et la faire marcher hors ligne une fois mise en cache.

## Exigences

### R1 : le cœur tourne en WASM

Quand la crate `wasm/` est compilée pour `wasm32-unknown-unknown`, alors elle expose au JavaScript le
chargement, l'aperçu et l'export, sans accès réseau ni disque.

Critères d'acceptation :
- [x] `cargo build -p cv-wasm --target wasm32-unknown-unknown --release` réussit.
- [x] `profile(json)` renvoie les versions (`id`) et, pour chacune, son modèle (`cv.template()`), ainsi
      que la liste des modèles (`id`, nom). Avec l'exemple, il y a 2 versions (`default`, `backend`),
      chacune en `simple`, et 6 modèles.
- [x] `profile(json)` sur un profil invalide renvoie le message français de `cv_core::Error`.
      Exemple : une couleur `"#12"` donne « couleur invalide « #12 » : attendu #RRGGBB, ex. #1a4fa0 ».
- [x] `preview(json, version, template, photo)` renvoie les pages SVG et leur nombre. Avec l'exemple,
      `default` en `simple` donne 1 page.
- [x] `exportPdf(json, version, template, photo)` renvoie les octets du PDF (commençant par `%PDF`), et
      `fileName(json, version)` le nom du fichier (`export` est un mot réservé en JavaScript) : `CV_Camille_MARTIN.pdf` pour `default`, `CV_Camille_MARTIN_backend.pdf` pour `backend`.
      C'est la même règle que la CLI : la fonction qui forme le nom passe de `cli/` à `cv-core`, et la
      CLI l'appelle.
- [x] Ces fonctions sont testées par `cargo test` en natif, sur `profile::example()`.

### R2 : ouvrir un profil

Quand la page s'ouvre, alors elle propose « Ouvrir mon profil », une zone de glisser-déposer et
« Essayer avec l'exemple ». Un profil valide affiche l'aperçu de sa première version. Un profil
invalide affiche le message d'erreur à la place de l'aperçu.

Critères d'acceptation :
- [x] « Essayer avec l'exemple » charge le profil fictif intégré et affiche 1 page d'aperçu.
- [x] Déposer un fichier ou le choisir avec le bouton donne le même résultat.
- [x] Un fichier qui n'est pas du JSON affiche le message de `Error::InvalidJson` (« profil invalide : … »),
      même si un autre profil était ouvert avant (son aperçu disparaît). Un profil invalide
      affiche son message (voir R1). Aucun aperçu n'est affiché dans ces deux cas.
- [x] Chaque contrôle a un libellé accessible (testé avec `getByLabelText` ou `getByRole` et un nom).

### R3 : choisir la version et le modèle

Quand un profil est chargé, alors deux listes permettent de choisir la version, puis le modèle.
Changer l'une ou l'autre met l'aperçu à jour tout de suite. Le profil n'est pas modifié.

Critères d'acceptation :
- [x] La liste des versions contient `default` et `backend` pour l'exemple.
- [x] Choisir une version sélectionne son modèle, celui de `settings.template` ou `simple` par défaut.
- [x] La liste des modèles affiche les 6 noms (Simple, Moderne, Créatif, Professionnel, Chronologique,
      Élégant). Choisir « Créatif » change l'aperçu : le SVG est différent de celui de `simple`.
- [x] Le contenu du fichier ouvert reste identique : la page n'écrit rien.

### R4 : la photo

Quand `basics.image` désigne un fichier local (pas d'URL), alors la page affiche « Choisir la photo
« photo.png » ». La photo choisie est gardée dans le navigateur (IndexedDB, sous le nom de fichier) et
reprise à l'ouverture suivante du même profil.

Critères d'acceptation :
- [x] Sans photo choisie, l'aperçu s'affiche sans photo, avec le message « Photo « photo.png » non
      choisie : cliquez sur « Choisir la photo » ».
- [x] Après le choix d'un PNG, l'aperçu de `moderne` contient une image (`<image` dans le SVG).
- [x] Au rechargement de la page, puis à la réouverture du même profil, la photo est reprise sans
      nouveau choix.
- [x] Une photo dans un format non pris en charge (autre que png, jpg, jpeg, gif, webp, svg) affiche le
      message de `Error::InvalidPhoto`, quel que soit le modèle, et n'est pas gardée dans le navigateur.
- [x] `basics.image` vide ou en `https://…` : bouton « Choisir une photo », qui écrit le nom du fichier
      choisi dans `basics.image`.

### R5 : aperçu en direct

Quand le profil est modifié dans un éditeur à côté, alors l'aperçu suit :
- dans Chrome et Edge, qui donnent un accès direct au fichier, il se met à jour tout seul ;
- dans Firefox et Safari, qui ne le permettent pas, le bouton « Recharger le profil » rouvre le
  sélecteur de fichier.

Critères d'acceptation :
- [x] Avec l'accès direct (`showOpenFilePicker` disponible), le fichier est relu dès que sa date de
      modification change, vérifiée chaque seconde. L'aperçu affiche le nouveau contenu sans action.
- [x] Sans accès direct, le bouton « Recharger le profil » est visible, et lui seul.
- [x] Le même fichier peut être rechoisi plusieurs fois (le champ fichier est vidé après lecture). Un
      fichier suivi qui devient illisible affiche « Le profil n'est plus lisible (déplacé ou supprimé ?) ».
- [x] Si le fichier modifié devient invalide, le dernier aperçu valide reste affiché, avec le message
      d'erreur au-dessus. Il disparaît dès que le fichier redevient valide.
- [x] La version et le modèle choisis sont gardés après rechargement, s'ils existent toujours. Sinon,
      on revient à la première version et à son modèle.

### R6 : export PDF

Quand on clique sur « Télécharger le PDF », alors la page télécharge le PDF de la version et du modèle
choisis, sous le nom donné par R1.

Critères d'acceptation :
- [x] Le fichier téléchargé est un PDF/UA-1, produit par la même fonction `render::pdf` que la CLI.
- [x] Si l'aperçu fait plus d'une page, une alerte reste affichée tant que c'est le cas : « Le CV fait 2
      pages : un recruteur en attend une. Raccourcissez la version ou changez de modèle. » L'export
      reste possible.
- [x] Avec l'exemple sur une seule page, l'alerte est absente.

### R7 : image Docker/Podman

Quand on construit l'image depuis la racine, alors elle compile la crate WASM et la page Svelte
elle-même, puis sert la page avec nginx.

Critères d'acceptation :
- [x] `podman build -t cv-outil .`, puis `podman run --rm -p 8080:8080 cv-outil` : la page s'ouvre sur
      `http://localhost:8080`, et l'exemple s'y charge (vérifié à la main avec Podman 5.7 et Chrome headless ;
      Docker n'est pas installé ici, donc non vérifié).
- [x] Le `.wasm` est servi avec `Content-Type: application/wasm` (vérifié par `curl -I`).
- [x] La page ne charge aucune ressource externe. L'en-tête
      `Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:`
      est envoyé, et la page fonctionne avec.
- [x] Le conteneur tourne sans root, avec l'image `nginxinc/nginx-unprivileged:alpine`, d'où le port 8080.

### R8 : documentation et outillage

Quand l'étape est faite, alors le README et CLAUDE.md décrivent la page :
- comment la lancer ;
- comment la construire ;
- comment la lancer en conteneur ;
- ce qu'elle garde dans le navigateur.

Critères d'acceptation :
- [x] La feuille de route du README place la page web à l'étape 2. Tauri devient une option pour plus
      tard (fichiers natifs, IA locale).
- [x] CLAUDE.md liste les commandes de `web/` : installer, développement, tests, build. Il indique aussi
      la taille du `.wasm` (brut et compressé), mesurée au build.
- [x] Le hook Stop lance aussi les tests Vitest et `svelte-check`, et reste silencieux en cas de succès.

## Contraintes techniques

- Organisation :
  - `wasm/` est une crate Rust `cv-wasm` (`cdylib`, `wasm-bindgen`), membre du workspace ;
  - `web/` est l'application Svelte 5 en TypeScript, avec Vite ;
  - `Dockerfile` est à la racine ; Podman le lit aussi.
- Toute la logique (chargement, choix du modèle par défaut, nom de fichier, nombre de pages) est en
  Rust et testée par `cargo test`. Le Svelte affiche et transmet, rien de plus.
- Outils à installer par l'utilisateur, car ils demandent le réseau :
  - `rustup target add wasm32-unknown-unknown` ;
  - `wasm-pack` (ou `wasm-bindgen-cli`, à la même version que la crate) ;
  - les dépendances pnpm de `web/`.
  Si le mode auto bloque un téléchargement, donner la commande `!` à l'utilisateur.
- Typst doit compiler pour `wasm32-unknown-unknown`. C'est le premier point vérifié dans R1 : s'il
  bloque (dépendance native, threads), on s'arrête et on demande.
- Aucun accès réseau pendant le rendu (principe de CLAUDE.md). La page elle-même ne fait aucune
  requête après son chargement, ce que la CSP de R7 garantit.
- Le nom de fichier du PDF passe dans `cv-core` (par exemple `Cv::file_name(version)`), et la CLI
  l'utilise. La sortie de la CLI ne change pas.
- Données gardées dans le navigateur : seulement la photo (IndexedDB). Le profil reste dans le fichier.

## Questions ouvertes

Aucune.
