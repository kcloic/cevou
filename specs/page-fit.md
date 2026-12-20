# Spec : ajustement automatique à une page

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Les espacements des modèles sont fixes. Un CV un peu trop long passe sur une deuxième page alors qu'il
tiendrait en resserrant légèrement, et un CV court laisse un grand blanc en bas de page (voir `elegant`
sur l'exemple). Un recruteur attend une page pleine et aérée. Le moteur ajuste donc lui-même un
facteur d'espacement unique : il resserre pour tenir sur une page, ou desserre pour remplir la page,
dans des limites fixes, sans toucher à la taille du texte ni aux marges. La refonte des modèles
(`template-redesign.md`) a posé une échelle d'espacement commune dans `templates/lib/` : c'est elle
que le facteur multiplie.

## Hors périmètre

- Changer la taille du texte ou les marges pour faire tenir le CV : seuls les espacements et
  l'interligne bougent.
- Réglage dans le profil pour activer ou désactiver l'ajustement ; option de la CLI : il est toujours
  actif, sans nouveau champ dans le schéma.
- Message indiquant que l'espacement a été ajusté (CLI ou page web) : seules les alertes existantes
  « plus d'une page » restent.
- Équilibrer un CV sur deux pages pleines, ou ajuster chaque colonne séparément.
- Choisir quoi raccourcir dans le contenu (puces, rubriques) : c'est le rôle des versions.

## Exigences

### R1 : un facteur d'espacement pour tous les modèles

Quand le moteur rend un CV avec un facteur d'espacement `s`, alors les espaces verticaux de
l'échelle commune sont multipliés par `s` : avant une rubrique, après son titre, entre deux entrées,
entre deux lignes de compétences ou de langues, entre paragraphes. L'interligne est multiplié par
`s` seulement quand `s` est inférieur à 1. La taille du texte et les marges ne changent pas.

Critères d'acceptation :
- [x] Le facteur est transmis aux modèles dans `/cv.json` et vaut 1 par défaut ; avec `s = 1`, le
      rendu des 6 modèles est identique à celui d'avant cette spec (mêmes positions de texte).
- [x] Dans les 6 modèles, avec `s = 1,5`, l'espace avant le titre d'une rubrique (de ligne de base à
      ligne de base, mesuré comme dans `sections_breathe_more_than_entries`) est plus grand qu'avec
      `s = 1`, et l'écart entre deux lignes d'un même paragraphe (le résumé) est inchangé.
- [x] Dans les 6 modèles, avec `s = 0,7`, l'espace avant une rubrique et l'écart entre deux lignes du
      résumé sont tous deux plus petits qu'avec `s = 1`.
- [x] La taille de chaque morceau de texte et la position du texte le plus à gauche et le plus haut
      sont les mêmes pour `s = 0,7`, `s = 1` et `s = 1,5`.
- [x] Aucun modèle n'écrit d'espacement vertical d'entrée ou de rubrique en dur : tous passent par
      l'échelle commune (le test `templates_do_not_override_spacing` passe toujours).

### R2 : recherche du facteur

Quand le moteur ajuste un CV, alors il cherche le plus grand facteur entre 0,7 et 1,5 pour lequel le
CV tient sur une page, en 6 rendus au plus, à 0,05 près. Si même 0,7 ne suffit pas, il garde 0,7.

Critères d'acceptation :
- [x] La recherche est une fonction séparée, qui reçoit une fonction « nombre de pages pour un facteur
      donné » ; elle est testée avec une fausse fonction qui compte ses appels.
- [x] Une fausse mise en page qui tient sur une page jusqu'à `s = 1,23` → facteur entre 1,18 et 1,23,
      en 6 appels au plus.
- [x] Tient sur une page même à 1,5 → facteur 1,5, en 2 appels au plus.
- [x] Tient sur une page jusqu'à `s = 0,82` seulement → facteur entre 0,77 et 0,82, en 6 appels au plus.
- [x] Ne tient sur une page même pas à 0,7 → facteur 0,7.
- [x] Une erreur de rendu (par exemple modèle inconnu) est renvoyée telle quelle, sans autre essai.

### R3 : la CLI et la page web rendent le CV ajusté

Quand l'utilisateur exporte un PDF (`cv-outil pdf`, bouton « Télécharger le PDF ») ou regarde
l'aperçu de la page web, alors le CV est rendu avec le facteur trouvé.

Critères d'acceptation :
- [x] `render::fit(cv, photo, template)` renvoie le document rendu avec le facteur trouvé ;
      `render::compile` garde le rendu au facteur du `Cv` reçu (1 par défaut), pour les tests de mesure.
- [x] Sur l'exemple, `elegant` ajusté : le texte le plus bas de la page est plus bas qu'au facteur 1
      (le blanc en bas de page diminue), et le CV tient toujours sur une page.
- [x] Un profil de test qui fait 2 pages au facteur 1 mais tient au facteur 0,8 (exemple dont on
      allonge des puces) donne 1 page avec `fit`, dans `simple`.
- [x] Le profil long du test `long_sidebar_continues_on_next_page` donne toujours 2 pages avec `fit`
      dans `creatif` : rien n'est coupé ni perdu.
- [x] La CLI (`pdf`) et le module WASM (`preview`, `exportPdf`) utilisent `fit` ; l'alerte « plus
      d'une page » de la CLI et de la page web reste déclenchée par le nombre de pages du document
      ajusté.
- [x] Le PDF ajusté reste conforme PDF/UA-1 dans les 6 modèles.

## Contraintes techniques

- Fichiers : `core/src/profile/cv.rs` (nouveau champ de `Cv`, sérialisé dans `/cv.json`, absent du
  schéma du profil), `core/src/render/mod.rs` (`fit` et la recherche), `templates/lib/` (`data.typ`,
  `section.typ`, `entry.typ`, `timeline.typ`, `rows.typ`, `skills.typ`), les 6 `main.typ` (interligne
  et espacement des paragraphes), `cli/src/main.rs`, `wasm/src/lib.rs`.
- Changer `Cv` change tous les modèles (CLAUDE.md) : les 6 modèles lisent le facteur par `lib/data.typ`.
- Le schéma JSON du profil ne change pas (`schema/profile.schema.json` identique).
- Rendu sans disque ni réseau, comme aujourd'hui ; aucune dépendance nouvelle.
- Après toute modification d'un `.typ`, lancer `cargo test -p cv-core render::`, puis régénérer le
  WASM (`pnpm --dir web wasm`).

## Questions ouvertes

Aucune.
