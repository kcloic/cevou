# Spec : référentiel de compétences complet (JobAlign + ESCO)

> Statut : implémentée
> Créée le : 2026-12-20

## Objectif

L'analyse ATS ne connaît aujourd'hui qu'une soixantaine de compétences de développeur : pour une
infirmière, un vendeur ou un formateur, elle ne détecte presque rien. On la nourrit avec les mots-clés de
CV par métier de JobAlign (ROME 4.0, 1 911 métiers, 14 137 mots-clés, Licence Ouverte 2.0) et les
« connaissances » ESCO (environ 3 600 noms d'outils et de domaines, absents de JobAlign à 93 % sur
échantillon). L'utilisateur choisit son ou ses métiers : l'analyse lui dit ce qui manque à son CV pour
ce métier et signale les termes techniques de l'offre que le référentiel ne connaît pas.

On garde la comparaison par mots-clés : c'est la première étape de tous les ATS, elle dit quoi
ajouter, et elle tourne hors ligne dans le binaire et dans le futur front WASM.

## Hors périmètre

- Couche sémantique (embeddings, proximité de sens) : étape « IA locale » de la feuille de route.
- ESCO « aptitudes » (phrases verbales, ne détectent rien) et libellés ou synonymes anglais d'ESCO.
- Offres en anglais.
- Savoir-faire du ROME (phrases) ; listes « Guides JobAlign » sans code ROME (leurs mots-clés sont
  gardés, pas les listes).
- Migration des profils qui ont encore la clé `cvOutil` : personne n'utilise encore l'outil.
- Changement de `suggest` : il profite du nouveau référentiel sans utiliser le métier.
- Mise à jour automatique du référentiel : le script se lance à la main.
- Recherche de métier tolérante aux fautes et suggestions à la frappe (crate `fst`) : suite possible
  pour le front.

## Exigences

### R1 : générer le référentiel

Quand on lance `skills/update.sh`, alors il télécharge JobAlign (data.gouv) et les connaissances ESCO
(API publique ESCO, version figée), et écrit des fichiers TSV compacts versionnés dans `skills/`,
chacun avec une première ligne `# Généré par skills/update.sh depuis <source> (<licence>). Ne pas
éditer : modifier keywords.txt.`, puis une ligne d'en-tête qui nomme les colonnes. Les tables sont
en forme normale de Boyce-Codd : une table par entité ou relation, une valeur par cellule, aucune
colonne dérivable. Clé soulignée par `*` :

| Fichier | Colonnes |
|---|---|
| `jobalign-keywords.tsv` | `keyword*`, `type` |
| `jobalign-variants.tsv` | `keyword*` → keywords, `variant*` |
| `jobalign-jobs.tsv` | `code*`, `name` |
| `jobalign-titles.tsv` | `code*` → jobs, `title*` |
| `jobalign-job-keywords.tsv` | `code*` → jobs, `keyword*` → keywords, `core` (1 ou 0) |
| `esco.tsv` | `label*` |
| `esco-variants.tsv` | `label*` → esco, `variant*` |

Les variantes JobAlign sont ses `variantes` et ses libellés ROME de 4 mots au plus (les phrases plus
longues n'apparaissent pas telles quelles dans une offre). `skills/schema.sql` déclare ces tables,
leurs clés et leurs clés étrangères, et les charge depuis les TSV pour les interroger avec DuckDB
(`duckdb -c ".read skills/schema.sql"`) ; l'outil lui-même ne lit que les TSV.

Critères d'acceptation :
- [x] Chaque TSV a la ligne d'en-tête du tableau ci-dessus ; aucune cellule ne contient `|`.
- [x] Les clés sont uniques et chaque clé étrangère existe dans la table visée (test Rust).
- [x] `skills/schema.sql` charge les 7 tables dans DuckDB sans erreur de clé (vérifié à la main avec
      DuckDB 2.0.1 : nombres de lignes égaux aux TSV, clé étrangère invalide refusée).
- [x] « Gestion de serveurs » (libellé ROME court) détecte « Administration de serveurs » ;
      « Modalités d'abattage d'un animal d'élevage » (libellé long) n'est plus une variante.
- [x] Les fichiers intégrés contiennent au moins 14 000 mots-clés JobAlign, 1 900 métiers,
      11 900 intitulés de poste et 3 000 connaissances ESCO.
- [x] « ABAP » et « santé publique » (connaissances ESCO) sont présents ; « répéter un rôle »
      (aptitude ESCO) est absent.
- [x] `update.sh` est le seul accès réseau du projet (vérifié par recherche dans le code) ; une page
      ESCO en échec arrête le script en erreur au lieu de tronquer les données.
- [x] Wikidata est retiré : `wikidata.txt` et sa partie du script sont supprimés, ses bons synonymes
      (K8s, réusinage, PL/SQL, JUnit, Unified Modeling Language, Cpp…) sont recopiés dans
      `keywords.txt` ; ses rattachements faux (Podman → Docker, Gradle → Maven, OAuth → JWT,
      apprentissage machine → LLM) ne le sont pas.

### R2 : fusionner les sources

Quand le référentiel se charge, alors les concepts de `keywords.txt` (manuel), JobAlign et ESCO qui
ont le même libellé normalisé ne font qu'un concept, avec l'union de leurs variantes ; le libellé
affiché vient de la première source dans l'ordre manuel > JobAlign > ESCO. Trois règles évitent les
faux positifs entre sources : une variante entièrement en majuscules (sigle) n'est reconnue qu'en
majuscules ; une détection entièrement contenue dans une détection plus longue d'un autre concept ne
compte pas (dans l'offre ; dans le CV, seulement pour les sigles et mots de 3 lettres ou moins, pour que
« CI » de « CI/CD » ne compte pas mais qu'« Informatique » de « Licence Informatique » compte) ; une
variante égale au libellé d'un autre concept est retirée.

Critères d'acceptation :
- [x] Une offre « conteneurisation » et une offre « docker compose » (variantes manuelles) donnent
      toutes deux le concept affiché « Docker ».
- [x] « postgres » donne « PostgreSQL ».
- [x] Une ligne ajoutée à `keywords.txt` (« Bidule, machin ») crée un concept « Bidule » reconnu
      par « machin ».
- [x] Le chargement ne compare pas chaque concept à tous les autres (fusion par table de hachage).
- [x] « Déployer avec Docker » ne détecte pas « gestion des appareils mobiles » (sigle ESCO AVEC).
- [x] « pipeline CI/CD » détecte « CI/CD » mais pas « circuits intégrés » (variante ESCO CI).
- [x] « Méthode Scrum » détecte « Scrum » mais pas « méthodes de gestion de projets TIC ».
- [x] `keywords.txt` ne garde que des variantes spécifiques : « sécurité des patients » ne détecte
      pas « Cybersécurité », « serveur en restauration » ne détecte pas « Backend ».

### R3 : mots-clés courts

Quand une variante fait 3 caractères ou moins, alors elle n'est reconnue que si elle est écrite avec
la même casse ; les autres variantes sont insensibles à la casse et, nouveauté, aux accents
(« ecoute active » → « Écoute active »).

Critères d'acceptation :
- [x] « Maîtrise de R et Python » → « R » et « Python » présents.
- [x] « Lettre r de l'alphabet » → « R » absent.
- [x] « le langage Go » → « Go » présent ; « un go de données » → « Go » absent.
- [x] « C# et .NET » → « C# » présent.
- [x] « gestion de securite » (sans accent) détecte un concept « … sécurité … » écrit avec accents.

### R4 : métier dans le profil

Quand le profil contient `"x-cv": {"jobs": ["M1805"]}`, alors ce métier sert à l'analyse ; une version
peut le remplacer par sa propre liste `jobs` (même règle d'héritage que les autres listes).

Critères d'acceptation :
- [x] Une version `backend` avec `"jobs": ["M1805", "M1810"]` résout ces deux métiers ; une version
      sans `jobs` reprend ceux de sa base, puis ceux du profil.
- [x] Un code inconnu fait échouer le chargement : « métier inconnu « Z9999 » : cherchez le code avec
      cv-outil metiers <intitulé> ».
- [x] Sans `jobs`, tout fonctionne comme sans métier (pas de rubrique métier dans `score`).

### R5 : trouver son métier

Quand on lance `cv-outil metiers <texte>`, alors l'outil cherche le texte dans les intitulés de poste
et les noms de métier, sans tenir compte de la casse ni des accents, et affiche une ligne par métier :
code, nom, intitulé qui correspond.

Critères d'acceptation :
- [x] `cv-outil metiers developpeur` affiche une ligne commençant par « M1805 Développeur /
      Développeuse informatique ».
- [x] Au plus 20 lignes, puis « … et N autres : précisez la recherche ».
- [x] Aucun résultat : « aucun métier ne correspond à « xyzzy » », code de sortie 1.

### R6 : score par type et par métier

Quand on lance `score`, alors les compétences de l'offre sont détectées dans tout le référentiel et
affichées en quatre groupes (compétences et outils, savoir-être, diplômes et certifications, langues) ;
les mots-clés « cœur de métier » des métiers choisis comptent double dans le pourcentage ; une rubrique
liste les mots-clés du métier absents du CV.

Critères d'acceptation :
- [x] Le pourcentage vaut somme des poids présents / somme des poids de l'offre (poids 2 si cœur de
      métier d'un métier choisi, sinon 1) ; offre sans compétence reconnue → 0 %.
- [x] Les types JobAlign se rangent ainsi : Compétence métier, Outil ou logiciel, Méthode ou norme,
      Langage ou technologie, ESCO, manuel → compétences et outils ; Savoir-être →
      savoir-être ; Certification ou diplôme → diplômes et certifications ; Langue → langues.
- [x] Avec `jobs: ["M1805"]`, la rubrique « Mots-clés du métier absents du CV » liste d'abord les
      mots-clés cœur de métier, au plus 10.

### R7 : termes à vérifier

Quand l'offre contient un mot que le référentiel ne connaît pas et qui ressemble à un outil ou un
sigle, alors `score` l'affiche dans « Termes à vérifier ».

Critères d'acceptation :
- [x] Ressemble à un outil ou sigle : contient un chiffre, ou est en majuscules sur au moins
      2 lettres (« SAP », « ERP »), ou commence par une majuscule sans être en début de phrase
      (« Odoo »). Un mot avec chiffre est collé au mot qui commence par une majuscule juste avant :
      « certification ISO 27001 » → « ISO 27001 » ; « sous Windows 11 » → « Windows 11 ».
- [x] Un mot déjà couvert par un concept détecté n'y figure pas ; chaque terme apparaît une fois,
      dans l'ordre de l'offre, au plus 15.
- [x] « Nous utilisons Zorblax et Kubernetes. » (Kubernetes connu, Zorblax inconnu) → termes à
      vérifier : « Zorblax ». (« Odoo », d'abord pris comme exemple, est un mot-clé JobAlign.)
- [x] Un nombre seul (« 2 ans ») n'est pas un terme ; il ne compte que collé au mot à majuscule qui le
      précède dans la même phrase, si ce mot ressemble lui-même à un outil (sigle, ou majuscule hors début
      de phrase) : « En 2025 » et « Le 15 mars » ne sont pas des termes. Un début de ligne est un
      début de phrase. Limite acceptée : un outil inconnu qui ouvre une phrase ou une puce
      (« - Zorblax ») n'est pas signalé ; le repérer demanderait un dictionnaire du français.

### R8 : renommages

Quand la spec est faite, alors la clé d'extension s'appelle `x-cv` (format toujours 1) et le dossier
`referentiel/` s'appelle `skills/` avec des noms anglais.

Critères d'acceptation :
- [x] `example/profile.json` utilise `x-cv` et contient `"jobs": ["M1805"]` ; le schéma est
      régénéré ; plus aucune occurrence de `cvOutil` dans `core/`, `cli/`, `README.md`, `CLAUDE.md`.
- [x] `skills/` contient `keywords.txt` (manuel), les TSV générés et `update.sh` ; la règle deny
      de `.claude/settings.json` protège les TSV générés au lieu de
      `referentiel/mots-cles-wikidata.txt`.
- [x] `core/src/ats/taxonomy.rs` devient `catalog.rs` et le type `Taxonomy` devient `SkillCatalog`
      (le module `ats/` garde son nom ; « skills » est déjà la section du profil et `profile::Skill`).
- [x] Le README cite les sources et licences : JobAlign / ROME 4.0 (Licence Ouverte 2.0), ESCO
      (Commission européenne, réutilisation libre, mention de la source et des modifications).

### R9 : performance

Quand on lance `score` en `--release`, alors le chargement du catalogue ne renormalise pas les
clés étrangères (recherche par libellé exact) et la détection indexe les variantes par premier mot
au lieu de comparer le texte à chaque variante.

Critères d'acceptation :
- [x] `score example/profile.json default <offre d'une page>` prend moins de 50 ms (88 ms avant, 43 ms après en médiane ; mesuré à la main).
- [x] Les sorties de `score` et `suggest` sur les offres de test sont identiques avant et après
      l'indexation (à jeu de données égal ; comparé à la main avec `diff`).

## Contraintes techniques

- Code : `core/src/ats/` (catalog, coverage), `core/src/profile/` (model `jobs`, resolve, validate),
  `cli/src/main.rs` (`metiers`, sortie de `score`), `core/src/error.rs` (variante métier inconnu).
- Les fichiers du référentiel sont intégrés par `include_str!` : binaire et futur WASM +3 à 5 Mo.
  Le chargement de la taxonomie lit les TSV une fois par commande.
- `Coverage` change (groupes, poids, métier, termes à vérifier) : adapter ses tests ; les libellés
  affichés deviennent ceux de JobAlign (« Docker » au lieu de « docker »).
- Les tests existants « chaque version tient sur 1 page » ne doivent pas bouger : `jobs` ne s'affiche
  pas dans le CV.
- Les CSV téléchargés sont des données non fiables : le script les traite sans exécuter leur contenu.

## Questions ouvertes

Aucune.
