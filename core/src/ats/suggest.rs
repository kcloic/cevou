use super::SkillCatalog;
use crate::Error;
use crate::profile::{Entry, Profile, Selection, Version};

const MAX_PROJECTS: usize = 4;

pub const NO_MATCHING_PROJECT: &str = "Aucun de vos projets ne correspond aux compétences de l'offre : ils sont repris tels quels. Le score ci-dessous montre ce qui manque.";

impl SkillCatalog {
    fn rank<'a>(&self, offer_weights: &[usize], entries: &'a [Entry]) -> Vec<(&'a Entry, usize)> {
        let mut ranked: Vec<_> = entries
            .iter()
            .map(|e| {
                let text = [&e.title, &e.place]
                    .into_iter()
                    .chain(&e.bullets)
                    .cloned()
                    .collect::<Vec<_>>()
                    .join(" ");
                let score: usize = self
                    .weights(&text)
                    .iter()
                    .zip(offer_weights)
                    .filter(|&(&w, _)| w > 0)
                    .map(|(_, &o)| o)
                    .sum();
                (e, score)
            })
            .collect();
        ranked.sort_by_key(|e| std::cmp::Reverse(e.1));
        ranked
    }

    pub fn suggest_version(
        &self,
        profile: &Profile,
        offer: &str,
        id: &str,
        base: &str,
    ) -> Result<Version, Error> {
        if profile.version(id).is_ok() {
            return Err(Error::VersionExists(id.into()));
        }
        profile.version(base)?;
        let offer = self.offer_weights(offer);
        let project_entries = profile.project_entries()?;
        let work_entries = profile.work_entries()?;
        let projects: Vec<_> = self
            .rank(&offer, &project_entries)
            .into_iter()
            .filter(|p| p.1 > 0)
            .take(MAX_PROJECTS)
            .collect();
        if projects.is_empty() {
            return Ok(Version {
                id: id.into(),
                base: Some(base.into()),
                notes: "Proposée d'après l'offre : aucun projet ne correspond.".into(),
                ..Default::default()
            });
        }
        let experience = self.rank(&offer, &work_entries);
        let scores = |v: &[(&Entry, usize)]| {
            v.iter()
                .map(|(e, s)| format!("{}={s}", e.id))
                .collect::<Vec<_>>()
                .join(" ")
        };
        let ids = |v: &[(&Entry, usize)]| v.iter().map(|(e, _)| Selection::all(&e.id)).collect();
        Ok(Version {
            id: id.into(),
            base: Some(base.into()),
            notes: format!(
                "Proposée d'après l'offre. Scores : {} | {}",
                scores(&projects),
                scores(&experience)
            ),
            projects: Some(ids(&projects)),
            work: Some(ids(&experience)),
            ..Default::default()
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::{DEFAULT_VERSION, example};

    const OFFER: &str =
        "Stage développeur backend Java Spring Boot, API REST, PostgreSQL, Docker, Kubernetes.";

    #[test]
    fn suggestion_puts_the_best_matching_project_first_and_renders() {
        let mut p = example();
        let v = SkillCatalog::default()
            .suggest_version(&p, OFFER, "acme", DEFAULT_VERSION)
            .unwrap();
        let projects = v.projects.clone().unwrap();
        assert_eq!(projects[0].id, "biblio");
        assert!(projects.len() <= MAX_PROJECTS);
        p.extension.versions.push(v);
        p.validate().unwrap();
    }

    #[test]
    fn refuses_existing_ids_unknown_bases_and_unrelated_offers() {
        let p = example();
        let t = SkillCatalog::default();
        assert_eq!(
            t.suggest_version(&p, OFFER, DEFAULT_VERSION, DEFAULT_VERSION)
                .unwrap_err(),
            Error::VersionExists(DEFAULT_VERSION.into())
        );
        assert_eq!(
            t.suggest_version(&p, OFFER, "acme", "nope").unwrap_err(),
            Error::UnknownVersion("nope".into())
        );
    }

    #[test]
    fn unrelated_offer_keeps_the_base_choices() {
        let mut p = example();
        let v = SkillCatalog::default()
            .suggest_version(&p, "Boulanger, pâtisserie", "acme", "backend")
            .unwrap();
        assert_eq!(v.base.as_deref(), Some("backend"));
        assert!(v.projects.is_none() && v.work.is_none());
        p.extension.versions.push(v);
        p.validate().unwrap();
        let shown = |id: &str| serde_json::to_string(&p.cv(id).unwrap()).unwrap();
        assert_eq!(shown("acme"), shown("backend"));
    }
}
