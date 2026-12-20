# Spec : accessibilité du PDF

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Les PDF sont déjà balisés : Typst le fait par défaut depuis la 0.14. Mais il manque trois choses :
- la photo n'a pas de texte alternatif ;
- le nom et les titres de rubriques sont du texte en gras, pas des titres, si bien qu'un lecteur
  d'écran ne peut pas naviguer de rubrique en rubrique ;
- rien ne garantit qu'un futur modèle reste accessible.

Le but est qu'un recruteur qui utilise un lecteur d'écran lise un CV structuré, et que Typst refuse
de produire un PDF quand un modèle casse l'accessibilité. Un essai a montré que les 6 modèles passent
déjà la norme PDF/UA-1 sans photo, et que seule l'absence de texte alternatif bloque avec photo.
Pour un ATS, le gain est faible : il lit la couche de texte, déjà vérifiée par les tests de
`template-architecture`.

## Hors périmètre

- PDF/UA-2, PDF/A, ou PDF/A et PDF/UA ensemble (Typst n'accepte qu'un sous-standard à la fois).
- Un texte alternatif saisi dans le profil.
- Les intitulés d'entrées (poste, diplôme) en titres de niveau 3 : ils restent du texte gras.
- Les mots-clés dans les métadonnées du PDF (`set document(keywords: …)`).
- Un repli vers un PDF non conforme quand la vérification échoue.
- L'aperçu SVG : il n'est pas concerné.

## Exigences

### R1 : texte alternatif de la photo

Quand un modèle affiche la photo, alors elle porte le texte alternatif « Photo de <prénom> <nom> ».

Critères d'acceptation :
- [x] La brique `photo` (`templates/lib/header.typ`) passe `alt: "Photo de " + full-name` à `image`.
- [x] Avec une photo, l'export PDF/UA-1 de `moderne`, `creatif` et `professionnel` réussit.
      Aujourd'hui, il échoue sur « missing alt text ».

### R2 : nom et rubriques en vrais titres

Quand un CV est compilé, alors le nom est un titre de niveau 1 et chaque titre de rubrique affiché
est un titre de niveau 2. Le rendu visuel ne change pas.

Critères d'acceptation :
- [x] Pour chaque modèle et la version `default` de l'exemple, le document compilé contient exactement
      un titre de niveau 1, « Camille MARTIN ».
- [x] Il contient un titre de niveau 2 par rubrique affichée, dans l'ordre de `settings.sections`
      pour les modèles à une colonne (pour `moderne` et `creatif`, l'ordre suit les colonnes).
      Exemple avec `simple` : Formation, Projets, Expérience professionnelle, Compétences, Langues.
- [x] Le titre « Contact » de la barre latérale de `creatif` est lui aussi un titre de niveau 2.
- [x] Les titres gardent leur apparence : chaque version tient toujours sur 1 page dans chaque modèle
      (test existant), et le rendu des 6 modèles est contrôlé en image (vérification à la main :
      24 pages, avec et sans photo, identiques au pixel près avant et après).
- [x] Les titres ne sont pas numérotés et n'ajoutent pas de table des matières visible.
- [x] Dans `creatif`, le nom est lu avant la barre latérale, et une barre trop longue continue sur
      la page suivante (2 pages, avertissement « plus d'une page » de la CLI) au lieu de déborder.

### R3 : export en PDF/UA-1 par défaut

Quand `render::pdf` exporte un document, alors il demande la norme PDF/UA-1. Si Typst refuse le
document, aucun PDF n'est produit et une erreur dédiée est renvoyée.

Critères d'acceptation :
- [x] Les 6 modèles s'exportent en PDF/UA-1, avec et sans photo, pour chaque version de l'exemple.
- [x] Le PDF produit déclare la conformité PDF/UA-1 : ses métadonnées contiennent `pdfuaid:part`.
- [x] Un document qui contient une image sans texte alternatif donne
      `Error::Inaccessible(_)`, dont le message contient « accessibilité (PDF/UA-1) » et
      « défaut du modèle ».
- [x] Message exact : « le PDF ne respecte pas la norme d'accessibilité (PDF/UA-1) : {détail}. C'est
      un défaut du modèle, à signaler. »
- [x] Le test du texte extrait (R8 de `template-architecture`) passe toujours.

## Contraintes techniques

- `templates/lib/section.typ` : le titre devient un `heading(level: 2, …)` avec `numbering: none`.
  Une règle `show heading` y reprend l'apparence actuelle (taille, couleur, majuscules, filet,
  `sticky`). La signature de `section` ne change pas, donc les 6 modèles restent tels quels.
- `creatif` : PDF/UA-1 exige que le premier titre lu soit de niveau 1, or une grille se lit cellule
  par cellule dans l'ordre de ses colonnes. La grille est donc écrite de droite à gauche (`dir: rtl`),
  avec la colonne principale en premier : elle est lue d'abord et reste affichée à droite.
- Le nom passe en `heading(level: 1)` dans chaque `main.typ`, avec son apparence actuelle. Une brique
  commune est à créer seulement si elle évite une vraie répétition.
- `core/src/render/mod.rs` : `pdf()` passe `standards: PdfStandards::new(&[PdfStandard::Ua_1])` dans
  `PdfOptions`. Une nouvelle variante `Error::Inaccessible(String)` remplace `Error::Typst` pour les
  erreurs d'export.
- PDF/UA-1 exige déjà un titre de document (`set document(title: …)`) et une langue
  (`lang: "fr"`) : les deux sont dans `lib/data.typ`.
- Les titres sont testés sur le document compilé (requête des éléments `heading` et de leur niveau),
  pas sur le PDF.
- Les titres font apparaître des signets dans le panneau latéral du lecteur PDF (comportement par
  défaut de Typst). C'est accepté, car cela aide la navigation.

## Questions ouvertes

Aucune.
