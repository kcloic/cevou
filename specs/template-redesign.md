# Spec : refonte visuelle des modèles existants

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Les six modèles (`simple`, `moderne`, `creatif`, `professionnel`, `chronologique`, `elegant`) sont
lisibles, mais ils ressemblent à des brouillons. Le rythme vertical est serré et irrégulier, le nom est
petit, les titres de rubrique sont lourds, et le gris des lieux et des dates est clair et en italique.
Une critique de design, appuyée sur une quarantaine de modèles du catalogue Canva, a dégagé des
principes communs : grand nom, titres discrets en capitales espacées, espace régulier, dates en marge,
couleurs douces. Cette spec les applique aux briques de `templates/lib/` et aux six modèles, sans rien
perdre de ce qui est acquis : une page, PDF/UA-1, texte extrait lisible par les ATS. Elle vient avant
les nouveaux modèles, qui s'appuieront sur ces briques.

## Hors périmètre

- Nouveaux modèles (`minimaliste`, `technique`, `bandes`, `doux`, `encadre`, `monogramme`) : spec suivante.
- Nouveau réglage dans `settings` (pas de champ « fond » ni « étiquettes ») : le schéma du profil ne
  change pas.
- Nouvelles polices : chaque police grossit le binaire et le WASM ; Lato, Inter et Source Serif 4
  suffisent.
- Palettes de couleurs conseillées : elles vont dans la spec des réglages de la page web (étape 3).
- Nom sur deux lignes (prénom / NOM).
- Étiquettes de compétences ailleurs que dans `creatif`.
- Dates en colonne à gauche ailleurs que dans `simple` et `professionnel` (`chronologique` garde sa
  frise, `moderne` et `creatif` leur disposition, `elegant` met les dates sous le titre).
- Changement de la struct `Cv`, du contenu de `example/profile.json` ou de la page web.
- Reprise de la mise en page exacte d'un modèle existant (Canva ou autre) : seuls des principes sont repris.

## Exigences

### R1 : nom plus grand

Quand un CV est rendu dans n'importe quel modèle, alors le nom (titre de niveau 1) est écrit à environ
3 fois la taille du texte, sur une seule ligne.

Critères d'acceptation :
- [x] Dans chacun des 6 modèles, sur l'exemple, la taille du texte du nom est comprise entre 2,8 et
      3,2 fois `settings.size`.
- [x] Le rapport reste le même quand l'utilisateur change la taille : avec `size: 12`, le nom fait
      entre 33,6 et 38,4 pt dans `simple`.
- [x] Le prénom et le nom sont sur la même ligne (même ligne de base) dans les 6 modèles.

### R2 : titres de rubrique discrets

Quand une rubrique s'affiche, alors son titre est en capitales légèrement espacées, en gras, petit,
couleur d'accent, souligné d'un filet fin dans une teinte claire de l'accent. C'est la même brique
`section` pour les 6 modèles et les deux colonnes.

Critères d'acceptation :
- [x] Dans les 6 modèles, chaque titre de niveau 2 est rendu en capitales (« FORMATION », « LANGUES »)
      et sa taille est comprise entre 0,85 et 0,95 fois `settings.size`.
- [x] Le titre est rendu dans la couleur `settings.accent` ; avec `accent: "#aa0000"`, le texte du
      titre « FORMATION » de `simple` a la couleur `#aa0000`.
- [x] Un filet d'environ 0,5 pt est tracé sous chaque titre, dans une couleur plus claire que l'accent.
      Dans `elegant`, le titre et son filet sont centrés.
- [x] Le texte extrait du PDF ne contient pas de mots lettre par lettre : le test
      `pdf_text_has_key_information` (vérification `letter_spaced`) passe toujours.
- [x] Les titres restent des titres de niveau 2, dans l'ordre des rubriques (test
      `sections_are_level_two_in_order` inchangé).

### R3 : rythme vertical commun

Quand un modèle affiche des rubriques et des entrées, alors les espaces viennent d'une seule échelle
définie dans `templates/lib/`. L'espace avant une rubrique est nettement plus grand que l'espace entre
deux entrées, et un titre de rubrique est plus près de ce qui le suit que de ce qui le précède.

Critères d'acceptation :
- [x] Aucun modèle ne passe `above` ni `below` aux briques `section`, `entry` ou `timeline-entry`
      (vérifié par recherche dans `templates/*/main.typ`).
- [x] Dans les 6 modèles, sur l'exemple, l'espace vertical avant le titre d'une rubrique (de la ligne
      de base de la dernière ligne précédente à celle du titre) est au moins 1,5 fois l'espace avant le
      titre d'une entrée qui suit une autre entrée de la même rubrique.
- [x] Dans les 6 modèles, l'espace entre un titre de rubrique et le titre de sa première entrée est
      plus petit que l'espace avant ce titre de rubrique.

### R4 : lieux et dates lisibles, texte à 10 pt

Quand une entrée s'affiche, alors son lieu et ses dates sont en gris foncé, sans italique, avec des
chiffres de même largeur, et le texte de chaque modèle fait au moins 10 pt par défaut.

Critères d'acceptation :
- [x] Dans les 6 modèles, le lieu et les dates d'une entrée sont rendus en `luma(90)` (contraste
      d'environ 7:1 sur blanc) et en style normal, pas italique.
- [x] Les dates utilisent des chiffres tabulaires (`number-width: "tabular"`).
- [x] Dans chaque `templates/<id>/settings.json`, `size` vaut au moins 10.
- [x] Les marges par défaut de chaque modèle restent d'au moins 1 cm (`margins.x` et `margins.y` ≥ 1).
- [x] Si l'exemple déborde d'une page dans un modèle, la place est reprise sur les marges (sans
      descendre sous 1 cm) et l'interligne de ce modèle, jamais sur la taille du texte ni sur le contenu.

### R5 : dates en colonne à gauche dans `simple` et `professionnel`

Quand une entrée s'affiche dans `simple` ou `professionnel`, alors ses dates sont dans une colonne de
largeur fixe à gauche, sur la ligne du titre, et le titre, le lieu et les puces sont alignés à droite
de cette colonne.

Critères d'acceptation :
- [x] Dans `simple` et `professionnel`, les dates « 04/2025 - 06/2025 » sont à gauche du titre
      « Stagiaire développeuse - outil interne de suivi de tickets », sur la même ligne de base.
- [x] Les dates les plus longues de l'exemple (« 04/2025 - 06/2025 », « 2025 - aujourd'hui ») tiennent
      sur une ligne.
- [x] Les titres des entrées d'une même rubrique commencent tous à la même abscisse.
- [x] Dans le texte extrait, le titre d'une entrée précède toujours sa première puce (test
      `entry_title_precedes_its_first_bullet` inchangé).

### R6 : `moderne`, formation dans la colonne principale

Quand un CV est rendu dans `moderne`, alors la formation s'affiche dans la colonne principale ; la
colonne gauche ne garde que compétences, langues, centres d'intérêt, certifications et prix.

Critères d'acceptation :
- [x] Dans `moderne`, le titre « FORMATION » est à droite du filet vertical qui sépare les colonnes.
- [x] L'intitulé « Master Informatique - Génie logiciel » tient sur une ligne.
- [x] L'ordre des rubriques suit toujours `settings.sections` à l'intérieur de chaque colonne.

### R7 : `creatif`, barre pâle et compétences en étiquettes

Quand un CV est rendu dans `creatif`, alors la barre latérale a un fond très clair tiré de la couleur
d'accent, avec du texte foncé. Les compétences y sont affichées en étiquettes : chaque compétence est
écrite dans une petite forme arrondie, sous le nom de sa catégorie.

Critères d'acceptation :
- [x] Le fond de la barre est une version éclaircie de `settings.accent` ; avec `accent: "#aa0000"`, le
      fond change de couleur en conséquence et reste clair (luminance supérieure à 0,85).
- [x] Le texte de la barre est foncé, avec un contraste d'au moins 4,5:1 sur le fond de la barre,
      pour l'accent par défaut et pour `#aa0000`.
- [x] Chaque compétence de l'exemple (« Java », « PostgreSQL », « Docker »…) est rendue dans sa propre
      forme arrondie, et le texte extrait contient chacune d'elles.
- [x] Le nom de la catégorie (« Langages ») précède ses étiquettes dans le texte extrait.
- [x] Dans les 5 autres modèles, les compétences restent sous la forme « catégorie : liste ».
- [x] Une barre plus longue qu'une page continue toujours sur la page suivante (test
      `long_sidebar_continues_on_next_page` inchangé).

### R8 : `elegant` entièrement centré

Quand un CV est rendu dans `elegant`, alors tout est centré : en-tête, résumé, titres de rubrique, et
chaque ligne des entrées (titre, lieu et dates sous le titre, puces). Les puces deviennent des lignes
centrées sans marqueur.

Critères d'acceptation :
- [x] Dans `elegant`, sur l'exemple, le centre horizontal de chaque ligne de texte est au centre de la
      zone de texte, à 1 pt près.
- [x] Aucun marqueur de puce n'est rendu dans `elegant` ; le texte de chaque puce reste présent dans le
      texte extrait, après le titre de son entrée.
- [x] Le résumé n'est pas justifié.

### R9 : acquis conservés et vérification visuelle

Quand la refonte est faite, alors tout ce que vérifiaient les tests existants tient toujours, et le
résultat est montré à l'utilisateur.

Critères d'acceptation :
- [x] Chaque version de l'exemple tient sur 1 page dans chaque modèle (test
      `every_example_version_fits_one_page_in_every_template` inchangé).
- [x] Chaque modèle s'exporte en PDF/UA-1 (`every_template_exports_pdf_ua`), le nom est le seul titre
      de niveau 1 et la photo a son texte alternatif.
- [x] Les réglages de l'utilisateur gardent la priorité sur ceux du modèle (`accent`, `font`, `size`,
      `margins`, `sections`, `titles`) : les tests de réglages existants passent sans modification.
- [x] Le rapport final montre, pour chaque modèle, le rendu PNG de l'exemple avant et après, côte à côte.
- [x] Aucun test existant n'est affaibli ni supprimé ; un test dont une valeur change (taille, couleur)
      est mis à jour et la raison est donnée dans le rapport.

## Contraintes techniques

- Fichiers touchés : `templates/lib/` (`data.typ`, `section.typ`, `entry.typ`, `timeline.typ`,
  `skills.typ`, `rows.typ` si besoin), `templates/<id>/main.typ` et `settings.json` des 6 modèles.
  Un nouveau fichier de `lib/` doit être ajouté à `render::FILES`.
- Les mesures (taille du nom, espaces, couleurs, centrage) se testent dans `core/src/render/mod.rs` en
  parcourant les frames du `PagedDocument`, comme `text_offsets` et `headings` le font déjà.
- Pas de changement de `Cv`, de `Settings` ni du schéma JSON ; pas de nouvelle police.
- Les étiquettes restent du texte (pas d'image ni de texte vectorisé), pour les ATS et PDF/UA-1.
- Après toute modification d'un `.typ`, lancer `cargo test -p cv-core render::` : une erreur Typst ne
  se voit qu'à ce test. Régénérer le WASM (`pnpm --dir web wasm`) avant de vérifier la page web.

## Questions ouvertes

Aucune.
