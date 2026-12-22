# Spec : alléger « Contenu » et afficher des noms

> Statut : implémentée
> Créée le : 2026-12-22

## Objectif

Dans l'onglet « Contenu » d'une version, chaque entrée porte deux gros boutons (« Monter Station météo
connectée », « Descendre Station météo connectée ») qui occupent plus de place que le contenu ; la liste
« Rubriques » de « Mise en page » a le même défaut. « Mes informations » a déjà de petites flèches.
Plusieurs listes et messages montrent aussi des identifiants (« default », « generale ») que
l'utilisateur n'a jamais choisis. Enfin, « Version principale » laisse croire que c'est la version à envoyer.
Cette spec reprend les flèches existantes, affiche des noms et corrige celui-là.

## Hors périmètre

- Réordonner par glisser-déposer.
- Nommer ou renommer un résumé ; ajouter un champ au format.
- Simplifier « Pour toutes les versions », « Comme dans la version X », « Partir de la version » (spec à part).
- Changer le déplacement du focus après un clic sur une flèche.
- Identifiants dans la ligne de commande, les noms de fichiers PDF, les adresses et les messages d'erreur du cœur.

## Exigences

### R1 : des flèches à la place des boutons texte

Quand l'utilisateur regarde les entrées de « Contenu » ou les rubriques de « Mise en page », alors
l'ordre se change avec les mêmes petites flèches que dans « Mes informations », sur la ligne de la case.

Critères d'acceptation :
- [x] « Contenu », Projets : la ligne « Station météo connectée » porte la case, puis à droite deux boutons
      à icône ; aucun texte « Monter » ou « Descendre » visible.
- [x] Nom accessible et info-bulle inchangés : « Monter Station météo connectée », « Descendre Station météo
      connectée » ; « Monter Formation », « Descendre Formation » dans « Rubriques ».
- [x] Première ligne : flèche « Monter » désactivée ; dernière ligne affichée : « Descendre » désactivée.
      Une seule ligne affichée : les deux sont désactivées. Entrée ou rubrique décochée : aucune flèche.
- [x] « Descendre Météo » déplace l'entrée comme aujourd'hui (même appel au cœur).
- [x] À 390 px de large, un nom long passe à la ligne sous lui-même, les flèches restent à droite et la page
      ne défile pas horizontalement (capture dans le rapport).
- [x] Les boutons font au moins 32 × 32 px, comme dans « Mes informations », dont l'aspect ne change pas.

### R2 : libellés plus courts

Quand l'utilisateur lit une ligne de « Contenu », alors elle porte seulement le nom de l'entrée.

Critères d'acceptation :
- [x] La case s'appelle « Station météo connectée », plus « Afficher Station météo connectée » ; cochée ou
      non, elle agit comme aujourd'hui.
- [x] Les cases des puces sont inchangées (texte visible de la puce, nom « Puce 1 de Station météo connectée »).
- [x] « Mise en page » : le champ « Titre de « Formation » » reste, sous la ligne de la rubrique.

### R3 : notes repliées

Quand l'utilisateur ouvre « Contenu », alors les notes sont repliées et leur titre dit s'il y en a.

Critères d'acceptation :
- [x] Sans note : bloc replié, titre « Notes (non imprimées) ».
- [x] Avec `notes: "Envoyé le 12"` : bloc replié, titre « Notes (non imprimées) : Envoyé le 12 ».
- [x] Note de plus de 50 caractères ou sur plusieurs lignes : le titre montre le début coupé selon R4.
- [x] Déplié, le champ s'appelle toujours « Notes (non imprimées) » et écrit `notes` ; écrire ne replie pas
      le bloc. Changer de version le replie.

### R4 : un résumé se reconnaît à sa version et à son texte

Quand l'utilisateur ouvre « Résumé utilisé », alors chaque résumé est nommé par la version qui l'utilise,
puis par le début de son texte.

Critères d'acceptation :
- [x] Exemple : `generale` s'affiche « Version générale : Étudiante en deuxième année de Master… » et
      `backend` « Stage backend : Étudiante en Master Informatique, à l'aise avec… » ; aucun des deux
      identifiants n'apparaît dans la liste.
- [x] Une version utilise un résumé si elle l'a choisi elle-même (son propre `summary`), pas si elle le
      reprend de sa version de départ.
- [x] Plusieurs versions l'utilisent : la première dans l'ordre de « Mes versions », puis le nombre des
      autres : « Version générale + 1 : Étudiante en… ».
- [x] Aucune version ne l'utilise : seulement le début du texte.
- [x] Coupe du texte (le nom de la version n'est pas coupé) : espaces et retours à la ligne réduits à une
      espace ; jusqu'à 50 caractères, texte entier ; au-delà, coupe à la fin du dernier mot qui tient en
      50 caractères, sans ponctuation finale, puis « … ». Un seul mot de plus de 50 caractères est coupé à 50.
- [x] Texte vide ou fait d'espaces : « Stage backend : Résumé vide », ou « Résumé vide » sans version.
- [x] Modifier « Texte du résumé » ou renommer la version met le libellé à jour ; la valeur enregistrée
      reste l'identifiant.
- [x] « Celui de la version de départ » et « Nouveau résumé » sont inchangés. Le résumé tiré de
      `basics.summary` (profil sans version écrite) s'affiche « Version générale : … ».

### R5 : les versions citées par leur nom

Quand un message cite des versions, alors il donne leur nom affiché dans « Mes versions ».

Critères d'acceptation (versions `default` sans nom, et `airbus` nommée « Airbus Défense ») :
- [x] « Mes informations » : « Absente des versions : Version générale, Airbus Défense ».
- [x] Suppression : « Cette entrée est utilisée par les versions : Version générale. La supprimer partout ? »
- [x] « Mise en page », case « Pour toutes les versions » cochée : « Réglé autrement dans : Airbus Défense ».
- [x] Une version sans nom autre que `default` garde son identifiant, comme sur sa carte.
- [x] Pendant une saisie qui rend le profil invalide (langue en double), les noms restent affichés et la
      page ne plante pas.

### R6 : un nom pour la version de l'exemple

Quand l'utilisateur ouvre l'exemple, alors sa seconde version porte un vrai nom.

Critères d'acceptation :
- [x] `example/profile.json` : la version `backend` a `"name": "Stage backend"` ; la carte, la liste des
      versions et l'aperçu affichent « Stage backend ».
- [x] L'identifiant reste `backend` : adresse `#/versions/backend/offre` et fichier
      `CV_Camille_MARTIN_backend.pdf` inchangés.

### R7 : « Version générale » au lieu de « Version principale »

Quand la version `default` n'a pas de nom, alors la page l'appelle « Version générale » : le CV sans offre
précise, par opposition aux versions faites pour une offre.

Critères d'acceptation :
- [x] Nouveau CV et exemple : la carte, la liste des versions, « Partir de la version », « Part de : … » et
      l'aperçu affichent « Version générale » ; « Version principale » n'apparaît plus nulle part.
- [x] Une version `default` qui a un `name` garde ce nom ; elle se renomme comme aujourd'hui.
- [x] L'identifiant reste `default` : adresses, fichier `CV_Camille_MARTIN.pdf` et profil enregistré
      inchangés (le nom affiché n'est pas écrit dans le fichier).

## Contraintes techniques

- `web/`, `example/profile.json` et le nom par défaut dans `wasm/src/lib.rs` (R7) ; cœur, schéma et
  modèles inchangés.
- R7 : le nom est aussi écrit dans `startNew` de `App.svelte` ; les deux doivent rester identiques.
- R1 : sortir de `editor/Editor.svelte` les fragments `icon` et `iconButton` dans un composant de
  `components/`, utilisé par `Editor`, `VersionPanel` et `SettingsPanel` ; pas de copie.
- R3 et R4 : une seule fonction de coupe, dans `lib/`, avec son test.
- R5 : `Editor` reçoit les versions de `App` (`info.versions`, dernier état valide), sans rappeler
  `core.profile(json)`, qui échoue sur un profil invalide.
- Tests à adapter : `Versions`, `Forms`, `Settings`, `Flow`, `VersionList`,
  `Vocabulary` (Vitest) et les noms attendus dans
  `wasm/src/lib.rs`. R4 à R7 vérifiés aussi sur l'exemple dans `RealCore.test.ts`.
- `web-app-forms` (R4, R5), `web-app-versions` (R5), `web-app-settings` et, pour R7, `web-app-flow`,
  `web-app-redesign`, `web-app-version-list` : mettre à jour les critères remplacés.

## Questions ouvertes

- Aucune.
