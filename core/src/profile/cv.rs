use serde::Serialize;
use unicode_normalization::UnicodeNormalization;

use super::{DEFAULT_VERSION, Settings};
use crate::render;

pub const DEFAULT_TEMPLATE: &str = "simple";

pub const SECTIONS: [&str; 10] = [
    "education",
    "projects",
    "experience",
    "skills",
    "languages",
    "certificates",
    "volunteer",
    "awards",
    "publications",
    "interests",
];

pub const SECTION_TITLES: [(&str, &str); 10] = [
    ("education", "Formation"),
    ("projects", "Projets"),
    ("experience", "Expérience professionnelle"),
    ("skills", "Compétences"),
    ("languages", "Langues"),
    ("certificates", "Certifications"),
    ("volunteer", "Bénévolat"),
    ("awards", "Prix et distinctions"),
    ("publications", "Publications"),
    ("interests", "Centres d'intérêt"),
];

#[derive(Debug, Clone, Serialize)]
pub struct Identity {
    pub first_name: String,
    pub last_name: String,
    pub title: String,
    pub city: String,
    pub phone: String,
    pub email: String,
    pub links: Vec<Link>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub photo: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Link {
    pub label: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Entry {
    pub id: String,
    pub title: String,
    pub place: String,
    pub dates: String,
    pub bullets: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SkillGroup {
    pub category: String,
    pub items: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct LanguageLevel {
    pub language: String,
    pub level: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Cv {
    pub identity: Identity,
    pub summary: String,
    pub education: Vec<Entry>,
    pub projects: Vec<Entry>,
    pub experience: Vec<Entry>,
    pub skills: Vec<SkillGroup>,
    pub languages: Vec<LanguageLevel>,
    pub certificates: Vec<Entry>,
    pub volunteer: Vec<Entry>,
    pub awards: Vec<Entry>,
    pub publications: Vec<Entry>,
    pub interests: Vec<SkillGroup>,
    pub settings: Settings,
    pub spacing: f64,
}

impl Cv {
    pub fn template(&self) -> &str {
        self.settings
            .template
            .as_deref()
            .unwrap_or(DEFAULT_TEMPLATE)
    }

    pub fn file_name(&self, version: &str) -> String {
        let mut n = format!(
            "CV {} {}",
            self.identity.first_name, self.identity.last_name
        );
        if version != DEFAULT_VERSION {
            n += &format!(" {version}");
        }
        n.split(|c: char| c.is_whitespace() || "/\\:".contains(c))
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join("_")
    }

    pub fn visible_sections(&self) -> Vec<String> {
        let defaults = render::info(self.template()).map(|i| i.settings);
        let settings = self.settings.over(&defaults.unwrap_or_default());
        settings.sections.unwrap_or_default()
    }

    pub fn text(&self) -> String {
        let mut t = vec![self.identity.title.clone(), self.summary.clone()];
        for key in self.visible_sections() {
            let entries: &[Entry] = match key.as_str() {
                "education" => &self.education,
                "projects" => &self.projects,
                "experience" => &self.experience,
                "certificates" => &self.certificates,
                "volunteer" => &self.volunteer,
                "awards" => &self.awards,
                "publications" => &self.publications,
                "skills" => {
                    t.extend(self.skills.iter().flat_map(|s| s.items.clone()));
                    &[]
                }
                "interests" => {
                    t.extend(self.interests.iter().flat_map(|s| s.items.clone()));
                    &[]
                }
                "languages" => {
                    t.extend(self.languages.iter().map(|l| l.language.clone()));
                    &[]
                }
                _ => &[],
            };
            for e in entries {
                t.extend([e.title.clone(), e.place.clone()]);
                t.extend(e.bullets.iter().cloned());
            }
        }
        t.join("\n").nfc().collect()
    }
}

#[cfg(test)]
mod tests {
    use crate::profile::{DEFAULT_VERSION, example};

    #[test]
    fn file_name_follows_identity_and_version() {
        let p = example();
        let mut cv = p.cv(DEFAULT_VERSION).unwrap();
        assert_eq!(cv.file_name(DEFAULT_VERSION), "CV_Camille_MARTIN");
        assert_eq!(cv.file_name("backend"), "CV_Camille_MARTIN_backend");
        cv.identity.first_name = "Jean  Paul".into();
        cv.identity.last_name = "D/U:P\\ONT".into();
        assert_eq!(cv.file_name(DEFAULT_VERSION), "CV_Jean_Paul_D_U_P_ONT");
    }
}
