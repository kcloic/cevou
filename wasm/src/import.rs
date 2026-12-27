use cv_core::import;
use cv_core::profile::{DEFAULT_VERSION, FORMAT};
use serde_json::{Value, json};
use wasm_bindgen::prelude::*;

use crate::edit::{parse, pretty, with_ids};
use crate::versions::new_summary;

#[wasm_bindgen(js_name = importPdf)]
pub fn import_pdf(bytes: &[u8]) -> Result<String, String> {
    let imported = import::import(bytes).map_err(|e| e.to_string())?;
    let mut profile = imported.profile;
    profile["x-cv"] = json!({ "format": FORMAT });
    let mut text = with_ids(&pretty(&profile))?;
    if !imported.summary.is_empty() {
        let mut p = parse(&new_summary(&text, DEFAULT_VERSION)?)?;
        if let Some(last) = p["x-cv"]["summaries"]
            .as_array_mut()
            .and_then(|all| all.last_mut())
        {
            last["text"] = Value::String(imported.summary);
        }
        text = pretty(&p);
    }
    Ok(json!({ "profile": text, "leftovers": imported.leftovers }).to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use cv_core::profile::Profile;

    const ONE_COLUMN: &[u8] = include_bytes!("../../core/src/import/fixtures/one-column.pdf");

    #[test]
    fn imported_profile_is_complete() {
        let out = parse(&import_pdf(ONE_COLUMN).unwrap()).unwrap();
        let text = out["profile"].as_str().unwrap();
        Profile::from_json(text).unwrap();
        let p = parse(text).unwrap();
        assert!(p["work"][0]["id"].as_str().is_some_and(|id| !id.is_empty()));
        let cv = Profile::from_json(text)
            .unwrap()
            .cv(DEFAULT_VERSION)
            .unwrap();
        let shown = serde_json::to_string(&cv).unwrap();
        for wanted in [
            "Assistante rigoureuse",
            "Menuiserie Exemple",
            "Lycée Ampère",
        ] {
            assert!(shown.contains(wanted), "{wanted}");
        }
        assert_eq!(out["leftovers"].as_array().unwrap().len(), 4);
    }

    #[test]
    fn unreadable_file_gives_the_message() {
        assert_eq!(
            import_pdf(b"%PDF-").unwrap_err(),
            "Ce PDF n'a pas pu être lu."
        );
    }
}
