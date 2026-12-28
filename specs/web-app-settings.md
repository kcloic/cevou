# Spec : page web étape 3b, réglages et couleurs

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Le modèle, la couleur, les rubriques, la police, la taille, les marges et la photo se règlent aujourd'hui
à la main dans `x-cv.settings` ou dans `settings` d'une version. Le menu « Modèle » de la page ne sert
qu'à essayer : le choix n'est pas gardé. Cette étape permet de tout régler dans la page, version par
version (ou pour toutes les versions), en voyant d'où vient chaque valeur, avec des couleurs toujours
lisibles.

## Hors périmètre

- Nouvelles polices, nouveaux modèles, vignettes des modèles.
- Réglages par entrée ou par rubrique autres que l'affichage, l'ordre et le titre.
- Écran ATS ; refonte visuelle de la page (spec suivante).
- Refus au chargement d'un profil existant dont la couleur est peu contrastée (accepté comme avant).

## Exigences

### R1 : onglet « Mise en page » et origine des valeurs

Quand l'utilisateur ouvre l'onglet « Mise en page » (juste après « Version »), alors il voit chaque
réglage de la version affichée, sa valeur résolue et d'où elle vient.

Critères d'acceptation :
- [x] Sous chaque réglage, une mention : « Valeur du modèle », « Valeur du profil », « Héritée de
      <nom de la version> » ou « Propre à cette version ».
- [x] « Propre à cette version » s'accompagne d'un bouton « Reprendre la valeur héritée » qui retire
      la clé de la version ; l'aperçu revient à la valeur héritée.
- [x] Exemple : `backend` (base `default`, sans réglage) → modèle « Valeur du modèle » si ni le
      profil ni `default` ne le fixent ; après `default.settings.template = "creatif"` → « Héritée de
      default ».
- [x] L'origine et la valeur résolue viennent de `cv-wasm` (même fusion que le cœur, `Settings::over`).

### R2 : version ou toutes les versions

> Le menu « Modèle » est une galerie dans « Mise en page » depuis `web-app-template-gallery` ; l'écriture est la même.

Quand la case « Pour toutes les versions » est cochée, alors chaque changement de réglage (y compris le
menu « Modèle » du haut) s'écrit dans `x-cv.settings` et retire la même clé de la version affichée et des versions dont elle part ;
sinon il s'écrit dans `settings` de la version affichée.

Critères d'acceptation :
- [x] Case décochée, choisir « Créatif » dans le menu du haut sur `backend` →
      `backend.settings.template = "creatif"` ; l'export PDF et la ligne de commande utilisent ce modèle.
- [x] Case cochée, même choix → `x-cv.settings.template = "creatif"` et `backend.settings.template` retiré
      (un `settings` vide est retiré aussi).
- [x] Les autres versions qui ont leur propre valeur la gardent ; la page l'indique : « Réglé
      autrement dans : Airbus Défense ».
- [x] La photo (clé `photo` de la version) n'existe que par version : la case n'a pas d'effet sur elle.

### R3 : couleur

Quand l'utilisateur choisit une pastille ou une couleur personnalisée, alors l'accent change ; une
couleur trop claire est refusée.

Critères d'acceptation :
- [x] Pastilles, dans cet ordre : « Couleur du modèle » (retire `accent`), Bleu marine `#1f3a5f`,
      Bleu roi `#1a4fa0`, Vert sapin `#1f5f3f`, Turquoise `#0f6b6b`, Bordeaux `#7a1f2b`,
      Prune `#5e2a5c`, Brique `#9a3b1f`, Anthracite `#333a40`.
- [x] Chaque teinte, dans chacun des 12 modèles, rendue avec l'exemple : tout texte a un contraste
      d'au moins 4,5:1 avec le fond sur lequel il est posé (page ou aplat de couleur).
- [x] « Couleur personnalisée » (sélecteur de couleur) : `#204060` acceptée et écrite ;
      `#f0c040` refusée avec « Couleur trop claire : le texte serait difficile à lire (contraste
      1,7:1, il faut au moins 4,5:1). », l'ancienne couleur reste.
- [x] Le calcul du contraste est dans le cœur, testé par `cargo test` (`#ffffff` → 1:1,
      `#000000` → 21:1).
- [x] Un profil existant avec `"accent": "#f0c040"` se charge toujours ; la page affiche la couleur
      sans la modifier.

### R4 : rubriques

Quand l'utilisateur coche, décoche, déplace ou renomme une rubrique, alors `sections` et `titles`
changent et l'aperçu suit.

Critères d'acceptation :
- [x] Les 10 rubriques du cœur sont listées : d'abord les affichées, dans leur ordre, avec une case
      cochée, des flèches « Monter » et « Descendre », et un champ « Titre » ; puis les autres, case décochée.
- [x] Le premier changement écrit la liste résolue complète, puis l'applique : décocher
      « Compétences » sur une version qui hérite de la liste du modèle simple → `sections` sans
      `skills`.
- [x] La dernière rubrique affichée a sa case grisée (au moins une rubrique).
- [x] Titre « Réalisations » pour Projets → `titles.projects = "Réalisations"` ; titre effacé → la clé
      est retirée et le CV affiche à nouveau « Projets ».
- [x] Une rubrique cochée mais vide dans le profil (aucun prix) n'apparaît pas sur le CV.

### R5 : police, taille, marges, photo

Quand l'utilisateur change la police, la taille, les marges ou la photo, alors la valeur est écrite si
elle est valide, et l'aperçu suit.

Critères d'acceptation :
- [x] Police : liste « Lato », « Inter », « Source Serif 4 ».
- [x] Taille : champ nombre de 8 à 12, pas 0,5 ; marges horizontale et verticale : 0,5 à 3 cm, pas 0,1.
- [x] Valeur hors bornes (taille 14) → message du cœur « taille du texte 14 hors limites : entre 8 et
      12 pt », rien n'est écrit.
- [x] Une seule marge modifiée → seule cette clé est écrite (`margins.x`), l'autre reste héritée.
- [x] Photo : case « Afficher la photo », seulement si le modèle de la version en a une ; décochée →
      `photo: false` dans la version ; « Reprendre la valeur héritée » retire la clé.
- [x] Ces écritures, la validation et la résolution sont dans `cv-wasm`, testées par `cargo test`.

## Contraintes techniques

- Cœur : `contrast(accent)` (formule WCAG, blanc comme fond) et variante `Error` « couleur trop claire » ;
  palette en constante partagée par les tests de rendu et la page (exposée par `cv-wasm`).
- `cv-wasm` : réglages résolus avec leur origine, écriture d'un réglage (version ou profil), validation
  par `check_settings` du cœur et contrôle du contraste à l'écriture seulement.
- Svelte : onglet « Mise en page » ; le menu « Modèle » du haut passe par la même écriture.
- L'enregistrement suit les règles de l'étape 2.

## Questions ouvertes

Aucune.
