mod cv;
mod dates;
mod model;
mod resolve;
mod schema;
mod validate;

pub use cv::{Cv, Entry, Identity, LanguageLevel, Link, SkillGroup};
pub use dates::Period;
pub use model::*;
pub use schema::schema;

pub const DEFAULT_VERSION: &str = "default";

#[cfg(test)]
pub(crate) fn example() -> Profile {
    Profile::from_json(include_str!("../../../example/profile.json")).unwrap()
}
