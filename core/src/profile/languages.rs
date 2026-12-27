use super::comparable;

const LANGUAGES: &str = include_str!("languages.txt");

pub fn language_names() -> impl Iterator<Item = &'static str> {
    LANGUAGES.lines()
}

pub fn canonical_language(name: &str) -> Option<&'static str> {
    let key = comparable(name);
    language_names().find(|known| comparable(known) == key)
}
