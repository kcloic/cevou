use cv_core::profile::{PALETTE, SECTION_TITLES, check_contrast, check_settings};
use cv_core::render;
use serde_json::{Map, Value, json};
use wasm_bindgen::prelude::*;

use crate::edit::{chain, chain_ids, parse, pretty, versions};
use crate::versions::{completed, explicit, find_mut};

const KEYS: [&str; 8] = [
    "template",
    "accent",
    "font",
    "size",
    "margins.x",
    "margins.y",
    "sections",
    "photo",
];

fn own(version: &Value, key: &str) -> bool {
    let found = match key {
        "photo" => &version["photo"],
        _ => key
            .split('.')
            .fold(&version["settings"], |at, part| &at[part]),
    };
    !found.is_null()
}

fn profile_has(p: &Value, key: &str) -> bool {
    key != "photo"
        && !key
            .split('.')
            .fold(&p["x-cv"]["settings"], |at, part| &at[part])
            .is_null()
}

#[wasm_bindgen(js_name = settingsOf)]
pub fn settings_of(json: &str, version: &str) -> Result<String, String> {
    let p = parse(json)?;
    let core = completed(&p)?;
    let cv = core.cv(version).map_err(|e| e.to_string())?;
    let info = render::info(cv.template()).ok_or("modèle introuvable")?;
    let resolved = cv.settings.over(&info.settings);
    let photo = core
        .resolved_version(version)
        .map_err(|e| e.to_string())?
        .photo
        .unwrap_or(true);
    let chain = chain(&p, version);
    let mut origins = Map::new();
    let mut elsewhere = Map::new();
    for key in KEYS {
        let origin = match chain.iter().position(|v| own(v, key)) {
            Some(0) => "own".to_string(),
            Some(i) => format!("base:{}", chain[i]["id"].as_str().unwrap_or_default()),
            None if profile_has(&p, key) => "profile".into(),
            None => "template".into(),
        };
        origins.insert(key.into(), json!(origin));
        let others: Vec<&Value> = versions(&p)
            .into_iter()
            .filter(|v| v["id"] != version && own(v, key))
            .map(|v| &v["id"])
            .collect();
        elsewhere.insert(key.into(), json!(others));
    }
    let mut values = serde_json::to_value(&resolved).expect("settings always serialize");
    values["photo"] = json!(photo);
    values["template"] = json!(cv.template());
    Ok(json!({
        "values": values,
        "origins": origins,
        "elsewhere": elsewhere,
        "templatePhoto": info.photo,
    })
    .to_string())
}

fn remove_path(root: &mut Value, path: &[&str]) {
    let Some((leaf, parents)) = path.split_last() else {
        return;
    };
    if let Some(parent) = parents.first() {
        if let Some(child) = root.get_mut(*parent) {
            remove_path(child, &path[1..]);
            if child.as_object().is_some_and(Map::is_empty) {
                root.as_object_mut().map(|o| o.remove(*parent));
            }
        }
    } else if let Some(o) = root.as_object_mut() {
        o.remove(*leaf);
    }
}

fn set_path(root: &mut Value, path: &[&str], value: Value) {
    let mut at = root;
    for part in path {
        if !at.is_object() {
            *at = json!({});
        }
        at = &mut at[*part];
    }
    *at = value;
}

#[wasm_bindgen(js_name = defaultTitles)]
pub fn default_titles() -> String {
    Value::Object(
        SECTION_TITLES
            .iter()
            .map(|(key, title)| (key.to_string(), json!(title)))
            .collect(),
    )
    .to_string()
}

#[wasm_bindgen]
pub fn palette() -> String {
    json!(PALETTE).to_string()
}

#[wasm_bindgen(js_name = setSetting)]
pub fn set_setting(
    json: &str,
    version: &str,
    key: &str,
    value: Option<String>,
    everywhere: bool,
) -> Result<String, String> {
    let value: Option<Value> = value
        .map(|v| serde_json::from_str(&v).map_err(|e| format!("valeur invalide : {e}")))
        .transpose()?
        .filter(|v: &Value| !v.is_null());
    if key == "sections"
        && value
            .as_ref()
            .is_some_and(|v| v.as_array().is_some_and(Vec::is_empty))
    {
        return Err("Gardez au moins une rubrique.".into());
    }
    if key == "accent"
        && let Some(color) = value.as_ref().and_then(Value::as_str)
    {
        check_contrast(color).map_err(|e| e.to_string())?;
    }
    let mut p = parse(json)?;
    explicit(&mut p)?;
    let path: Vec<&str> = key.split('.').collect();
    if key == "photo" {
        let v = find_mut(&mut p, version)?;
        match value {
            Some(value) => v["photo"] = value,
            None => remove_path(v, &path),
        }
    } else {
        let mut in_version = vec!["settings"];
        in_version.extend(&path);
        let mut in_profile = vec!["x-cv", "settings"];
        in_profile.extend(&path);
        if everywhere {
            for id in chain_ids(&p, version) {
                remove_path(find_mut(&mut p, &id)?, &in_version);
            }
        }
        let (root, path) = if everywhere {
            (&mut p, in_profile)
        } else {
            (find_mut(&mut p, version)?, in_version)
        };
        match value {
            Some(value) => set_path(root, &path, value),
            None => remove_path(root, &path),
        }
    }
    let core = completed(&p)?;
    let own = core
        .version(version)
        .map_err(|e| e.to_string())?
        .settings
        .clone()
        .unwrap_or_default();
    for settings in [&core.extension.settings, &own] {
        check_settings(settings).map_err(|e| e.to_string())?;
    }
    Ok(pretty(&p))
}

#[cfg(test)]
mod tests {
    use super::*;
    use cv_core::profile::Profile;
    use serde_json::{Value, json};

    const EXAMPLE: &str = include_str!("../../example/profile.json");

    fn value(json: &str) -> Value {
        serde_json::from_str(json).unwrap()
    }

    fn with(edit: impl FnOnce(&mut Value)) -> String {
        let mut p = value(EXAMPLE);
        edit(&mut p);
        p.to_string()
    }

    #[test]
    fn origins_follow_the_chain() {
        let s = value(&settings_of(EXAMPLE, "backend").unwrap());
        assert_eq!(s["origins"]["template"], "template");
        assert_eq!(s["values"]["template"], "simple");
        assert_eq!(s["values"]["accent"], "#1a4fa0");
        assert_eq!(s["values"]["margins"], json!({ "x": 1.1, "y": 1.0 }));
        let p = with(|p| {
            p["x-cv"]["versions"][0]["settings"] = json!({ "template": "creatif" });
            p["x-cv"]["settings"] = json!({ "accent": "#204060" });
            p["x-cv"]["versions"][1]["settings"] = json!({ "margins": { "x": 2.0 } });
        });
        let s = value(&settings_of(&p, "backend").unwrap());
        assert_eq!(s["origins"]["template"], "base:default");
        assert_eq!(s["values"]["template"], "creatif");
        assert_eq!(s["origins"]["accent"], "profile");
        assert_eq!(s["origins"]["margins.x"], "own");
        assert_eq!(s["origins"]["margins.y"], "template");
        assert_eq!(s["values"]["margins"]["x"], 2.0);
        assert_eq!(s["origins"]["photo"], "template");
        assert_eq!(s["values"]["photo"], true);
        assert_eq!(s["templatePhoto"], true);
        let d = value(&settings_of(&p, "default").unwrap());
        assert_eq!(d["origins"]["template"], "own");
        assert_eq!(d["elsewhere"]["margins.x"], json!(["backend"]));
    }

    fn set(json: &str, version: &str, key: &str, value: Option<Value>, all: bool) -> String {
        set_setting(json, version, key, value.map(|v| v.to_string()), all).unwrap()
    }

    fn version<'a>(p: &'a Value, id: &str) -> &'a Value {
        p["x-cv"]["versions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|v| v["id"] == id)
            .unwrap()
    }

    #[test]
    fn setting_goes_to_the_version_or_to_all() {
        let one = set(
            EXAMPLE,
            "backend",
            "template",
            Some(json!("creatif")),
            false,
        );
        assert_eq!(
            version(&value(&one), "backend")["settings"]["template"],
            "creatif"
        );
        let cv = Profile::from_json(&one).unwrap().cv("backend").unwrap();
        assert_eq!(cv.template(), "creatif");
        let all = set(&one, "backend", "template", Some(json!("moderne")), true);
        let v = value(&all);
        assert_eq!(v["x-cv"]["settings"]["template"], "moderne");
        assert!(version(&v, "backend").get("settings").is_none());
        let kept = set(&one, "default", "template", Some(json!("moderne")), true);
        let s = value(&settings_of(&kept, "default").unwrap());
        assert_eq!(s["elsewhere"]["template"], json!(["backend"]));
        let back = set(&one, "backend", "template", None, false);
        assert!(version(&value(&back), "backend").get("settings").is_none());
    }

    #[test]
    fn everywhere_wins_over_the_base_version() {
        let base = set(EXAMPLE, "default", "accent", Some(json!("#7a1f2b")), false);
        let all = set(&base, "backend", "accent", Some(json!("#1f3a5f")), true);
        for id in ["default", "backend"] {
            let s = value(&settings_of(&all, id).unwrap());
            assert_eq!(s["values"]["accent"], "#1f3a5f", "{id}");
            assert_eq!(s["origins"]["accent"], "profile", "{id}");
        }
        let none = set(&base, "backend", "accent", None, true);
        let s = value(&settings_of(&none, "backend").unwrap());
        assert_eq!(s["origins"]["accent"], "template");
    }

    #[test]
    fn photo_is_per_version() {
        let off = set(EXAMPLE, "backend", "photo", Some(json!(false)), true);
        let v = value(&off);
        assert_eq!(version(&v, "backend")["photo"], false);
        assert!(v["x-cv"]["settings"].get("photo").is_none());
        let back = set(&off, "backend", "photo", None, false);
        assert!(version(&value(&back), "backend").get("photo").is_none());
    }

    #[test]
    fn one_margin_only() {
        let p = set(EXAMPLE, "backend", "margins.x", Some(json!(2.0)), false);
        assert_eq!(
            version(&value(&p), "backend")["settings"],
            json!({ "margins": { "x": 2.0 } })
        );
        let s = value(&settings_of(&p, "backend").unwrap());
        assert_eq!(s["values"]["margins"], json!({ "x": 2.0, "y": 1.0 }));
    }

    #[test]
    fn invalid_values_are_refused() {
        let e = set_setting(EXAMPLE, "backend", "size", Some("14".into()), false).unwrap_err();
        assert_eq!(e, "taille du texte 14 hors limites : entre 8 et 12 pt");
        let e = set_setting(EXAMPLE, "backend", "sections", Some("[]".into()), false).unwrap_err();
        assert_eq!(e, "Gardez au moins une rubrique.");
    }

    #[test]
    fn low_contrast_accent_is_refused_on_write() {
        let e = set_setting(
            EXAMPLE,
            "backend",
            "accent",
            Some(r##""#f0c040""##.into()),
            false,
        );
        assert_eq!(
            e.unwrap_err(),
            "Couleur trop claire : le texte serait difficile à lire (contraste 1,7:1, il faut au moins 4,5:1)."
        );
        let ok = set(EXAMPLE, "backend", "accent", Some(json!("#204060")), false);
        assert_eq!(
            version(&value(&ok), "backend")["settings"]["accent"],
            "#204060"
        );
        let old = with(|p| p["x-cv"]["settings"] = json!({ "accent": "#f0c040" }));
        assert!(Profile::from_json(&old).is_ok());
        assert_eq!(
            value(&settings_of(&old, "backend").unwrap())["values"]["accent"],
            "#f0c040"
        );
        let colours: Vec<(String, String)> = serde_json::from_str(&palette()).unwrap();
        assert_eq!(colours[0], ("Bleu marine".into(), "#1f3a5f".into()));
        assert_eq!(colours.len(), 8);
    }

    #[test]
    fn titles_and_sections() {
        let renamed = set(
            EXAMPLE,
            "default",
            "titles.projects",
            Some(json!("Réalisations")),
            false,
        );
        let cv = Profile::from_json(&renamed).unwrap().cv("default").unwrap();
        assert_eq!(cv.settings.titles.unwrap()["projects"], "Réalisations");
        let cleared = set(&renamed, "default", "titles.projects", None, false);
        let cv = Profile::from_json(&cleared).unwrap().cv("default").unwrap();
        assert!(
            cv.settings
                .titles
                .is_none_or(|t| !t.contains_key("projects"))
        );
        let titles: Value = serde_json::from_str(&default_titles()).unwrap();
        assert_eq!(titles["projects"], "Projets");
        assert_eq!(titles.as_object().unwrap().len(), 10);
        let sections = set(
            EXAMPLE,
            "backend",
            "sections",
            Some(json!(["projects", "experience"])),
            false,
        );
        let s = value(&settings_of(&sections, "backend").unwrap());
        assert_eq!(s["values"]["sections"], json!(["projects", "experience"]));
    }

    #[test]
    fn settings_work_on_an_unfinished_profile() {
        let empty = crate::edit::empty_profile();
        let s = value(&settings_of(&empty, "default").unwrap());
        assert_eq!(s["values"]["template"], "simple");
        let chosen = set(&empty, "default", "template", Some(json!("creatif")), false);
        assert_eq!(
            version(&value(&chosen), "default")["settings"]["template"],
            "creatif"
        );
        let e = set_setting(&empty, "default", "size", Some("14".into()), false).unwrap_err();
        assert_eq!(e, "taille du texte 14 hors limites : entre 8 et 12 pt");
        let cleared = set(EXAMPLE, "backend", "size", Some(Value::Null), false);
        assert!(
            version(&value(&cleared), "backend")
                .get("settings")
                .is_none()
        );
    }
}
