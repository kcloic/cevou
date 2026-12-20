# Spec : champs structurés (prénom et nom, niveau de langue)

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Le profil n'a qu'un champ `name`, que le cœur coupe au dernier espace. « Marie de La Fontaine » donne
donc le prénom « Marie de La » et le nom « Fontaine », ce qui fausse les initiales de `monogramme`, le gras
de `moderne` et le nom du PDF. Le formulaire propose désormais deux champs, Prénom et Nom, et le profil
retient la coupure. Le niveau de langue, aujourd'hui en texte libre, devient une liste fondée sur le CECRL,
plus homogène et plus lisible pour un recruteur.

## Hors périmètre

- Refonte visuelle de l'interface : spec suivante.
- Option « Autre » ou texte libre pour le niveau de langue ; conversion automatique des anciens niveaux.
- Autres champs en liste (diplômes, pays…), traduction des niveaux.
- Changement du rendu des modèles : ils affichent prénom, nom et niveau comme aujourd'hui.

## Exigences

### R1 : le profil retient le prénom

Quand `basics` contient `x-givenName` et que `name` commence par cette valeur suivie d'un espace, alors le
prénom est cette valeur et le nom est le reste ; sinon la règle actuelle s'applique (dernier mot = nom).

Critères d'acceptation :
- [x] `name` « Marie de La Fontaine », `x-givenName` « Marie » → prénom « Marie », nom « de La Fontaine » ;
      PDF `CV_Marie_de_La_Fontaine` ; initiales « MD » dans `monogramme`.
- [x] `name` « Jean-Pierre Dupont », `x-givenName` « Jean-Pierre » → « Jean-Pierre » / « Dupont ».
- [x] `x-givenName` « » (vide) → prénom vide, nom = `name` entier (« Sukarno » → nom « Sukarno »).
- [x] `x-givenName` absent, ou `name` ne commence pas par lui (« Paul » pour « Marie Curie ») → règle
      actuelle : « Marie » / « Curie ».
- [x] `x-givenName` égal à `name` entier (nom vide) → erreur `MissingName` (« nom manquant »).
- [x] `x-givenName` figure dans le schéma JSON du profil (`schema/profile.schema.json` régénéré), avec
      une description en français.

### R2 : champs Prénom et Nom dans le formulaire

Quand l'utilisateur ouvre la rubrique Identité, alors il voit Prénom et Nom à la place de « Nom complet »,
et les modifier écrit `name` et `x-givenName` ensemble.

Critères d'acceptation :
- [x] Profil de l'exemple (sans `x-givenName`) : Prénom « Camille », Nom « MARTIN » (coupure donnée par
      le cœur, comme dans l'aperçu).
- [x] Prénom « Marie », Nom « de La Fontaine » → `name` « Marie de La Fontaine », `x-givenName` « Marie ».
- [x] Prénom vide, Nom « Sukarno » → `name` « Sukarno », `x-givenName` « ».
- [x] Nom vide → l'erreur « nom manquant » s'affiche et rien n'est enregistré (règle de l'étape 2).
- [x] La coupure affichée vient du cœur (`cv-wasm`), pas d'une règle recopiée dans le Svelte.

### R3 : niveau de langue en liste

Quand l'utilisateur choisit le niveau d'une langue, alors il choisit dans une liste fixe, et le libellé
choisi est écrit dans `fluency`.

Critères d'acceptation :
- [x] La liste propose, dans cet ordre : « Langue maternelle », « Bilingue », « Courant (C2) »,
      « Courant (C1) », « Intermédiaire (B2) », « Intermédiaire (B1) », « Notions (A2) »,
      « Débutant (A1) ».
- [x] Choisir « Courant (C1) » → `fluency` « Courant (C1) ».
- [x] Un niveau hors liste (« niveau B2 ») : la liste affiche « Choisir un niveau » (aucun choix), et
      `fluency` n'est pas modifié tant que l'utilisateur n'a pas choisi.
- [x] L'exemple utilise « Langue maternelle » et « Intermédiaire (B2) » ; chaque version tient toujours
      sur 1 page dans chaque modèle.

## Contraintes techniques

- Cœur : champ `given_name` de `Basics` (clé JSON `x-givenName`, `Option<String>`), utilisé par
  `split_name` dans `core/src/profile/resolve.rs` ; schéma régénéré (`cargo run -q -p cv-outil -- schema`).
- `cv-wasm` expose la coupure (prénom, nom) d'un profil pour le formulaire.
- Svelte : rubrique Identité (`web/src/lib/fields.ts`, `Editor.svelte`), liste des niveaux dans
  `fields.ts` ; tests Vitest avec le faux cœur, tests cargo pour R1.
- README : `x-givenName` et la liste des niveaux mentionnés dans la description du profil.

## Questions ouvertes

Aucune.
