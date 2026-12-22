use std::collections::HashSet;

use super::{
    Cv, Entry, Identity, LanguageLevel, Link, Period, Profile, Selection, SkillGroup, Version,
};
use crate::Error;

fn dates(kind: &'static str, id: &str, period: &Period) -> Result<String, Error> {
    period.display().map_err(|value| Error::InvalidDate {
        kind,
        id: id.into(),
        value,
    })
}

fn single(
    kind: &'static str,
    title: &str,
    place: &str,
    date: &str,
    summary: &str,
) -> Result<Entry, Error> {
    let period = Period {
        start: String::new(),
        end: date.into(),
    };
    Ok(Entry {
        id: String::new(),
        title: title.into(),
        place: place.into(),
        dates: dates(kind, title, &period)?,
        bullets: [summary]
            .iter()
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .collect(),
    })
}

fn joined(parts: &[&str], separator: &str) -> String {
    parts
        .iter()
        .filter(|p| !p.is_empty())
        .cloned()
        .collect::<Vec<_>>()
        .join(separator)
}

impl Version {
    pub fn inherit(mut self, base: &Version) -> Version {
        self.base = base.base.clone();
        self.summary = self.summary.or_else(|| base.summary.clone());
        self.education = self.education.or_else(|| base.education.clone());
        self.projects = self.projects.or_else(|| base.projects.clone());
        self.work = self.work.or_else(|| base.work.clone());
        self.jobs = self.jobs.or_else(|| base.jobs.clone());
        self.photo = self.photo.or(base.photo);
        self.settings = match (self.settings, &base.settings) {
            (Some(own), Some(inherited)) => Some(own.over(inherited)),
            (own, inherited) => own.or_else(|| inherited.clone()),
        };
        self
    }
}

impl Profile {
    pub fn local_photo(&self) -> Option<&str> {
        self.basics
            .image
            .as_deref()
            .filter(|f| !f.is_empty() && !f.contains("://"))
    }

    pub fn version(&self, id: &str) -> Result<&Version, Error> {
        self.extension
            .versions
            .iter()
            .find(|v| v.id == id)
            .ok_or_else(|| Error::UnknownVersion(id.into()))
    }

    pub fn resolved_version(&self, id: &str) -> Result<Version, Error> {
        let mut v = self.version(id)?.clone();
        let mut chain = vec![id.to_string()];
        while let Some(b) = v.base.take() {
            let looped = chain.contains(&b);
            chain.push(b.clone());
            if looped {
                return Err(Error::InheritanceLoop(chain));
            }
            v = v.inherit(self.version(&b)?);
        }
        Ok(v)
    }

    pub fn jobs(&self, version: &str) -> Result<Vec<String>, Error> {
        let v = self.resolved_version(version)?;
        Ok(v.jobs.unwrap_or_else(|| self.extension.jobs.clone()))
    }

    pub fn education_entries(&self) -> Result<Vec<Entry>, Error> {
        self.education
            .iter()
            .map(|e| {
                Ok(Entry {
                    id: e.id.clone(),
                    title: joined(&[&e.study_type, &e.area], " "),
                    place: e.institution.clone(),
                    dates: dates("formation", &e.id, &e.period)?,
                    bullets: vec![],
                })
            })
            .collect()
    }

    pub fn project_entries(&self) -> Result<Vec<Entry>, Error> {
        self.projects
            .iter()
            .map(|p| {
                Ok(Entry {
                    id: p.id.clone(),
                    title: p.name.clone(),
                    place: p.description.clone(),
                    dates: dates("projet", &p.id, &p.period)?,
                    bullets: p.highlights.clone(),
                })
            })
            .collect()
    }

    pub fn work_entries(&self) -> Result<Vec<Entry>, Error> {
        self.work
            .iter()
            .map(|w| {
                Ok(Entry {
                    id: w.id.clone(),
                    title: w.position.clone(),
                    place: joined(&[&w.name, &w.location], ", "),
                    dates: dates("expérience", &w.id, &w.period)?,
                    bullets: w.highlights.clone(),
                })
            })
            .collect()
    }

    fn identity(&self, photo: bool) -> Identity {
        let b = &self.basics;
        let (first_name, last_name) = split_name(&b.name, b.given_name.as_deref());
        let mut links: Vec<Link> = b
            .profiles
            .iter()
            .filter(|p| !p.url.trim().is_empty())
            .map(|p| Link {
                label: p.network.clone(),
                url: p.url.clone(),
            })
            .collect();
        if !b.url.is_empty() {
            let label = b
                .url
                .trim_start_matches("https://")
                .trim_start_matches("http://")
                .trim_end_matches('/');
            links.push(Link {
                label: label.into(),
                url: b.url.clone(),
            });
        }
        Identity {
            first_name,
            last_name,
            title: b.label.clone(),
            city: b
                .location
                .as_ref()
                .map(|l| l.city.clone())
                .unwrap_or_default(),
            phone: b.phone.clone(),
            email: b.email.clone(),
            links,
            photo: if photo { b.image.clone() } else { None },
        }
    }

    pub fn cv(&self, version: &str) -> Result<Cv, Error> {
        let v = self.resolved_version(version)?;
        let summary = match &v.summary {
            None => String::new(),
            Some(id) => self
                .extension
                .summaries
                .iter()
                .find(|s| &s.id == id)
                .ok_or_else(|| Error::UnknownSummary {
                    version: version.into(),
                    id: id.clone(),
                })?
                .text
                .clone(),
        };
        Ok(Cv {
            identity: self.identity(v.photo.unwrap_or(true)),
            summary,
            education: pick(version, &self.education_entries()?, v.education)?,
            projects: pick(version, &self.project_entries()?, v.projects)?,
            experience: pick(version, &self.work_entries()?, v.work)?,
            skills: self
                .skills
                .iter()
                .map(|s| SkillGroup {
                    category: s.name.clone(),
                    items: s.keywords.clone(),
                })
                .collect(),
            languages: self
                .languages
                .iter()
                .map(|l| LanguageLevel {
                    language: l.language.clone(),
                    level: l.fluency.clone(),
                })
                .collect(),
            certificates: self
                .certificates
                .iter()
                .map(|c| single("certification", &c.name, &c.issuer, &c.date, ""))
                .collect::<Result<_, _>>()?,
            volunteer: self
                .volunteer
                .iter()
                .map(|v| {
                    Ok(Entry {
                        id: String::new(),
                        title: v.position.clone(),
                        place: v.organization.clone(),
                        dates: dates("bénévolat", &v.organization, &v.period)?,
                        bullets: v.highlights.clone(),
                    })
                })
                .collect::<Result<_, Error>>()?,
            awards: self
                .awards
                .iter()
                .map(|a| single("prix", &a.title, &a.awarder, &a.date, &a.summary))
                .collect::<Result<_, _>>()?,
            publications: self
                .publications
                .iter()
                .map(|p| single("publication", &p.name, &p.publisher, &p.release_date, ""))
                .collect::<Result<_, _>>()?,
            interests: self
                .interests
                .iter()
                .map(|i| SkillGroup {
                    category: i.name.clone(),
                    items: i.keywords.clone(),
                })
                .collect(),
            settings: v
                .settings
                .unwrap_or_default()
                .over(&self.extension.settings),
            spacing: 1.0,
        })
    }
}

pub fn split_name(name: &str, given: Option<&str>) -> (String, String) {
    let name = name.trim();
    match given.map(str::trim) {
        Some("") => return (String::new(), name.into()),
        Some(g) => {
            if let Some(rest) = name
                .strip_prefix(g)
                .filter(|r| r.is_empty() || r.starts_with(char::is_whitespace))
            {
                return (g.into(), rest.trim().into());
            }
        }
        None => {}
    }
    match name.rsplit_once(char::is_whitespace) {
        Some((first, last)) => (first.trim().into(), last.into()),
        None => (String::new(), name.trim().into()),
    }
}

fn pick(
    version: &str,
    table: &[Entry],
    selections: Option<Vec<Selection>>,
) -> Result<Vec<Entry>, Error> {
    let Some(selections) = selections else {
        return Ok(table.to_vec());
    };
    let mut seen = HashSet::new();
    selections
        .iter()
        .map(|s| {
            if !seen.insert(&s.id) {
                return Err(Error::DuplicateSelection {
                    version: version.into(),
                    id: s.id.clone(),
                });
            }
            let mut e = table
                .iter()
                .find(|e| e.id == s.id)
                .ok_or_else(|| Error::UnknownEntry {
                    version: version.into(),
                    id: s.id.clone(),
                })?
                .clone();
            if let Some(numbers) = &s.bullets {
                e.bullets = numbers
                    .iter()
                    .map(|&n| {
                        n.checked_sub(1)
                            .and_then(|i| e.bullets.get(i).cloned())
                            .ok_or_else(|| Error::MissingBullet {
                                version: version.into(),
                                entry: s.id.clone(),
                                number: n,
                            })
                    })
                    .collect::<Result<_, _>>()?;
            }
            Ok(e)
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::{DEFAULT_VERSION, Margins, Settings, example};

    fn version(id: &str, base: &str, projects: Vec<Selection>) -> Version {
        Version {
            id: id.into(),
            base: Some(base.into()),
            projects: Some(projects),
            ..Default::default()
        }
    }

    fn only(id: &str, bullets: Vec<usize>) -> Selection {
        Selection {
            id: id.into(),
            bullets: Some(bullets),
            extra: Default::default(),
        }
    }

    #[test]
    fn name_split() {
        let split = |n: &str| {
            let (first, last) = split_name(n, None);
            (first.to_string(), last.to_string())
        };
        assert_eq!(split("Ada Lovelace"), ("Ada".into(), "Lovelace".into()));
        assert_eq!(
            split("  Jean de La Fontaine "),
            ("Jean de La".into(), "Fontaine".into())
        );
        assert_eq!(split("Cher"), ("".into(), "Cher".into()));
        assert_eq!(
            split("Ada\u{a0}Lovelace"),
            ("Ada".into(), "Lovelace".into())
        );
        assert_eq!(split("Ada\tLovelace"), ("Ada".into(), "Lovelace".into()));
    }

    #[test]
    fn given_name_sets_the_split() {
        let split = |n: &str, g: Option<&str>| split_name(n, g);
        let pair = |a: &str, b: &str| (a.to_string(), b.to_string());
        assert_eq!(
            split("Marie de La Fontaine", Some("Marie")),
            pair("Marie", "de La Fontaine")
        );
        assert_eq!(
            split("Jean-Pierre Dupont", Some("Jean-Pierre")),
            pair("Jean-Pierre", "Dupont")
        );
        assert_eq!(split("Sukarno", Some("")), pair("", "Sukarno"));
        assert_eq!(split("Marie Curie", Some("Paul")), pair("Marie", "Curie"));
        assert_eq!(split("Marie Curie", None), pair("Marie", "Curie"));
    }

    #[test]
    fn given_name_reaches_file_name_and_initials() {
        let mut p = example();
        p.basics.name = "Marie de La Fontaine".into();
        p.basics.given_name = Some("Marie".into());
        let cv = p.cv(DEFAULT_VERSION).unwrap();
        assert_eq!(cv.identity.first_name, "Marie");
        assert_eq!(cv.identity.last_name, "de La Fontaine");
        assert_eq!(cv.file_name(DEFAULT_VERSION), "CV_Marie_de_La_Fontaine");
    }

    fn single_version_profile(json: &str) -> Profile {
        let mut p: Profile = serde_json::from_str(json).unwrap();
        p.extension.versions.push(Version {
            id: DEFAULT_VERSION.into(),
            summary: None,
            ..Default::default()
        });
        p
    }

    #[test]
    fn education_title() {
        let p = single_version_profile(
            r#"{ "basics": { "name": "A B" }, "education": [
                { "id": "m", "studyType": "Master", "area": "Informatique", "institution": "U" },
                { "id": "a", "area": "Informatique", "institution": "U" } ] }"#,
        );
        let titles: Vec<_> = p
            .education_entries()
            .unwrap()
            .into_iter()
            .map(|e| e.title)
            .collect();
        assert_eq!(titles, vec!["Master Informatique", "Informatique"]);
    }

    #[test]
    fn work_place() {
        let p = single_version_profile(
            r#"{ "basics": { "name": "A B" }, "work": [
                { "id": "a", "name": "Acme", "location": "Lyon", "position": "Stagiaire" },
                { "id": "b", "name": "Acme", "position": "Stagiaire" } ] }"#,
        );
        let w = p.work_entries().unwrap();
        assert_eq!(
            (w[0].title.as_str(), w[0].place.as_str()),
            ("Stagiaire", "Acme, Lyon")
        );
        assert_eq!(w[1].place, "Acme");
    }

    #[test]
    fn url_link_after_profiles() {
        let p = single_version_profile(
            r#"{ "basics": { "name": "Ada Lovelace", "url": "https://ada.example/",
                 "profiles": [{ "network": "GitHub", "url": "https://github.com/ada" }] } }"#,
        );
        let links = p.identity(true).links;
        assert_eq!(links.len(), 2);
        assert_eq!(links[0].label, "GitHub");
        assert_eq!(
            (links[1].label.as_str(), links[1].url.as_str()),
            ("ada.example", "https://ada.example/")
        );
    }

    #[test]
    fn extra_sections_reach_the_cv_with_dates() {
        let cv = crate::profile::example_with(crate::profile::extra_sections())
            .unwrap()
            .cv(DEFAULT_VERSION)
            .unwrap();
        assert_eq!(cv.certificates[0].title, "ISO 27001 Lead Implementer");
        assert_eq!(cv.certificates[0].place, "PECB");
        assert_eq!(cv.certificates[0].dates, "06/2025");
        assert_eq!(cv.volunteer[0].dates, "01/2023 - aujourd'hui");
        assert_eq!(cv.volunteer[0].bullets, vec!["Tri des dons"]);
        assert_eq!(cv.awards[0].bullets, vec!["Projet Biblio+"]);
        assert_eq!(cv.publications[0].dates, "03/2025");
        assert_eq!(cv.interests[0].items, vec!["bloc", "falaise"]);
        assert!(cv.text().contains("ISO 27001 Lead Implementer"));
    }

    #[test]
    fn invalid_date_in_extra_section_is_rejected() {
        let e = crate::profile::example_with(serde_json::json!({
            "certificates": [{"name": "AWS", "date": "2025-13"}]
        }))
        .unwrap_err();
        assert!(
            matches!(
                e,
                Error::InvalidDate {
                    kind: "certification",
                    ..
                }
            ),
            "{e}"
        );
    }

    #[test]
    fn extra_sections_round_trip() {
        let p = crate::profile::example_with(crate::profile::extra_sections()).unwrap();
        let value = serde_json::to_value(&p).unwrap();
        for key in [
            "certificates",
            "volunteer",
            "awards",
            "publications",
            "interests",
        ] {
            assert_eq!(value[key], crate::profile::extra_sections()[key], "{key}");
        }
    }

    #[test]
    fn hidden_sections_do_not_count_in_text() {
        let mut extra = crate::profile::extra_sections();
        extra["x-cv"] = serde_json::json!({ "settings": { "template": "chronologique" } });
        let shown = crate::profile::example_with(crate::profile::extra_sections()).unwrap();
        let hidden = crate::profile::example_with(extra).unwrap();
        assert!(
            shown
                .cv(DEFAULT_VERSION)
                .unwrap()
                .text()
                .contains("ISO 27001")
        );
        assert!(
            !hidden
                .cv(DEFAULT_VERSION)
                .unwrap()
                .text()
                .contains("ISO 27001")
        );
    }

    #[test]
    fn titles_and_margins_merge_key_by_key() {
        let profile = Settings {
            titles: Some([("experience".to_string(), "Expériences".to_string())].into()),
            margins: Some(Margins {
                x: Some(2.0),
                y: None,
            }),
            ..Default::default()
        };
        let version = Settings {
            titles: Some([("skills".to_string(), "Outils".to_string())].into()),
            margins: Some(Margins {
                x: None,
                y: Some(1.5),
            }),
            ..Default::default()
        };
        let merged = version.over(&profile);
        let titles = merged.titles.unwrap();
        assert_eq!(titles["experience"], "Expériences");
        assert_eq!(titles["skills"], "Outils");
        assert_eq!(
            merged.margins,
            Some(Margins {
                x: Some(2.0),
                y: Some(1.5)
            })
        );
    }

    #[test]
    fn no_settings_means_simple() {
        assert_eq!(example().cv(DEFAULT_VERSION).unwrap().template(), "simple");
    }

    #[test]
    fn settings_merge_profile_then_version_with_inheritance() {
        let mut p = example();
        let accent = |c: &str| Settings {
            accent: Some(c.into()),
            ..Default::default()
        };
        p.extension.settings = accent("#aa0000");
        p.extension.versions[1].settings = Some(accent("#00aa00"));
        p.extension.versions.push(Version {
            id: "child".into(),
            base: Some(p.extension.versions[1].id.clone()),
            ..Default::default()
        });
        let color = |v: &str| p.cv(v).unwrap().settings.accent.unwrap();
        assert_eq!(color(DEFAULT_VERSION), "#aa0000");
        assert_eq!(color(&p.extension.versions[1].id), "#00aa00");
        assert_eq!(color("child"), "#00aa00");
    }

    #[test]
    fn offer_is_not_inherited() {
        let mut p = example();
        let mut a = version("a", DEFAULT_VERSION, vec![]);
        a.offer = "https://acme.fr/offre".into();
        p.extension.versions.extend([a, version("b", "a", vec![])]);
        assert_eq!(
            p.resolved_version("a").unwrap().offer,
            "https://acme.fr/offre"
        );
        assert_eq!(p.resolved_version("b").unwrap().offer, "");
    }

    #[test]
    fn offer_text_is_neither_inherited_nor_printed() {
        let mut p = example();
        let mut a = version("a", DEFAULT_VERSION, vec![]);
        a.offer_text = "Stage Java Docker".into();
        p.extension.versions.extend([a, version("b", "a", vec![])]);
        assert_eq!(
            p.resolved_version("a").unwrap().offer_text,
            "Stage Java Docker"
        );
        assert_eq!(p.resolved_version("b").unwrap().offer_text, "");
        let printed = serde_json::to_value(p.cv("a").unwrap()).unwrap();
        p.extension
            .versions
            .iter_mut()
            .for_each(|v| v.offer_text.clear());
        assert_eq!(printed, serde_json::to_value(p.cv("a").unwrap()).unwrap());
    }

    #[test]
    fn jobs_follow_version_inheritance() {
        let mut p = example();
        let mut a = version("a", DEFAULT_VERSION, vec![]);
        a.projects = None;
        a.jobs = Some(vec!["M1805".into(), "M1810".into()]);
        let mut b = version("b", "a", vec![]);
        b.projects = None;
        p.extension.versions.extend([a, b]);
        assert_eq!(p.jobs("b").unwrap(), vec!["M1805", "M1810"]);
        assert_eq!(p.jobs(DEFAULT_VERSION).unwrap(), vec!["M1805"]);
        p.extension.jobs.clear();
        assert!(p.jobs(DEFAULT_VERSION).unwrap().is_empty());
    }

    #[test]
    fn version_selects_by_projects() {
        let cv = example().cv("backend").unwrap();
        let meteo = cv.projects.iter().find(|e| e.id == "meteo").unwrap();
        let all = &example().projects[1].highlights;
        assert_eq!(meteo.bullets, vec![all[0].clone(), all[2].clone()]);
    }

    #[test]
    fn inheritance_and_bullet_selection() {
        let mut p = example();
        let project = p.projects[1].clone();
        let mut v = version("test", DEFAULT_VERSION, vec![only(&project.id, vec![2])]);
        v.photo = Some(false);
        p.extension.versions.push(v);
        let cv = p.cv("test").unwrap();
        assert_eq!(cv.projects.len(), 1);
        assert_eq!(cv.projects[0].bullets, vec![project.highlights[1].clone()]);
        assert_eq!(
            cv.experience.len(),
            p.cv(DEFAULT_VERSION).unwrap().experience.len()
        );
        assert!(cv.identity.photo.is_none());
    }

    #[test]
    fn errors_name_the_culprit() {
        let mut p = example();
        let project = p.projects[0].id.clone();
        p.extension.versions.extend([
            version("unknown", DEFAULT_VERSION, vec![Selection::all("nope")]),
            version("bullet", DEFAULT_VERSION, vec![only(&project, vec![99])]),
            version("zero", DEFAULT_VERSION, vec![only(&project, vec![0])]),
            version(
                "twice",
                DEFAULT_VERSION,
                vec![Selection::all(&project), Selection::all(&project)],
            ),
            version("a", "b", vec![]),
            version("b", "a", vec![]),
        ]);
        let missing = |n| Error::MissingBullet {
            version: if n == 0 { "zero" } else { "bullet" }.into(),
            entry: project.clone(),
            number: n,
        };
        assert_eq!(
            p.cv("unknown").unwrap_err(),
            Error::UnknownEntry {
                version: "unknown".into(),
                id: "nope".into()
            }
        );
        assert_eq!(p.cv("bullet").unwrap_err(), missing(99));
        assert_eq!(p.cv("zero").unwrap_err(), missing(0));
        assert_eq!(
            p.cv("twice").unwrap_err(),
            Error::DuplicateSelection {
                version: "twice".into(),
                id: project.clone()
            }
        );
        assert_eq!(
            p.cv("a").unwrap_err(),
            Error::InheritanceLoop(vec!["a".into(), "b".into(), "a".into()])
        );
        assert_eq!(
            p.cv("missing").unwrap_err(),
            Error::UnknownVersion("missing".into())
        );
    }
}
