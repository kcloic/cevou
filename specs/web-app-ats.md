# Spec : écran ATS de la page web

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Le cœur sait mesurer ce qu'un CV couvre d'une offre (`score`), choisir les projets et expériences
adaptés à une offre (`suggest`) et chercher les métiers visés (`metiers`), mais seulement en ligne
de commande. La page web gagne un onglet « Offre » qui fait les trois sur la version affichée, sans
quitter l'aperçu. Les personnes en reconversion, dont les projets ne correspondent pas encore à
l'offre, peuvent aussi s'en servir.

## Hors périmètre

- Lecture du texte de l'offre à partir de son lien : seul France Travail l'autorise depuis une page
  (Indeed, Welcome to the Jungle, HelloWork, LinkedIn la bloquent, même depuis un serveur). Reporté :
  le texte se colle toujours.
- Enregistrement du texte de l'offre dans le profil (fait depuis par `web-app-version-list`, R1).
- Bouton qui ajoute une compétence absente au CV : les absentes sont seulement listées.
- Comparaison de plusieurs offres, réécriture du CV par une IA.
- Refonte visuelle de la page (spec suivante).

## Exigences

### R1 : onglet « Offre » et score

Quand l'utilisateur ouvre l'onglet « Offre » (après « Mise en page ») et colle le texte d'une offre
dans le champ « Texte de l'offre », alors le score de la version affichée s'affiche, et il se met à
jour quand la version affichée, le profil ou le texte changent.

Critères d'acceptation :
- [x] Profil d'exemple, version `default`, texte « Java, Docker et Kubernetes » → « 66 % des
      compétences de l'offre » ; présentes : Docker, Java ; absentes : Kubernetes.
- [x] Présentes et absentes sont rangées par groupe, dans cet ordre et avec ces titres :
      « Compétences et outils », « Savoir-être », « Diplômes et certifications », « Langues » ; un
      groupe sans élément n'est pas affiché.
- [x] Les termes inconnus du référentiel sont listés sous « Termes à vérifier » et les mots-clés des
      métiers visés absents du CV sous « Mots-clés du métier absents du CV », comme la ligne de
      commande.
- [x] Champ vide → pas de score, texte « Collez le texte de l'offre pour voir le score. »
- [x] Texte sans compétence connue (« Boulanger ») → pas de pourcentage, message « Aucune
      compétence connue trouvée dans l'offre. »
- [x] Le texte collé est gardé quand on change d'onglet ; remplacé par `web-app-version-list` (R1) :
      chaque version enregistre sa propre annonce (`offerText`).
- [x] Le calcul est dans `cv-wasm` (testé par `cargo test`) ; la page ne fait qu'afficher.

### R2 : lien de l'offre

Quand l'utilisateur saisit le champ « Lien de l'offre », alors il est enregistré dans la version
affichée et affiché comme un lien cliquable qui s'ouvre dans un nouvel onglet.

Critères d'acceptation :
- [x] « https://exemple.fr/offre/42 » → écrit dans la version (`offer`), jamais imprimé sur le CV
      (test sur le texte du PDF, comme les notes).
- [x] « exemple.fr/offre » ou « javascript:alert(1) » → refusé, message « Lien de l'offre invalide :
      il doit commencer par http:// ou https:// » ; le profil n'est pas modifié.
- [x] Champ vidé → la clé est retirée de la version.
- [x] Le lien n'est pas hérité : une version sans lien n'affiche pas celui de sa base.
- [x] Le contrôle est dans le cœur (validation du profil), donc aussi en ligne de commande.

### R3 : métiers visés

Quand l'utilisateur cherche un métier et l'ajoute, alors son code est écrit dans les métiers visés
de la version affichée, ou du profil si « Pour toutes les versions » est cochée (même règle et même
case que l'onglet « Mise en page »), et le score se met à jour.

Critères d'acceptation :
- [x] Champ « Chercher un métier », « développeur » → la liste propose
      « M1805 Développeur / Développeuse informatique » avec un bouton « Ajouter ».
- [x] Au plus 20 résultats ; au-delà, « … et N autres : précisez la recherche » ; aucun résultat →
      « Aucun métier ne correspond à « … ». »
- [x] Les métiers visés s'affichent avec leur nom et un bouton « Retirer » ; leur origine s'affiche
      comme dans « Mise en page » (« Propre à cette version », « Héritée de … », « Valeur du
      profil ») avec « Reprendre la valeur héritée » pour une liste propre.
- [x] Ajouter un métier déjà présent ne fait rien ; retirer le dernier écrit une liste vide.
- [x] Profil d'exemple, offre « Engins agricoles, Agronomie et Docker » : sans métier 33 %, avec
      A1101 25 % (mêmes valeurs que le cœur).

### R4 : version créée pour l'offre

Quand l'utilisateur clique « Créer une version pour cette offre » et donne un nom (et, s'il le
veut, le lien de l'offre), alors une version qui hérite de la version affichée est créée avec les
projets et expériences choisis selon l'offre et ce lien, et elle devient la version affichée.

Critères d'acceptation :
- [x] Profil d'exemple, version affichée `default`, texte « Stage développeur backend Java Spring
      Boot, API REST, PostgreSQL, Docker, Kubernetes. », nom « Acme » → version `acme`, base
      `default`, premier projet `biblio`, au plus 4 projets ; elle est affichée avec son score.
- [x] Remplacé par `web-app-version-list` (R2) : la boîte ne demande plus que le nom ; l'annonce
      passe dans la nouvelle version, le lien se saisit dans « Détails de l'offre » (R2 ci-dessus).
- [x] Nom et identifiant suivent les règles de l'étape 3a (nom libre, identifiant dérivé, nom sans
      lettre ni chiffre refusé, identifiant déjà pris → suffixe comme à l'étape 3a).
- [x] Bouton désactivé tant que le texte de l'offre est vide.
- [x] Aucun projet ne correspond (« Boulanger, pâtisserie ») → la version est créée quand même avec
      les projets et expériences de la version affichée, sans changement, et le message « Aucun de
      vos projets ne correspond aux compétences de l'offre : ils sont repris tels quels. Le score
      ci-dessous montre ce qui manque. » s'affiche.
- [x] Même comportement en ligne de commande (`cv-outil suggest`), qui affiche ce message ;
      l'erreur `NoMatchingProject` disparaît.

## Contraintes techniques

- Cœur : champ `offer` de `Version` (non hérité, non imprimé), nouvelle variante
  `Error::InvalidOfferLink`, schéma régénéré ; `suggest_version` reçoit la base et signale le cas
  « aucun projet ne correspond » au lieu d'échouer.
- `cv-wasm` : nouveau module pour le score, la recherche de métiers, l'écriture des métiers (même
  règle d'écriture que `settings.rs`) et la création de version ; sorties JSON comme les étapes 3a
  et 3b.
- Svelte : nouveau panneau dans `Editor.svelte`, onglet « Offre » ; le texte de l'offre vit dans
  `App.svelte` (état de la page) pour survivre aux changements d'onglet et de version.

## Questions ouvertes

Aucune.
