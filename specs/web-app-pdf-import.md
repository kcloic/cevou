# Spec : application web, partir d'un CV existant (PDF)

> Statut : implémentée
> Créée le : 2026-12-28

## Objectif

Quelqu'un qui a déjà un CV doit aujourd'hui tout ressaisir : la page n'ouvre que des fichiers JSON.
C'est sans doute ce qui décourage le plus au premier essai. La page doit lire un CV en PDF, remplir ce
qu'elle reconnaît, et montrer le reste pour que rien ne se perde. Tout se passe dans le navigateur, sans
IA et sans rien envoyer.

L'import ne sera jamais parfait : l'utilisateur relit toujours. Un champ laissé vide vaut mieux qu'un
champ faux.

## Hors périmètre

- Word (.docx), texte collé, images et CV scannés (pas de reconnaissance de caractères).
- Reprendre la photo, les couleurs ou la mise en page du CV d'origine.
- Compléter un CV déjà ouvert : l'import crée toujours un nouveau CV.
- Import en ligne de commande.
- PDF protégés par un mot de passe : message seulement.
- CV dans une autre langue que le français ou l'anglais.

## Exigences

### R1 : choisir un PDF

Quand l'utilisateur choisit ou dépose un PDF, alors un nouveau CV est créé à partir de ce PDF.

Critères d'acceptation :
- [x] Sur l'accueil, « Déjà un fichier CV ? Ouvrez-le » devient « Déjà un CV ? Importez-le », et accepte
      les fichiers `.pdf` et `.json`.
- [x] Déposer un PDF n'importe où sur la page fait la même chose que le choisir.
- [x] « Ouvrir mon CV » du menu « Fichier » accepte aussi un PDF ; « Recharger mon CV » reste réservé
      au JSON.
- [x] Un PDF est reconnu à son contenu (`%PDF-`), pas à son nom : un PDF nommé `cv.json` est importé.
- [x] Un fichier JSON s'ouvre exactement comme avant (les tests existants passent sans changement de sens).
- [x] Si le CV ouvert a des modifications non enregistrées, l'avertissement habituel s'affiche avant.
- [x] Le PDF n'est jamais modifié : après l'import, l'état est « modifications non enregistrées », et
      l'enregistrement crée un nouveau fichier `mon-cv.json`.

### R2 : lire le texte dans le bon ordre

Quand un PDF contient du texte, alors ses lignes sont lues avec leur position, colonne par colonne.

Critères d'acceptation :
- [x] Deux textes séparés par un espace visible ne sont pas collés : « Licence Informatique » et
      « Université de Lyon », jamais « Licence InformatiqueUniversité de Lyon ».
- [x] Sur un CV en deux colonnes (`moderne`, `creatif`), les lignes de l'une ne se mélangent pas à celles
      de l'autre.
- [x] Un CV de 2 pages est lu en entier, dans l'ordre des pages.
- [x] Une ligne coupée en fin de ligne dans une puce est recollée à la puce.

### R3 : coordonnées

Quand le texte contient des coordonnées, alors « Identité » et « Liens » sont remplis.

Critères d'acceptation :
- [x] Nom : la ligne au plus gros caractère de la première page, si elle fait 2 à 5 mots sans chiffre ni
      « @ », et n'est pas « Curriculum Vitae ». Sinon le nom reste vide.
- [x] E-mail : `camille.martin@exemple.fr` est trouvé, même au milieu d'une ligne.
- [x] Téléphone : `06 12 34 56 78`, `06.12.34.56.78`, `0612345678` et `+33 6 12 34 56 78` sont trouvés. Une
      année ou un code postal n'est jamais pris pour un téléphone.
- [x] Liens : `linkedin.com/in/camille-martin` devient LinkedIn, `https://linkedin.com/in/camille-martin` ;
      même chose pour GitHub ; une autre adresse prend son nom de domaine comme nom de lien.
- [x] Un lien cliquable du PDF dont le texte est « LinkedIn » donne son adresse réelle.
- [x] Titre : la ligne qui suit le nom, si elle ne contient aucune coordonnée.

### R4 : rubriques

Quand une ligne est un titre de rubrique connu, alors ce qui suit va dans cette rubrique.

Critères d'acceptation :
- [x] Majuscules, accents, « : » final et puces autour du titre sont ignorés : « EXPÉRIENCES », « Expériences : »
      et « experiences » sont reconnus.
- [x] Titres reconnus au moins :
  - Résumé : profil, résumé, à propos, présentation, objectif, summary, about me ;
  - Expériences : expérience(s), expérience(s) professionnelle(s), parcours professionnel, stages,
    experience, work experience, employment ;
  - Formations : formation(s), études, diplômes, parcours scolaire, scolarité, education ;
  - Projets : projet(s), réalisations, projets personnels, projects ;
  - Compétences : compétences, compétences techniques, savoir-faire, outils, logiciels, skills ;
  - Langues : langue(s), languages ;
  - Certifications, Bénévolat (associatif, volunteering), Prix (distinctions, awards), Publications ;
  - Centres d'intérêt : centres d'intérêt, loisirs, hobbies, interests.
- [x] Un titre n'est reconnu que s'il est seul sur sa ligne : « Formation des nouveaux arrivants » dans une
      puce ne change pas de rubrique.
- [x] Le texte situé sous un titre inconnu va dans le texte non classé (R6), pas dans la rubrique précédente,
      si ce titre a le même style (taille et graisse ou majuscules) que les titres reconnus.

### R5 : une entrée par bloc daté

Quand une rubrique à dates contient plusieurs blocs, alors chaque bloc daté devient une entrée.

Critères d'acceptation :
- [x] Dates reconnues : `04/2025 - 06/2025`, `avril 2025 – juin 2025`, `avr. 2025 à juin 2025`,
      `2023 - aujourd'hui`, `depuis 2023`, `2022`, `Sept 2022 - Present`. `04/2025 - 06/2025` donne
      `2025-04` et `2025-06` ; « aujourd'hui », « présent », « actuel » ou « depuis » laissent la fin vide.
- [x] Une date impossible (`13/2025`) n'est pas devinée : le texte reste dans l'entrée.
- [x] La première ligne du bloc, sans les dates, est le titre (poste, diplôme ou nom du projet) ; les lignes
      à puce deviennent les puces, sans leur signe (`•`, `-`, `–`, `*`, `▪`).
- [x] Entreprise ou établissement : rempli seulement si le texte est sur la ligne suivante hors puce, ou séparé
      du titre par un espace large ou un changement de style. Sinon tout reste dans le titre.
- [x] Une ligne qui n'entre dans aucun champ va dans le texte non classé ; elle n'est jamais supprimée.
- [x] Compétences : « Langages : Java, Python » donne la catégorie « Langages » et deux compétences ; une liste
      sans catégorie va dans « Compétences ».
- [x] Langues : « Anglais (B2) », « Anglais : courant » donnent la langue, et le niveau s'il correspond à la liste
      existante ; sinon le niveau reste vide.
- [x] Pour l'exemple exporté avec chacun des 12 modèles, l'import retrouve le nom, l'e-mail, le téléphone, et le
      bon nombre d'expériences, de formations, de projets et de langues, avec leurs dates.

### R6 : relire

Quand l'import réussit, alors « Mes informations » s'ouvre rempli, avec un bandeau.

Critères d'acceptation :
- [x] Bandeau : « CV importé : relisez chaque rubrique, des erreurs sont possibles. », avec un bouton
      « J'ai relu » qui le ferme.
- [x] S'il reste du texte non classé, le bandeau contient « Texte non classé (N lignes) », dépliable, à
      sélectionner et copier. Sans texte non classé, cette partie n'apparaît pas.
- [x] « J'ai relu » demande confirmation seulement s'il reste du texte non classé.
- [x] Le bandeau reste visible en changeant de rubrique. Le texte non classé n'est pas écrit dans le fichier CV.
- [x] Le profil obtenu est valide : l'aperçu s'affiche et les identifiants sont créés comme pour une saisie.

### R7 : quand ça ne marche pas

Quand le PDF ne peut pas être importé, alors un message l'explique et le CV ouvert ne change pas.

Critères d'acceptation :
- [x] Aucun texte (scan) : « Ce PDF ne contient que des images, sans texte à lire. Créez votre CV, ou exportez
      un PDF depuis Word ou LibreOffice. »
- [x] Mot de passe : « Ce PDF est protégé par un mot de passe. Enregistrez-en une copie sans mot de passe. »
- [x] Lecteur introuvable (site mis à jour depuis l'ouverture de la page) : « Le lecteur de PDF n'a pas pu démarrer.
      Enregistrez votre CV, rechargez la page, puis réessayez. »
- [x] PDF abîmé, ou qui fait échouer le lecteur : « Ce PDF n'a pas pu être lu. »
- [x] Texte présent mais aucune rubrique reconnue : le CV est créé avec les coordonnées trouvées et tout le reste
      dans le texte non classé.
- [x] Autre fichier (`cv.docx`) : « Choisissez un PDF ou un fichier CV (.json). Depuis Word : Fichier, Enregistrer
      sous, PDF. »
- [x] Après un échec, même un arrêt brutal du lecteur, la page continue de marcher sans être rechargée.
- [x] Au-delà de 10 Mo ou de 10 pages : « Ce fichier est trop gros pour un CV. » Au-delà de 10 secondes, la lecture
      s'arrête avec le message du PDF abîmé.

### R8 : aide

- [x] L'aide explique en deux phrases qu'on peut partir d'un PDF, qu'il faut relire, et que le PDF n'est envoyé
      nulle part.

## Contraintes techniques

- Lecture : `pdf-extract`, déjà utilisé par les tests, passe en dépendance de `core/`. Essai du 2026-12-28 :
  se compile en WebAssembly (~1,5 Mo bruts), lit un CV d'exemple en ~5 ms. Son texte brut colle des mots ; son
  interface `OutputDev` donne la position et la taille de chaque caractère, à utiliser pour R2, R3 et R5.
- Logique dans `core/src/import/`, testée par `cargo test` ; `wasm/` l'expose ; le Svelte affiche.
- `pdf-extract` peut paniquer sur un PDF inhabituel, et une panique arrête l'instance WebAssembly : l'import tourne
  dans un Web Worker avec sa propre instance, jetée ensuite. Cela donne aussi la limite de temps (R7). La
  règle de sécurité de la page autorise déjà un worker de même origine.
- Aucune panique du code de `core/src/import/` sur une donnée utilisateur ; une variante de `Error` par cas de R7.
- Tests : PDF produits par les modèles dans le test même ; 2 ou 3 CV fictifs exportés de LibreOffice (une colonne,
  deux colonnes, tableau) dans `core/src/import/fixtures/`, avec une exception à `*.pdf` dans `.gitignore`. Jamais
  de vrai CV.
- Taille de la page : mesurer avant et après ; au plus +1 Mo compressé.
- Nouvelle dépendance : relancer `python3 web/licenses.py`.

## Questions ouvertes

Aucune.
