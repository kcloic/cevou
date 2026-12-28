# Spec : ajouter des qualités en un clic

> Statut : implémentée
> Créée le : 2026-12-28

## Objectif

Les qualités (« soft skills ») vont dans « Compétences », mais rien ne le dit et il faut tout taper.
Un bouton « Ajouter des qualités » propose les plus courantes, permet de chercher dans les savoir-être
de France Travail (déjà inclus dans l'outil) et d'ajouter les siennes. Elles sont rangées dans une
catégorie « Savoir-être », qui reste une catégorie de compétences ordinaire.

## Hors périmètre

- Une rubrique séparée dans le CV, un changement des modèles, du format du profil ou du schéma.
- Des qualités différentes selon le métier visé ou selon la version du CV.
- Un nombre maximum ou un avertissement selon le nombre de qualités.
- Des suggestions pour les autres compétences (langages, outils…).
- Une commande dans `cv-outil`.
- Modifier `skills/*.tsv` ou l'analyse d'une offre.

## Exigences

### R1 : la liste des qualités

Quand la page demande des qualités, alors le cœur les prend dans les mots-clés « Savoir-être » du
référentiel, sans les intrus.

Critères d'acceptation :
- [x] Sur les 164 savoir-être, ces 17 sont exclus et 147 restent : DCG, DEC, DSCG, Ordre des
      Experts-Comptables, Agency management, Brand storytelling, Budget management, Creative direction,
      Crisis communication, Cross-functional collaboration, Engagement C-level, Executive presentation,
      Project management, Stakeholder management, Strategic thinking, Team leadership, Vendor management.
- [x] Sans recherche, la liste contient ces 12 qualités, dans cet ordre : Travail en équipe, Autonomie,
      Rigueur, Sens de l'organisation, Capacité d'adaptation, Esprit d'initiative, Écoute active, Sens du
      service, Résolution de problèmes, Gestion du stress, Ponctualité, Créativité.
- [x] Un test vérifie que les 12 qualités et les 17 exclusions existent toutes dans le référentiel : une
      mise à jour de `skills/*.tsv` qui en renomme une se voit.

### R2 : ouvrir le panneau

Quand l'utilisateur ouvre « Compétences » et clique sur « Ajouter des qualités », alors un panneau s'ouvre
sur place, sous la liste des catégories.

Critères d'acceptation :
- [x] Le bouton « Ajouter des qualités » est à côté de « Ajouter une entrée », dans « Compétences »
      seulement. Il indique s'il est ouvert (`aria-expanded`) ; un second clic referme le panneau.
- [x] Le panneau montre les 12 qualités de R1, un champ « Chercher ou écrire une qualité » et le conseil
      « 3 à 5 suffisent, à illustrer dans vos expériences. »
- [x] Ouvrir ou fermer le panneau ne modifie pas le profil. Changer de rubrique le referme.

### R3 : ajouter une qualité

Quand l'utilisateur clique sur une qualité qui n'est pas dans le CV, alors elle est ajoutée et le panneau
reste ouvert.

Critères d'acceptation :
- [x] Profil sans compétence, clic sur « Rigueur » → `skills` vaut
      `[{ "name": "Savoir-être", "keywords": ["Rigueur"] }]`.
- [x] Profil d'exemple, clic sur « Rigueur » puis « Autonomie » → une seule catégorie « Savoir-être » est
      ajoutée après les autres, avec `["Rigueur", "Autonomie"]` ; les autres ne changent pas.
- [x] Si une catégorie s'appelle « Savoir-être », « Qualités » ou « Soft skills », sans tenir compte des
      majuscules, des accents ni des espaces autour (« qualites » convient), la qualité va à la fin de
      celle-ci et aucune catégorie n'est créée. S'il y en a plusieurs, la première est utilisée.
- [x] La qualité apparaît dans l'aperçu, et la page signale une modification à enregistrer.

### R4 : retirer une qualité

Quand l'utilisateur clique sur une qualité déjà dans le CV, alors elle est retirée.

Critères d'acceptation :
- [x] Une qualité présente dans n'importe quelle catégorie est marquée comme choisie
      (`aria-pressed="true"`), sans tenir compte des majuscules ni des accents : « rigueur » tapé à la
      main dans « Divers » marque « Rigueur ».
- [x] Un clic dessus la retire de toutes les catégories où elle se trouve, sans toucher aux autres mots.
- [x] Si la catégorie de R3 devient vide à la suite de ce clic, elle est supprimée. Toute autre catégorie
      devenue vide est gardée.
- [x] Ajouter puis retirer « Rigueur » sur le profil d'exemple redonne les mêmes compétences qu'au départ.

### R5 : chercher

Quand l'utilisateur écrit dans le champ, alors les qualités qui contiennent ce texte remplacent les 12
courantes.

Critères d'acceptation :
- [x] « stress » donne 18 qualités ; « Gestion du stress » et « Résistance au stress » en font partie.
- [x] « equipe » et « Équipe » donnent les mêmes 8 qualités.
- [x] Les qualités qui commencent par le texte cherché passent en premier, puis l'ordre est celui du
      référentiel. Au plus 20 sont montrées ; au-delà : « … et N autres : précisez la recherche ».
- [x] « DCG » et « vendor » ne donnent aucune qualité.
- [x] Champ vidé, ou rempli d'espaces → les 12 qualités courantes reviennent.

### R6 : ajouter la sienne

Quand le texte écrit n'est pas exactement une qualité de la liste, alors un bouton « Ajouter « … » »
l'ajoute telle quelle.

Critères d'acceptation :
- [x] « sens de l'humour » → bouton « Ajouter « Sens de l'humour » » ; après le clic, « Sens de l'humour »
      est dans la catégorie de R3 et le champ est vidé. La touche Entrée fait la même chose.
- [x] La majuscule au début suit la règle des autres champs (`capitalized`).
- [x] « rigueur » → pas de bouton « Ajouter », seulement la qualité « Rigueur ». Entrée l'ajoute si elle
      n'est pas dans le CV et ne la retire jamais.
- [x] « Curiosité, Humour » → deux qualités, comme dans le champ des compétences ; « rigueur, autonomie »
      a aussi son bouton « Ajouter ». Une qualité déjà dans le
      CV n'est pas ajoutée une seconde fois.
- [x] Champ vide, ou seulement des espaces et des virgules → pas de bouton, et Entrée ne fait rien.

## Contraintes techniques

- `core/src/ats/catalog.rs` : la recherche, à côté de `search_jobs`, avec la même normalisation et la même
  limite de 20. Les 12 qualités et les 17 exclusions sont deux constantes ; les `.tsv` ne changent pas.
- `wasm/` : une fonction de recherche et une pour ajouter ou retirer, testées par `cargo test`. Le Svelte
  affiche et transmet.
- `web/src/lib/core.ts`, puis un composant à part pour le panneau, appelé par `Editor.svelte`. Le nouvel
  appel au cœur est testé dans `RealCore.test.ts`.
- Champ de recherche : `value` + `oninput`, jamais `bind:value` + `oninput` (voir CLAUDE.md). Essai avec de
  vraies touches dans Chrome, format téléphone compris.
- Régénérer le WASM. Mettre à jour le README si la page y est décrite rubrique par rubrique.

## Questions ouvertes

Aucune.
