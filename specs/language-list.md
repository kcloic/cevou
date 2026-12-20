# Spec : langue choisie dans une liste avec recherche

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

Le nom d'une langue se tape aujourd'hui librement : « anglais », « Anglais », « English » se mélangent
d'un profil ou d'une version à l'autre, et une même langue peut être saisie deux fois. Le champ
« Langue » propose désormais une liste de langues en français où l'on cherche en tapant, harmonise
l'écriture, et le cœur refuse une langue en double.

## Hors périmètre

- Traduction des noms de langues, codes ISO dans le profil, drapeaux.
- Changement du rendu des modèles (ils affichent `language` comme avant).

## Exigences

### R1 : liste avec recherche

Quand l'utilisateur tape dans le champ « Langue », alors les langues de la liste qui contiennent ce
qu'il tape lui sont proposées.

Critères d'acceptation :
- [x] Liste d'environ 80 langues en français, triée, avec majuscule : langues les plus parlées et
      enseignées, langues de France (dont Breton, Occitan, Alsacien, Basque, Corse, Créole
      guadeloupéen, Créole martiniquais, Créole réunionnais), langues des signes (« Langue des signes
      française (LSF) », « Langue des signes américaine (ASL) », « Langue des signes britannique
      (BSL) »), Latin et Grec ancien.
- [x] La liste est un fichier de données, sans doublon (test).
- [x] Le champ est relié à la liste par les suggestions natives du navigateur (`<datalist>`) :
      taper « esp » propose « Espagnol ».

### R2 : écriture harmonisée

Quand l'utilisateur quitte le champ, alors un nom qui correspond à une langue de la liste sans tenir
compte de la casse ni des accents est remplacé par le nom de la liste.

Critères d'acceptation :
- [x] « anglais » → « Anglais » ; « FRANCAIS » → « Français » ; « langue des signes française (lsf) »
      → « Langue des signes française (LSF) ».
- [x] Un nom hors liste reste tel quel (« Créole haïtien du Nord » écrit tel que tapé) et un
      avertissement s'affiche sous le champ : « Langue absente de la liste : vérifiez l'orthographe. »
- [x] La comparaison et la liste sont dans `cv-wasm`, testées par `cargo test`.

### R3 : pas de langue en double

Quand le profil contient deux fois la même langue (sans tenir compte de la casse, des accents ni des
espaces autour), alors il est refusé.

Critères d'acceptation :
- [x] `languages` avec « Anglais » et « anglais » → erreur `DuplicateLanguage`, message « Langue en
      double : anglais (une seule ligne par langue). ».
- [x] « Anglais » et « Allemand » → accepté ; deux lignes sans nom de langue → accepté (ligne en cours
      de saisie).
- [x] Dans la page : saisir une deuxième fois « Anglais » affiche ce message, et l'enregistrement
      automatique attend la correction (règle de l'étape 2).
- [x] La ligne de commande refuse le même profil avec le même message.

## Contraintes techniques

- Cœur : nouvelle variante `Error::DuplicateLanguage`, contrôle dans la validation du profil.
- `cv-wasm` : liste (fichier `include_str!`), fonction qui rend le nom de la liste ou rien.
- Svelte : champ « Langue » de la rubrique Langues (`fields.ts`, `Editor.svelte`).

## Questions ouvertes

Aucune.
