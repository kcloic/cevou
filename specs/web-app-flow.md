# Spec : nouveau parcours (informations, versions, version ouverte)

> Statut : implémentée
> Créée le : 2026-12-21

## Objectif

La page mélange deux niveaux sous trois étapes numérotées : les informations, communes à tout le
CV, et les versions, une par candidature. La liste « Version » s'affiche pendant qu'on remplit les
informations, le résumé (propre à chaque version) est rangé dans les informations, et l'étape 2
mêle l'offre et le choix du contenu. Le nouveau parcours sépare les niveaux, comme les outils de
CV courants (un CV de base, puis un CV adapté par offre) : « Mes informations » à part, « Mes
versions » au centre, et une version ouverte avec trois onglets « Offre », « Contenu », « Mise en
page ». Aucun changement du cœur ni du format de fichier.

## Hors périmètre

- Cœur, `wasm/`, schéma, modèles Typst, ligne de commande : inchangés.
- Retenir la dernière page vue d'une session à l'autre (fichier ou navigateur).
- Galerie de modèles avec miniatures dans la boîte « Nouvelle version ».
- Nouvelles actions sur les versions (dupliquer, trier, archiver) : voir `web-app-version-list`.
- Anciennes adresses (`#/offre`, `#/mise-en-page`) : pas de redirection, elles mènent à l'accueil
  comme toute adresse inconnue (aucun utilisateur à préserver).
- Accueil (page sans CV) et page d'aide : inchangés, sauf le texte d'aide qui décrit les étapes.

## Exigences

### R1 : en-tête à deux niveaux

Quand un CV est ouvert, alors l'en-tête montre, dans l'ordre : le logo, le nom du CV et son état,
une navigation « Mes informations » | « Mes versions », le menu « Fichier », puis « Télécharger le
PDF » (sauf sur « Mes versions »).

Critères d'acceptation :
- [x] Navigation `<nav aria-label="Navigation principale">` avec deux liens « Mes informations »
      (`#/informations/identite`, ou la dernière rubrique vue) et « Mes versions » (`#/versions`) ;
      le lien de la page courante porte `aria-current="page"` ; dans une version ouverte, c'est
      « Mes versions ».
- [x] La liste « Version » et le bouton « Mes versions » actuels disparaissent de l'en-tête.
- [x] « Télécharger le PDF » télécharge la version de l'aperçu (version ouverte, ou dernière ouverte
      sur « Mes informations ») ; il est absent de « Mes versions » (chaque carte a le sien).
- [x] Plus aucun onglet numéroté « 1 Mes informations », « 2 Adapter à une offre », « 3 Mise en
      page » nulle part.

### R2 : où l'on arrive

Quand l'utilisateur ouvre un fichier CV, alors il arrive sur « Mes versions » ; quand il crée un CV,
alors il arrive sur « Mes informations ».

Critères d'acceptation :
- [x] « Ouvrir mon CV » (accueil ou menu) et « Voir un exemple » → `#/versions`.
- [x] « Créer mon CV » et « Nouveau CV » → `#/informations/identite`.
- [x] « Recharger mon CV » et le rechargement après conflit gardent la page en cours.

### R3 : « Mes informations », à part

Quand l'utilisateur est sur « Mes informations », alors il remplit les rubriques communes, sans
notion de version, à côté de l'aperçu de la dernière version ouverte.

Critères d'acceptation :
- [x] Titre `h1` « Mes informations », phrase « Remplies une fois, elles servent à toutes vos
      versions. » ; liste des rubriques (barre latérale, ou liste « Rubrique » sous 900 px) comme
      aujourd'hui, sans « Résumé ».
- [x] Adresses inchangées : `#/informations/<rubrique>` ; `#/informations/resume` → accueil
      (rubrique inconnue).
- [x] L'aperçu a pour titre « Aperçu : Version principale » au départ, puis le nom de la dernière
      version ouverte (« Aperçu : Globex » après avoir ouvert Globex).
- [x] Sans nom, l'aperçu garde « L'aperçu s'affiche dès que votre nom est écrit. ».

### R4 : « Mes versions », au centre

Quand l'utilisateur crée une version, alors la boîte propose aussi le modèle ; les cartes ouvrent la
version sur l'onglet « Offre ».

Critères d'acceptation :
- [x] Boîte « Nouvelle version » : « Nom de la version », « Partir de la version », « Modèle »
      (première option « Comme la version de départ », puis les modèles par leur nom) ; un modèle
      choisi est écrit dans la nouvelle version (`"template": "creatif"`), « Comme la version de
      départ » n'écrit rien.
- [x] « Ouvrir Globex » → `#/versions/globex/offre`.
- [x] « Créer pour une offre » → `#/versions/default/offre`, champ « Collez l'annonce » affiché.
- [x] Après création, la page reste sur « Mes versions », focus sur « Ouvrir <nom> » (inchangé).
- [x] La pastille « Affichée » devient « Dernière ouverte » (la version de l'aperçu et du PDF de
      l'en-tête).
- [x] « Retour à mon CV » disparaît (la navigation de l'en-tête le remplace).

### R5 : une version ouverte

Quand l'utilisateur ouvre une version, alors il voit « Mes versions › <nom> », trois onglets
« Offre », « Contenu », « Mise en page » et l'aperçu de cette version.

Critères d'acceptation :
- [x] Fil d'Ariane `<nav aria-label="Fil d'Ariane">` : lien « Mes versions » (`#/versions`), puis la
      liste « Version » (nom accessible « Version ») qui change de version en gardant l'onglet :
      Globex sur « Contenu », choisir Backend → `#/versions/backend/contenu`.
- [x] Onglets (`role="tablist"`, flèches gauche/droite comme aujourd'hui), dans l'ordre « Offre »,
      « Contenu », « Mise en page » ; ouverture sur « Offre ».
- [x] « Offre » : annonce, score, « Créer une version pour cette offre », « Détails de l'offre »
      (lien, métiers visés), comme l'actuelle partie haute de l'étape 2.
- [x] « Contenu » : « Résumé » de la version en premier (texte de la version, sinon celui de sa base,
      sinon celui du profil, comme aujourd'hui), puis « Ce que montre cette version » (actuel
      `VersionPanel` : base, notes, éléments montrés).
- [x] « Mise en page » : l'actuelle étape 3, inchangée.
- [x] Adresses : `#/versions/<id>/offre`, `/contenu`, `/mise-en-page` ; « Précédent » et
      « Suivant » du navigateur refont le chemin ; identifiant inconnu (`#/versions/xyz/offre`) →
      `#/versions` ; onglet inconnu → `#/versions` ; sans CV → accueil.
- [x] Renommer la version ouverte (depuis « Mes versions ») puis la rouvrir donne la nouvelle adresse ;
      créer une version depuis « Offre » ouvre `#/versions/<nouvelle>/offre`.
- [x] Sous 900 px : fil d'Ariane, onglets, puis la bascule « Modifier » / « Aperçu » comme
      aujourd'hui.

### R6 : vocabulaire, clavier, aide, téléphone

Quand le parcours est utilisé au clavier, sur téléphone ou par un lecteur d'écran, alors il reste
utilisable et sans jargon.

Critères d'acceptation :
- [x] `Vocabulary.test.ts` parcourt « Mes informations », « Mes versions » et les trois onglets d'une
      version : ni « profil », ni « hérit », ni « valeur », ni « default ».
- [x] Un seul `h1` par page en plus du nom du CV dans l'en-tête (« Mes informations », « Mes
      versions », nom de la version ouverte).
- [x] L'aide (« Comment ça marche ? ») décrit le parcours : « Mes informations », puis « Mes
      versions », puis une version ouverte (Offre, Contenu, Mise en page) ; plus de mention des
      étapes numérotées.
- [x] Captures à 390 et 1280 px des trois pages, sans défilement horizontal, dans le rapport.

## Contraintes techniques

- `web/` seulement : `App.svelte` (vues `info`, `versions`, `version`), `lib/routes.ts` (adresses
  ci-dessus, table testée dans `routes.test.ts`), `editor/Editor.svelte` découpé (rubriques d'un
  côté, onglets de version de l'autre), `views/Versions.svelte`, `views/Help.svelte`.
- La boîte « Nouvelle version » écrit le modèle par `setVersionField(json, id, "template", …)`
  après `addVersion` : rien de nouveau dans `wasm/`.
- Tests Vitest qui naviguent par les onglets numérotés (Layout, Forms, Offer, Settings, Versions,
  VersionList, App, Vocabulary) : adaptés au nouveau parcours, chaque test retiré ou réécrit est
  nommé dans le rapport.
- Specs `web-app-redesign` (R1, R2, R3, R8) et `web-app-version-list` (R3, R5) : critères remplacés
  annotés, comme pour les specs précédentes.

## Questions ouvertes

- Aucune.
