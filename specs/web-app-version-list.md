# Spec : page « Mes versions »

> Statut : implémentée
> Créée le : 2026-12-21

## Objectif

Les versions se gèrent aujourd'hui par une liste et un menu « Gérer les versions » dans l'en-tête :
on ne voit ni à quoi ressemble chaque version, ni l'offre qu'elle vise, ni son score, et l'en-tête
est chargé. Une page « Mes versions » montre toutes les versions en cartes (miniature, offre, score)
et regroupe ce qu'on fait sur une version : l'ouvrir, la créer, la renommer, la supprimer, télécharger
son PDF. C'est le fonctionnement des outils de CV courants : un CV de base, puis un CV adapté par
offre. Pour afficher un score par version, chaque version garde désormais le texte de son annonce.

## Hors périmètre

- Changer l'ordre des versions, les trier (par score, par date), les filtrer ou les chercher.
- Dupliquer une version depuis sa carte (« Nouvelle version » + « Partir de la version » le fait).
- Archiver, comparer deux versions, date de modification par version.
- Lire le texte de l'annonce à partir de son lien (toujours collé, voir `web-app-ats`).
- Ligne de commande : `cv-outil suggest` ne remplit pas l'annonce de la version créée.
- `example/profile.json` : aucune annonce ajoutée (test « une page par modèle » inchangé).
- Renommer « version » en « CV adapté » : le mot « version » reste.

## Exigences

### R1 : chaque version garde son annonce

Quand l'utilisateur colle ou modifie l'annonce à l'étape 2, alors le texte est enregistré dans la
version affichée, revient quand on rouvre le fichier, et chaque version a la sienne.

Critères d'acceptation :
- [x] `Version` gagne le champ `offerText` (texte, facultatif, clé absente si vide), décrit dans le
      schéma : « Texte de l'annonce visée par cette version ; non hérité, non imprimé. » ;
      `schema/profile.schema.json` régénéré.
- [x] Non hérité : `airbus` (base `backend`) sans `offerText` n'affiche pas l'annonce de `backend`.
- [x] Non imprimé : le `Cv` résolu et le PDF d'une version sont identiques avec ou sans `offerText`.
- [x] Étape 2 : le champ « Collez l'annonce » montre l'annonce de la version affichée ; taper
      « Stage Java » sur `backend` écrit `"offerText": "Stage Java"` dans `backend` ; le vider retire la
      clé ; passer à `default` montre l'annonce de `default` (vide si elle n'en a pas).
- [x] Rouvrir le fichier enregistré montre la même annonce et le même score qu'avant.
- [x] `Profile::from_json` accepte un profil avec `offerText` ; rien n'est perdu en réécriture.

### R2 : créer une version pour une offre

Quand l'utilisateur crée une version depuis l'annonce collée, alors l'annonce passe à la nouvelle
version, et le formulaire ne demande que le nom.

Critères d'acceptation :
- [x] Le formulaire de création n'a plus que « Nom de la version » (le champ « Lien de l'offre
      (facultatif) » disparaît) ; le lien se saisit dans « Détails de l'offre » de la version créée.
- [x] Annonce « Stage Java Docker » sur `default`, création « Globex » → `globex` a
      `"offerText": "Stage Java Docker"`, `default` n'a plus `offerText` ; `globex` est la version
      affichée, l'étape 2 montre son annonce et son score.
- [x] Erreur de nom inchangée : nom vide → « Donnez un nom à la version (au moins une lettre ou un
      chiffre). » dans le formulaire, rien n'est créé, l'annonce reste sur `default`.
- [x] `suggestVersion` (wasm) ne prend plus de lien ; ses tests cargo sont adaptés.

### R3 : accès à la page

> Remplacé par `web-app-flow` (R1, R4) : lien « Mes versions » dans la navigation de l'en-tête, plus de « Retour à mon CV ».

Quand l'utilisateur clique sur « Mes versions » dans l'en-tête, alors la page s'ouvre à l'adresse
`#/versions`, et l'en-tête est plus simple.

Critères d'acceptation :
- [x] En-tête, dans l'ordre : logo, nom du CV et son état, liste « Version », bouton « Mes versions »,
      menu « Fichier », « Télécharger le PDF ». Le menu « Gérer les versions » n'existe plus.
- [x] La page a pour titre (`h1`) « Mes versions » et une phrase : « Une version par offre : chacune
      montre ce qui compte pour ce poste, à partir de vos informations. »
- [x] Adresse `#/versions` ; « Précédent » du navigateur revient à l'étape quittée ; `#/versions` ouvert
      sans CV chargé mène à l'accueil (`#/`), comme les adresses de l'éditeur.
- [x] Un bouton « Retour à mon CV » ramène à l'étape quittée (étape 1 si la page a été ouverte par
      son adresse).

### R4 : une carte par version

> Complété par `web-app-general-version` : la version générale est dans un bandeau, sans mention d'offre si elle n'en a
> pas ; les autres cartes sont sous « Autres versions », nom en `h3`.

Quand la page s'affiche, alors chaque version a une carte, dans l'ordre du fichier, qui montre son
nom, sa miniature, son offre et son score.

Critères d'acceptation :
- [x] Liste (`role="list"`) de cartes ; « Version générale » en premier, puis l'ordre de
      `x-cv.versions` ; le nom est le titre de la carte (`h2`).
- [x] La version affichée porte la pastille « Affichée ».
- [x] « Part de : Backend » si la version a une base ; rien sinon.
- [x] Offre : « Offre : globex.fr » (nom du site du lien, sans `www.`) si la version a un lien ;
      sinon « Aucun lien d'offre ».
- [x] Avec un lien, la carte a un lien « Ouvrir l'offre » (nom accessible « Ouvrir l'offre de
      Globex ») vers l'adresse enregistrée, ouvert dans un nouvel onglet (`target="_blank"`,
      `rel="noopener noreferrer"`) ; sans lien, il n'existe pas. Seuls les liens `http://` et
      `https://` sont possibles (règle déjà vérifiée par le cœur).
- [x] Score : « 80 % des compétences de l'offre » si la version a une annonce ; « Pas d'annonce »
      sinon ; « Aucune compétence connue dans l'annonce » si le score n'existe pas ; « Score
      indisponible » si le calcul échoue (la carte reste affichée).
- [x] Miniature : page 1 de la version dans son modèle, `alt` « Aperçu de la version Globex ». La
      liste s'affiche d'abord avec un cadre vide de même taille ; les miniatures apparaissent une à
      une ensuite. Une version qui ne se rend pas (ex. nom manquant) garde le cadre vide avec
      « Aperçu indisponible ».
- [x] Un nom long (60 caractères) est coupé sur deux lignes au plus, sans élargir la carte.

### R5 : ouvrir une version

> Remplacé par `web-app-flow` (R4, R5) : « Ouvrir » mène à `#/versions/<id>/offre` ; la pastille devient « Dernière ouverte ».

Quand l'utilisateur ouvre une carte, alors cette version devient la version affichée et il revient à
l'étape quittée.

Critères d'acceptation :
- [x] Bouton « Ouvrir » (nom accessible « Ouvrir Globex ») ; après clic : liste « Version » = Globex,
      étape quittée affichée (ex. `#/mise-en-page`), aperçu de Globex.
- [x] Ouvrir la version déjà affichée revient simplement à l'étape quittée.

### R6 : nouvelle version

> Voir `web-app-general-version` : les deux boutons sont sous « Autres versions ».

Quand l'utilisateur clique sur « Nouvelle version », alors une boîte demande le nom et le point de
départ, et la version créée devient la version affichée.

Critères d'acceptation :
- [x] Boîte « Nouvelle version » : « Nom de la version » (focus), « Partir de la version » (toutes les
      versions, « Version générale » choisie par défaut), boutons « Annuler » et « Créer ».
- [x] « Airbus » parti de `backend` → version `airbus` avec `"base": "backend"` ajoutée en fin de liste,
      affichée ; on reste sur la page, le focus va sur « Ouvrir Airbus ».
- [x] Nom vide → « Donnez un nom à la version (au moins une lettre ou un chiffre). » dans la boîte, rien
      n'est créé ; nom déjà pris → identifiant suffixé (`airbus-2`), comme aujourd'hui.
- [x] Bouton « Créer pour une offre » : affiche « Version générale » à l'étape 2 (champ « Collez
      l'annonce » prêt), où « Créer une version pour cette offre » fait R2.

### R7 : renommer, supprimer, télécharger le PDF

> Voir `web-app-template-gallery` (R4) : « Télécharger le PDF » est un bouton « PDF » de la carte, plus une entrée du menu.

Quand l'utilisateur ouvre le menu d'une carte, alors il peut renommer la version, la supprimer, ou
télécharger son PDF sans l'ouvrir.

Critères d'acceptation :
- [x] Menu « Actions pour Globex » (même comportement clavier et fermeture que « Fichier ») :
      « Renommer… », « Télécharger le PDF », « Supprimer la version… ».
- [x] « Renommer… » : boîte « Renommer » avec le nom actuel ; mêmes règles et messages que le menu
      actuel ; la carte montre le nouveau nom.
- [x] « Supprimer la version… » absent pour `default` et quand il ne reste qu'une version ; sinon
      mêmes règles qu'aujourd'hui (confirmation « Cette version sert de base à : … » si des versions en
      héritent) ; supprimer la version affichée affiche « Version générale ».
- [x] « Télécharger le PDF » sur Globex (non affichée) → fichier nommé par `fileName(json, "globex")`,
      rendu dans le modèle de Globex ; la version affichée ne change pas ; nom manquant → « Écrivez
      votre nom dans « Mes informations » pour télécharger le PDF. »

### R8 : vocabulaire, clavier, téléphone

Quand la page est utilisée au clavier, sur téléphone ou lue par un lecteur d'écran, alors elle reste
utilisable et sans jargon.

Critères d'acceptation :
- [x] Le test de vocabulaire (`Vocabulary.test.ts`) parcourt aussi la page et ses boîtes : ni
      « profil », ni « hérit », ni « valeur », ni « default ».
- [x] Tout se fait au clavier : Tab atteint la version générale, « Nouvelle version », « Créer pour une offre »,
      puis pour chaque carte « Ouvrir … », « Ouvrir l'offre de … » s'il existe, « PDF » et « Actions pour … ».
- [x] Une colonne de cartes à 390 px, trois colonnes à 1280 px, sans défilement horizontal ; captures
      dans le rapport.

## Contraintes techniques

- `core/src/profile/model.rs` (`Version.offer_text`, `#[serde(rename = "offerText")]`), schéma régénéré
  (`cargo run -q -p cv-outil -- schema > schema/profile.schema.json`) ; `resolve` ne le lit pas.
- `wasm/` : l'annonce s'écrit par `setVersionField(json, version, "offerText", texte)` (déjà en place ;
  vide retire la clé) ; `suggestVersion` perd son paramètre de lien et déplace `offerText` ; score par
  `coverageOf(json, id, offerText)` ; tests cargo dans les fichiers concernés.
- `web/` : nouvelle vue `views/Versions.svelte`, route `#/versions` dans `lib/routes.ts` (table et test
  de routes), `editor/VersionMenu.svelte` retiré (ses boîtes réutilisées par la page), `App.svelte`
  (en-tête, état « étape quittée »), `editor/OfferPanel.svelte` (annonce de la version, formulaire de
  création).
- Miniatures : `core.preview(json, id, template, photo)[0]`, une par tâche après le premier affichage,
  pour ne pas bloquer la page.
- Modifie `web-app-ats` (R2 lien à la création, hors périmètre « enregistrement du texte de l'offre ») et
  `web-app-redesign` (R3 et R14, menu « Gérer les versions ») : ces critères seront mis à jour à
  l'implémentation.
- Aucune donnée personnelle réelle dans les tests ; pas de compatibilité avec d'anciens profils à prévoir.

## Questions ouvertes

Aucune.
