# Spec : page web étape 3a, versions

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Une version adapte le CV à un type de poste ou à une entreprise : résumé, entrées et puces gardées, ordre.
Aujourd'hui la page sait seulement en choisir une ; tout le reste s'écrit à la main dans `x-cv.versions`.
Cette étape permet de créer, renommer et supprimer une version, de choisir sa base, son résumé, ses notes
et ce qu'elle montre, sans jamais ouvrir le JSON.

## Hors périmètre

- Réglages (modèle, police, taille, marges, rubriques, titres, photo) et couleurs : étape 3b
  (`specs/web-app-settings.md`, à écrire), avec les choix déjà faits : réglage par version et case
  « Pour toutes les versions », palettes fixes plus couleur libre refusée sous un contraste de 4,5:1.
- Métiers visés (`jobs`) : écran ATS.
- Glisser-déposer ; refonte visuelle de la page (spec suivante).
- Rubriques autres que Formations, Projets et Expériences dans le choix du contenu (le cœur ne les
  sélectionne pas par version).

## Exigences

### R1 : onglet « Version »

Quand l'utilisateur ouvre l'onglet « Version » du formulaire (premier onglet), alors il règle la version
affichée : nom, base, résumé, notes et contenu.

Critères d'acceptation :
- [x] L'onglet montre le nom de la version affichée et les boutons « Nouvelle version », « Renommer »
      et « Supprimer la version ».
- [x] Le choix de version en haut de page affiche le nom (`name`) de chaque version, ou son identifiant
      si elle n'a pas de nom.
- [x] La clé `name` d'une version figure dans le schéma (`schema/profile.schema.json` régénéré), avec
      une description en français ; elle n'est pas imprimée sur le CV.

### R2 : nouvelle version

Quand l'utilisateur clique « Nouvelle version » et tape un nom, alors une version est créée avec ce nom,
un identifiant dérivé du nom et pour base la version affichée, puis elle devient la version affichée.

Critères d'acceptation :
- [x] Nom « Airbus Défense » depuis `backend` → `{"id": "airbus-defense", "name": "Airbus Défense",
      "base": "backend"}` ajoutée à la fin de `x-cv.versions` ; l'aperçu est identique à `backend`.
- [x] Identifiant : minuscules, accents retirés, tout autre caractère que lettre ou chiffre remplacé par
      `-`, sans `-` en double ni en bord : « L'Oréal  R&D » → `l-oreal-r-d`.
- [x] Identifiant déjà pris → suffixe : « Airbus Défense » une deuxième fois → `airbus-defense-2`.
- [x] Nom vide, ou sans lettre ni chiffre (« !!! ») → rien n'est créé, message « Donnez un nom à la
      version (au moins une lettre ou un chiffre). ».
- [x] Profil sans `x-cv.versions` (version `default` implicite) : la création écrit d'abord la version
      `default` telle que le cœur la crée (avec son résumé `summary` tiré de `basics.summary` s'il y en
      a un), puis la nouvelle ; l'aperçu de `default` ne change pas.

### R3 : renommer

Quand l'utilisateur renomme la version affichée, alors son nom change, son identifiant est dérivé du
nouveau nom (mêmes règles qu'en R2) et toutes les bases qui la citaient suivent.

Critères d'acceptation :
- [x] `airbus` (base de `airbus-spatial`) renommée « Airbus Défense » → id `airbus-defense`, et
      `airbus-spatial` a pour base `airbus-defense` ; le PDF suivant s'appelle `CV_Camille_MARTIN_airbus-defense`.
- [x] La version `default` garde son identifiant : seul son `name` change.
- [x] Nom vide ou invalide → message de R2, rien ne change.

### R4 : supprimer

Quand l'utilisateur supprime la version affichée, alors elle disparaît après confirmation si d'autres
versions en héritent, et celles-ci gardent exactement le même aspect.

Critères d'acceptation :
- [x] Version sans héritière → supprimée sans question ; la page affiche la première version restante.
- [x] `backend` base de `airbus` → message « Cette version sert de base à : airbus. La supprimer quand
      même ? » avec « Supprimer » et « Annuler » ; « Annuler » ne change rien.
- [x] Après « Supprimer » : `airbus` prend pour base la base de `backend` (ou aucune) et reçoit en propre
      ce qu'elle héritait de `backend` (résumé, listes d'entrées, photo, réglages fusionnés) ; le `Cv`
      résolu d'`airbus` est identique avant et après.
- [x] La version `default` et la dernière version restante n'ont pas de bouton « Supprimer la version ».

### R5 : base, résumé et notes

Quand l'utilisateur change la base, le résumé ou les notes de la version affichée, alors la version est
mise à jour et l'aperçu suit.

Critères d'acceptation :
- [x] « Hérite de » propose « Aucune (tout le profil) » et les autres versions, sauf elle-même et celles
      qui héritent d'elle (pas de boucle possible) ; choisir `default` écrit `"base": "default"`,
      « Aucune » retire la clé `base`.
- [x] « Résumé » propose « Celui de la base » (retire la clé `summary`), chaque résumé du profil par sa
      version et le début de son texte (`web-app-content-light`), et « Nouveau résumé » : celui-ci crée `{"id": <id de la version>, "text": ""}` dans
      `x-cv.summaries` (suffixe `-2`… si l'id est pris), le choisit, et ouvre l'onglet « Résumé ».
- [x] « Notes (non imprimées) », bloc replié, écrit `notes` ; vide → la clé est retirée ; les notes n'apparaissent
      pas dans le PDF.

### R6 : contenu de la version

Quand l'utilisateur coche, décoche ou déplace une entrée ou une puce dans « Contenu de la version »,
alors la version montre exactement ce choix, dans cet ordre.

Critères d'acceptation :
- [x] Pour Formations, Projets et Expériences : chaque entrée du profil a une case à son nom ; les
      entrées affichées viennent d'abord, dans l'ordre de la version, avec des flèches « Monter » et « Descendre ».
- [x] Tant que la version n'a pas sa propre liste pour une rubrique, elle reprend celle de sa base (ou
      tout le profil) : la première modification écrit la liste résolue complète dans la version, puis
      applique le changement : décocher `job` dans les Expériences de `backend` (qui hérite de
      `default`) → `backend.work` = `[{"id": "stage"}]`, `default` inchangée.
- [x] Décocher le projet `meteo` dans `backend` → `meteo` absent de la liste de `backend` et de son
      aperçu ; le recocher → `{"id": "meteo"}` ajouté à la fin (toutes ses puces).
- [x] Chaque puce d'une entrée affichée a une case ; dans `default`, décocher la puce 2 de `meteo`
      (3 puces) → `{"id": "meteo", "bullets": [1, 3]}` ; la recocher → toutes cochées, la clé `bullets`
      est retirée.
- [x] « Reprendre la base » (ou « Tout afficher » sans base) retire la liste propre de la rubrique ;
      le bouton n'apparaît que si la version en a une.
- [x] Ces opérations (identifiant, renommage, suppression avec recopie, listes) sont dans `cv-wasm`,
      testées par `cargo test` sur `profile::example()`.

## Contraintes techniques

- Cœur : champ `name: String` de `Version` (omis s'il est vide) ; schéma régénéré.
- `cv-wasm` (`wasm/src/edit.rs`, sur le JSON brut comme l'étape 2) : ajout, renommage, suppression avec
  recopie, liste d'une rubrique, puces ; la résolution de l'héritage reste celle du cœur.
- Svelte : onglet « Version » dans `Editor.svelte` ; tests Vitest avec le faux cœur.
- L'enregistrement suit les règles de l'étape 2 (automatique si valide, conflit, téléchargement).

## Questions ouvertes

Aucune.
