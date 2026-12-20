# Spec : six nouveaux modèles

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Le choix se limite à 6 modèles. Un utilisateur qui veut un CV très sobre, orienté technique ou plus
coloré n'a pas d'option adaptée. On ajoute 6 modèles, chacun avec un trait visuel distinctif, pour
arriver à 12, et on s'arrête là. Ils réutilisent les briques de `templates/lib/` et profitent sans
travail en plus de l'ajustement à une page (`page-fit.md`), de l'export PDF/UA-1 et de la refonte
(`template-redesign.md`).

## Hors périmètre

- Plus de 12 modèles ; modifier le rendu des 6 modèles existants. Les briques communes gagnent des
  options, sans changer leur rendu par défaut : `section` (`rule`, `band`), `sections` (`card`),
  `entry` (`dates-font`).
- Palettes de couleurs, vignettes des modèles dans la page web : étape 3 de la page web.
- JetBrains Mono comme police du corps au choix de l'utilisateur : elle sert seulement aux détails de
  `technique` ; la liste `FONT_NAMES` et le schéma du profil ne changent pas.
- Nouveau réglage dans le profil (`settings`) ou nouvelle rubrique.
- Changer le modèle par défaut (`simple` le reste).

## Exigences

### R1 : 12 modèles disponibles partout

Quand l'utilisateur écrit `"template": "<id>"` avec l'un des 6 nouveaux identifiants, alors le CV est
rendu dans ce modèle par la CLI et par la page web, comme les 6 existants.

Critères d'acceptation :
- [x] `TEMPLATES` liste, dans l'ordre : `simple`, `moderne`, `creatif`, `professionnel`,
      `chronologique`, `elegant`, `minimaliste`, `technique`, `bandes`, `doux`, `encadre`,
      `monogramme` ; chacun a un `settings.json` avec un nom (« Minimaliste », « Technique »,
      « Bandes », « Doux », « Encadré », « Monogramme ») et une description en français.
- [x] `photo` vaut `true` exactement pour `moderne`, `creatif`, `professionnel`, `bandes`, `doux`,
      `encadre`.
- [x] Les tests qui parcourent tous les modèles passent pour les 12 : chaque version de l'exemple
      tient sur 1 page, PDF/UA-1, texte extrait dans l'ordre (nom en premier), texte à 10 pt minimum,
      espacement uniquement par l'échelle commune, facteur d'ajustement appliqué.
- [x] Le module WASM liste 12 modèles (`templates()`), donc le menu de la page web aussi.
- [x] Le tableau « Modèles » du README a 12 lignes.
- [x] `"font": "JetBrains Mono"` dans un profil → erreur `UnknownFont` à la lecture, comme avant.

### R2 : briques communes

Quand un modèle remplace le filet des titres par un fond ou un cadre, ou écrit sur la couleur
d'accent, alors il le fait avec les briques communes.

Critères d'acceptation :
- [x] `section(title, rule: false)` dessine le titre sans filet ; sans l'option, le rendu des 6 modèles
      existants est identique au pixel près à celui d'avant cette spec.
- [x] Le test du filet fin ignore les modèles qui l'ont désactivé (`minimaliste`, `bandes`, `doux`,
      `encadre`) ; le test « titres en petites capitales couleur d'accent » vérifie la couleur pour
      tous sauf `bandes` (voir R5).
- [x] Une couleur « sur l'accent » est calculée dans `lib/data.typ` : noir pour un accent clair, blanc
      pour un accent foncé. Accent `#f5d000` → texte de luminance ≤ 0,15 ; accent `#1a4fa0` →
      texte blanc.

### R3 : minimaliste

Quand le CV est rendu en `minimaliste`, alors il tient sur une colonne, en noir et gris seulement,
sans filet ni fond, avec de larges marges.

Critères d'acceptation :
- [x] Sur la page de l'exemple : aucun trait ni forme remplie (aucun `Mark`), et tout le texte est
      gris ou noir (rouge = vert = bleu).
- [x] Marges par défaut d'au moins 1,8 cm à gauche et à droite.
- [x] Même avec `"accent": "#aa0000"` dans le profil, le corps du texte reste gris ou noir ; seuls les
      titres de rubrique prennent l'accent.

### R4 : technique

Quand le CV est rendu en `technique`, alors les compétences viennent en tête, dans une grille, et les
dates et compétences sont en JetBrains Mono ; le corps reste en Inter.

Critères d'acceptation :
- [x] La première rubrique après le résumé est « Compétences ».
- [x] Les groupes de compétences de l'exemple tiennent sur au moins 2 colonnes (au moins deux noms de
      catégorie sur la même ligne de base, à des x différents).
- [x] Les dates de chaque entrée et chaque compétence sont en JetBrains Mono ; le résumé et les puces
      sont en Inter.
- [x] JetBrains Mono (normal et gras) et sa licence OFL sont dans `assets/fonts/`, intégrées au binaire.

### R5 : bandes

Quand le CV est rendu en `bandes`, alors chaque titre de rubrique est écrit sur une bande de couleur
d'accent qui couvre toute la largeur du texte, dans la couleur « sur l'accent » de R2.

Critères d'acceptation :
- [x] Derrière chaque titre de rubrique, une forme remplie de la couleur d'accent contient le titre et
      fait au moins 95 % de la largeur entre les marges.
- [x] Accent par défaut : titres en blanc ; accent `#f5d000` : titres en noir (luminance ≤ 0,15).
- [x] Avec une photo, elle apparaît dans l'en-tête.

### R6 : doux

Quand le CV est rendu en `doux`, alors chaque rubrique est posée sur une carte pâle, teintée de
l'accent, aux coins arrondis, et la photo est ronde.

Critères d'acceptation :
- [x] Chaque titre de rubrique et la première entrée qui le suit sont dans une même forme remplie,
      aux coins arrondis, de luminance ≥ 0,85.
- [x] Le texte sur les cartes garde un contraste d'au moins 4,5:1 avec leur fond.
- [x] Avec une photo, elle est découpée en cercle (largeur = hauteur, découpe courbe).
- [x] Un profil long (la rubrique expérience répétée jusqu'à 2 pages) : la carte se poursuit sur la
      page 2, rien n'est coupé ni perdu (tout le texte de l'expérience est extrait).

### R7 : encadre

Quand le CV est rendu en `encadre`, alors chaque rubrique est entourée d'un cadre fin couleur d'accent.

Critères d'acceptation :
- [x] Chaque titre de rubrique et les titres de ses entrées sont à l'intérieur d'un même rectangle
      tracé couleur d'accent, d'épaisseur entre 0,5 et 1 pt, sans remplissage.
- [x] Avec une photo, elle apparaît dans l'en-tête.
- [x] Profil long (comme R6) : le cadre se poursuit sur la page 2, tout le texte est extrait.

### R8 : monogramme

Quand le CV est rendu en `monogramme`, alors les initiales du nom sont dans un rond de couleur
d'accent en tête de page, et une colonne latérale étroite porte compétences et langues.

Critères d'acceptation :
- [x] Exemple (Camille MARTIN) : « CM » écrit dans un cercle rempli de la couleur d'accent, dans la
      couleur « sur l'accent » de R2 ; prénom « Élodie », nom « durand » → « ÉD ».
- [x] Les initiales sont marquées comme décor (`pdf.artifact`) : un lecteur d'écran les saute. Un
      extracteur de texte (ATS) peut les lire, car il suit la position sur la page : le nom complet
      reste extrait intact (« camille martin »), jamais collé aux initiales (« cmcamille »).
- [x] Compétences et langues sont dans une colonne de moins de 35 % de la largeur de page.
- [x] Une photo fournie n'est pas affichée (`photo: false`).
- [x] Barre latérale longue (12 groupes de compétences ajoutés) : 2 pages, rien de perdu.

## Contraintes techniques

- Fichiers : `templates/<id>/main.typ` + `settings.json` pour les 6 modèles, `templates/lib/section.typ`,
  `sections.typ`, `entry.typ` et `data.typ`, `core/src/render/mod.rs` (`TEMPLATES`, `FILES`, tests), `core/src/render/sandbox.rs`
  et `assets/fonts/` (JetBrains Mono), `README.md`, tests WASM.
- JetBrains Mono : fichiers officiels de la version publiée (licence OFL 1.1), téléchargés une fois
  pendant l'implémentation avec l'accord de l'utilisateur ; aucun accès réseau au rendu.
- Le schéma JSON du profil ne change pas (`schema/profile.schema.json` identique) : les identifiants
  de modèles y sont libres, validés au chargement par `TEMPLATES`.
- Principes repris de modèles existants, jamais de copie d'un modèle précis.
- Après chaque `.typ` : `cargo test -p cv-core render::`, puis `pnpm --dir web wasm`. Aperçus PNG des
  12 modèles pour relecture.

## Questions ouvertes

Aucune.
