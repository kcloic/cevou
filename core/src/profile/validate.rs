use std::collections::HashSet;

use super::{DEFAULT_VERSION, FORMAT, Profile, Summary, Version};
use crate::Error;
use crate::ats::is_known_job;

impl Profile {
    pub fn from_json(json: &str) -> Result<Profile, Error> {
        let invalid = |e: serde_json::Error| Error::InvalidJson(e.to_string());
        let value: serde_json::Value = serde_json::from_str(json).map_err(invalid)?;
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

    fn complete(&mut self) {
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
        if self.basics.name.trim().is_empty() {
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
        self.education_entries()?;
        self.project_entries()?;
        self.work_entries()?;
        for v in &x.versions {
            self.cv(&v.id)?;
        }
        Ok(())
    }
}

fn fill_ids<'a>(prefix: &str, ids: impl Iterator<Item = &'a mut String>) {
    for (n, id) in ids.enumerate() {
        if id.is_empty() {
            *id = format!("{prefix}-{}", n + 1);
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::{Selection, example};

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
