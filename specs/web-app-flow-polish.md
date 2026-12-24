# Spec : finitions du parcours

> Statut : implémentée
> Créée le : 2026-12-21

## Objectif

Une relecture du nouveau parcours (`web-app-flow`) face aux heuristiques de Nielsen et aux lois de
l'UX (lawsofux.com) relève des défauts petits mais concrets : une version se supprime sans
confirmation, rien ne montre l'avancement ni la suite après « Mes informations », le PDF de l'en-tête
ne dit pas quelle version il produit ni qu'il est téléchargé, le choix du résumé est loin de son
texte, « Détails de l'offre » s'ouvre sans raison, l'accueil décrit encore l'ancien parcours et les
liens de navigation sont petits au doigt. Cette spec les corrige, sans changer le parcours.

## Hors périmètre

- Cases « Pour toutes les versions » et mentions « Comme dans la version X » (spec à part).
- Liste des projets retenus après « Créer une version pour cette offre ».
- Mise en cache des miniatures de « Mes versions ».
- Annuler une suppression après coup.
- Cœur, `wasm/`, schéma, modèles Typst, ligne de commande : inchangés.

## Exigences

### R1 : confirmer chaque suppression

Quand l'utilisateur choisit « Supprimer la version… », alors une boîte demande confirmation, que la
version serve de base ou non.

Critères d'acceptation :
- [x] Globex sans héritière → boîte « Supprimer la version » : « Supprimer « Globex » ? Son annonce et
      ses choix seront perdus. » ; boutons « Annuler » (focus) et « Supprimer ».
- [x] Backend, base de Globex → même boîte, avec en plus « Cette version sert de base à : Globex. »
      (noms des versions, plus leurs identifiants).
- [x] « Annuler » ou Échap → rien ne change ; « Supprimer » → version retirée, comme aujourd'hui.

### R2 : avancement et suite sur « Mes informations »

Quand l'utilisateur remplit ses informations, alors il voit les rubriques remplies et un bouton vers
ses versions.

Critères d'acceptation :
- [x] Coche (✓, `aria-hidden`) après le nom de chaque rubrique remplie, dans la colonne et dans la
      liste « Rubrique » (« Expériences ✓ ») ; nom accessible du bouton de la colonne
      « Expériences, remplie ».
- [x] Remplie = au moins une entrée pour une rubrique en liste (`work`: 1 entrée → ✓ ; 0 → rien) ;
      Identité = nom écrit (`basics.name` non vide).
- [x] « Voir mes versions » (bouton secondaire) en bas de chaque rubrique, dès que le nom est écrit ;
      absent sans nom ; il mène à `#/versions`.

### R3 : PDF de l'en-tête nommé et confirmé

Quand un PDF est téléchargé, alors l'utilisateur sait de quelle version il s'agit et que le fichier
est parti.

Critères d'acceptation :
- [x] Bouton de l'en-tête sur une ligne, « Télécharger le PDF » (deux lignes jugées trop chargées ; « PDF » à 900 px et moins) ;
      la version se lit dans le titre « Aperçu : Globex », l'info-bulle « Version : Globex » et le
      nom accessible « Télécharger le PDF de Globex ».
- [x] Après un téléchargement (en-tête ou carte de « Mes versions ») : message
      « PDF « CV_globex.pdf » téléchargé. » (nom donné par `fileName`), `role="status"`, sous
      l'en-tête, retiré après 5 s ou au téléchargement suivant.
- [x] Échec ou nom manquant : le message d'erreur actuel, pas de message de réussite.

### R4 : choix du résumé collé à son texte

Quand l'utilisateur ouvre l'onglet « Contenu », alors le choix du résumé et son texte forment un seul
bloc, en tête.

Critères d'acceptation :
- [x] Bloc « Résumé » (`fieldset` à légende « Résumé ») : liste « Résumé utilisé » (mêmes options
      qu'aujourd'hui : « Celui de la version de départ », résumés existants, « Nouveau résumé »),
      puis « Texte du résumé » juste dessous.
- [x] La liste « Résumé » disparaît de « Ce que montre cette version ».
- [x] « Nouveau résumé » crée le résumé et met le focus sur « Texte du résumé » (comme aujourd'hui).

### R5 : « Détails de l'offre » ouvert seulement avec des données propres

Quand une version est ouverte sur « Offre », alors « Détails de l'offre » est fermé, sauf si la
version a son propre lien ou ses propres métiers.

Critères d'acceptation :
- [x] Version sans lien, métiers repris d'ailleurs (« Comme pour toutes les versions ») → fermé.
- [x] Version avec `offer` → ouvert ; version avec ses propres métiers (origine `own`) → ouvert.

### R6 : accueil aligné sur le parcours

Quand l'accueil présente le fonctionnement, alors il emploie les noms des pages.

Critères d'acceptation :
- [x] Titres des trois étapes : « Mes informations, une seule fois », « Mes versions : une par
      candidature », « L'offre, puis le PDF ».
- [x] Le texte de la troisième cite les onglets « Offre », « Contenu » et « Mise en page » ; images
      inchangées.

### R7 : liens de navigation de 44 px sur téléphone

Quand la page fait moins de 900 px de large, alors les liens « Mes informations » et « Mes versions »
font au moins 44 px de haut.

Critères d'acceptation :
- [x] Mesure sur capture à 390 px : hauteur des deux liens ≥ 44 px ; capture dans le rapport.

## Contraintes techniques

- `web/` seulement : `views/Versions.svelte` (R1), `editor/Editor.svelte` (R2),
  `App.svelte` (R3, R7), `editor/VersionEditor.svelte` et `editor/VersionPanel.svelte` (R4),
  `editor/OfferPanel.svelte` (R5), `views/Home.svelte` (R6).
- Tests Vitest dans les fichiers existants (`VersionList`, `Forms`, `Flow`, `Versions`, `Offer`,
  `Layout`) ; un test adapté est nommé dans le rapport.

## Questions ouvertes

- Aucune.
