# Spec : web-app-home-hero

> Statut : brouillon
> Créée le : 2026-12-24

## Objectif

Le haut de l'accueil est clair mais neutre : un CV noir et blanc, seul, et une zone de dépôt qui pèse
autant que « Créer mon CV ». Il ne montre pas ce qui distingue l'outil : comparer son CV à une offre.
On veut que quelqu'un qui arrive comprenne cette idée d'un coup d'œil et voie tout de suite que c'est
gratuit, sans compte et que rien n'est envoyé.

## Hors périmètre

- Témoignages, chiffres d'utilisation, logos, animations, dégradés.
- Nouvelle couleur d'accent : seul le jaune du surligneur (`--mark-present`) est repris.
- Nouveaux modèles, contenu de l'exemple, textes des trois étapes, page d'aide.
- En-tête des autres écrans et couleurs de « Mise en page ».

## Exigences

### R1 : le CV face à une offre

Quand l'accueil s'affiche, alors l'image du haut montre le CV d'exemple dans le modèle
« Professionnel », avec l'extrait d'offre surligné posé sur son coin en bas à gauche.

Critères d'acceptation :
- [ ] L'image `alt` « Exemple de CV » est rendue avec le modèle `professionnel`, quel que soit le
      modèle de la version générale de l'exemple.
- [ ] La figure « Extrait d'une offre, surligné » est avec cette image et n'apparaît qu'une fois sur la
      page : « Stage développeur : Java, Docker et Kubernetes. », Java et Docker présents, Kubernetes
      absent.
- [ ] À 1280 px, l'extrait dépasse du CV à gauche, sans toucher le texte ni les boutons de l'accueil, et
      ne cache ni le nom ni le titre du CV.
- [ ] Si l'exemple ne peut pas être rendu, l'accueil s'affiche sans image, avec toutes ses entrées.

### R2 : image coupée sur petit écran

Quand la page fait 900 px de large ou moins, alors la même image est montrée coupée, sous le texte.

Critères d'acceptation :
- [ ] À 390 et 768 px, on voit le haut du CV (bandeau bleu et nom) sur environ 260 px de haut, dans un
      cadre comme ceux des étapes, avec l'extrait entièrement lisible par-dessus.
- [ ] À 390 px, « Créer mon CV » et les rassurances sont visibles sans défiler sur un écran de 844 px
      de haut.
- [ ] Aucun défilement horizontal à 390, 768 et 1280 px.

### R3 : rassurances sous les boutons

Quand l'accueil s'affiche, alors « Gratuit », « Sans compte » et « Rien n'est envoyé sur Internet »
suivent directement les boutons.

Critères d'acceptation :
- [ ] Ordre de lecture : titre, phrase, boutons, liste « En bref », ligne du fichier (R4), phrase
      « Votre CV est gardé… », « Comment ça marche ? ».
- [ ] Les trois textes ne changent pas.
- [ ] Avec un CV déjà ouvert, « Reprendre « Camille MARTIN » » reste le premier bouton.

### R4 : ouvrir son fichier en une ligne

Quand on a déjà un fichier CV, alors une ligne de texte remplace la zone en pointillés.

Critères d'acceptation :
- [ ] Texte : « Déjà un fichier CV (.json) ? Ouvrez-le ou déposez-le sur la page. » ; « Ouvrez-le » a
      l'aspect d'un lien et le nom accessible « Ouvrir mon CV ».
- [ ] Il ouvre la sélection de fichier dans les deux cas actuels (accès direct au fichier ou champ
      fichier), à la souris et au clavier, avec un focus visible.
- [ ] Déposer un fichier n'importe où l'ouvre encore ; le cadre en pointillés n'apparaît que pendant le
      glisser ; la confirmation en cas de modifications en cours ne change pas.
- [ ] Un fichier JSON Resume s'ouvre comme avant ; la ligne « Fichier .json créé par cv-outil… »
      disparaît de l'accueil.

### R5 : titre surligné

Quand l'accueil s'affiche, alors « chaque candidature » est surligné en jaune dans le titre.

Critères d'acceptation :
- [ ] Le nom accessible du titre reste « Un CV clair, adapté à chaque candidature » : rien d'ajouté
      pour les lecteurs d'écran, ni « dans votre CV » ni autre mention.
- [ ] Le fond est `--mark-present`, le texte `--text` (contraste déjà testé dans `style.test.ts`).
- [ ] Si les mots passent sur deux lignes, chaque ligne garde un surlignage propre.

### R6 : le score dans l'étape 3

Quand on lit « L'offre, puis le PDF », alors l'image de l'étape montre le score du même extrait.

Critères d'acceptation :
- [ ] La figure « Exemple de score » affiche « 66 % des compétences de l'offre », « Dans votre CV :
      Docker, Java » et « Absent de votre CV : Kubernetes ».
- [ ] Ces valeurs viennent du cœur (`coverageOf` sur la version générale de l'exemple et l'extrait de
      R1), jamais d'un texte écrit dans la page ; vérifié avec le vrai cœur.
- [ ] La figure est centrée dans le même cadre que les images des étapes 1 et 2.

## Contraintes techniques

- `web/src/views/Home.svelte` surtout ; aucun changement de `core/` ni de `wasm/`. `Highlighted.svelte`
  sert à l'extrait, pas au titre (il ajoute du texte pour les lecteurs d'écran).
- Une seule figure d'extrait et une seule image dans la page : R2 se fait en CSS, sans doublon.
- Espacements : variables `--space-*` existantes ; 24 px entre les groupes, 8 à 16 px à l'intérieur.
- Mesuré hors navigateur : rendu « Professionnel » 189 ms, premier score 70 ms. Mesurer l'affichage de
  l'accueil dans Chrome avant et après ; il doit rester sous 3 s (`web-app-redesign`, R1).
- Tests : `Layout.test.ts` (à adapter : zone de dépôt, étape 3), `RealCore.test.ts` pour le score.
  Position, coupe et largeurs : captures dans Chrome à 390, 768 et 1280 px.
- Mettre à jour `web-app-redesign` (R1 : zone de dépôt, ordre des rassurances, image de l'étape 3).

## Questions ouvertes

Aucune.
