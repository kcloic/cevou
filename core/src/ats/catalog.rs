use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

use super::Group;

const KEYWORDS: &str = include_str!("../../../skills/keywords.txt");
const JOBALIGN_KEYWORDS: &str = include_str!("../../../skills/jobalign-keywords.tsv");
const JOBALIGN_VARIANTS: &str = include_str!("../../../skills/jobalign-variants.tsv");
const JOBALIGN_JOBS: &str = include_str!("../../../skills/jobalign-jobs.tsv");
const JOBALIGN_JOB_KEYWORDS: &str = include_str!("../../../skills/jobalign-job-keywords.tsv");
const JOBALIGN_TITLES: &str = include_str!("../../../skills/jobalign-titles.tsv");
const ESCO: &str = include_str!("../../../skills/esco.tsv");
const ESCO_VARIANTS: &str = include_str!("../../../skills/esco-variants.tsv");

const MAX_WEIGHT: usize = 3;

const SHORT: usize = 3;

pub const MAX_TERMS_TO_CHECK: usize = 15;

#[derive(PartialEq, Eq, PartialOrd, Ord)]
struct Variant {
    words: Vec<String>,
    exact_case: bool,
}

pub(super) struct Concept {
    pub(super) label: String,
    pub(super) group: Group,
    pub(super) jobs: Vec<(String, bool)>,
    variants: Vec<Variant>,
}

fn group_of(jobalign_type: &str) -> Group {
    match jobalign_type {
        "Savoir-être" => Group::SoftSkills,
        "Certification ou diplôme" => Group::Diplomas,
        "Langue" => Group::Languages,
        _ => Group::Skills,
    }
}

pub struct SkillCatalog(
    pub(super) Vec<Concept>,
    HashMap<String, Vec<(usize, usize)>>,
);

fn fold(c: char) -> &'static str {
    match c {
        'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' => "a",
        'ç' => "c",
        'è' | 'é' | 'ê' | 'ë' => "e",
        'ì' | 'í' | 'î' | 'ï' => "i",
        'ñ' => "n",
        'ò' | 'ó' | 'ô' | 'õ' | 'ö' => "o",
        'ù' | 'ú' | 'û' | 'ü' => "u",
        'ý' | 'ÿ' => "y",
        'œ' => "oe",
        'æ' => "ae",
        _ => "",
    }
}

fn words(s: &str, keep_case: bool) -> Vec<String> {
    let mut out = String::new();
    for c in s.chars() {
        let lower = c.to_lowercase().next().unwrap_or(c);
        let folded = fold(lower);
        if !folded.is_empty() {
            if keep_case && c != lower {
                out.push_str(&folded.to_uppercase());
            } else {
                out.push_str(folded);
            }
        } else if c.is_alphanumeric() || c == '+' || c == '#' {
            out.push(if keep_case { c } else { lower });
        } else {
            out.push(' ');
        }
    }
    out.split_whitespace().map(String::from).collect()
}

pub(super) fn word_spans(s: &str) -> Vec<std::ops::Range<usize>> {
    let is_word = |c: char| c.is_alphanumeric() || c == '+' || c == '#';
    let mut spans = Vec::new();
    let mut start = None;
    for (i, c) in s.char_indices().chain([(s.len(), ' ')]) {
        match (is_word(c), start) {
            (true, None) => start = Some(i),
            (false, Some(from)) => {
                spans.push(from..i);
                start = None;
            }
            _ => {}
        }
    }
    spans
}

fn normalize(s: &str) -> String {
    words(s, false).join(" ")
}

fn is_acronym(s: &str) -> bool {
    let letters: Vec<char> = s.chars().filter(|c| c.is_alphabetic()).collect();
    letters.len() >= 2 && letters.iter().all(|c| c.is_uppercase())
}

fn variant(s: &str) -> Variant {
    let exact_case = s.trim().chars().count() <= SHORT || is_acronym(s);
    Variant {
        words: words(s, exact_case),
        exact_case,
    }
}

static JOB_NAMES: LazyLock<HashMap<&str, &str>> = LazyLock::new(|| {
    tsv_rows(JOBALIGN_JOBS)
        .filter_map(|r| Some((*r.first()?, *r.get(1)?)))
        .collect()
});

pub fn is_known_job(code: &str) -> bool {
    JOB_NAMES.contains_key(code)
}

pub fn job_name(code: &str) -> Option<&'static str> {
    JOB_NAMES.get(code).copied()
}

pub const MAX_JOBS_SHOWN: usize = 20;

pub struct JobMatch {
    pub code: String,
    pub name: String,
    pub title: String,
}

pub fn search_jobs(query: &str) -> (Vec<JobMatch>, usize) {
    let query = normalize(query);
    let mut seen = HashSet::new();
    let mut found = Vec::new();
    for row in tsv_rows(JOBALIGN_TITLES) {
        let (Some(&code), Some(&title)) = (row.first(), row.get(1)) else {
            continue;
        };
        let name = JOB_NAMES.get(code).copied().unwrap_or_default();
        let matches = normalize(title).contains(&query) || normalize(name).contains(&query);
        if !query.is_empty() && matches && seen.insert(code) {
            found.push(JobMatch {
                code: code.into(),
                name: name.into(),
                title: title.into(),
            });
        }
    }
    for (&code, &name) in JOB_NAMES.iter() {
        if !query.is_empty() && normalize(name).contains(&query) && seen.insert(code) {
            found.push(JobMatch {
                code: code.into(),
                name: name.into(),
                title: String::new(),
            });
        }
    }
    found.sort_by_key(|j| (!normalize(&j.name).contains(&query), j.code.clone()));
    let total = found.len();
    found.truncate(MAX_JOBS_SHOWN);
    (found, total)
}

const COMMON_SOFT_SKILLS: [&str; 12] = [
    "Travail en équipe",
    "Autonomie",
    "Rigueur",
    "Sens de l'organisation",
    "Capacité d'adaptation",
    "Esprit d'initiative",
    "Écoute active",
    "Sens du service",
    "Résolution de problèmes",
    "Gestion du stress",
    "Ponctualité",
    "Créativité",
];

const NOT_SOFT_SKILLS: [&str; 17] = [
    "DCG",
    "DEC",
    "DSCG",
    "Ordre des Experts-Comptables",
    "Agency management",
    "Brand storytelling",
    "Budget management",
    "Creative direction",
    "Crisis communication",
    "Cross-functional collaboration",
    "Engagement C-level",
    "Executive presentation",
    "Project management",
    "Stakeholder management",
    "Strategic thinking",
    "Team leadership",
    "Vendor management",
];

pub const MAX_SOFT_SKILLS_SHOWN: usize = 20;

fn soft_skills() -> impl Iterator<Item = &'static str> {
    tsv_rows(JOBALIGN_KEYWORDS)
        .filter(|r| r.get(1) == Some(&"Savoir-être") && !NOT_SOFT_SKILLS.contains(&r[0]))
        .map(|r| r[0])
}

pub fn search_soft_skills(query: &str) -> (Vec<&'static str>, usize) {
    let query = normalize(query);
    if query.is_empty() {
        return (COMMON_SOFT_SKILLS.to_vec(), COMMON_SOFT_SKILLS.len());
    }
    let mut found: Vec<&str> = soft_skills()
        .filter(|s| normalize(s).contains(&query))
        .collect();
    found.sort_by_key(|s| !normalize(s).starts_with(&query));
    let total = found.len();
    found.truncate(MAX_SOFT_SKILLS_SHOWN);
    (found, total)
}

pub fn soft_skill_named(name: &str) -> Option<&'static str> {
    soft_skills().find(|s| same_term(s, name))
}

pub fn same_term(a: &str, b: &str) -> bool {
    normalize(a) == normalize(b)
}

fn data_lines(file: &str) -> impl Iterator<Item = &str> {
    file.lines()
        .map(str::trim)
        .filter(|l| !l.is_empty() && !l.starts_with('#'))
}

fn tsv_rows(file: &str) -> impl Iterator<Item = Vec<&str>> {
    data_lines(file).skip(1).map(|l| l.split('\t').collect())
}

struct Builder {
    concepts: Vec<Concept>,
    index: HashMap<String, usize>,
    by_label: HashMap<&'static str, usize>,
}

impl Builder {
    fn add(&mut self, label: &str, variants: &[&str]) -> Option<usize> {
        let label = label.trim();
        let own = variant(label);
        let key = match own.exact_case {
            true => normalize(label),
            false => own.words.join(" "),
        };
        if key.is_empty() {
            return None;
        }
        let concepts = &mut self.concepts;
        let i = *self.index.entry(key).or_insert_with(|| {
            concepts.push(Concept {
                label: label.into(),
                group: Group::Skills,
                jobs: Vec::new(),
                variants: Vec::new(),
            });
            concepts.len() - 1
        });
        concepts[i].variants.push(own);
        concepts[i].variants.extend(
            variants
                .iter()
                .map(|v| variant(v))
                .filter(|v| !v.words.is_empty()),
        );
        Some(i)
    }

    fn add_comma_lines(&mut self, file: &str) {
        for line in data_lines(file) {
            let parts: Vec<&str> = line.split(',').collect();
            self.add(parts[0], &parts[1..]);
        }
    }

    fn add_labels(&mut self, file: &'static str) {
        for row in tsv_rows(file) {
            if let Some(i) = self.add(row[0], &[]) {
                self.by_label.insert(row[0], i);
                if let Some(t) = row.get(1) {
                    self.concepts[i].group = group_of(t);
                }
            }
        }
    }

    fn add_variants(&mut self, file: &'static str) {
        for row in tsv_rows(file) {
            let found = row
                .get(1)
                .map(|v| variant(v))
                .filter(|v| !v.words.is_empty());
            if let (Some(&i), Some(v)) = (self.by_label.get(row[0]), found) {
                self.concepts[i].variants.push(v);
            }
        }
    }

    fn add_jobs(&mut self, file: &'static str) {
        for row in tsv_rows(file) {
            if let (Some(i), Some(core)) =
                (row.get(1).and_then(|k| self.by_label.get(k)), row.get(2))
            {
                self.concepts[*i]
                    .jobs
                    .push((row[0].to_string(), *core == "1"));
            }
        }
    }
}

impl SkillCatalog {
    fn load(manual: &str) -> Self {
        let mut b = Builder {
            concepts: Vec::new(),
            index: HashMap::new(),
            by_label: HashMap::new(),
        };
        b.add_comma_lines(manual);
        b.add_labels(JOBALIGN_KEYWORDS);
        b.add_variants(JOBALIGN_VARIANTS);
        b.add_labels(ESCO);
        b.add_variants(ESCO_VARIANTS);
        b.add_jobs(JOBALIGN_JOB_KEYWORDS);
        let index = b.index;
        for (i, c) in b.concepts.iter_mut().enumerate() {
            c.variants.retain(|v| {
                index
                    .get(&v.words.join(" ").to_lowercase())
                    .is_none_or(|&j| j == i)
            });
            c.variants.sort();
            c.variants.dedup();
        }
        let mut by_first_word: HashMap<String, Vec<(usize, usize)>> = HashMap::new();
        for (i, c) in b.concepts.iter().enumerate() {
            for (j, v) in c.variants.iter().enumerate() {
                by_first_word
                    .entry(v.words[0].clone())
                    .or_default()
                    .push((i, j));
            }
        }
        SkillCatalog(b.concepts, by_first_word)
    }
}

impl Default for SkillCatalog {
    fn default() -> Self {
        Self::load(KEYWORDS)
    }
}

fn count_without_overlap(mut found: Vec<(usize, usize)>) -> usize {
    found.sort_by_key(|&(start, end)| (start, std::cmp::Reverse(end)));
    let (mut n, mut prev_end) = (0, 0);
    for (start, end) in found {
        if start >= prev_end {
            n += 1;
            prev_end = end;
        }
    }
    n
}

impl SkillCatalog {
    pub(super) fn unknown_terms(&self, offer: &str) -> Vec<String> {
        let covered: HashSet<usize> = self
            .matches(offer)
            .into_iter()
            .flat_map(|(_, s, e, _)| s..e)
            .collect();
        let mut tokens: Vec<(String, bool)> = Vec::new();
        let (mut word, mut starts_sentence) = (String::new(), true);
        for c in offer.chars().chain([' ']) {
            if c.is_alphanumeric() || c == '+' || c == '#' {
                word.push(c);
                continue;
            }
            if !word.is_empty() {
                tokens.push((std::mem::take(&mut word), starts_sentence));
                starts_sentence = false;
            }
            if matches!(c, '.' | '!' | '?' | '\n') {
                starts_sentence = true;
            }
        }
        let capitalized = |w: &str| w.chars().next().is_some_and(char::is_uppercase);
        let tool_like = |(w, starts_sentence): &(String, bool)| {
            is_acronym(w) || (capitalized(w) && !starts_sentence)
        };
        let (mut terms, mut last_pushed) = (Vec::<String>::new(), None);
        for (i, (w, starts_sentence)) in tokens.iter().enumerate() {
            let has_digit = w.chars().any(|c| c.is_ascii_digit());
            let is_number = has_digit && !w.chars().any(char::is_alphabetic);
            let joined_to = i
                .checked_sub(1)
                .filter(|&p| is_number && !starts_sentence && tool_like(&tokens[p]));
            let term = match joined_to {
                _ if covered.contains(&i) => continue,
                Some(p) => {
                    if last_pushed == Some(p) {
                        terms.pop();
                    }
                    format!("{} {w}", tokens[p].0)
                }
                None if is_number => continue,
                None if has_digit || tool_like(&tokens[i]) => w.clone(),
                None => continue,
            };
            if !terms.contains(&term) {
                terms.push(term);
                last_pushed = Some(i);
            }
        }
        terms.truncate(MAX_TERMS_TO_CHECK);
        terms
    }

    pub(super) fn matches(&self, text: &str) -> Vec<(usize, usize, usize, bool)> {
        let lower = words(text, false);
        let cased = words(text, true);
        let mut all = Vec::new();
        for i in 0..lower.len() {
            for (text, exact_case) in [(&lower, false), (&cased, true)] {
                for &(c, v) in self.1.get(&text[i]).into_iter().flatten() {
                    let v = &self.0[c].variants[v];
                    if v.exact_case == exact_case && text[i..].starts_with(&v.words) {
                        all.push((c, i, i + v.words.len(), exact_case));
                    }
                }
            }
        }
        all
    }

    pub(super) fn offer_weights(&self, text: &str) -> Vec<usize> {
        self.weights_with(text, true)
    }

    pub(super) fn weights(&self, text: &str) -> Vec<usize> {
        self.weights_with(text, false)
    }

    fn weights_with(&self, text: &str, longest_wins: bool) -> Vec<usize> {
        let all = self.matches(text);
        let mut found = vec![Vec::new(); self.0.len()];
        for &(c, s, e, exact_case) in &all {
            found[c].push((s, e, exact_case));
        }
        let inside_longer_of_other = |concept: usize, (start, end): (usize, usize)| {
            all.iter().any(|&(other, s, e, _)| {
                other != concept && s <= start && end <= e && e - s > end - start
            })
        };
        found
            .iter()
            .enumerate()
            .map(|(concept, spans)| {
                let kept = spans
                    .iter()
                    .filter(|&&(s, e, exact_case)| {
                        !(longest_wins || exact_case) || !inside_longer_of_other(concept, (s, e))
                    })
                    .map(|&(s, e, _)| (s, e))
                    .collect();
                count_without_overlap(kept).min(MAX_WEIGHT)
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rows(file: &str) -> Vec<Vec<&str>> {
        tsv_rows(file).collect()
    }

    const TABLES: [(&str, &str); 7] = [
        (JOBALIGN_KEYWORDS, "keyword\ttype"),
        (JOBALIGN_VARIANTS, "keyword\tvariant"),
        (JOBALIGN_JOBS, "code\tname"),
        (JOBALIGN_TITLES, "code\ttitle"),
        (JOBALIGN_JOB_KEYWORDS, "code\tkeyword\tcore"),
        (ESCO, "label"),
        (ESCO_VARIANTS, "label\tvariant"),
    ];

    fn column(file: &str, i: usize) -> HashSet<&str> {
        rows(file).into_iter().map(|r| r[i]).collect()
    }

    #[test]
    fn embedded_data_is_complete() {
        assert!(rows(JOBALIGN_KEYWORDS).len() >= 14_000);
        assert!(rows(JOBALIGN_JOBS).len() >= 1_900);
        assert!(column(JOBALIGN_JOB_KEYWORDS, 0).len() >= 1_900);
        assert!(rows(JOBALIGN_TITLES).len() >= 11_900);
        assert!(rows(ESCO).len() >= 3_000);
    }

    #[test]
    fn every_file_names_its_columns_with_one_value_per_cell() {
        for (file, header) in TABLES {
            let mut lines = file.lines();
            assert!(
                lines
                    .next()
                    .unwrap()
                    .starts_with("# Généré par skills/update.sh depuis ")
            );
            assert_eq!(lines.next().unwrap(), header);
            let columns = header.split('\t').count();
            assert!(rows(file).iter().all(|r| r.len() == columns));
            assert!(!file.contains('|'));
        }
    }

    #[test]
    fn keys_are_unique_and_foreign_keys_exist() {
        for (file, key_columns) in [
            (JOBALIGN_KEYWORDS, 1),
            (JOBALIGN_VARIANTS, 2),
            (JOBALIGN_JOBS, 1),
            (JOBALIGN_TITLES, 2),
            (JOBALIGN_JOB_KEYWORDS, 2),
            (ESCO, 1),
            (ESCO_VARIANTS, 2),
        ] {
            let keys: HashSet<_> = rows(file)
                .into_iter()
                .map(|r| r[..key_columns].to_vec())
                .collect();
            assert_eq!(keys.len(), rows(file).len());
        }
        for (file, i, target) in [
            (JOBALIGN_VARIANTS, 0, JOBALIGN_KEYWORDS),
            (JOBALIGN_TITLES, 0, JOBALIGN_JOBS),
            (JOBALIGN_JOB_KEYWORDS, 0, JOBALIGN_JOBS),
            (JOBALIGN_JOB_KEYWORDS, 1, JOBALIGN_KEYWORDS),
            (ESCO_VARIANTS, 0, ESCO),
        ] {
            assert!(column(file, i).is_subset(&column(target, 0)));
        }
    }

    #[test]
    fn only_short_rome_labels_are_variants() {
        let t = SkillCatalog::default();
        assert!(found(&t, "Gestion de serveurs").contains(&"Administration de serveurs".into()));
        let long = found(&t, "Modalités d'abattage d'un animal d'élevage");
        assert!(!long.contains(&"Abattage d'animaux d'élevage".into()));
    }

    #[test]
    fn esco_keeps_knowledge_only() {
        let labels: HashSet<&str> = rows(ESCO).iter().map(|r| r[0]).collect();
        assert!(labels.contains("ABAP"));
        assert!(labels.contains("santé publique"));
        assert!(!labels.contains("répéter un rôle"));
    }

    fn found(t: &SkillCatalog, text: &str) -> Vec<String> {
        t.offer_weights(text)
            .iter()
            .zip(&t.0)
            .filter(|(w, _)| **w > 0)
            .map(|(_, c)| c.label.clone())
            .collect()
    }

    #[test]
    fn sources_merge_by_label() {
        let t = SkillCatalog::default();
        assert!(found(&t, "Expérience en conteneurisation").contains(&"Docker".into()));
        assert!(found(&t, "Avec docker compose").contains(&"Docker".into()));
        assert!(found(&t, "Base postgres").contains(&"PostgreSQL".into()));
        assert!(found(&t, "Environnements conteneurisés (Docker)").contains(&"Docker".into()));
        assert!(found(&t, "Programmation ABAP").contains(&"ABAP".into()));
        assert!(found(&t, "Soins de nursing").contains(&"Soins de nursing".into()));
        assert_eq!(t.0.iter().filter(|c| c.label == "Docker").count(), 1);
    }

    #[test]
    fn cross_source_false_positives_are_avoided() {
        let t = SkillCatalog::default();
        let has = |text: &str, label: &str| found(&t, text).contains(&label.into());
        assert!(!has(
            "Déployer avec Docker",
            "gestion des appareils mobiles"
        ));
        assert!(has("pipeline CI/CD", "CI/CD"));
        assert!(!has("pipeline CI/CD", "circuits intégrés"));
        assert!(has("Méthode Scrum", "Scrum"));
        assert!(!has("Méthode Scrum", "méthodes de gestion de projets TIC"));
        assert!(!has("sécurité des patients", "Cybersécurité"));
        assert!(!has("serveur en restauration", "Backend"));
    }

    #[test]
    fn longest_match_rule_applies_to_short_words_only_in_the_cv() {
        let t = SkillCatalog::default();
        let position = |label: &str| t.0.iter().position(|c| c.label == label).unwrap();
        let i = position("Informatique");
        assert_eq!(t.offer_weights("Licence Informatique")[i], 0);
        assert_eq!(t.weights("Licence Informatique")[i], 1);
        assert_eq!(
            t.weights("pipeline CI/CD")[position("circuits intégrés")],
            0
        );
    }

    #[test]
    fn job_search_ignores_case_and_accents() {
        let (found, total) = search_jobs("developpeur");
        assert!(total >= 1);
        assert!(
            found
                .iter()
                .any(|j| j.code == "M1805" && j.name == "Développeur / Développeuse informatique")
        );
        let by_name: Vec<bool> = found
            .iter()
            .map(|j| normalize(&j.name).contains("developpeur"))
            .collect();
        assert!(
            by_name.windows(2).all(|w| w[0] >= w[1]),
            "name matches first"
        );
    }

    #[test]
    fn job_search_is_capped() {
        let (found, total) = search_jobs("agent");
        assert_eq!(found.len(), MAX_JOBS_SHOWN);
        assert!(total > MAX_JOBS_SHOWN);
    }

    #[test]
    fn jobs_without_titles_are_known_and_found() {
        assert!(is_known_job("A1215"));
        let (found, _) = search_jobs("aires marines protegees");
        assert!(found.iter().any(|j| j.code == "A1215"));
    }

    #[test]
    fn no_job_found() {
        let (found, total) = search_jobs("xyzzy");
        assert!(found.is_empty());
        assert_eq!(total, 0);
    }

    #[test]
    fn unknown_tool_like_words_are_listed_once_in_offer_order() {
        let t = SkillCatalog::default();
        assert_eq!(
            t.unknown_terms("Nous utilisons Zorblax et Kubernetes."),
            vec!["Zorblax"]
        );
        assert_eq!(
            t.unknown_terms(
                "Certification QWZX 4242 sous Fooware 11 et QWZX 4242. Fooware 11 aussi."
            ),
            vec!["QWZX 4242", "Fooware 11"]
        );
        assert_eq!(
            t.unknown_terms("Il faut 2 ans d'expérience et un Bac+5."),
            vec!["Bac+5"]
        );
        assert_eq!(
            t.unknown_terms("Profil :\n- Zorblax et Quuxio"),
            vec!["Quuxio"]
        );
        assert!(
            t.unknown_terms("En 2042, nous viendrons. Le 15 mars aussi.")
                .is_empty()
        );
        assert_eq!(t.unknown_terms("QWZX 4242 requis."), vec!["QWZX 4242"]);
        let many: Vec<String> = (1..=20).map(|i| format!("Zz{i}")).collect();
        assert_eq!(
            t.unknown_terms(&many.join(" ")),
            many[..MAX_TERMS_TO_CHECK].to_vec()
        );
    }

    #[test]
    fn manual_line_adds_a_concept() {
        let t = SkillCatalog::load(&format!("{KEYWORDS}\nBidule, machin\n"));
        assert!(found(&t, "un machin").contains(&"Bidule".into()));
    }

    #[test]
    fn short_keywords_need_same_case() {
        let t = SkillCatalog::default();
        let has = |text: &str, label: &str| found(&t, text).contains(&label.into());
        assert!(has("Maîtrise de R et Python", "R"));
        assert!(has("Maîtrise de R et Python", "Python"));
        assert!(!has("Lettre r de l'alphabet", "R"));
        assert!(has("le langage Go", "Go"));
        assert!(!has("un go de données", "Go"));
        assert!(has("C# et .NET", "C#"));
        assert!(has(
            "ecoute active et securite informatique",
            "Écoute active"
        ));
        assert!(has(
            "ecoute active et securite informatique",
            "Sécurité informatique"
        ));
    }

    #[test]
    fn whole_words_and_synonyms() {
        let t = SkillCatalog::default();
        let found = |text: &str| -> Vec<String> {
            t.weights(text)
                .iter()
                .zip(&t.0)
                .filter(|(w, _)| **w > 0)
                .map(|(_, c)| c.label.clone())
                .collect()
        };
        assert!(found("Développeur JavaScript").contains(&"JavaScript".into()));
        assert!(!found("Développeur JavaScript").contains(&"Java".into()));
        assert!(found("Expérience en CI/CD et Docker").contains(&"CI/CD".into()));
        assert!(found("Déploiement conteneurisé").contains(&"Docker".into()));
        assert!(found("Maîtrise du C++").contains(&"C++".into()));
        assert!(found("voir ci-dessous").is_empty());
        assert!(found("Orchestration K8s").contains(&"Kubernetes".into()));
        assert!(found("Réusinage de code").contains(&"Refactoring".into()));
    }

    #[test]
    fn overlapping_mentions_count_once_and_weights_are_capped() {
        let t = SkillCatalog::default();
        let w = |text: &str, label: &str| {
            t.weights(text)[t.0.iter().position(|c| c.label == label).unwrap()]
        };
        assert_eq!(w("docker compose et docker", "Docker"), 2);
        assert_eq!(w("Rust rust", "Rust"), 2);
        assert_eq!(w("rust rust rust rust rust", "Rust"), MAX_WEIGHT);
    }

    fn labelled_soft_skills() -> Vec<&'static str> {
        tsv_rows(JOBALIGN_KEYWORDS)
            .filter(|r| r.get(1) == Some(&"Savoir-être"))
            .map(|r| r[0])
            .collect()
    }

    #[test]
    fn soft_skills_leave_out_the_intruders() {
        assert_eq!(labelled_soft_skills().len(), 164);
        let kept: Vec<&str> = soft_skills().collect();
        assert_eq!(kept.len(), 147);
        assert!(NOT_SOFT_SKILLS.iter().all(|s| !kept.contains(s)));
    }

    #[test]
    fn soft_skill_lists_match_the_catalog() {
        let all = labelled_soft_skills();
        for s in COMMON_SOFT_SKILLS.iter().chain(&NOT_SOFT_SKILLS) {
            assert!(all.contains(s), "{s}");
        }
    }

    #[test]
    fn common_soft_skills_come_first() {
        for query in ["", "   "] {
            assert_eq!(search_soft_skills(query), (COMMON_SOFT_SKILLS.to_vec(), 12));
        }
    }

    #[test]
    fn soft_skill_search_ignores_accents() {
        let (found, total) = search_soft_skills("stress");
        assert_eq!((found.len(), total), (18, 18));
        assert!(found.contains(&"Gestion du stress") && found.contains(&"Résistance au stress"));
        assert_eq!(search_soft_skills("equipe").1, 8);
        assert_eq!(search_soft_skills("equipe"), search_soft_skills("Équipe"));
    }

    #[test]
    fn soft_skill_search_puts_prefixes_first() {
        assert_eq!(
            search_soft_skills("equipe").0,
            [
                "Équipe pluridisciplinaire",
                "Communication avec l'équipe sur site",
                "Communication en équipe",
                "Esprit d'équipe",
                "Leadership d'équipe",
                "Travail en équipe",
                "Travail en équipe pluridisciplinaire",
                "Travail en équipe sous pression",
            ]
        );
        let (found, total) = search_soft_skills("e");
        assert_eq!(found.len(), MAX_SOFT_SKILLS_SHOWN);
        assert!(total > 100);
        assert_eq!(found[0], "Empathie");
    }

    #[test]
    fn soft_skill_search_skips_the_intruders() {
        for query in ["DCG", "vendor"] {
            assert_eq!(search_soft_skills(query), (vec![], 0), "{query}");
        }
    }
}
