const KEYWORDS: &str = include_str!("../../../referentiel/mots-cles.txt");
const KEYWORDS_WIKIDATA: &str = include_str!("../../../referentiel/mots-cles-wikidata.txt");

const MAX_WEIGHT: usize = 3;

pub(super) struct Concept {
    pub(super) label: String,
    variants: Vec<String>,
}

pub struct Taxonomy(pub(super) Vec<Concept>);

fn normalize(s: &str) -> String {
    let t: String = s
        .to_lowercase()
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || c == '+' || c == '#' {
                c
            } else {
                ' '
            }
        })
        .collect();
    t.split_whitespace().collect::<Vec<_>>().join(" ")
}

impl Default for Taxonomy {
    fn default() -> Self {
        let mut concepts: Vec<Concept> = Vec::new();
        for line in KEYWORDS
            .lines()
            .chain(KEYWORDS_WIKIDATA.lines())
            .map(str::trim)
        {
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            let label = line
                .split(',')
                .next()
                .unwrap_or_default()
                .trim()
                .to_string();
            let variants = line.split(',').map(normalize);
            match concepts.iter_mut().find(|c| c.label == label) {
                Some(c) => c.variants.extend(variants),
                None => concepts.push(Concept {
                    label,
                    variants: variants.collect(),
                }),
            }
        }
        Taxonomy(concepts)
    }
}

fn mentions(c: &Concept, words: &[&str]) -> usize {
    let mut found: Vec<(usize, usize)> = Vec::new();
    for variant in &c.variants {
        let v: Vec<&str> = variant.split_whitespace().collect();
        if v.is_empty() {
            continue;
        }
        for i in 0..(words.len() + 1).saturating_sub(v.len()) {
            if words[i..i + v.len()] == v[..] {
                found.push((i, i + v.len()));
            }
        }
    }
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

impl Taxonomy {
    pub(super) fn weights(&self, text: &str) -> Vec<usize> {
        let t = normalize(text);
        let words: Vec<&str> = t.split_whitespace().collect();
        self.0
            .iter()
            .map(|c| mentions(c, &words).min(MAX_WEIGHT))
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn whole_words_and_synonyms() {
        let t = Taxonomy::default();
        let found = |text: &str| -> Vec<String> {
            t.weights(text)
                .iter()
                .zip(&t.0)
                .filter(|(w, _)| **w > 0)
                .map(|(_, c)| c.label.clone())
                .collect()
        };
        assert!(found("Développeur JavaScript").contains(&"javascript".into()));
        assert!(!found("Développeur JavaScript").contains(&"java".into()));
        assert!(found("Expérience en CI/CD et Docker").contains(&"ci/cd".into()));
        assert!(found("Déploiement conteneurisé").contains(&"docker".into()));
        assert!(found("Maîtrise du C++").contains(&"c++".into()));
        assert!(found("voir ci-dessous").is_empty());
        assert!(found("Orchestration K8s").contains(&"kubernetes".into()));
        assert!(found("Réusinage de code").contains(&"refactoring".into()));
    }

    #[test]
    fn overlapping_mentions_count_once_and_weights_are_capped() {
        let t = Taxonomy::default();
        let w = |text: &str, label: &str| {
            t.weights(text)[t.0.iter().position(|c| c.label == label).unwrap()]
        };
        assert_eq!(w("code coverage et coverage", "tests unitaires"), 2);
        assert_eq!(w("Rust rust", "rust"), 2);
        assert_eq!(w("rust rust rust rust rust", "rust"), MAX_WEIGHT);
    }
}
