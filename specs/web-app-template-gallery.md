# Spec : choisir un modèle en le voyant, télécharger plus vite

> Statut : implémentée
> Créée le : 2026-12-22

## Objectif

Dans « Mise en page », le modèle se choisit parmi 12 noms : pour comparer, il faut les essayer un par un.
Dans « Mes versions », télécharger un PDF demande d'ouvrir « Actions » d'abord. Cette spec montre chaque
modèle avec le CV de la version ouverte, et met un bouton « PDF » sur chaque carte.

## Hors périmètre

- Nouveaux modèles, tri ou filtre des modèles.
- Thématiques de versions, téléchargement de plusieurs PDF à la fois.
- Format du fichier, cœur, `wasm/`, ligne de commande.
- Liste « Modèle » de la boîte « Nouvelle version » : inchangée.
- Miniatures de l'accueil et bouton « Télécharger le PDF » de l'en-tête : inchangés.
- Agrandir une miniature : l'aperçu montre déjà le modèle choisi en grand.

## Exigences

### R1 : une galerie à la place de la liste

Quand l'utilisateur ouvre « Mise en page », alors le bloc « Modèle » montre un choix illustré par modèle.

Critères d'acceptation :
- [x] Le bloc « Modèle » contient 12 boutons radio dans l'ordre de `info.templates`, chacun nommé par son modèle
      (« Simple », « Créatif »…), avec sa miniature au-dessus du nom. La liste déroulante n'existe plus.
- [x] Le modèle de la version ouverte est coché et entouré ; un seul l'est.
- [x] Cocher « Créatif » écrit `settings.template = "creatif"` dans la version ouverte ; l'aperçu suit ; rien d'autre
      ne change dans le CV.
- [x] « Pour toutes les versions » cochée : le choix s'écrit pour toutes les versions, comme aujourd'hui.
- [x] « Choisi pour cette version », « Annuler ce choix », « Comme dans la version « … » » et « Réglé autrement
      dans : … » restent sous la galerie. Après « Annuler ce choix », le modèle repris est coché.
- [x] Cliquer sur le modèle déjà coché ne change rien et n'écrit rien.
- [x] Une erreur du cœur s'affiche comme aujourd'hui, et le modèle coché reste celui de la version.

### R2 : des miniatures du CV ouvert

Quand la galerie s'affiche, alors chaque miniature montre le haut de la première page de la version ouverte.

Critères d'acceptation :
- [x] La miniature de « Créatif » pour Globex est le rendu de `globex` dans `creatif`, avec la photo choisie.
- [x] Les réglages de la version (couleur, police, rubriques) s'y voient ; changer la couleur en « Bordeaux » met les
      12 miniatures à jour.
- [x] Changer de version les met à jour.
- [x] Une miniature qui échoue affiche « Aperçu indisponible » ; son modèle reste sélectionnable et les autres
      miniatures s'affichent.
- [x] CV sans nom : 12 fois « Aperçu indisponible », le choix du modèle fonctionne.

### R3 : la page reste fluide

Quand les miniatures se calculent, alors l'utilisateur peut continuer à agir.

Critères d'acceptation :
- [x] La galerie s'affiche d'abord avec des cadres vides de taille fixe ; les miniatures arrivent une à une, en
      rendant la main à la page entre deux.
- [x] Au premier changement, le calcul en cours s'arrête : aucune miniature de l'ancien état ne remplace une plus récente.
- [x] Pendant une mise à jour, l'ancienne miniature reste visible jusqu'à la nouvelle (pas de clignotement).
- [x] Quitter « Mise en page » arrête le calcul ; aucune miniature de modèle n'est calculée dans « Offre » ni « Contenu ».
- [x] Mesure avec le vrai cœur sur l'exemple, dans le rapport : 12 miniatures en moins de 2 s, moins de 200 ms chacune
      (mesuré avant la spec : 0,6 s et 74 ms), mémoire stable après 25 galeries.

### R4 : le PDF en un clic depuis « Mes versions »

Quand l'utilisateur regarde une version dans « Mes versions », alors un bouton visible télécharge son PDF.

Critères d'acceptation :
- [x] Sur le bandeau et sur chaque carte, dans cet ordre : « Ouvrir », « PDF », « Actions ».
- [x] « PDF » a pour nom accessible et info-bulle « Télécharger le PDF de Globex ».
- [x] Un clic télécharge le PDF de cette version dans son modèle, avec le message « PDF « CV_globex.pdf » téléchargé. » ;
      « Dernière ouverte » ne change pas.
- [x] Nom manquant : « Écrivez votre nom dans « Mes informations » pour télécharger le PDF. », sans téléchargement.
- [x] « Télécharger le PDF » n'est plus dans « Actions », qui garde « Renommer… » et, si permis, « Supprimer la version… ».

### R5 : clavier, téléphone, vocabulaire

Quand la page est utilisée au clavier ou sur téléphone, alors ces choix restent utilisables.

Critères d'acceptation :
- [x] Galerie : Tab atteint le modèle coché, les flèches passent au suivant et l'appliquent, le focus est visible.
- [x] « Mes versions » : Tab passe par « Ouvrir », « PDF », puis « Actions » de chaque version.
- [x] À 1280 px : au moins 3 modèles par ligne. À 390 px : 2 par ligne, et les trois boutons d'une carte sur une ligne ;
      aucun défilement horizontal. Captures dans le rapport.
- [x] `Vocabulary.test.ts` passe sur les écrans modifiés.

## Contraintes techniques

- `web/` seulement : `editor/SettingsPanel.svelte` (R1 à R3), `views/Versions.svelte` (R4), `App.svelte` et
  `editor/VersionEditor.svelte` pour transmettre la photo.
- Vrais boutons radio (`input type="radio"`) dans le `fieldset` « Modèle » : clavier et lecteur d'écran sans code en plus.
- Le calcul une à une avec arrêt existe dans `Versions.svelte` : le partager dans `lib/preview.ts`, sans copie.
- Miniature décorative (`alt=""`) : le nom du modèle est le texte du bouton radio.
- Tests à adapter (choix par liste → bouton radio, contenu du menu, ordre de Tab) : `Settings`, `App`, `Flow`,
  `RealCore`, `VersionList`.
- `web-app-settings`, `web-app-redesign` (R3), `web-app-version-list` (R7) et `web-app-general-version` (R1) : mettre à
  jour les critères remplacés.

## Questions ouvertes

- Aucune.
