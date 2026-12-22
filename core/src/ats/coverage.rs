use unicode_normalization::UnicodeNormalization;

use super::SkillCatalog;
use super::catalog::{Concept, word_spans};
use crate::profile::Cv;

pub const MAX_JOB_MISSING: usize = 10;

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
pub enum Group {
    Skills,
    SoftSkills,
    Diplomas,
    Languages,
}

#[derive(Debug, serde::Serialize)]
pub struct Found {
    pub label: String,
    pub group: Group,
    pub weight: usize,
}

#[derive(Debug, serde::Serialize)]
pub struct Coverage {
    pub present: Vec<Found>,
    pub missing: Vec<Found>,
    pub job_missing: Vec<String>,
    pub to_check: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Mark {
    Present,
    Missing,
}

#[derive(Debug, PartialEq, Eq, serde::Serialize)]
pub struct Segment {
    pub text: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mark: Option<Mark>,
}

impl Coverage {
    pub fn percentage(&self) -> usize {
        let weight = |found: &[Found]| found.iter().map(|f| f.weight).sum::<usize>();
        let total = weight(&self.present) + weight(&self.missing);
        (100 * weight(&self.present))
            .checked_div(total)
            .unwrap_or(0)
    }
}

impl SkillCatalog {
    pub fn offer_segments(&self, offer: &str, cv: &Cv) -> Vec<Segment> {
        let offer = &offer.nfc().collect::<String>();
        let in_cv = self.weights(&cv.text());
        let all = self.matches(offer);
        let mut kept: Vec<(usize, usize, usize)> = all
            .iter()
            .filter(|&&(c, s, e, _)| {
                !all.iter()
                    .any(|&(o, s2, e2, _)| o != c && s2 <= s && e <= e2 && e2 - s2 > e - s)
            })
            .map(|&(c, s, e, _)| (s, e, c))
            .collect();
        kept.sort_by_key(|&(s, e, _)| (s, std::cmp::Reverse(e)));
        let mut groups: Vec<(usize, usize, bool)> = Vec::new();
        for (s, e, c) in kept {
            let missing = in_cv[c] == 0;
            match groups.last_mut() {
                Some(last) if s < last.1 => {
                    last.1 = last.1.max(e);
                    last.2 |= missing;
                }
                _ => groups.push((s, e, missing)),
            }
        }
        let spans = word_spans(offer);
        let mut out = Vec::new();
        let mut at = 0;
        let mut push = |text: &str, mark| {
            if !text.is_empty() {
                out.push(Segment {
                    text: text.to_string(),
                    mark,
                })
            }
        };
        for (s, e, missing) in groups {
            let (start, end) = (spans[s].start, spans[e - 1].end);
            push(&offer[at..start], None);
            let mark = if missing {
                Mark::Missing
            } else {
                Mark::Present
            };
            push(&offer[start..end], Some(mark));
            at = end;
        }
        push(&offer[at..], None);
        out
    }

    pub fn coverage(&self, offer: &str, cv: &Cv, jobs: &[String]) -> Coverage {
        let offer = &offer.nfc().collect::<String>();
        let in_cv = self.weights(&cv.text());
        let in_jobs = |c: &Concept, core_only: bool| {
            c.jobs
                .iter()
                .any(|(code, core)| (*core || !core_only) && jobs.contains(code))
        };
        let (mut present, mut missing) = (Vec::new(), Vec::new());
        let mut job_missing = Vec::new();
        for ((&w, c), &found) in self.offer_weights(offer).iter().zip(&self.0).zip(&in_cv) {
            if found == 0 && in_jobs(c, false) {
                job_missing.push((!in_jobs(c, true), c.label.clone()));
            }
            if w == 0 {
                continue;
            }
            let f = Found {
                label: c.label.clone(),
                group: c.group,
                weight: if in_jobs(c, true) { 2 } else { 1 },
            };
            if found > 0 {
                present.push(f)
            } else {
                missing.push(f)
            }
        }
        job_missing.sort();
        Coverage {
            present,
            missing,
            job_missing: job_missing
                .into_iter()
                .take(MAX_JOB_MISSING)
                .map(|(_, label)| label)
                .collect(),
            to_check: self.unknown_terms(offer),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::{DEFAULT_VERSION, example};

    fn labels(found: &[Found]) -> Vec<&str> {
        found.iter().map(|f| f.label.as_str()).collect()
    }

    fn coverage(offer: &str, jobs: &[&str]) -> Coverage {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let jobs: Vec<String> = jobs.iter().map(|j| j.to_string()).collect();
        SkillCatalog::default().coverage(offer, &cv, &jobs)
    }

    #[test]
    fn splits_offer_skills_into_present_and_missing() {
        let c = coverage("Java, Docker et Kubernetes", &[]);
        assert_eq!(labels(&c.present), vec!["Docker", "Java"]);
        assert_eq!(labels(&c.missing), vec!["Kubernetes"]);
        assert_eq!(c.percentage(), 66);
    }

    #[test]
    fn an_offer_without_known_skills_scores_zero() {
        assert_eq!(coverage("", &[]).percentage(), 0);
    }

    #[test]
    fn percentage_is_weighted_by_core_keywords() {
        let offer = "Engins agricoles, Agronomie et Docker";
        assert_eq!(coverage(offer, &[]).percentage(), 33);
        let c = coverage(offer, &["A1101"]);
        let weight = |label: &str| c.missing.iter().find(|f| f.label == label).unwrap().weight;
        assert_eq!(weight("Engins agricoles"), 2);
        assert_eq!(weight("Agronomie"), 1);
        assert_eq!(c.percentage(), 25);
    }

    #[test]
    fn types_map_to_four_groups() {
        let c = coverage("Autonomie, Anglais, Docker, Permis B", &[]);
        let group = |label: &str| {
            c.present
                .iter()
                .chain(&c.missing)
                .find(|f| f.label == label)
                .unwrap()
                .group
        };
        assert_eq!(group("Autonomie"), Group::SoftSkills);
        assert_eq!(group("Anglais"), Group::Languages);
        assert_eq!(group("Docker"), Group::Skills);
        assert_eq!(group("Permis B"), Group::Diplomas);
    }

    #[test]
    fn missing_job_keywords_core_first_max_10() {
        let c = coverage("", &["A1101"]);
        assert!(!c.job_missing.is_empty() && c.job_missing.len() <= MAX_JOB_MISSING);
        let catalog = SkillCatalog::default();
        let is_core = |label: &String| {
            catalog
                .0
                .iter()
                .any(|k| &k.label == label && k.jobs.contains(&("A1101".into(), true)))
        };
        let core = c.job_missing.iter().take_while(|l| is_core(l)).count();
        assert!(core > 0 && core < c.job_missing.len());
        assert!(!c.job_missing[core..].iter().any(is_core));
        assert_eq!(coverage("", &["M1805"]).job_missing.len(), MAX_JOB_MISSING);
    }

    #[test]
    fn unknown_tools_are_terms_to_check() {
        let c = coverage("Nous utilisons Zorblax et Kubernetes.", &[]);
        assert_eq!(c.to_check, vec!["Zorblax"]);
    }

    fn segments(offer: &str) -> Vec<(String, Option<Mark>)> {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        SkillCatalog::default()
            .offer_segments(offer, &cv)
            .into_iter()
            .map(|s| (s.text, s.mark))
            .collect()
    }

    #[test]
    fn offer_segments_mark_present_and_missing_skills() {
        let plain = |t: &str| (t.to_string(), None);
        let marked = |t: &str, m: Mark| (t.to_string(), Some(m));
        assert_eq!(
            segments("Java, Docker et Kubernetes"),
            vec![
                marked("Java", Mark::Present),
                plain(", "),
                marked("Docker", Mark::Present),
                plain(" et "),
                marked("Kubernetes", Mark::Missing),
            ]
        );
    }

    #[test]
    fn offer_segments_keep_the_text_as_written() {
        let offer = "Poste d'ingénieur·e :\n  maîtrise de Java (8+ ans), Intégration continue.";
        let joined: String = segments(offer).into_iter().map(|(t, _)| t).collect();
        assert_eq!(joined, offer);
        assert!(segments(offer).contains(&("Java".to_string(), Some(Mark::Present))));
    }

    #[test]
    fn longest_skill_wins_in_offer_segments() {
        let s = segments("Intégration continue");
        assert_eq!(s.len(), 1);
        assert!(s[0].1.is_some());
    }

    #[test]
    fn offer_segments_agree_with_the_score() {
        let catalog = SkillCatalog::default();
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let offer = "Stage développeur full stack Java EE / Spring Boot. Intégration continue et \
            déploiement continu, gestion de projet agile (Scrum), base de données relationnelle, \
            développement web front-end React, tests unitaires, anglais technique, travail en équipe, \
            sécurité des systèmes d'information, administration système Linux, machine learning, \
            conception d'architecture cloud computing.";
        let c = catalog.coverage(offer, &cv, &[]);
        let mut marked = Vec::new();
        let mut at = 0;
        for segment in catalog.offer_segments(offer, &cv) {
            if let Some(mark) = segment.mark {
                marked.push((at..at + segment.text.len(), mark));
            }
            at += segment.text.len();
        }
        let spans = word_spans(offer);
        let mark_of = |s: usize, e: usize| {
            let (start, end) = (spans[s].start, spans[e - 1].end);
            marked
                .iter()
                .find(|(r, _)| r.start <= start && end <= r.end)
                .map(|(_, m)| *m)
        };
        let matches = catalog.matches(offer);
        for found in c.present.iter().chain(&c.missing) {
            let concept = catalog
                .0
                .iter()
                .position(|k| k.label == found.label)
                .unwrap();
            let marks: Vec<_> = matches
                .iter()
                .filter(|m| m.0 == concept)
                .map(|&(_, s, e, _)| mark_of(s, e))
                .collect();
            assert!(
                marks.iter().all(Option::is_some),
                "{} non surligné",
                found.label
            );
            if c.missing.iter().any(|m| m.label == found.label) {
                assert!(
                    marks.contains(&Some(Mark::Missing)),
                    "{} absent mais jaune",
                    found.label
                );
            }
        }
        assert!(c.present.len() + c.missing.len() > 8);
        assert!(
            catalog
                .offer_segments(offer, &cv)
                .iter()
                .any(|s| s.text == "architecture cloud computing" && s.mark.is_some())
        );
    }

    #[test]
    fn offer_without_skills_is_one_plain_segment() {
        assert_eq!(
            segments("Bonjour à tous"),
            vec![("Bonjour à tous".to_string(), None)]
        );
        assert!(segments("").is_empty());
    }

    #[test]
    fn no_jobs_means_no_job_section() {
        assert!(coverage("Java", &[]).job_missing.is_empty());
    }

    #[test]
    fn decomposed_accents_are_recognized() {
        let cv = crate::profile::example().cv("default").unwrap();
        let offer = "Base de données, sécurité";
        let decomposed: String = offer.nfd().collect();
        assert_ne!(offer, decomposed);
        let t = SkillCatalog::default();
        let labels = |offer: &str| {
            let c = t.coverage(offer, &cv, &[]);
            c.present.into_iter().map(|f| f.label).collect::<Vec<_>>()
        };
        assert_eq!(labels(&decomposed), labels(offer));
        assert!(!labels(offer).is_empty());
        assert_eq!(
            t.offer_segments(&decomposed, &cv),
            t.offer_segments(offer, &cv)
        );
    }
}
