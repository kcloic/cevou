use serde::Serialize;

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
}

impl Cv {
    pub fn text(&self) -> String {
        let mut t = vec![self.identity.title.clone(), self.summary.clone()];
        for e in self
            .education
            .iter()
            .chain(&self.projects)
            .chain(&self.experience)
        {
            t.extend([e.title.clone(), e.place.clone()]);
            t.extend(e.bullets.iter().cloned());
        }
        for s in &self.skills {
            t.extend(s.items.iter().cloned());
        }
        for l in &self.languages {
            t.push(l.language.clone());
        }
        t.join("\n")
    }
}
