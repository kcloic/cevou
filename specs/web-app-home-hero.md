# Spec : web-app-home-hero

> Statut : implémentée
> Créée le : 2026-12-24

## Objectif

Le haut de l'accueil est clair mais neutre : un CV noir et blanc, seul, et une zone de dépôt qui pèse
autant que « Créer mon CV ». Il ne montre pas ce qui distingue l'outil : comparer son CV à une offre.
On veut que quelqu'un qui arrive comprenne cette idée d'un coup d'œil et voie tout de suite que c'est
gratuit, sans compte et que rien n'est envoyé.

## Hors périmètre

- Témoignages, chiffres d'utilisation, logos.
- Nouveaux modèles, contenu de l'exemple, page d'aide.
- Couleurs des modèles et de « Mise en page ».

## Exigences

### R1 : le CV face à une offre

Quand l'accueil s'affiche, alors l'image du haut montre le CV d'exemple dans le modèle
« Doux », avec l'extrait d'offre surligné posé sur son coin en bas à gauche.

Critères d'acceptation :
- [x] L'image `alt` « Exemple de CV » est rendue avec le modèle `doux`, quel que soit le
      modèle de la version générale de l'exemple.
- [x] La figure « Extrait d'une offre, surligné » est avec cette image et n'apparaît qu'une fois sur la
      page : « Stage développeur : Java, Docker et Kubernetes. », Java et Docker présents, Kubernetes
      absent.
- [x] À 1280 px, l'extrait dépasse du CV à gauche, sans toucher le texte ni les boutons de l'accueil, et
      ne cache ni le nom ni le titre du CV.
- [x] Si l'exemple ne peut pas être rendu, l'accueil s'affiche sans image, avec toutes ses entrées.

### R2 : image coupée sur petit écran

Quand la page fait 900 px de large ou moins, alors la même image est montrée coupée, sous le texte.

Critères d'acceptation :
- [x] À 390 et 768 px, on voit le haut du CV (nom et premières rubriques) sur environ 260 px de haut, dans un
      cadre vert, avec l'extrait entièrement lisible par-dessus.
- [x] À 390 px, « Créer mon CV » et les rassurances sont visibles sans défiler sur un écran de 844 px
      de haut.
- [x] Aucun défilement horizontal à 390, 768 et 1280 px.

### R3 : rassurances sous les boutons

Quand l'accueil s'affiche, alors « Gratuit », « Sans compte » et « Rien n'est envoyé sur Internet »
suivent directement les boutons.

Critères d'acceptation :
- [x] Ordre de lecture : titre, phrase, boutons, liste « En bref », ligne du fichier (R4).
- [x] Les trois textes ne changent pas.
- [x] Avec un CV déjà ouvert, « Reprendre « Camille MARTIN » » reste le premier bouton.

### R4 : ouvrir son fichier en une ligne

Quand on a déjà un fichier CV, alors une ligne de texte remplace la zone en pointillés.

Critères d'acceptation :
- [x] Texte : « Déjà un fichier CV ? Ouvrez-le » ; « Ouvrez-le » a
      l'aspect d'un lien et le nom accessible « Ouvrir mon CV ».
- [x] Il ouvre la sélection de fichier dans les deux cas actuels (accès direct au fichier ou champ
      fichier), à la souris et au clavier, avec un focus visible.
- [x] Déposer un fichier n'importe où l'ouvre encore ; le cadre en pointillés n'apparaît que pendant le
      glisser ; la confirmation en cas de modifications en cours ne change pas.
- [x] Un fichier JSON Resume s'ouvre comme avant ; la ligne « Fichier .json créé par cv-outil… »
      disparaît de l'accueil.

### R5 : titre souligné

Quand l'accueil s'affiche, alors « chaque candidature » est souligné d'un trait vert dans le titre.

Critères d'acceptation :
- [x] Le nom accessible du titre reste « Un CV clair, adapté à chaque candidature » : rien d'ajouté
      pour les lecteurs d'écran, ni « dans votre CV » ni autre mention.
- [x] Le texte est sur le fond de la page, sans couleur derrière ; le trait est `--tint`.

### R6 : une bande de modèles

Quand on descend sous le CV, alors « Changez de modèle en un clic » montre tous les modèles, avec
leur nom, dans une bande à faire défiler.

Critères d'acceptation :
- [x] Une image par modèle, rendue avec l'exemple, une à une après l'affichage de la page.
- [x] La bande glisse seule une fois, moins de 5 secondes, quand elle arrive à l'écran ; elle s'arrête
      dès qu'on la survole ou la touche, et ne bouge pas si les animations sont réduites. Pas de bouton
      pause : il n'est exigé qu'au-delà de 5 secondes (WCAG 2.2.2).
- [x] Au survol, le modèle grandit de 20 % sans être coupé en haut.

### R7 : peu de texte, aide visible

Quand l'accueil s'affiche, alors les textes sont courts et l'aide est en haut de la page.

Critères d'acceptation :
- [x] Chaque étape a un titre et une phrase, sans image.
- [x] « Comment ça marche ? » est un lien de l'en-tête sur l'accueil ; ailleurs, dans « Fichier ».

## Contraintes techniques

- `web/src/views/Home.svelte` surtout ; aucun changement de `core/` ni de `wasm/`. `Highlighted.svelte`
  sert à l'extrait, pas au titre (il ajoute du texte pour les lecteurs d'écran).
- Une seule figure d'extrait et une seule image dans la page : R2 se fait en CSS, sans doublon.
- Espacements : variables `--space-*` existantes ; 24 px entre les groupes, 8 à 16 px à l'intérieur.
- Mesuré hors navigateur : rendu d'un modèle 189 ms, premier score 70 ms. Mesurer l'affichage de
  l'accueil dans Chrome avant et après ; il doit rester sous 3 s (`web-app-redesign`, R1).
- Tests : `Layout.test.ts` (textes, bande de modèles), `RealCore.test.ts` pour l'extrait.
  Position, coupe et largeurs : captures dans Chrome à 390, 768 et 1280 px.
- Mettre à jour `web-app-redesign` (R1 et R6).

## Questions ouvertes

Aucune.
