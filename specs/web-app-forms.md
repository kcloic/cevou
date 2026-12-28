# Spec : application web, étape 2 (formulaires et enregistrement du profil)

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

À l'étape 1, la page montre l'aperçu et exporte le PDF, mais le profil se modifie encore dans un
éditeur de texte : une personne qui ne code pas doit écrire du JSON. Cette étape ajoute des
formulaires pour toutes les rubriques du profil, la création d'un profil vide et l'enregistrement dans
le fichier. Tout reste dans le navigateur : rien n'est envoyé nulle part. Le choix des entrées et des
puces par version, et les réglages, viennent à l'étape 3.

## Hors périmètre

- Éditer les versions (cocher, réordonner, choisir les puces, créer une version) et les réglages
  (`settings`, palettes) : étape 3. Seuls l'ajout d'une entrée à la version affichée (R4) et le
  retrait d'une entrée supprimée (R5) touchent aux versions.
- Éditer le métier visé (`jobs`), les notes de version, plusieurs résumés à la fois : seul le résumé de
  la version affichée a un champ (R3).
- Changer le mécanisme de la photo : il reste celui de l'étape 1.
- Historique « annuler / rétablir » global (l'annulation de chaque champ par le navigateur reste).
- Dictionnaire d'orthographe intégré : seul le correcteur du navigateur sert.
- Écran ATS, IA, publication en ligne, application de bureau.

## Exigences

### R1 : formulaires de toutes les rubriques

Quand un profil est ouvert, alors un formulaire à gauche de l'aperçu permet de modifier chaque
rubrique, une rubrique ouverte à la fois, et l'aperçu suit chaque modification.

Critères d'acceptation :
- [x] Rubriques et champs (libellés en français, chacun relié à son champ) :
      Identité (`name`, `label`, `email`, `phone`, `location.city`, `profiles` : réseau + lien),
      Résumé (R3), Expériences (`name`, `position`, `location`, dates, `highlights`),
      Formations (`institution`, `studyType`, `area`, dates), Projets (`name`, `description`, dates,
      `highlights`), Compétences (`name`, `keywords`), Langues (`language`, `fluency`),
      Certifications (`name`, `issuer`, `date`), Bénévolat (`organization`, `position`, dates,
      `highlights`), Prix (`title`, `awarder`, `date`, `summary`), Publications (`name`, `publisher`,
      `releaseDate`), Centres d'intérêt (`name`, `keywords`).
- [x] Modifier l'intitulé d'un poste dans le formulaire change l'aperçu affiché (test Vitest : le
      faux cœur reçoit le JSON avec la nouvelle valeur).
- [x] Les mots-clés (`keywords`) se saisissent séparés par des virgules : « Java, SQL ,  Git » →
      `["Java", "SQL", "Git"]` ; les morceaux vides sont ignorés.
- [x] Le correcteur du navigateur est actif en français (`spellcheck`, `lang="fr"`) sur les champs de
      texte (intitulés, résumé, puces, descriptions) et désactivé sur e-mail, téléphone, liens et dates.
- [x] Sur un écran de moins de 900 px de large, l'aperçu passe sous le formulaire.

### R2 : saisie des dates

Quand l'utilisateur saisit une date, alors il choisit un mois (facultatif) et une année, et une case
« en cours » pour la fin ; il ne peut pas produire une date refusée par le cœur.

Critères d'acceptation :
- [x] Mois « avril », année « 2025 » → `"2025-04"` ; mois vide, année « 2025 » → `"2025"` ;
      année vide → champ absent, sauf « Fin » : la date reste, seule la case « En cours » la retire.
- [x] L'année n'accepte que 4 chiffres ; « 25 » → la date n'est pas écrite et le champ est signalé
      « Année sur 4 chiffres ».
- [x] « En cours » coché → `endDate` absent (affiché « aujourd'hui ») et la fin est désactivée.
- [x] Une date existante `"2025-04-15"` s'affiche avril 2025 et n'est réécrite que si l'utilisateur
      la modifie.

### R3 : résumé de la version affichée

Quand l'utilisateur modifie le résumé, alors il modifie celui de la version affichée ; un résumé repris
d'une autre version reste intact et la version affichée reçoit le sien.

Critères d'acceptation :
- [x] Exemple, version `backend` (résumé `backend` dans `x-cv.summaries`) : le champ montre ce texte et
      le modifier ne change que ce résumé.
- [x] Une version sans résumé propre ni hérité : le champ crée un résumé pour elle (`basics.summary`
      seulement si le profil n'a encore aucune version écrite).

### R4 : ajouter et réordonner entrées et puces

Quand l'utilisateur ajoute une entrée ou une puce, alors elle apparaît dans le formulaire et dans
l'aperçu de la version affichée ; il peut monter, descendre ou supprimer chaque entrée et chaque puce.

Critères d'acceptation :
- [x] Une nouvelle entrée reçoit un identifiant libre `<rubrique>-<n>` (`work-1`, puis `work-2`…),
      jamais modifié ensuite ; il n'apparaît pas dans le formulaire.
- [x] Ajout d'une expérience en affichant `backend` (qui hérite sa liste `work` de `default`) : elle est
      ajoutée en fin de la liste `work` de `default` ; si la version affichée n'a aucune liste (toutes
      les entrées), rien n'est ajouté aux versions.
- [x] Sous une entrée absente de certaines versions, une ligne « Absente des versions : Stage backend » (noms
      des versions, voir `web-app-content-light`).
- [x] Monter ou descendre une entrée change son ordre dans le profil ; dans une version qui liste ses
      entrées, l'ordre de la version ne change pas.
- [x] Supprimer une puce qu'une version choisit par numéro (`bullets: [1, 3]`) : les numéros de cette
      version sont recalculés pour garder les mêmes puces, et la puce supprimée en est retirée.
- [x] Une entrée sans identifiant dans le fichier en reçoit un au chargement, selon la règle du cœur
      (`work-<position>`), puis le garde quand elle bouge.
- [x] Ces opérations (identifiant, ajout aux versions, renumérotation) sont dans `cv-wasm`, testées par
      `cargo test`.

### R5 : supprimer une entrée

Quand l'utilisateur supprime une entrée, alors elle disparaît du profil et de toutes les versions,
après confirmation si des versions l'utilisent.

Critères d'acceptation :
- [x] Supprimer `stage` dans l'exemple → message « Cette entrée est utilisée par les versions : Version
      générale. La supprimer partout ? » ; « Supprimer » la retire de `work` et de chaque version ; « Annuler »
      ne change rien.
- [x] Une entrée qu'aucune version ne liste est supprimée après confirmation, sans si elle est vide.
- [x] Après suppression, le profil reste valide (`profile(json)` ne renvoie pas d'erreur).

### R6 : nouveau profil

Quand l'utilisateur clique « Nouveau profil », alors la page part d'un profil vide avec une version
`default`.

Critères d'acceptation :
- [x] Le profil vide a `basics` vide, aucune entrée, `x-cv.format` courant et une version `default`
      sans liste ; tant que le nom est vide, l'erreur « nom manquant » s'affiche et rien n'est enregistré.
- [x] Avec des modifications non enregistrées en cours, « Nouveau profil » demande confirmation.

### R7 : enregistrement

Quand le profil modifié est valide, alors il est enregistré : automatiquement dans le fichier ouvert
(Chrome, Edge), ou par un bouton de téléchargement (Firefox, Safari).

Critères d'acceptation :
- [x] Chrome/Edge, fichier ouvert : écrit 1 s après la dernière modification, seulement si le cœur
      accepte le profil ; sinon l'erreur du cœur s'affiche et le fichier n'est pas écrit.
- [x] Profil créé avec « Nouveau profil » (Chrome/Edge) : le premier enregistrement demande où créer le
      fichier (nom proposé `profile.json`), puis enregistre automatiquement.
- [x] Firefox/Safari : bouton « Télécharger le profil » (`profile.json`), indicateur « Modifications
      non téléchargées », et alerte du navigateur en quittant la page tant qu'il y en a.
- [x] Le fichier écrit est le profil normalisé par le cœur (`Profile` resérialisé, indentation de
      2 espaces, retour à la ligne final) : l'exemple relu après écriture donne le même profil
      (même valeur JSON, ordre des clés mis à part).
- [x] Les champs inconnus du cœur (ex. `"basics": { "x-perso": 1 }`) sont conservés à l'écriture.
- [x] L'enregistrement de la page ne déclenche pas le rechargement « le fichier a changé » (R8).

### R8 : modification du fichier à côté

Quand le fichier change sur le disque pendant que la page a des modifications non enregistrées,
alors la page demande lequel garder.

Critères d'acceptation :
- [x] Message « Le fichier a changé sur le disque. » avec « Garder mes modifications » (le fichier est
      réécrit avec la version de la page) et « Recharger le fichier » (les modifications de la page sont
      abandonnées).
- [x] Sans modification en cours, la page recharge le fichier seule, comme à l'étape 1.
- [x] Avec des modifications non enregistrées, « Recharger le profil », « Ouvrir mon profil »,
      « Essayer avec l'exemple » et le dépôt d'un fichier demandent confirmation (« Les modifications non
      enregistrées seront perdues. Continuer ? »).

## Contraintes techniques

- Logique dans `wasm/` (testée par `cargo test`) : profil vide, normalisation, identifiants, ajout à la
  version affichée, suppression partout, renumérotation des puces, versions qui n'affichent pas une
  entrée. Le Svelte affiche les champs, transmet les modifications et appelle ces fonctions.
- Le cœur (`core/`) ne change que si une fonction manque à `Profile` ; le schéma JSON ne change pas.
- Écriture du fichier : File System Access (`createWritable`) dans Chrome/Edge, `showSaveFilePicker`
  pour un nouveau fichier ; téléchargement ailleurs. Aucun serveur, aucun stockage autre que la photo
  de l'étape 1.
- Tests : `cargo test` pour `wasm/`, Vitest pour la page (faux cœur) ; accessibilité : chaque champ a
  un libellé, tout se fait au clavier.
- README : la section « Dans le navigateur » décrit l'édition et l'enregistrement.

## Questions ouvertes

Aucune.
