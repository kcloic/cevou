---
name: spec
description: Rédige une spec specs/<nom>.md pour une fonctionnalité, après exploration du code et interview de l'utilisateur. N'écrit aucun code.
argument-hint: <description de la fonctionnalité>
disable-model-invocation: true
---

# /spec : écrire une spec avant le code

Fonctionnalité demandée : $ARGUMENTS

Tu n'écris ni ne modifies AUCUN fichier de code. Le seul fichier créé est `specs/<nom>.md`.

## 1. Explorer

- Lis `CLAUDE.md` et `specs/_TEMPLATE.md`.
- Lis le code concerné : modules touchés, structures de données, tests existants, appelants.
  Note ce que la fonctionnalité doit atteindre (modèles Typst, exemple, CLI, schéma…).
- Si une spec proche existe dans `specs/`, lis-la pour ne pas la contredire.

## 2. Interviewer

Pose des questions à choix multiples avec l'outil AskUserQuestion, 2 à 4 à la fois, en
plusieurs tours si besoin. Couvre :
- les comportements attendus (cas nominal) ;
- les cas limites (vide, très long, doublons, caractères spéciaux, données anciennes) ;
- les erreurs : quand, et quel message pour un non-codeur ;
- le hors périmètre : ce qu'on ne fait pas maintenant.
Mets ta recommandation en première option, marquée « (Recommandé) ». Ne pose pas de question
dont la réponse est dans le code ou dans CLAUDE.md.

## 3. Écrire la spec

- Crée `specs/<nom-en-kebab-case>.md` à partir de `specs/_TEMPLATE.md`, statut « brouillon ».
- Exigences numérotées R1, R2… au format « Quand … alors … ».
- Chaque critère d'acceptation est une case à cocher testable, avec des valeurs concrètes
  (entrée → sortie attendue, message d'erreur exact ou partie exacte).
- Tout ce qui reste non tranché va dans « Questions ouvertes ».
- Termine en donnant le chemin de la spec et la commande suivante :
  `/implement-spec specs/<nom>.md`, à lancer quand la spec est validée et sans question ouverte.
