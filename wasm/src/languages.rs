use cv_core::profile;
use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = languageNames)]
pub fn language_names() -> Vec<String> {
    profile::language_names().map(String::from).collect()
}

#[wasm_bindgen(js_name = canonicalLanguage)]
pub fn canonical_language(name: &str) -> Option<String> {
    profile::canonical_language(name).map(String::from)
}

#[cfg(test)]
mod tests {
    use super::*;
    use cv_core::profile::comparable;

    #[test]
    fn language_list_is_clean() {
        let names = language_names();
        assert!((70..=90).contains(&names.len()), "{}", names.len());
        let keys: Vec<String> = names.iter().map(|n| comparable(n)).collect();
        let mut sorted = keys.clone();
        sorted.sort();
        sorted.dedup();
        assert_eq!(keys, sorted, "sorted without duplicates");
        assert!(names.iter().all(|n| n.starts_with(char::is_uppercase)));
        for wanted in [
            "Breton",
            "Occitan",
            "Alsacien",
            "Basque",
            "Corse",
            "Créole guadeloupéen",
            "Créole martiniquais",
            "Créole réunionnais",
            "Langue des signes française (LSF)",
            "Langue des signes américaine (ASL)",
            "Langue des signes britannique (BSL)",
            "Latin",
            "Grec ancien",
            "Espagnol",
        ] {
            assert!(names.iter().any(|n| n == wanted), "{wanted}");
        }
    }

    #[test]
    fn canonical_names() {
        let canon = |n: &str| canonical_language(n);
        assert_eq!(canon("anglais").as_deref(), Some("Anglais"));
        assert_eq!(canon(" FRANCAIS ").as_deref(), Some("Français"));
        assert_eq!(
            canon("langue des signes française (lsf)").as_deref(),
            Some("Langue des signes française (LSF)")
        );
        assert_eq!(canon("Créole haïtien du Nord"), None);
        assert_eq!(canon(""), None);
    }
}
