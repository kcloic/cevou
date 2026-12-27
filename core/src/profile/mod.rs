mod cv;
mod dates;
mod languages;
mod model;
mod resolve;
mod schema;
mod validate;

pub use cv::{
    Cv, DEFAULT_TEMPLATE, Entry, Identity, LanguageLevel, Link, SECTION_TITLES, SECTIONS,
    SkillGroup,
};
pub use dates::Period;
pub use languages::{canonical_language, language_names};
pub use model::*;
pub use resolve::split_name;
pub use schema::schema;
pub use validate::{
    check_contrast, check_offer_link, check_settings, comparable, contrast_with_white, strip_nulls,
};

pub const DEFAULT_VERSION: &str = "default";

#[cfg(test)]
pub(crate) fn example() -> Profile {
    Profile::from_json(include_str!("../../../example/profile.json")).unwrap()
}

#[cfg(test)]
pub(crate) fn example_with(extra: serde_json::Value) -> Result<Profile, crate::Error> {
    let mut value = serde_json::to_value(example()).unwrap();
    value
        .as_object_mut()
        .unwrap()
        .extend(extra.as_object().unwrap().clone());
    Profile::from_json(&value.to_string())
}

#[cfg(test)]
pub(crate) fn extra_sections() -> serde_json::Value {
    serde_json::json!({
        "certificates": [{"name": "ISO 27001 Lead Implementer", "issuer": "PECB", "date": "2025-06", "url": "https://pecb.com"}],
        "volunteer": [{"organization": "Restos du Cœur", "position": "Bénévole logistique", "startDate": "2023-01", "highlights": ["Tri des dons"]}],
        "awards": [{"title": "Prix du meilleur projet", "awarder": "Université de Lyon", "date": "2024", "summary": "Projet Biblio+"}],
        "publications": [{"name": "Analyse de logs en Rust", "publisher": "Blog technique", "releaseDate": "2025-03-01"}],
        "interests": [{"name": "Escalade", "keywords": ["bloc", "falaise"]}]
    })
}
