# cv-outil

Workspace Rust : `core/` (bibliothèque cv-core) + `cli/` (binaire cv-outil). Pas de front pour l'instant.

`core/src/` : `profile/` (model JSON Resume, dates, cv, resolve, validate, schema), `render/` (API + sandbox
Typst), `ats/` (catalog, coverage, suggest), `error.rs` (enum `Error`, messages en français).

## Commandes (depuis la racine)

- Installer : rien d'autre que Rust ≥ 1.85 (édition 2024) ; cargo télécharge les dépendances.
- Tests complets : `cargo test --workspace` (~2 s après une modif)
- Un seul fichier : les tests sont dans le fichier, filtrer par module :
  `cargo test -p cv-core profile::` (ou `render::`, `ats::`)
- Typecheck : `cargo check --workspace --all-targets`
- Lint : `cargo clippy --workspace --all-targets -- -D warnings`
- Format : `cargo fmt` (vérifier : `cargo fmt --check`)
- Build : `cargo build --release` (~40 s)
- Essayer : `cargo run -q -p cv-outil -- pdf example/profile.json -o /tmp/pdf`

Le hook Stop lance fmt --check, clippy et la suite complète : un tour ne se termine pas sur du rouge.

## Workflow

Toute fonctionnalité ou correction non triviale :
1. `/spec <description>` → `specs/<nom>.md` (à partir de `specs/_TEMPLATE.md`), sans code ;
2. `/implement-spec specs/<nom>.md` → plan validé, puis tests d'abord, exigence par exigence,
   revue par le sous-agent `reviewer`.
Ne rien faire de ce que la spec met hors périmètre.

## Pièges

- Modèles Typst (`templates/<id>/main.typ` + `settings.json`, briques dans `templates/lib/`), polices
  et référentiel sont intégrés au binaire par `include_str!`/`include_bytes!`. Tout fichier de
  `templates/` doit être listé dans `render::FILES` (un test le vérifie). Une erreur dans un `.typ` ne
  se voit ni à `check` ni à `clippy`, seulement au test `render::tests` : le lancer après toute modif.
- Le PDF est exporté en PDF/UA-1 : Typst refuse un modèle dont le premier titre lu n'est pas le nom
  (`heading(level: 1)`) ou dont une image n'a pas de `alt`. L'ordre de lecture d'une grille suit ses
  colonnes, pas l'ordre du code (voir `creatif`, écrit en `dir: rtl`).
- Les identifiants de modèles sont des noms de style en français (`simple`, `creatif`…) : seule
  exception à « noms de fichiers en anglais », car l'utilisateur les écrit dans son profil.
- Les modèles ne lisent que `/cv.json` (struct `Cv` de `core/src/profile/cv.rs`, version déjà
  appliquée). Changer `Cv` = changer tous les modèles.
- `example/profile.json` est la donnée de presque tous les tests, dont « chaque version tient sur
  1 page dans chaque modèle ». Allonger l'exemple peut casser ce test.
- `skills/*.tsv` sont générés par `skills/update.sh` (seul accès réseau du projet) : ne jamais les
  éditer ; corriger ou compléter dans `skills/keywords.txt` (prioritaire sur JobAlign et ESCO).
- Aucun accès réseau ni disque pendant le rendu (`render/`) : garder ce principe.
- Changer un type de `profile/model.rs` change le schéma : régénérer
  `cargo run -q -p cv-outil -- schema > schema/profile.schema.json` (sinon un test échoue).

## Conventions

- Code en anglais : identifiants, commentaires, clés JSON, noms de fichiers. Ce que l'utilisateur
  lit reste en français : messages d'erreur, sorties CLI, titres des rubriques du CV.
- Erreurs : une variante de `cv_core::Error` par cas, message `Display` compréhensible par un
  non-codeur ; les tests comparent la variante, pas le texte. Jamais de panic sur une donnée
  utilisateur. Un profil se charge par `Profile::from_json` (valide tout, versions comprises).
- KISS, vérifiable avec `/ponytail-review` : le changement le plus petit qui résout tout le problème,
  sans abstraction ni option « pour plus tard ». Ne traiter que les cas limites réalistes (donnée
  utilisateur courante, sécurité, perte de données), pas tous les cas imaginables. Un contrôle de
  correction qui tient en une ligne (ex. mois 01-12) n'est pas hors KISS : le code doit être correct.
- Aucun commentaire (code, modèles, scripts, config) : nommer clairement, et mettre le reste
  dans un test, CLAUDE.md ou le README.
- Tests dans le fichier testé (`#[cfg(test)] mod tests`), sur `profile::example()` si possible.
- Données personnelles réelles : jamais dans ce dépôt (l'exemple est fictif).
