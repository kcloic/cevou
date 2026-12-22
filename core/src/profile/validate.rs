use std::collections::HashSet;

use super::resolve::split_name;
use super::{DEFAULT_VERSION, FORMAT, Profile, SECTIONS, Settings, Summary, Version};
use unicode_normalization::UnicodeNormalization;
use unicode_normalization::char::is_combining_mark;

use crate::Error;
use crate::ats::is_known_job;
use crate::render;

impl Profile {
    pub fn from_json(json: &str) -> Result<Profile, Error> {
        let invalid = |e: serde_json::Error| Error::InvalidJson(e.to_string());
        let mut value: serde_json::Value = serde_json::from_str(json).map_err(invalid)?;
        strip_nulls(&mut value);
        if let Some(format) = value["x-cv"]["format"].as_u64()
            && format > FORMAT.into()
        {
            return Err(Error::NewerFormat(format));
        }
        let mut p: Profile = serde_json::from_value(value).map_err(invalid)?;
        p.complete();
        p.validate()?;
        Ok(p)
    }

    pub fn complete(&mut self) {
        fill_ids("education", self.education.iter_mut().map(|e| &mut e.id));
        fill_ids("project", self.projects.iter_mut().map(|e| &mut e.id));
        fill_ids("work", self.work.iter_mut().map(|e| &mut e.id));
        let x = &mut self.extension;
        if x.summaries.is_empty() && !self.basics.summary.is_empty() {
            x.summaries.push(Summary {
                id: "summary".into(),
                text: self.basics.summary.clone(),
                extra: Default::default(),
            });
        }
        if x.versions.is_empty() {
            x.versions.push(Version {
                id: DEFAULT_VERSION.into(),
                summary: x.summaries.first().map(|s| s.id.clone()),
                ..Default::default()
            });
        }
    }

    pub fn validate(&self) -> Result<(), Error> {
        let b = &self.basics;
        if split_name(&b.name, b.given_name.as_deref()).1.is_empty() {
            return Err(Error::MissingName);
        }
        let x = &self.extension;
        check_ids("version", x.versions.iter().map(|v| v.id.as_str()))?;
        check_ids("résumé", x.summaries.iter().map(|s| s.id.as_str()))?;
        check_ids("formation", self.education.iter().map(|e| e.id.as_str()))?;
        check_ids("projet", self.projects.iter().map(|e| e.id.as_str()))?;
        check_ids("expérience", self.work.iter().map(|e| e.id.as_str()))?;
        let version_jobs = x.versions.iter().flat_map(|v| v.jobs.iter().flatten());
        if let Some(code) = x.jobs.iter().chain(version_jobs).find(|c| !is_known_job(c)) {
            return Err(Error::UnknownJob(code.clone()));
        }
        for v in &x.versions {
            check_offer_link(&v.offer)?;
        }
        let version_settings = x.versions.iter().filter_map(|v| v.settings.as_ref());
        for settings in std::iter::once(&x.settings).chain(version_settings) {
            check_settings(settings)?;
        }
        let mut languages = HashSet::new();
        for l in &self.languages {
            let key = comparable(&l.language);
            if !key.is_empty() && !languages.insert(key) {
                return Err(Error::DuplicateLanguage(l.language.trim().into()));
            }
        }
        self.education_entries()?;
        self.project_entries()?;
        self.work_entries()?;
        for v in &x.versions {
            self.cv(&v.id)?;
        }
        Ok(())
    }
}

pub fn strip_nulls(value: &mut serde_json::Value) {
    match value {
        serde_json::Value::Object(fields) => {
            fields.retain(|_, v| !v.is_null());
            fields.values_mut().for_each(strip_nulls);
        }
        serde_json::Value::Array(items) => {
            items.retain(|v| !v.is_null());
            items.iter_mut().for_each(strip_nulls);
        }
        _ => {}
    }
}

fn fill_ids<'a>(prefix: &str, ids: impl Iterator<Item = &'a mut String>) {
    let mut ids: Vec<&mut String> = ids.collect();
    let mut taken: HashSet<String> = ids.iter().map(|id| id.to_string()).collect();
    for (n, id) in ids.iter_mut().enumerate() {
        if id.is_empty() {
            **id = (n + 1..)
                .map(|n| format!("{prefix}-{n}"))
                .find(|id| !taken.contains(id))
                .expect("an unused number exists");
            taken.insert(id.to_string());
        }
    }
}

fn check_ids<'a>(kind: &'static str, ids: impl Iterator<Item = &'a str>) -> Result<(), Error> {
    let mut seen = HashSet::new();
    for id in ids {
        let valid = !id.is_empty()
            && id
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
        if !valid {
            return Err(Error::InvalidId {
                kind,
                id: id.into(),
            });
        }
        if !seen.insert(id) {
            return Err(Error::DuplicateId {
                kind,
                id: id.into(),
            });
        }
    }
    Ok(())
}

fn in_range(
    value: f64,
    min: f64,
    max: f64,
    label: &'static str,
    range: &'static str,
) -> Result<(), Error> {
    if (min..=max).contains(&value) {
        return Ok(());
    }
    Err(Error::SettingOutOfRange {
        label,
        value: value.to_string(),
        range,
    })
}

pub fn check_offer_link(link: &str) -> Result<(), Error> {
    if link.is_empty() || link.starts_with("http://") || link.starts_with("https://") {
        Ok(())
    } else {
        Err(Error::InvalidOfferLink)
    }
}

pub fn comparable(text: &str) -> String {
    text.trim()
        .nfd()
        .filter(|c| !is_combining_mark(*c))
        .flat_map(char::to_lowercase)
        .collect()
}

pub fn contrast_with_white(color: &str) -> Option<f64> {
    let hex = color.strip_prefix('#').filter(|h| h.len() == 6)?;
    let channel = |i: usize| {
        let c = u8::from_str_radix(hex.get(i..i + 2)?, 16).ok()? as f64 / 255.0;
        Some(if c <= 0.03928 {
            c / 12.92
        } else {
            ((c + 0.055) / 1.055).powf(2.4)
        })
    };
    let luminance = 0.2126 * channel(0)? + 0.7152 * channel(2)? + 0.0722 * channel(4)?;
    Some(1.05 / (luminance + 0.05))
}

pub fn check_contrast(color: &str) -> Result<(), Error> {
    let ratio = contrast_with_white(color).ok_or_else(|| Error::InvalidColor(color.into()))?;
    if ratio < 4.5 {
        return Err(Error::LowContrast(format!("{ratio:.1}").replace('.', ",")));
    }
    Ok(())
}

pub fn check_settings(s: &Settings) -> Result<(), Error> {
    if let Some(t) = s.template.as_ref().filter(|t| render::info(t).is_none()) {
        return Err(Error::UnknownTemplate(t.clone()));
    }
    if let Some(c) = &s.accent {
        let hex = c.strip_prefix('#').unwrap_or("");
        if hex.len() != 6 || !hex.chars().all(|c| c.is_ascii_hexdigit()) {
            return Err(Error::InvalidColor(c.clone()));
        }
    }
    if let Some(f) = s
        .font
        .as_ref()
        .filter(|f| !render::FONT_NAMES.contains(&f.as_str()))
    {
        return Err(Error::UnknownFont(f.clone()));
    }
    if let Some(size) = s.size {
        in_range(size, 8.0, 12.0, "taille du texte", "entre 8 et 12 pt")?;
    }
    if let Some(m) = s.margins {
        for value in [m.x, m.y].into_iter().flatten() {
            in_range(value, 0.5, 3.0, "marge", "entre 0.5 et 3 cm")?;
        }
    }
    let titles = s.titles.iter().flat_map(|t| t.keys());
    if let Some(name) = s
        .sections
        .iter()
        .flatten()
        .chain(titles)
        .find(|n| !SECTIONS.contains(&n.as_str()))
    {
        return Err(Error::UnknownSection(name.clone()));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::{Margins, Selection, Settings, example};

    #[test]
    fn example_is_valid() {
        example().validate().unwrap();
    }

    #[test]
    fn plain_json_resume_loads() {
        let p = Profile::from_json(
            r#"{"basics": {"name": "Ada Lovelace", "summary": "Mathématicienne."},
                "work": [{"name": "Babbage & Co", "position": "Analyste", "startDate": "1842"}]}"#,
        )
        .unwrap();
        let cv = p.cv(DEFAULT_VERSION).unwrap();
        assert_eq!(cv.summary, "Mathématicienne.");
        assert_eq!(cv.experience[0].id, "work-1");
        assert_eq!(cv.experience[0].dates, "1842 - aujourd'hui");
    }

    #[test]
    fn nulls_and_links_without_address_are_ignored() {
        let p = Profile::from_json(
            r#"{"basics": {"name": "A B", "url": null, "profiles": [{}, {"network": "GitHub", "url": " "}]},
                "work": [{"name": "W", "position": "X", "startDate": "2024", "endDate": null, "highlights": [null, "h"]}]}"#,
        )
        .unwrap();
        let cv = p.cv(DEFAULT_VERSION).unwrap();
        assert_eq!(cv.experience[0].dates, "2024 - aujourd'hui");
        assert_eq!(cv.experience[0].bullets, ["h"]);
        assert!(cv.identity.links.is_empty());
        render::compile(&cv, None, "simple").unwrap();
    }

    #[test]
    fn generated_ids_avoid_existing_ones() {
        let p = Profile::from_json(
            r#"{"basics": {"name": "A B"}, "projects": [{"id": "project-2"}, {}, {}]}"#,
        )
        .unwrap();
        let ids: Vec<&str> = p.projects.iter().map(|p| p.id.as_str()).collect();
        assert_eq!(ids, ["project-2", "project-3", "project-4"]);
    }

    #[test]
    fn no_summary_means_empty_summary() {
        let p = Profile::from_json(r#"{"basics": {"name": "Ada Lovelace"}}"#).unwrap();
        assert_eq!(p.cv(DEFAULT_VERSION).unwrap().summary, "");
    }

    #[test]
    fn generated_ids_are_written() {
        let p = Profile::from_json(
            r#"{"basics": {"name": "A B"}, "education": [{"institution": "U"}],
                "projects": [{"name": "P"}, {"name": "Q"}], "work": [{"name": "W", "position": "X"}]}"#,
        )
        .unwrap();
        let written = serde_json::to_string(&p).unwrap();
        for id in ["education-1", "project-1", "project-2", "work-1"] {
            assert!(
                written.contains(&format!(r#""id":"{id}""#)),
                "{id} in {written}"
            );
        }
    }

    #[test]
    fn offer_text_is_read_and_written() {
        let p = Profile::from_json(
            r#"{ "basics": { "name": "A B" }, "x-cv": { "versions": [{ "id": "default", "offerText": "Stage Java" }] } }"#,
        )
        .unwrap();
        assert_eq!(p.extension.versions[0].offer_text, "Stage Java");
        let written: serde_json::Value = serde_json::to_value(&p).unwrap();
        assert_eq!(written["x-cv"]["versions"][0]["offerText"], "Stage Java");
        let empty = Profile::from_json(r#"{ "basics": { "name": "A B" } }"#).unwrap();
        let written: serde_json::Value = serde_json::to_value(&empty).unwrap();
        assert!(written["x-cv"]["versions"][0].get("offerText").is_none());
    }

    #[test]
    fn nothing_is_lost_on_rewrite() {
        let p = Profile::from_json(
            r#"{ "basics": { "name": "A B", "x-perso": 1, "location": { "city": "Lyon", "countryCode": "FR" } },
                 "work": [{ "id": "w", "name": "N", "position": "P", "url": "https://n.example" }],
                 "awards": [{ "title": "Prix" }], "meta": { "version": "v1" } }"#,
        )
        .unwrap();
        let written: serde_json::Value = serde_json::to_value(&p).unwrap();
        assert_eq!(written["basics"]["x-perso"], 1);
        assert_eq!(written["basics"]["location"]["countryCode"], "FR");
        assert_eq!(written["work"][0]["url"], "https://n.example");
        assert_eq!(written["awards"][0]["title"], "Prix");
        assert_eq!(written["meta"]["version"], "v1");
    }

    #[test]
    fn newer_format_refused() {
        let e = Profile::from_json(r#"{ "basics": { "name": "A B" }, "x-cv": { "format": 99 } }"#)
            .unwrap_err();
        assert_eq!(e, Error::NewerFormat(99));
        assert_eq!(
            e.to_string(),
            "ce profil est au format 99, plus récent que cet outil (format 1) : mettez l'outil à jour"
        );
    }

    #[test]
    fn written_profile_has_format_1() {
        let p = Profile::from_json(r#"{ "basics": { "name": "A B" } }"#).unwrap();
        assert_eq!(serde_json::to_value(&p).unwrap()["x-cv"]["format"], 1);
    }

    #[test]
    fn partial_json_resume_loads() {
        let p = Profile::from_json(
            r#"{"basics": {"name": "Ada Lovelace", "profiles": [{"network": "X", "username": "ada"}]}}"#,
        );
        assert!(p.is_ok(), "{p:?}");
    }

    #[test]
    fn newer_format_with_a_different_shape_refused() {
        let e = Profile::from_json(
            r#"{"basics": {"name": "A B"}, "x-cv": {"format": 2, "summaries": {"a": "b"}}}"#,
        )
        .unwrap_err();
        assert_eq!(e, Error::NewerFormat(2));
    }

    #[test]
    fn unknown_extension_fields_are_kept() {
        let p = Profile::from_json(
            r#"{"basics": {"name": "A B"}, "x-cv": {"x": 1,
                "summaries": [{"id": "s", "text": "t", "note": 2}],
                "versions": [{"id": "v", "summary": "s", "old": 3, "projects": []}]}}"#,
        )
        .unwrap();
        let w = serde_json::to_value(&p).unwrap();
        assert_eq!(w["x-cv"]["x"], 1);
        assert_eq!(w["x-cv"]["summaries"][0]["note"], 2);
        assert_eq!(w["x-cv"]["versions"][0]["old"], 3);
    }

    #[test]
    fn unknown_job_is_rejected() {
        let mut p = example();
        p.extension.jobs = vec!["Z9999".into()];
        let e = p.validate().unwrap_err();
        assert_eq!(e, Error::UnknownJob("Z9999".into()));
        assert_eq!(
            e.to_string(),
            "métier inconnu « Z9999 » : cherchez le code avec cv-outil metiers <intitulé>"
        );
    }

    fn settings_error(settings: Settings) -> Error {
        let mut p = example();
        p.extension.versions[0].settings = Some(settings);
        p.validate().unwrap_err()
    }

    #[test]
    fn invalid_color_is_rejected() {
        let e = settings_error(Settings {
            accent: Some("#12".into()),
            ..Default::default()
        });
        assert_eq!(e, Error::InvalidColor("#12".into()));
        assert_eq!(
            e.to_string(),
            "couleur invalide « #12 » : attendu #RRGGBB, ex. #1a4fa0"
        );
    }

    #[test]
    fn size_and_margins_out_of_range_are_rejected() {
        let size = settings_error(Settings {
            size: Some(40.0),
            ..Default::default()
        });
        assert!(matches!(size, Error::SettingOutOfRange { .. }));
        assert_eq!(
            size.to_string(),
            "taille du texte 40 hors limites : entre 8 et 12 pt"
        );
        let margin = settings_error(Settings {
            margins: Some(Margins {
                x: Some(0.1),
                y: None,
            }),
            ..Default::default()
        });
        assert!(matches!(margin, Error::SettingOutOfRange { .. }));
        assert_eq!(
            margin.to_string(),
            "marge 0.1 hors limites : entre 0.5 et 3 cm"
        );
    }

    #[test]
    fn unknown_section_is_rejected_in_sections_and_titles() {
        let e = settings_error(Settings {
            sections: Some(vec!["loisirs".into()]),
            ..Default::default()
        });
        assert_eq!(e, Error::UnknownSection("loisirs".into()));
        assert!(
            e.to_string()
                .starts_with("rubrique inconnue « loisirs » : education, projects")
        );
        let titles = [("loisirs".to_string(), "Loisirs".to_string())].into();
        let e = settings_error(Settings {
            titles: Some(titles),
            ..Default::default()
        });
        assert_eq!(e, Error::UnknownSection("loisirs".into()));
    }

    #[test]
    fn unknown_font_and_template_are_rejected_at_load() {
        let e = settings_error(Settings {
            font: Some("Comic Sans".into()),
            ..Default::default()
        });
        assert_eq!(e, Error::UnknownFont("Comic Sans".into()));
        assert!(e.to_string().contains("Lato"));
        let e = settings_error(Settings {
            font: Some("JetBrains Mono".into()),
            ..Default::default()
        });
        assert_eq!(e, Error::UnknownFont("JetBrains Mono".into()));
        let e = settings_error(Settings {
            template: Some("nope".into()),
            ..Default::default()
        });
        assert_eq!(e, Error::UnknownTemplate("nope".into()));
        assert!(e.to_string().contains("cv-outil modeles"));
    }

    #[test]
    fn unknown_job_in_a_version_is_rejected() {
        let mut p = example();
        p.extension.versions[0].jobs = Some(vec!["Z9999".into()]);
        assert_eq!(p.validate().unwrap_err(), Error::UnknownJob("Z9999".into()));
    }

    #[test]
    fn missing_name() {
        for json in [
            r#"{ "basics": { "name": " " } }"#,
            r#"{ "basics": {} }"#,
            "{}",
        ] {
            let e = Profile::from_json(json).unwrap_err();
            assert_eq!(e, Error::MissingName);
            assert_eq!(e.to_string(), "nom manquant");
        }
    }

    #[test]
    fn contrast_with_white_follows_wcag() {
        let ratio = |c: &str| (contrast_with_white(c).unwrap() * 10.0).round() / 10.0;
        assert_eq!(ratio("#ffffff"), 1.0);
        assert_eq!(ratio("#000000"), 21.0);
        assert_eq!(ratio("#f0c040"), 1.7);
        assert!(contrast_with_white("bleu").is_none());
        for (_, hex) in crate::profile::PALETTE {
            assert!(contrast_with_white(hex).unwrap() >= 4.5, "{hex}");
        }
        let e = check_contrast("#f0c040").unwrap_err();
        assert_eq!(
            e.to_string(),
            "Couleur trop claire : le texte serait difficile à lire (contraste 1,7:1, il faut au moins 4,5:1)."
        );
        assert!(check_contrast("#204060").is_ok());
    }

    #[test]
    fn offer_link_must_be_http() {
        let with_offer = |link: &str| {
            let mut p = example();
            p.extension.versions[0].offer = link.into();
            p.validate()
        };
        assert!(with_offer("https://exemple.fr/offre/42").is_ok());
        assert!(with_offer("http://exemple.fr/offre").is_ok());
        assert!(with_offer("").is_ok());
        for bad in ["exemple.fr/offre", "javascript:alert(1)"] {
            let e = with_offer(bad).unwrap_err();
            assert_eq!(e, Error::InvalidOfferLink);
            assert_eq!(
                e.to_string(),
                "Lien de l'offre invalide : il doit commencer par http:// ou https://"
            );
        }
    }

    #[test]
    fn duplicate_language_is_refused() {
        let profile = |a: &str, b: &str| {
            Profile::from_json(&format!(
                r#"{{ "basics": {{ "name": "A B" }}, "languages": [{{ "language": "{a}" }}, {{ "language": "{b}" }}] }}"#
            ))
        };
        let e = profile("Anglais", "anglais").unwrap_err();
        assert_eq!(e, Error::DuplicateLanguage("anglais".into()));
        assert_eq!(
            e.to_string(),
            "Langue en double : anglais (une seule ligne par langue)."
        );
        assert!(profile("Français", " francais ").is_err());
        assert!(profile("Anglais", "Allemand").is_ok());
        assert!(profile("", " ").is_ok());
    }

    #[test]
    fn given_name_equal_to_name_is_missing_name() {
        let json = r#"{ "basics": { "name": "Marie", "x-givenName": "Marie" } }"#;
        assert_eq!(Profile::from_json(json).unwrap_err(), Error::MissingName);
    }

    #[test]
    fn invalid_dates_fail_the_load() {
        let mut p = example();
        p.projects[0].period.start = "Été 2024".into();
        assert_eq!(
            p.validate().unwrap_err(),
            Error::InvalidDate {
                kind: "projet",
                id: "biblio".into(),
                value: "Été 2024".into()
            }
        );
    }

    #[test]
    fn invalid_json_is_reported() {
        assert!(matches!(
            Profile::from_json("{ pas du json"),
            Err(Error::InvalidJson(_))
        ));
    }

    #[test]
    fn ids_that_could_escape_the_output_dir_are_rejected() {
        for bad in ["../evil", "a/b", "", "é"] {
            let mut p = example();
            p.extension.versions[0].id = bad.into();
            assert_eq!(
                p.validate().unwrap_err(),
                Error::InvalidId {
                    kind: "version",
                    id: bad.into()
                }
            );
        }
    }

    #[test]
    fn duplicate_ids_are_rejected() {
        let mut p = example();
        p.projects[1].id = p.projects[0].id.clone();
        assert_eq!(
            p.validate().unwrap_err(),
            Error::DuplicateId {
                kind: "projet",
                id: p.projects[0].id.clone()
            }
        );
    }

    #[test]
    fn a_broken_version_fails_the_whole_profile() {
        let mut p = example();
        p.extension.versions.push(Version {
            id: "broken".into(),
            base: Some("nowhere".into()),
            projects: Some(vec![Selection::all("biblio")]),
            ..Default::default()
        });
        assert_eq!(
            p.validate().unwrap_err(),
            Error::UnknownVersion("nowhere".into())
        );
    }
}
