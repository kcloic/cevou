# Spec : format-json-resume

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Le profil passe d'un format maison au format standard [JSON Resume](https://jsonresume.org/schema),
complété par une clé `cvOutil` réduite à ce que le standard n'a pas : accroches multiples,
versions et numéro de format, plus un `id` par entrée. Un profil cv-outil devient un JSON Resume valide, lisible par les autres
outils. Un JSON Resume venu d'ailleurs, par exemple de Reactive Resume, se charge sans
retouche. Les dates deviennent structurées et s'affichent de façon uniforme. Un JSON Schema
généré permet l'autocomplétion dans les éditeurs et servira au futur front.

## Hors périmètre

- Conversion automatique de l'ancien format (`identity`, `summaries`…) : seul l'exemple l'utilise,
  il est converti à la main.
- Sections JSON Resume non affichées (awards, publications, volunteer, certificates, interests,
  references…) : conservées dans le fichier mais absentes des modèles.
- Format d'affichage des dates configurable, intitulés en anglais (« aujourd'hui ») : étape
  « réglages des modèles ».
- Export vers le format propre de Reactive Resume.
- Fichier séparé pour nos ajouts : un seul fichier, car les `id` doivent rester dans les entrées
  et un non-codeur ne doit pas pouvoir perdre ses versions en oubliant un fichier.
- `cv-outil export` (JSON Resume « pur », sans `cvOutil` ni `id`) : suite possible.
- Champ dédié au nom de famille : le dernier mot de `name` suffit pour l'instant.

## Exigences

### R1 : structure JSON Resume

Quand un profil est chargé, alors ses données sont lues aux emplacements JSON Resume :
`basics` (`name`, `label`, `image`, `email`, `phone`, `url`, `summary`, `location.city`,
`profiles[]` avec `network` et `url`), `education[]` (`institution`, `studyType`, `area`,
`startDate`, `endDate`), `projects[]` (`name`, `description`, `highlights`, dates), `work[]`
(`name`, `position`, `location`, `highlights`, dates), `skills[]` (`name`, `keywords`),
`languages[]` (`language`, `fluency`). Nos ajouts sont dans `cvOutil` : `format`,
`accroches[]` (`id`, `text`), `versions[]`. Il n'y a plus de champ « mentions ». Chaque entrée de education, projects et
work porte un `id`.

Critères d'acceptation :
- [x] `example/profile.json` est converti dans ce format et `Profile::from_json` le charge sans erreur.
- [x] Les 4 PDF de l'exemple (versions `default` et `backend` × modèles `classic` et `minimal`) ont le
      même texte qu'avant la conversion (comparaison `pdftotext`), dates comprises, à une exception
      près : « Permis B » quitte les coordonnées pour une catégorie de compétences « Divers ».
- [x] `mentions` disparaît de `Identity` / `Cv` et des modèles (`contacts` n'a plus de cas « mentions »).
- [x] Une version choisit ses entrées par `education`, `projects` et `work` (et non plus
      `experience`) : `{"id": "backend", "base": "default", "projects": [{"id": "meteo", "bullets": [1, 3]}]}`
      donne le projet meteo avec ses puces 1 et 3.

### R2 : correspondance vers le CV affiché

Quand une version est appliquée, alors le `Cv` est construit ainsi :
- `identity.title` = `basics.label` ; `city` = `basics.location.city` ; `links` = `basics.profiles`
  (`network` → libellé), puis `basics.url` s'il existe, avec pour libellé l'adresse sans `https://`
  ni `/` final ;
- formation : titre = `studyType` + espace + `area` (les parties vides sont omises), lieu = `institution` ;
- projet : titre = `name`, lieu = `description`, puces = `highlights` ;
- expérience : titre = `position`, lieu = `name` + « , » + `location` (parties vides omises), puces = `highlights`.

Critères d'acceptation :
- [x] `{"studyType": "Master", "area": "Informatique"}` → titre « Master Informatique » ;
      `{"area": "Informatique"}` → « Informatique ».
- [x] `{"name": "Acme", "location": "Lyon", "position": "Stagiaire"}` → titre « Stagiaire », lieu
      « Acme, Lyon » ; sans `location` → lieu « Acme ».
- [x] `basics.url = "https://ada.example/"` → lien de libellé « ada.example », placé après les profils.

### R3 : nom et nom de famille

Quand le profil est chargé, alors le nom de famille est le dernier mot de `basics.name`, et le
prénom est tout ce qui précède.

Critères d'acceptation :
- [x] `name = "Ada Lovelace"` → prénom « Ada », nom « Lovelace ».
- [x] `name = "  Jean de La Fontaine "` → prénom « Jean de La », nom « Fontaine » (limite connue, voir Hors périmètre).
- [x] `name = "Cher"` → prénom « », nom « Cher ».
- [x] `basics.name` vide ou absent → erreur au chargement contenant « nom manquant ».

### R4 : dates structurées

Quand une entrée a `startDate` et/ou `endDate`, alors l'affichage est :
- AAAA → « AAAA » ; AAAA-MM ou AAAA-MM-JJ → « MM/AAAA » (le jour n'est pas affiché) ;
- début et fin → « début - fin » ; début seul → « début - aujourd'hui » ; fin seule → « fin » ;
  début = fin → une seule date ; aucune → rien.
Une date d'une autre forme fait échouer le chargement.

Critères d'acceptation :
- [x] (`2025-04`, `2025-06`) → « 04/2025 - 06/2025 » ; (`2025-04-01`, —) → « 04/2025 - aujourd'hui » ;
      (—, `2022`) → « 2022 » ; (`2022`, `2022`) → « 2022 » ; (—, —) → « ».
- [x] `25`, `2025-4`, `2025/04`, `2025-04-1`, `2025-04-01-02`, `Été 2024` sont refusés.
- [x] Le message nomme la section, l'entrée et la valeur, par exemple :
      « projet biblio : date invalide « Été 2024 » (attendu : 2025, 2025-04 ou 2025-04-01) ».

### R5 : import d'un JSON Resume ordinaire

Quand le fichier n'a pas de clé `cvOutil` ou que des parties manquent, alors le chargement complète :
- un `id` absent devient `education-N`, `project-N` ou `work-N` (N = position, à partir de 1) ;
- sans accroche, un `basics.summary` non vide devient l'accroche d'id `summary` ;
- sans version, une version `default` est créée : toutes les entrées, première accroche s'il y en a une ;
- sans `format`, le format est 1.

Critères d'acceptation :
- [x] `{"basics": {"name": "Ada Lovelace", "summary": "Mathématicienne."}, "work": [{"name": "Babbage & Co", "position": "Analyste", "startDate": "1842"}]}`
      se charge ; la version `default` donne l'accroche « Mathématicienne. », une expérience d'id
      `work-1` datée « 1842 - aujourd'hui ».
- [x] Un profil sans accroche ni `summary` se charge, et sa version `default` a une accroche vide.
- [x] Après réécriture (`cv-outil suggest`), les ids générés sont présents dans le fichier.

### R6 : rien n'est perdu à la réécriture

Quand l'outil réécrit un profil, alors tous les champs et sections qu'il n'utilise pas sont
conservés à l'identique, à tous les niveaux (racine, `basics`, `location`, profils, entrées,
compétences, langues).

Critères d'acceptation :
- [x] Après chargement puis écriture, `basics.x-perso`, `basics.location.countryCode`,
      `work[0].url`, `awards[0].title` et `meta.version` gardent leur valeur.

### R7 : numéro de format

Quand `cvOutil.format` est supérieur au format géré par l'outil (1), alors le chargement échoue.

Critères d'acceptation :
- [x] `"cvOutil": {"format": 99}` → erreur contenant « ce profil est au format 99, plus récent que
      cet outil (format 1) : mettez l'outil à jour ».
- [x] Un profil écrit par l'outil contient `"format": 1`.

### R8 : JSON Schema

Quand on lance `cv-outil schema`, alors le JSON Schema du profil, généré depuis les types Rust, est
écrit sur la sortie standard. Une copie est versionnée dans `schema/profile.schema.json`, et
`example/profile.json` y fait référence par `"$schema"`.

Critères d'acceptation :
- [x] `cv-outil schema` produit un JSON valide contenant les propriétés `basics`, `work` et `cvOutil`.
- [x] Un test échoue si `schema/profile.schema.json` diffère de la sortie générée, avec un message
      qui donne la commande de régénération.
- [x] `"$schema"` est conservé à la réécriture (R6) et n'empêche pas le chargement.

## Contraintes techniques

- Les modules touchés sont `core/src/profile/` : `model.rs` (types JSON Resume et extension),
  `resolve.rs` (sélection par `education`, `projects`, `work` et construction du `Cv`) et
  `validate.rs` (complétion R5, contrôle des dates R4 et du nom R3, format R7). Les erreurs
  nouvelles sont des variantes de `cv_core::Error`.
- La struct `Cv` et les modèles Typst ne changent pas, sauf la suppression de `mentions`.
- Les validations existantes restent : ids uniques et sans caractère spécial, entrée choisie deux
  fois, chaque version se génère. Elles s'appliquent aussi aux ids générés.
- Les champs inconnus sont conservés par `#[serde(flatten)]` dans une `Map`. Il faut vérifier que
  `schemars` décrit correctement ces structures.
- Nouvelle dépendance : `schemars` (v1), seulement dans `core`.
- `cv-outil suggest` réécrit le profil : il doit passer par la même sérialisation (R5, R6, R7).
- Le README (section « Le profil ») et `CLAUDE.md` sont mis à jour pour le nouveau format.

## Questions ouvertes

(aucune)
