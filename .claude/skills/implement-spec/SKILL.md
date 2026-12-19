---
name: implement-spec
description: Implémente une spec specs/<nom>.md exigence par exigence, tests d'abord, puis revue par le sous-agent reviewer.
argument-hint: specs/<nom>.md
disable-model-invocation: true
---

# /implement-spec : spec → tests → implémentation → revue

Spec : $ARGUMENTS

Lis `CLAUDE.md` puis la spec. Si la spec n'existe pas, a encore des « Questions ouvertes »
ou est ambiguë sur un point qui change le code : arrête-toi et demande.

## 1. Plan (aucune modification de fichier)

Présente :
- l'ordre des exigences et pourquoi ;
- pour chaque exigence, les fichiers touchés et les tests prévus (nom, entrée, sortie attendue),
  un test au moins par critère d'acceptation ;
- les interprétations que tu fais de la spec.
Puis ARRÊTE-TOI et attends la validation de l'utilisateur.

## 2. Boucle, une exigence à la fois

Pour chaque exigence Rn, dans l'ordre validé :
1. Écris les tests de Rn.
2. Lance-les (`cargo test -p cv-core <module>::`) et montre qu'ils échouent POUR LA BONNE
   RAISON (assertion sur le comportement absent, pas une erreur de compilation sans rapport).
3. Écris le code minimal qui les fait passer.
4. Lance la suite complète + typecheck + lint + format :
   `cargo fmt --check && cargo clippy --workspace --all-targets -- -D warnings && cargo test --workspace`
5. Si tout est vert : coche les critères de Rn dans la spec. Sinon corrige avant de passer à Rn+1.

## 3. Revue

Lance le sous-agent `reviewer` avec : le chemin de la spec et la liste des fichiers modifiés
(`git status --short`). Corrige chaque écart qu'il signale et qui est fondé, relance la suite
complète, et dis lesquels tu écartes et pourquoi.

## 4. Rapport final

- Commandes lancées et leur sortie (résumée : nombre de tests, verts/rouges).
- Statut de R1…Rn : fait / partiel / non fait, avec les tests qui le prouvent.
- Interprétations faites et écarts de revue non corrigés.
- Passe le statut de la spec à « implémentée » si tout est fait. Ne committe pas.

## Règles

- Ne jamais affaiblir ou supprimer un test pour le faire passer sans l'expliquer dans le rapport.
- Ne rien faire de ce qui est hors périmètre, même si c'est simple ; le noter comme suite possible.
- Ambiguïté découverte en cours de route : s'arrêter et demander, ne pas trancher seul.
