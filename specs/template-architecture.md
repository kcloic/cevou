# Spec : architecture des modèles

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Les deux modèles actuels (`classic`, `minimal`) recopient chacun leur mise en forme (entrées, titres,
couleurs) et le rendu ne sait importer qu'un fichier commun déclaré à la main. Ajouter un modèle coûte
donc 80 lignes recopiées, et l'utilisateur ne peut rien régler sans toucher au Typst. Cette spec
découpe les modèles en briques Typst partagées et importables, donne à chaque modèle un dossier avec
ses réglages par défaut, laisse l'utilisateur surcharger ces réglages dans son profil (par version),
affiche les rubriques JSON Resume jusqu'ici ignorées (certifications, bénévolat, prix, publications,
centres d'intérêt), ajoute quatre modèles inspirés des styles de CV les plus répandus et vérifie que
chaque modèle reste lisible par un ATS. C'est la fonction première de l'outil : produire le CV.

## Hors périmètre

- Format des dates configurable et intitulés en anglais (« aujourd'hui ») : spec suivante.
- Contrôle ATS strict de l'ordre ligne à ligne entre colonnes, et analyse sémantique : étape
  « matching par le sens ». Cette spec vérifie le texte extrait (R8).
- Choix par l'utilisateur de la colonne d'une rubrique : le modèle décide de sa barre latérale.
- Ordre automatique des rubriques selon le profil : l'utilisateur choisit.
- Modèles fournis par l'utilisateur (fichiers Typst hors du binaire) et polices de l'utilisateur.
- Interface graphique des réglages : front, plus tard.
- Rubrique `references` de JSON Resume : un CV écrit « références sur demande ».
- Sélection par version des entrées des nouvelles rubriques (certifications, bénévolat…) : une
  rubrique s'affiche en entier ou pas du tout (réglage `sections`).

## Exigences

### R1 : briques partagées et importables

Quand un modèle importe une brique (`#import "/lib/entry.typ": entry`), alors le rendu la trouve
parmi les fichiers intégrés au binaire, sans disque ni réseau. `templates/lib/` contient une brique
par fichier : en-tête (nom, titre, coordonnées, photo), titre de rubrique, entrée (titre, lieu,
dates, puces), compétences, langues, texte enrichi (liens Markdown), et la lecture des données et
réglages (remplace `common.typ`).

Critères d'acceptation :
- [x] Chaque fichier de `templates/` (sur le disque) est intégré au binaire : un test compare la
      liste intégrée au contenu du dossier, pour qu'un fichier oublié fasse échouer la suite.
- [x] Un modèle qui importe un fichier inexistant (`/lib/nope.typ`) donne `Error::Typst` dont le
      message contient `/lib/nope.typ`.
- [x] Aucun modèle ne redéfinit l'entrée, le titre de rubrique ou le texte enrichi : ils viennent de
      `templates/lib/` (vérifié par recherche : `let entry` n'apparaît que dans `lib/`).

### R2 : un dossier par modèle

Quand on liste les modèles, alors chacun est un dossier `templates/<id>/` avec `main.typ` et
`settings.json`. Les identifiants sont des noms de style français parlants, comme chez Novorésumé (Simple, Moderne,
Professionnel…), puisque l'utilisateur les écrit
dans son profil (exception assumée à « noms de fichiers en anglais », notée dans CLAUDE.md).
`settings.json` contient le nom et la description affichés à l'utilisateur, si le modèle a un
emplacement pour la photo, et ses réglages par défaut complets, dont ses propres rubriques affichées :
chaque modèle choisit l'ordre des rubriques.

> Depuis le 2026-12-28, chaque modèle affiche aussi, à la suite, les autres rubriques remplies ; ce tableau garde l'ordre d'origine.

| Identifiant | Nom | Mise en page | Photo | Rubriques par défaut (ordre) |
|---|---|---|---|---|
| `simple` | Simple | une colonne, titres soulignés (ex-`classic`) | non | formation, projets, expérience, compétences, certifications, langues |
| `moderne` | Moderne | colonne étroite à gauche, expériences à droite (ex-`minimal`) | oui | formation, compétences, langues ; projets, expérience, bénévolat |
| `creatif` | Créatif | barre de couleur à gauche : photo, coordonnées, compétences, langues, centres d'intérêt | oui | expérience, projets, formation, certifications ; compétences, langues, centres d'intérêt |
| `professionnel` | Professionnel | nom et coordonnées dans un bandeau de couleur, corps en une colonne | oui | expérience, projets, formation, compétences, certifications, langues, centres d'intérêt |
| `chronologique` | Chronologique | expériences et formations sur une frise verticale, dates en marge | non | expérience, formation, projets, bénévolat, compétences, langues |
| `elegant` | Élégant | police à empattements, centré, très sobre | non | formation, expérience, publications, prix, certifications, compétences, langues |

Ils s'inspirent de ces genres de mise en page, sans copier un modèle existant. L'ancien rendu de
`classic` et `minimal` peut changer (aucun utilisateur n'en dépend).

Critères d'acceptation :
- [x] `render::TEMPLATES` liste les 6 identifiants ci-dessus, chacun avec son `main.typ` et son
      `settings.json`.
- [x] Chaque `settings.json` de modèle est complet et valide (mêmes règles que R4) et a un nom et une
      description non vides, vérifié par test.
- [x] Sans réglage, toute rubrique remplie s'affiche dans chaque modèle ; seul l'ordre diffère.
- [x] Chaque version de l'exemple tient sur 1 page dans chacun des 6 modèles (test existant étendu).
- [x] Un modèle sans photo n'affiche pas la photo même si le profil en a une ; un modèle avec photo,
      sur un profil sans photo, n'a pas d'emplacement vide.

### R3 : réglages du profil, par version

Quand le profil contient `x-cv.settings` ou une version contient `settings`, alors ils surchargent
champ par champ les réglages par défaut du modèle, dans l'ordre : modèle < profil < version (la
version hérite des réglages de sa `base`, comme le reste). Réglages :

| Clé | Valeur | Exemple |
|---|---|---|
| `template` | identifiant d'un modèle (défaut du profil : `simple`) | `"creatif"` |
| `accent` | couleur `#RRGGBB` des titres, liens, puces | `"#1a4fa0"` |
| `font` | une des polices intégrées | `"Source Serif 4"` |
| `size` | taille du texte en pt, de 8 à 12 | `9.5` |
| `margins` | marges en cm, `x` et `y`, de 0,5 à 3 | `{"x": 1.4, "y": 1.1}` |
| `sections` | rubriques affichées, dans l'ordre ; une rubrique absente est masquée | `["experience", "skills"]` |
| `titles` | titre affiché par rubrique | `{"experience": "Expériences"}` |

Rubriques : `education`, `projects`, `experience`, `skills`, `languages`, `certificates`,
`volunteer`, `awards`, `publications`, `interests`. Une rubrique listée mais vide ne s'affiche pas.
L'utilisateur peut afficher n'importe quelle rubrique dans n'importe quel modèle, même hors de ses
rubriques par défaut. Dans un modèle à deux colonnes, l'ordre s'applique dans chaque colonne et le
modèle décide de la colonne de chaque rubrique.

Critères d'acceptation :
- [x] Sans aucun réglage dans le profil, une version utilise `simple` avec ses défauts.
- [x] `x-cv.settings: {"accent": "#aa0000"}` et une version `{"settings": {"accent": "#00aa00"}}` :
      la version est verte, les autres rouges ; une version de `base` verte sans `accent` est verte.
- [x] `sections: ["skills", "education"]` : le CV montre Compétences puis Formation, sans Projets,
      Expérience ni Langues (vérifié sur le texte du SVG).
- [x] `titles: {"experience": "Expériences"}` : le titre « Expériences » remplace « Expérience
      professionnelle ».
- [x] `size: 11` et `margins` changent le rendu (le SVG diffère de celui par défaut).
- [x] Le schéma JSON du profil décrit `settings` (régénéré).

### R4 : réglage invalide refusé au chargement

Quand un réglage du profil est invalide, alors `Profile::from_json` échoue avec une variante dédiée
de `cv_core::Error` et un message pour non-codeur.

Critères d'acceptation :
- [x] `accent: "#12"` → `InvalidColor` : « couleur invalide « #12 » : attendu #RRGGBB, ex. #1a4fa0 ».
- [x] `size: 40` → `SettingOutOfRange` : « taille du texte 40 hors limites : entre 8 et 12 pt ».
- [x] `margins: {"x": 0.1, "y": 1}` → `SettingOutOfRange` : « marge 0.1 hors limites : entre 0.5 et
      3 cm ».
- [x] `sections: ["loisirs"]` → `UnknownSection` : « rubrique inconnue « loisirs » : » suivi de la
      liste des dix rubriques ; même erreur pour une clé inconnue de `titles`.
- [x] `font: "Comic Sans"` → `UnknownFont` : message qui liste les polices disponibles.
- [x] `template: "nope"` dans une version → `UnknownTemplate` au chargement (plus seulement au rendu).

### R5 : polices libres

Quand un réglage `font` nomme une police intégrée, alors le CV utilise cette police. Polices
intégrées, toutes sous licence OFL avec leur fichier de licence dans `assets/fonts/` : Lato
(existante), Source Serif 4 (serif) et Inter (sans-serif), en regular, gras et italique.

Critères d'acceptation :
- [x] `elegant` utilise Source Serif 4 par défaut ; `font: "Inter"` sur `simple` produit un PDF
      qui embarque Inter (nom de police présent dans le PDF).
- [x] Le README liste les polices et leur licence.

### R6 : `pdf` génère le modèle de chaque version

Quand on lance `cv-outil pdf <profil>`, alors chaque version est générée dans son modèle (réglage
`template`) ; avec `--tous`, dans les 6 modèles pour comparer.

Critères d'acceptation :
- [x] `pdf example/profile.json -o /tmp/pdf` crée un PDF par version, dans `<version>/<modèle>/` (vérifié à la main).
- [x] `pdf example/profile.json --tous -o /tmp/pdf` crée 6 PDF par version (vérifié à la main).
- [x] L'usage (`cv-outil` sans argument) mentionne `--tous`.

### R9 : lister les modèles

Quand on lance `cv-outil modeles`, alors chaque modèle s'affiche sur une ligne : identifiant, nom et
description (lus dans son `settings.json`), pour savoir quoi écrire dans `template`.

Critères d'acceptation :
- [x] `cv-outil modeles` affiche 6 lignes, identifiants alignés, dont `creatif        Créatif : …`
      (vérifié à la main).
- [x] Le message de `UnknownTemplate` renvoie vers `cv-outil modeles`.
- [x] L'usage mentionne `cv-outil modeles`.

### R7 : rubriques JSON Resume supplémentaires

Quand le profil contient `certificates`, `volunteer`, `awards`, `publications` ou `interests`
(champs standard de JSON Resume), alors elles sont lues dans le modèle de profil (plus seulement
conservées comme champs inconnus), transmises aux modèles et affichées si `sections` les contient.
Titres par défaut : Certifications, Bénévolat, Prix et distinctions, Publications, Centres d'intérêt.

Critères d'acceptation :
- [x] Un profil avec `certificates: [{"name": "ISO 27001 Lead Implementer", "issuer": "PECB",
      "date": "2025-06"}]` affiche « Certifications » puis « ISO 27001 Lead Implementer » et « PECB »
      dans chacun des 6 modèles quand `sections` contient `certificates` (texte du SVG).
- [x] `volunteer` s'affiche comme une expérience (organisation, rôle, dates, puces) ; `awards` et
      `publications` avec titre, émetteur ou éditeur, date ; `interests` avec nom et mots-clés.
- [x] Un profil qui contenait déjà ces champs se charge et se réécrit sans perte (aller-retour
      JSON identique).
- [x] Les dates de ces rubriques suivent les mêmes règles et le même affichage que les autres.
- [x] Le texte des certifications compte pour l'analyse ATS (`Cv::text` les inclut).

### R8 : texte du PDF lisible par un ATS

Quand on extrait le texte du PDF d'un modèle, alors il contient toutes les informations clés, dans
un ordre logique par entrée.

Critères d'acceptation :
- [x] Pour chaque modèle et la version `default` de l'exemple, le texte extrait du PDF contient le
      nom, l'e-mail, le téléphone, chaque titre de rubrique affichée et chaque intitulé d'entrée.
- [x] Pour chaque entrée, son intitulé apparaît avant sa première puce dans le texte extrait.
- [x] Les liens Markdown donnent leur libellé dans le texte (pas la syntaxe `[x](url)`).

## Contraintes techniques

- Choix techniques faits pendant la rédaction, à relire :
  - Les fichiers de `templates/` sont listés à la main dans `render/` (`include_str!`), le test de
    R1 garantit qu'aucun n'est oublié : pas de `build.rs` ni de dépendance.
  - Les réglages fusionnés sont transmis aux modèles dans `/cv.json` (`cv.settings`) : la struct
    `Cv` change, donc tous les modèles changent (ils sont tous réécrits ici).
  - `template` est un réglage comme les autres, ce qui lui donne le même héritage.
  - R8 utilise un extracteur de texte PDF en dépendance de test seulement (`[dev-dependencies]`),
    rien dans le binaire.
- Code : `templates/` (réorganisé), `core/src/render/` (liste des fichiers, sandbox, polices),
  `core/src/profile/` (model `settings`, resolve, validate, cv), `core/src/error.rs`,
  `cli/src/main.rs` (`pdf`, `--tous`, `modeles`), `schema/profile.schema.json`, `README.md`, `CLAUDE.md`
  (piège : fichiers de `templates/` à lister).
- Les polices se téléchargent une fois pendant l'implémentation (sources officielles) et sont
  versionnées ; aucun accès réseau ni disque pendant le rendu. Binaire : +1 à 2 Mo.
- Lancer `cargo test -p cv-core render::` après toute modification de `templates/`.
- `example/profile.json` peut recevoir des réglages pour couvrir R3, sans casser « 1 page » ; les
  tests de R7 ajoutent les nouvelles rubriques sur une copie de l'exemple.
- Ajouter des rubriques au modèle de profil change le schéma : le régénérer.

## Questions ouvertes

Aucune.
