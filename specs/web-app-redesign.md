# Spec : refonte de l'interface de la page web (parcours puis apparence)

> Statut : implémentée
> Créée le : 2026-12-21

## Objectif

La page fait tout ce que fait la ligne de commande, mais un non-codeur s'y perd : premier écran
sans explication, 16 onglets sur une rangée qui mélangent le profil (données communes) et la version
(choix pour une candidature), boutons tous identiques, téléphone peu utilisable. Le bouton retour du
navigateur quitte la page, car l'adresse ne change jamais. Le formulaire des entrées est un mur de
champs. La refonte range d'abord le parcours (UX), puis donne à la page une identité tirée de son
sujet (UI) : préparer une candidature, c'est surligner l'annonce. Le score face à l'offre devient
l'annonce elle-même, surlignée ; autour, l'interface reste neutre et la feuille du CV est l'objet le
plus clair de l'écran.

Deuxième passe (R11 à R14, et R1, R2, R3, R5, R7, R8 revus) : le parcours reste confus. Le mot
« profil » vient du code et ne parle pas à l'utilisateur, qui pense « mon CV ». La colonne de gauche
mêle ce qu'on saisit une fois et ce qu'on règle pour une candidature, sans séparation nette.
L'accueil a une barre inutile et cache l'ouverture d'un fichier. La page de l'offre montre le score
en dernier. On suit le parcours réel : trois étapes numérotées, un vocabulaire d'utilisateur, une
page de l'offre qui commence par l'annonce.

## Hors périmètre

- Fonctions nouvelles autres que celles décrites (tout le reste garde son comportement),
  changements des modèles de CV.
- Mode sombre, traduction, animations d'entrée.
- shadcn-svelte comme dépendance, Bits UI, Tailwind : l'apparence et le comportement de
  shadcn-svelte sont reproduits (R6) par éléments HTML natifs (`<dialog>`, `<details>`, `<select>`)
  et CSS maison.
- Mettre le profil ou la version dans l'adresse : une adresse copiée ou rechargée ne rouvre pas un
  profil (il n'est pas stocké par la page).
- Historique pour les boîtes de dialogue, le menu « Fichier » et la bascule « Modifier / Aperçu »
  du téléphone : Échap et les boutons suffisent.
- Glisser-déposer pour réordonner les entrées ; clic dans l'aperçu pour ouvrir la rubrique
  correspondante (suite possible).
- Observation d'un utilisateur : à faire après la refonte pour vérifier les choix (suite possible).

## Exigences

### R1 : page d'accueil centrée sur la feuille

> Remplacé en partie par `web-app-flow` (R2) : ouvrir un fichier mène à « Mes versions », créer un CV à « Mes informations ».
> Et par `web-app-home-hero` : la zone de dépôt devient une ligne de texte, les rassurances suivent les boutons, l'extrait surligné est posé sur la miniature, les étapes n'ont plus d'image, une bande montre les modèles, la phrase « Votre CV est gardé… » disparaît et « Comment ça marche ? » passe dans l'en-tête.

Quand aucun CV n'est affiché, alors la page explique l'outil, montre la feuille d'exemple et
propose ses entrées, sans barre en haut (comme les outils sans serveur : Excalidraw, Squoosh).

Critères d'acceptation :
- [x] Sur l'accueil, l'en-tête ne montre que le logo et « Cévou » (lien vers l'accueil), sans
      aucun bouton ; il reste en tête de l'éditeur, à gauche du nom du CV.
- [x] Un seul bouton principal « Créer mon CV » (nouveau CV) ; « Voir un exemple » est un lien.
- [x] Sous le bouton, une zone de dépôt visible « Déposez votre fichier CV ici, ou choisissez-le »
      (le mot « choisissez-le » ouvre la sélection de fichier, nom accessible « Ouvrir mon CV »).
- [x] Déposer un fichier n'importe où sur la page l'ouvre (comme aujourd'hui, avec la même
      confirmation si des modifications seraient perdues) ; le cadre en pointillés n'apparaît que
      pendant le glisser.
- [x] Trois rassurances courtes : « Gratuit », « Sans compte », « Rien n'est envoyé sur
      Internet » ; puis la phrase « Votre CV est gardé dans un fichier sur votre ordinateur :
      gardez-le pour le rouvrir la prochaine fois. »
- [x] Une miniature de la première page du CV d'exemple (`alt` « Exemple de CV »).
- [x] À 1280 px, la miniature occupe au moins la moitié de la hauteur visible, à côté du titre et des
      entrées.
- [x] Trois étapes, dans cet ordre, chacune avec une phrase et une image : « Vos informations, une
      seule fois » (la feuille), « Une version par candidature » (les 6 modèles rendus sur
      l'exemple, `alt` « Modèle Simple »…), « Le score face à l'offre, puis le PDF » (l'extrait
      surligné, R10). Le temps d'affichage de l'accueil est mesuré dans un navigateur et donné
      dans le rapport ; s'il dépasse 3 s, les modèles sont rendus après le premier affichage.
- [x] Un lien « Comment ça marche ? » ouvre l'aide (R7).
- [x] Atteint par « Précédent » avec un CV ouvert (R8), l'accueil le garde et propose en premier
      « Reprendre « Camille MARTIN » » (ou « Reprendre mon CV » sans nom), en style secondaire, qui
      revient au dernier écran ; les autres entrées gardent la confirmation si des modifications
      seraient perdues.

### R2 : trois étapes numérotées, version dans l'en-tête

> Remplacé par `web-app-flow` (R1, R3, R5) : plus d'étapes numérotées ; « Mes informations » à part, une version ouverte a les onglets Offre, Contenu, Mise en page.

Quand un CV est ouvert, alors trois onglets numérotés en haut de l'éditeur suivent le parcours :
« 1 Mes informations », « 2 Adapter à une offre », « 3 Mise en page ». Le choix de ce qu'on
imprime (version) est dans l'en-tête, à côté du bouton PDF ; le modèle se choisit à l'étape 3.

Critères d'acceptation :
- [x] Les trois onglets (Tabs de shadcn : `role="tablist"`, onglet ouvert `aria-selected`) ;
      « 1 Mes informations » au départ.
- [x] La colonne de gauche n'existe qu'à l'étape 1 : Identité, Liens, Résumé, Expériences,
      Formations, Projets, Compétences, Langues, puis un repli « Autres rubriques » contenant
      Certifications, Bénévolat, Prix, Publications, Centres d'intérêt ; aucun nombre d'entrées.
- [x] « Autres rubriques » est ouvert si l'une de ses rubriques est remplie ou ouverte.
- [x] La rubrique ouverte est signalée (`aria-current="page"`) ; par défaut « Identité ».
- [x] L'étape 2 montre la page de l'offre (R11), puis « Ce que montre cette version » (l'ancien
      « Contenu ») ; l'étape 3 montre l'ancienne « Mise en page ».
- [x] La liste « Version » est dans l'en-tête (téléphone compris) ; le choix du modèle est en tête
      de l'étape 3, dans « Modèle » (une galerie depuis `web-app-template-gallery`).
- [x] Le bouton « Choisir la photo » et le rappel « Photo non choisie » sont dans la rubrique
      « Identité ».
- [x] L'alerte « Le CV fait N pages » s'affiche au-dessus de l'aperçu.

### R3 : en-tête et menu « Fichier »

> En-tête remplacé par `web-app-flow` (R1) : navigation « Mes informations » | « Mes versions », plus de liste « Version ».

Quand un CV est ouvert, alors l'en-tête montre, dans cet ordre : le logo, le nom du CV avec l'état
d'enregistrement en petit dessous, la liste « Version » et le bouton « Mes versions » (R2 ;
R14 remplacé par `web-app-version-list`), un menu « Fichier » et un seul bouton principal « Télécharger le PDF ».

Critères d'acceptation :
- [x] Nom affiché : le nom de la personne, ou « Nouveau CV » s'il est vide.
- [x] État toujours visible : « Tout est enregistré » ; « Enregistrement… » (accès direct, écriture
      en attente) ; « Modifications non enregistrées » (accès direct sans fichier choisi) ;
      « Modifications non téléchargées » (sans accès direct).
- [x] Menu « Fichier » : Ouvrir mon CV, Recharger mon CV (sans accès direct), Enregistrer mon CV ou
      Télécharger mon fichier CV (selon l'accès ; « Enregistrer mon CV » passe en bouton dans l'en-tête tant qu'un CV
      nommé et modifié n'a pas de fichier), Nouveau CV, Voir un exemple, Comment ça
      marche ?. Chaque entrée fait ce que fait le bouton actuel.
- [x] Le menu s'ouvre au clic et au clavier (Entrée, Espace), se ferme par Échap et après un choix.
- [x] Comme le Dropdown Menu de shadcn : à l'ouverture au clavier, le focus va sur le premier choix ;
      flèches haut / bas passent d'un choix à l'autre (en boucle) ; Échap rend le focus à
      « Fichier ».

### R4 : vraies boîtes de dialogue

Quand une action demande confirmation, alors une boîte de dialogue native (`<dialog>`, modale)
s'ouvre au lieu d'un bandeau.

Critères d'acceptation :
- [x] Concerne : « Modifications non enregistrées » (perte), « Fichier modifié » (changé sur le
      disque), suppression d'une version qui a des héritières.
- [x] Mêmes textes et mêmes boutons qu'aujourd'hui ; le focus va sur le bouton le moins risqué
      (Annuler, ou « Garder mes modifications ») ; Échap équivaut à Annuler.
- [x] Le reste de la page est inactif tant que la boîte est ouverte.

### R5 : téléphone

Quand la page est plus étroite que 900 px, alors on voit soit l'édition, soit l'aperçu.

Critères d'acceptation :
- [x] Deux boutons fixés en bas, « Modifier » et « Aperçu » (`aria-pressed`), basculent entre les
      deux ; « Modifier » au départ.
- [x] Les trois onglets (R2) restent en haut de l'édition ; à l'étape 1, la colonne devient un menu
      « Rubrique » (`<select>`, `<optgroup>` « Mes informations » et « Autres rubriques »).
- [x] Vérifié dans un navigateur à 390 px et à 1280 px de large (captures dans le rapport).

### R6 : apparence shadcn, l'annonce surlignée comme signature

> Couleurs remplacées le 2026-12-24 ; les formes de shadcn-svelte restent. Olive `#253122` (texte, boutons),
> pêche `#f15a30` (onglet actif) et gris viennent de la combinaison 303 de Sanzo Wada, avec des teintes
> calculées ; le vert d'eau (`--tint` `#84cdc7`, décor seulement) est ajouté. Compétence présente : fond
> `#dff3f1` et trait plein ; absente : fond `#f9b5a2` et pointillés, pour ne pas dépendre de la couleur.
> Bord des champs et onglet actif à 3:1 au moins. État d'enregistrement : texte seul, sans pastille.

Quand la page s'affiche, alors elle a l'apparence de shadcn-svelte (thème « neutral ») : interface
neutre, bordures fines, petit arrondi ; la feuille du CV est l'objet le plus clair de l'écran, et le
seul accent de couleur est le surligneur.

Critères d'acceptation :
- [x] Variables dans un seul fichier (`web/src/app.css`), aux valeurs du thème « neutral » de
      shadcn-svelte (fond, texte, primaire, secondaire, muted, bordure, champ, destructive, barre
      latérale, arrondi `0.625rem`), relevées dans le projet de référence ; une valeur n'est changée
      que si un contraste l'exige (liste dans le rapport) ; plus le surligneur « présent » `#fde74c`
      et « manquant » `#ffb3a1` ; les composants n'utilisent aucune couleur en dur.
- [x] Le jaune et le rose-orangé ne servent qu'aux surlignages (R10) et au score.
- [x] Police Inter (déjà dans `assets/fonts/`), aucune ressource chargée depuis Internet (test : pas
      d'URL `http` dans les CSS) ; Source Serif 4 n'est plus chargée par la page.
- [x] Boutons, champs, listes, badges, repli (Accordion), barre latérale (Sidebar), menu (Dropdown
      Menu), bascule (Toggle Group) et boîte de dialogue (Dialog) reproduisent les composants
      shadcn-svelte du même nom : mêmes hauteurs, marges, arrondis, ombres et états (survol,
      désactivé, ouvert), comparés côte à côte avec le projet de référence dans un navigateur ;
      CSS maison sur éléments natifs, sans Tailwind ni Bits UI.
- [x] Différence voulue avec shadcn : contour de focus plein de 2 px (contraste d'au moins 3:1
      avec le fond), au lieu de leur anneau demi-transparent.
- [x] Un seul style de bouton principal (« Télécharger le PDF », « Créer mon CV », « Créer »),
      les autres boutons en style secondaire.
- [x] Onglets (Tabs) et zone de dépôt reproduisent aussi shadcn-svelte (Tabs ; zone en pointillés
      des exemples « file upload »), comparés au projet de référence.
- [x] Chaque couple texte / fond utilisé a un contraste d'au moins 4,5:1, texte sur surligneurs
      compris (test qui lit `app.css`).

### R7 : aide « Comment ça marche ? »

Quand l'utilisateur ouvre l'aide (accueil ou menu « Fichier »), alors une vue d'aide remplace la
page, et « Retour » ramène à l'écran précédent sans rien perdre.

Critères d'acceptation :
- [x] Rubriques, dans cet ordre : « Vos informations », « Les versions », « Le score face à une offre »,
      « Enregistrer votre travail », « La photo », « Vos données ».
- [x] Texte en français simple, sans terme technique (ni ATS, ni WASM) ; « JSON » n'apparaît que dans
      « Votre fichier CV », qui explique le format du fichier et ce qu'on peut ouvrir.
- [x] « Retour » depuis un CV ouvert garde le CV, la version affichée, la rubrique ouverte
      et le texte de l'offre.
- [x] « Retour » fait comme « Précédent » (R8) ; ouverte directement par `#/aide`, sans étape
      avant, il mène à `#/`.

### R8 : une adresse par écran, le retour du navigateur y revient

> Adresses `#/offre` et `#/mise-en-page` remplacées par `#/versions/<id>/<onglet>` (`web-app-flow`, R5).

Quand on change d'écran, alors l'adresse change, et « Précédent » / « Suivant » du navigateur
reviennent aux écrans visités au lieu de quitter la page.

Critères d'acceptation :
- [x] Adresses : `#/` accueil, `#/aide`, `#/informations/<rubrique>` (étape 1), `#/offre`
      (étape 2) et `#/mise-en-page` (étape 3), avec les rubriques `identite`, `liens`, `resume`,
      `experiences`, `formations`, `projets`, `competences`, `langues`, `certifications`,
      `benevolat`, `prix`, `publications`, `interets`.
- [x] Ouvrir un CV (fichier, exemple, nouveau) mène à `#/informations/identite` ; changer d'étape ou
      de rubrique ajoute une étape d'historique ; « Comment ça marche ? » mène à `#/aide`.
- [x] Exemple : accueil → « Voir un exemple » → Expériences → « 2 Adapter à une offre » ; trois
      « Précédent » affichent Expériences, puis Identité, puis l'accueil (R1) ; « Suivant » refait
      le chemin.
- [x] Une adresse d'éditeur sans CV ouvert, ou une adresse inconnue (`#/xyz`,
      `#/informations/inconnu`, l'ancienne `#/profil/identite`), affiche l'accueil et remplace
      l'adresse par `#/`, sans ajouter d'étape.
- [x] Le texte de l'offre, la version et la rubrique ouverte restent tels quels après
      « Précédent » puis « Suivant ».
- [x] Fermer l'onglet ou quitter la page avec des modifications non enregistrées ou non
      téléchargées déclenche l'avertissement du navigateur ; sans modification, aucun.

### R9 : entrées repliées, une seule ouverte

Quand une rubrique a plusieurs entrées (expériences, formations, projets…), alors chacune se lit
en une ligne et une seule s'ouvre pour être modifiée.

Critères d'acceptation :
- [x] Une entrée repliée montre son titre et ses dates (ex. « Stagiaire développeuse - outil
      interne de suivi de tickets, 04/2025 – 06/2025 ») ; une entrée sans titre montre
      « Entrée sans titre ».
- [x] Ouvrir une entrée replie l'autre ; à l'ouverture de la rubrique, aucune n'est ouverte, sauf
      une entrée qu'on vient d'ajouter.
- [x] Monter, descendre, supprimer (entrée et puce) sont des boutons à icône avec un nom lisible
      par lecteur d'écran (« Monter l'entrée 2 », « Supprimer la puce 1 »), d'au moins 32 × 32 px ;
      les boutons sans effet (monter la première) restent désactivés comme aujourd'hui.
- [x] La confirmation de suppression d'une entrée utilisée par des versions est inchangée.

### R10 : l'annonce surlignée

Quand une offre est collée dans « Offre », alors le score se lit sur l'annonce : chaque compétence
reconnue est surlignée, d'une couleur si le CV la montre, d'une autre s'il l'oublie.

Critères d'acceptation :
- [x] Sous le texte de l'offre, une lecture de l'annonce où, pour l'offre « Java, Docker et
      Kubernetes » sur la version `default` de l'exemple, « Java » et « Docker » sont surlignés
      « présent » et « Kubernetes » « manquant ».
- [x] Chaque surlignage a un nom lisible par lecteur d'écran (« Java : dans votre CV »,
      « Kubernetes : absent de votre CV ») ; la légende des deux couleurs est affichée.
- [x] Le pourcentage et les listes actuelles (présentes, manquantes, à vérifier) restent (ordre :
      R11).
- [x] Une offre sans compétence reconnue n'affiche pas de lecture surlignée (message actuel
      inchangé).
- [x] La miniature de l'accueil (R1) montre deux ou trois compétences surlignées de la même façon.

### R11 : page de l'offre, l'annonce d'abord

Quand on ouvre « 2 Adapter à une offre », alors la page suit la lecture : coller l'annonce, voir
le score sur l'annonce, agir sur ce qui manque, puis créer la version.

Critères d'acceptation :
- [x] Ordre : la zone « Collez l'annonce » (au moins 8 lignes) ; le pourcentage et l'annonce
      surlignée (R10) ; les compétences absentes (R12) ; les compétences présentes et « À vérifier
      vous-même » ; le bouton « Créer une version pour cette offre ».
- [x] « Lien de l'offre » et « Métiers visés » sont dans un repli « Détails de l'offre », fermé au
      départ, ouvert si l'un des deux est rempli.
- [x] Sans annonce collée, seule la zone est affichée, avec la phrase « Collez le texte de l'offre
      pour voir ce que votre CV montre et ce qu'il oublie. »
- [x] Sous la page de l'offre, séparée par un titre « Ce que montre cette version », la partie
      « Contenu » actuelle, inchangée.

### R12 : « Je l'ai » sur une compétence absente

Quand une compétence demandée est absente du CV et que l'utilisateur l'a vraiment, alors il
l'ajoute depuis la page de l'offre sans aller la taper ailleurs.

Critères d'acceptation :
- [x] Chaque compétence absente a un bouton « Je l'ai » (nom accessible « J'ai Kubernetes ») ;
      au-dessus de la liste : « Ajoutez seulement ce que vous savez vraiment faire. »
- [x] Le bouton ouvre une boîte (R4) « Ajouter « Kubernetes » à vos compétences » avec la liste des
      groupes de compétences du CV (par défaut le premier groupe montré par la version affichée)
      et « Ajouter » / « Annuler » ; sans groupe, un groupe « Compétences » est créé.
- [x] Exemple : offre « Java, Docker et Kubernetes », version `default` de l'exemple, « Je l'ai »
      sur Kubernetes, groupe « Outils & environnements » : Kubernetes est dans ce groupe de
      « Mes informations > Compétences », passe en « présent » (jaune) et le pourcentage monte à
      100 %.
- [x] Une compétence déjà dans le CV d'une autre façon (même compétence reconnue) n'est pas ajoutée
      deux fois : le bouton n'apparaît que pour les absentes.
- [x] L'ajout passe par une fonction de `wasm/` testée par `cargo test` ; la page ne modifie pas
      le JSON elle-même.

### R13 : vocabulaire d'utilisateur

Quand un texte est affiché, alors il parle de « CV » et de « vos informations », jamais du
fonctionnement interne.

Critères d'acceptation :
- [x] Remplacements (avant → après) :

      | Avant | Après |
      |---|---|
      | Mon profil (colonne, groupe du menu « Rubrique ») | Mes informations |
      | Ouvrir mon profil / Recharger le profil | Ouvrir mon CV / Recharger mon CV |
      | Enregistrer le profil / Télécharger le profil | Enregistrer mon CV / Télécharger mon fichier CV |
      | Nouveau profil (menu, nom par défaut) | Nouveau CV |
      | Reprendre le profil | Reprendre mon CV |
      | Propre à cette version | Choisi pour cette version |
      | Valeur du profil | Comme pour toutes les versions |
      | Héritée de X | Comme dans la version « X » |
      | Valeur du modèle | Réglage du modèle |
      | Reprendre la valeur héritée | Annuler ce choix |
      | Termes à vérifier | À vérifier vous-même |
      | Mots-clés du métier absents du CV | Souvent demandés pour ce métier, absents de votre CV |
      | « Début : mois » + « — » (mois vide) | groupe « Début » : liste « Mois (facultatif) » dont le choix vide s'affiche « Mois », champ « Année » |
      | « — » (liste vide du score) | aucune |
      | `default` (version sans nom, en-tête et listes) | Version générale |
      | Comment ça se passe / aide « Votre profil » | idem avec « vos informations », « votre CV » |

- [x] Un test parcourt l'accueil, les trois étapes, toutes les rubriques, le menu, l'aide et une
      offre collée sur l'exemple : aucun texte visible ni nom accessible ne contient « profil »,
      « hérit », « valeur » ni « default », ni un « — » seul.

### R14 : gérer les versions depuis la liste « Version »

Remplacé par `web-app-version-list` : créer, renommer et supprimer se font sur la page « Mes
versions » ; le menu « Gérer les versions » n'existe plus.

Quand on veut créer, renommer ou supprimer une version, alors on le fait là où on choisit la
version, dans l'en-tête.

Critères d'acceptation :
- [x] Collé à la liste « Version », un bouton de menu « Gérer les versions » (Dropdown Menu, même
      comportement clavier que « Fichier », R3) : « Nouvelle version… », « Renommer… »,
      « Supprimer la version… » (absent pour la seule version).
- [x] Chaque entrée fait ce que font les boutons actuels de « Contenu », boîtes de dialogue
      comprises (R4) ; ces boutons disparaissent de l'étape 2.
- [x] La nouvelle version devient la version affichée ; l'adresse ne change pas.

## Contraintes techniques

- `web/` change ; R12 ajoute à `wasm/` l'ajout d'une compétence à un groupe ; R10 ajoute une fonction à `wasm/` et, si besoin, au cœur (`core/src/ats/`) :
  l'annonce découpée en segments `{ text, mark }` (`mark` : `present`, `missing` ou absent), avec
  la même reconnaissance que le score, testée par `cargo test` sur `profile::example()`. La page ne
  fait qu'afficher les segments reçus.
- Navigation (R8) : `location.hash`, `history.pushState` / `replaceState` et l'événement
  `popstate` ; aucune dépendance de routeur. Le passage d'un nom de rubrique (`experiences`) à la
  clé du code (`work`) est une table unique (déjà là, adresses renommées) dans `web/src/lib/`, testée.
- Référence shadcn-svelte : projet jetable hors du dépôt (dossier temporaire), jamais copié dans
  cv-outil ; on y lit les classes des composants et on compare les rendus.
- `web/src` rangé par rôle : `editor/` (éditeur et panneaux), `components/` (éléments réutilisables :
  Dialog, DateField, KeywordsField), `views/` (Home, Help), `lib/` (accès au cœur, fichiers, dates,
  adresses), `tests/` (tests de la page), `wasm/` (généré) ; `App.svelte`, `app.css`, `main.ts` à la
  racine.
- Les noms accessibles existants sont gardés autant que possible (les tests les utilisent) ; les
  tests touchés par un renommage sont mis à jour et listés dans le rapport.
- Accessibilité : contrastes AA, focus visible, tout au clavier ; pas de recul par rapport à
  aujourd'hui.

## Questions ouvertes

Aucune.
