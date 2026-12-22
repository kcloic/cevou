# Spec : la version générale à part

> Statut : implémentée
> Créée le : 2026-12-22

## Objectif

Dans « Mes versions », la version générale (`default`) a la même carte que les versions faites pour une
offre. Elle affiche « Aucun lien d'offre » et « Pas d'annonce », comme s'il lui manquait quelque chose,
alors que c'est le CV de départ, à envoyer sans offre précise. Cette spec la place seule en haut de la
page, avec une phrase qui dit son rôle, et regroupe les autres versions dessous.

## Hors périmètre

- Format du fichier, cœur, `wasm/`, schéma, ligne de commande.
- Trier, filtrer ou chercher des versions.
- Donner le rôle de version générale à une autre version que `default`.
- Listes « Partir de la version » (boîte « Nouvelle version » et onglet « Contenu ») : inchangées.
- Onglet « Offre » de la version générale : inchangé.

## Exigences

### R1 : un bandeau pour la version générale

Quand « Mes versions » s'affiche et que le CV a une version `default`, alors elle apparaît seule en haut,
dans un bandeau de toute la largeur, et pas dans la liste de cartes.

Critères d'acceptation :
- [x] Le bandeau montre la miniature, le nom en titre (`h2`), puis la phrase « Votre CV de départ, à envoyer
      quand il n'y a pas d'offre précise. Les autres versions peuvent partir de lui. »
- [x] Il est en haut même si `default` n'est pas la première version du fichier.
- [x] Renommée « Mon CV » : le titre est « Mon CV », la phrase et la place ne changent pas, sans pastille en plus.
- [x] « Ouvrir Version générale » et « Actions pour Version générale » (« Renommer… »,
      pas de suppression ; le PDF est un bouton à part, voir `web-app-template-gallery`) agissent comme aujourd'hui ; la pastille « Dernière ouverte » reste possible.
- [x] Miniature : mêmes règles que les cartes (cadre vide, puis image ; « Aperçu indisponible » si le rendu échoue).
- [x] Un nom de 60 caractères tient sur deux lignes au plus, sans élargir la page.

### R2 : rien sur l'offre quand il n'y en a pas

Quand la version générale n'a ni lien ni annonce, alors son bandeau ne parle pas d'offre.

Critères d'acceptation :
- [x] Sans lien ni annonce : ni « Aucun lien d'offre », ni « Pas d'annonce ».
- [x] Avec un lien seulement : « Offre : globex.fr » et « Ouvrir l'offre » ; pas de « Pas d'annonce ».
- [x] Avec une annonce seulement : « 80 % des compétences de l'offre » (ou les messages de score actuels) ; pas
      de « Aucun lien d'offre ».
- [x] Les cartes des autres versions gardent « Aucun lien d'offre » et « Pas d'annonce ».

### R3 : la section « Autres versions »

Quand le CV a une version `default`, alors les autres versions sont regroupées sous le bandeau.

Critères d'acceptation :
- [x] Titre « Autres versions » (`h2`), puis « Nouvelle version » et « Créer pour une offre », puis la liste de
      cartes, nommée « Autres versions », dans l'ordre du fichier ; nom de chaque carte en `h3`.
- [x] Les deux boutons ne sont plus en haut de la page ; chacun n'existe qu'une fois et agit comme aujourd'hui.
- [x] Exemple : bandeau « Version générale », puis une seule carte, « Stage backend ».
- [x] Aucune autre version : pas de liste, mais « Aucune autre version pour l'instant. Créez-en une par offre,
      pour montrer ce qui compte pour ce poste. » ; les deux boutons restent.
- [x] Créer « Airbus » depuis cet état : le message disparaît, la carte apparaît, le focus va sur « Ouvrir Airbus ».
- [x] Supprimer la dernière autre version : le message revient.

### R4 : un CV sans version générale

Quand le fichier a des versions mais aucune `default`, alors la page n'en présente aucune comme générale.

Critères d'acceptation :
- [x] Versions `acme` et `globex` seulement : ni bandeau, ni titre « Autres versions », ni phrase ; les deux boutons
      en haut, puis les deux cartes (nom en `h2`) dans une liste nommée « Mes versions », comme aujourd'hui.
- [x] « Créer pour une offre » ouvre la première version, comme aujourd'hui.

### R5 : même séparation dans la liste « Version »

Quand une version est ouverte, alors la liste « Version » du fil d'Ariane sépare la générale des autres.

Critères d'acceptation :
- [x] Exemple : option « Version générale » en premier et hors groupe, puis groupe (`optgroup`) « Autres versions »
      avec « Stage backend ».
- [x] `default` en deuxième position dans le fichier : elle est quand même en premier dans la liste.
- [x] Seulement `default` : une option, aucun groupe. Aucune `default` : toutes les options, aucun groupe.
- [x] Choisir une version dans la liste agit comme aujourd'hui.

### R6 : clavier, téléphone, vocabulaire

Quand la page est utilisée au clavier ou sur téléphone, alors elle reste utilisable et sans jargon.

Critères d'acceptation :
- [x] Ordre de Tab : bandeau (« Ouvrir l'offre » s'il existe, « Ouvrir », « PDF », « Actions »), « Nouvelle version », « Créer pour
      une offre », puis les cartes ; l'ordre de lecture est celui de l'écran.
- [x] À 1280 px : miniature à gauche du texte dans le bandeau. À 390 px : miniature au-dessus, comme une carte,
      sans défilement horizontal. Captures dans le rapport.
- [x] `Vocabulary.test.ts` passe sur la page avec et sans autre version : ni « profil », ni « hérit », ni
      « valeur », ni « default ».

## Contraintes techniques

- `web/` seulement : `views/Versions.svelte` (R1 à R4, R6) et `editor/VersionEditor.svelte` (R5).
- Le bandeau et les cartes partagent la même brique (miniature, titre, offre, boutons), sans copie.
- La version générale est reconnue par l'identifiant `default`, jamais par son nom.
- Tests Vitest dans `VersionList`, `Flow`, `Vocabulary` ; l'exemple est vérifié dans `RealCore`. À adapter : la
  recherche de cartes de `VersionList.test.ts` (liste « Mes versions », titres `h2`).
- `web-app-version-list` (R4, R6, R8) : mettre à jour les critères remplacés.

## Questions ouvertes

- Aucune.
