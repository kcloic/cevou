use cv_core::profile::{DEFAULT_VERSION, Profile, Version, check_offer_link};
use serde_json::{Value, json};
use wasm_bindgen::prelude::*;

use unicode_normalization::UnicodeNormalization;
use unicode_normalization::char::is_combining_mark;

use crate::edit::{chain, entries, parse, pretty, push, versions};

pub(crate) const NAME_ERROR: &str =
    "Donnez un nom à la version (au moins une lettre ou un chiffre).";

fn slug(name: &str) -> String {
    let plain: String = name
        .nfd()
        .filter(|c| !is_combining_mark(*c))
        .flat_map(char::to_lowercase)
        .map(|c| match c {
            'œ' => "oe".into(),
            'æ' => "ae".into(),
            'ß' => "ss".into(),
            c if c.is_ascii_alphanumeric() => c.to_string(),
            _ => "-".into(),
        })
        .collect();
    plain
        .split('-')
        .filter(|part| !part.is_empty())
        .collect::<Vec<_>>()
        .join("-")
}

fn ids(p: &Value) -> Vec<String> {
    let all = versions(p);
    if all.is_empty() {
        return vec![DEFAULT_VERSION.into()];
    }
    all.iter()
        .filter_map(|v| v["id"].as_str().map(String::from))
        .collect()
}

pub(crate) fn free_id(p: &Value, name: &str, current: Option<&str>) -> Result<String, String> {
    let wanted = slug(name);
    if wanted.is_empty() {
        return Err(NAME_ERROR.into());
    }
    if current == Some(DEFAULT_VERSION) {
        return Ok(DEFAULT_VERSION.into());
    }
    let taken: Vec<String> = ids(p)
        .into_iter()
        .filter(|id| Some(id.as_str()) != current)
        .collect();
    Ok((1..)
        .map(|n| match n {
            1 => wanted.clone(),
            n => format!("{wanted}-{n}"),
        })
        .find(|id| !taken.contains(id))
        .expect("an unused number exists"))
}

pub(crate) fn explicit(p: &mut Value) -> Result<(), String> {
    if !versions(p).is_empty() {
        return Ok(());
    }
    let core = completed(p)?;
    let x = &core.extension;
    if p["x-cv"]["summaries"].as_array().is_none_or(Vec::is_empty) && !x.summaries.is_empty() {
        p["x-cv"]["summaries"] = json!(x.summaries);
    }
    p["x-cv"]["versions"] = json!(x.versions);
    Ok(())
}

pub(crate) fn completed(p: &Value) -> Result<Profile, String> {
    let mut core: Profile =
        serde_json::from_value(p.clone()).map_err(|e| format!("profil invalide : {e}"))?;
    core.complete();
    Ok(core)
}

pub(crate) fn find_mut<'a>(p: &'a mut Value, id: &str) -> Result<&'a mut Value, String> {
    p["x-cv"]["versions"]
        .as_array_mut()
        .and_then(|all| all.iter_mut().find(|v| v["id"] == id))
        .ok_or_else(|| format!("version inconnue : {id}"))
}

#[wasm_bindgen(js_name = versionId)]
pub fn version_id(json: &str, name: &str, current: Option<String>) -> Result<String, String> {
    free_id(&parse(json)?, name, current.as_deref())
}

#[wasm_bindgen(js_name = addVersion)]
pub fn add_version(json: &str, from: &str, name: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    let id = free_id(&p, name, None)?;
    explicit(&mut p)?;
    push(
        &mut p["x-cv"],
        "versions",
        json!({ "id": id, "name": name.trim(), "base": from }),
    );
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = renameVersion)]
pub fn rename_version(json: &str, id: &str, name: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    let new = free_id(&p, name, Some(id))?;
    explicit(&mut p)?;
    let v = find_mut(&mut p, id)?;
    v["name"] = json!(name.trim());
    v["id"] = json!(new);
    for v in p["x-cv"]["versions"].as_array_mut().into_iter().flatten() {
        if v["base"] == id {
            v["base"] = json!(new);
        }
    }
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = heirsOf)]
pub fn heirs_of(json: &str, id: &str) -> Result<Vec<String>, String> {
    let p = parse(json)?;
    Ok(versions(&p)
        .into_iter()
        .filter(|v| v["base"] == id)
        .filter_map(|v| v["id"].as_str().map(String::from))
        .collect())
}

#[wasm_bindgen(js_name = removeVersion)]
pub fn remove_version(json: &str, id: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    let typed = |v: &Value| {
        serde_json::from_value::<Version>(v.clone()).map_err(|e| format!("profil invalide : {e}"))
    };
    if id == DEFAULT_VERSION {
        return Err("la version default ne se supprime pas".into());
    }
    let removed = typed(find_mut(&mut p, id)?)?;
    let all = p["x-cv"]["versions"]
        .as_array_mut()
        .expect("find_mut found the list");
    for v in all.iter_mut().filter(|v| v["base"] == id) {
        let heir = typed(v)?.inherit(&removed);
        *v = serde_json::to_value(heir).expect("a version always serializes");
    }
    all.retain(|v| v["id"] != id);
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = baseChoices)]
pub fn base_choices(json: &str, id: &str) -> Result<Vec<String>, String> {
    let p = parse(json)?;
    Ok(ids(&p)
        .into_iter()
        .filter(|v| v != id && !chain(&p, v).iter().any(|w| w["id"] == id))
        .collect())
}

#[wasm_bindgen(js_name = setVersionField)]
pub fn set_version_field(
    json: &str,
    version: &str,
    key: &str,
    value: Option<String>,
) -> Result<String, String> {
    if key == "offer" {
        check_offer_link(value.as_deref().unwrap_or_default()).map_err(|e| e.to_string())?;
    }
    let mut p = parse(json)?;
    explicit(&mut p)?;
    let v = find_mut(&mut p, version)?;
    match value.filter(|v| !v.is_empty()) {
        Some(value) => v[key] = json!(value),
        None => {
            v.as_object_mut().map(|v| v.remove(key));
        }
    }
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = newSummary)]
pub fn new_summary(json: &str, version: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    explicit(&mut p)?;
    let taken: Vec<String> = p["x-cv"]["summaries"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|s| s["id"].as_str().map(String::from))
        .collect();
    let id = (1..)
        .map(|n| match n {
            1 => version.to_string(),
            n => format!("{version}-{n}"),
        })
        .find(|id| !taken.contains(id))
        .expect("an unused number exists");
    push(&mut p["x-cv"], "summaries", json!({ "id": id, "text": "" }));
    find_mut(&mut p, version)?["summary"] = json!(id);
    Ok(pretty(&p))
}

fn shown(p: &Value, version: &str, section: &str) -> Vec<Value> {
    chain(p, version)
        .into_iter()
        .find_map(|v| v[section].as_array().cloned())
        .unwrap_or_else(|| {
            entries(p, section)
                .iter()
                .filter_map(|e| e["id"].as_str())
                .map(|id| json!({ "id": id }))
                .collect()
        })
}

#[wasm_bindgen(js_name = contentOf)]
pub fn content_of(json: &str, version: &str, section: &str) -> Result<String, String> {
    let p = parse(json)?;
    let own = versions(&p)
        .iter()
        .any(|v| v["id"] == version && v[section].is_array());
    Ok(json!({ "own": own, "shown": shown(&p, version, section) }).to_string())
}

fn edit_list(
    json: &str,
    version: &str,
    section: &str,
    change: impl FnOnce(&mut Vec<Value>, &Value),
) -> Result<String, String> {
    let mut p = parse(json)?;
    explicit(&mut p)?;
    let list = shown(&p, version, section);
    let profile = p.clone();
    let v = find_mut(&mut p, version)?;
    if !v[section].is_array() {
        v[section] = json!(list);
    }
    change(
        v[section].as_array_mut().expect("just made a list"),
        &profile,
    );
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = toggleEntry)]
pub fn toggle_entry(json: &str, version: &str, section: &str, id: &str) -> Result<String, String> {
    edit_list(json, version, section, |list, _| {
        if list.iter().any(|s| s["id"] == id) {
            list.retain(|s| s["id"] != id);
        } else {
            list.push(json!({ "id": id }));
        }
    })
}

#[wasm_bindgen(js_name = moveShown)]
pub fn move_shown(
    json: &str,
    version: &str,
    section: &str,
    id: &str,
    by: i32,
) -> Result<String, String> {
    edit_list(json, version, section, |list, _| {
        if let Some(at) = list.iter().position(|s| s["id"] == id) {
            let to = at as i64 + by as i64;
            if (0..list.len() as i64).contains(&to) {
                list.swap(at, to as usize);
            }
        }
    })
}

#[wasm_bindgen(js_name = toggleBullet)]
pub fn toggle_bullet(
    json: &str,
    version: &str,
    section: &str,
    id: &str,
    bullet: usize,
) -> Result<String, String> {
    edit_list(json, version, section, |list, p| {
        let count = entries(p, section)
            .iter()
            .find(|e| e["id"] == id)
            .and_then(|e| e["highlights"].as_array().map(Vec::len))
            .unwrap_or(0);
        let Some(s) = list.iter_mut().find(|s| s["id"] == id) else {
            return;
        };
        let mut kept: Vec<usize> = match s["bullets"].as_array() {
            Some(numbers) => numbers
                .iter()
                .filter_map(|n| n.as_u64())
                .map(|n| n as usize)
                .collect(),
            None => (1..=count).collect(),
        };
        if kept.contains(&bullet) {
            kept.retain(|&n| n != bullet);
        } else {
            kept.push(bullet);
            kept.sort();
        }
        if kept == (1..=count).collect::<Vec<_>>() {
            s.as_object_mut()
                .expect("a selection is an object")
                .remove("bullets");
        } else {
            s["bullets"] = json!(kept);
        }
    })
}

#[wasm_bindgen(js_name = resetContent)]
pub fn reset_content(json: &str, version: &str, section: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    if let Ok(v) = find_mut(&mut p, version)
        && let Some(v) = v.as_object_mut()
    {
        v.remove(section);
    }
    Ok(pretty(&p))
}

#[cfg(test)]
mod tests {
    use super::*;
    use cv_core::profile::{DEFAULT_VERSION, Profile};
    use serde_json::{Value, json};

    const EXAMPLE: &str = include_str!("../../example/profile.json");

    fn value(json: &str) -> Value {
        serde_json::from_str(json).unwrap()
    }

    fn cv(json: &str, version: &str) -> String {
        let cv = Profile::from_json(json).unwrap().cv(version).unwrap();
        serde_json::to_string(&cv).unwrap()
    }

    fn version<'a>(p: &'a Value, id: &str) -> &'a Value {
        p["x-cv"]["versions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|v| v["id"] == id)
            .unwrap()
    }

    const NAME_ERROR: &str = "Donnez un nom à la version (au moins une lettre ou un chiffre).";

    #[test]
    fn version_ids_come_from_the_name() {
        assert_eq!(
            version_id(EXAMPLE, "Airbus Défense", None).unwrap(),
            "airbus-defense"
        );
        assert_eq!(
            version_id(EXAMPLE, "L'Oréal  R&D", None).unwrap(),
            "l-oreal-r-d"
        );
        assert_eq!(
            version_id(EXAMPLE, "Peña Åkesson", None).unwrap(),
            "pena-akesson"
        );
        assert_eq!(version_id(EXAMPLE, "Backend", None).unwrap(), "backend-2");
        assert_eq!(
            version_id(EXAMPLE, "Backend", Some("backend".into())).unwrap(),
            "backend"
        );
        assert_eq!(version_id(EXAMPLE, "!!!", None).unwrap_err(), NAME_ERROR);
        assert_eq!(version_id(EXAMPLE, " ", None).unwrap_err(), NAME_ERROR);
    }

    #[test]
    fn new_version_inherits_the_shown_one() {
        let once = add_version(EXAMPLE, "backend", "Airbus Défense").unwrap();
        let p = value(&once);
        assert_eq!(
            p["x-cv"]["versions"].as_array().unwrap().last().unwrap(),
            &json!({ "id": "airbus-defense", "name": "Airbus Défense", "base": "backend" })
        );
        assert_eq!(cv(&once, "airbus-defense"), cv(&once, "backend"));
        let twice = add_version(&once, "backend", "Airbus Défense").unwrap();
        assert!(version(&value(&twice), "airbus-defense-2")["base"] == "backend");
        assert_eq!(
            add_version(EXAMPLE, "backend", "!!!").unwrap_err(),
            NAME_ERROR
        );
    }

    #[test]
    fn first_new_version_keeps_the_implicit_default() {
        let plain = r#"{"basics":{"name":"A B","summary":"Mon résumé"},"projects":[{"id":"p","name":"P"}]}"#;
        let before = cv(plain, DEFAULT_VERSION);
        let added = add_version(plain, DEFAULT_VERSION, "Data").unwrap();
        let p = value(&added);
        assert_eq!(version(&p, "default")["summary"], "summary");
        assert_eq!(p["x-cv"]["summaries"][0]["text"], "Mon résumé");
        assert_eq!(cv(&added, DEFAULT_VERSION), before);
        assert_eq!(cv(&added, "data"), before);
        assert_eq!(version_id(plain, "Default", None).unwrap(), "default-2");
        let twin = add_version(plain, DEFAULT_VERSION, "Default").unwrap();
        assert!(version(&value(&twin), "default-2")["base"] == "default");
    }

    #[test]
    fn renaming_updates_ids_and_bases() {
        let p = add_version(EXAMPLE, "backend", "Airbus").unwrap();
        let p = add_version(&p, "airbus", "Airbus Spatial").unwrap();
        let renamed = rename_version(&p, "airbus", "Airbus Défense").unwrap();
        let v = value(&renamed);
        assert_eq!(version(&v, "airbus-defense")["name"], "Airbus Défense");
        assert_eq!(version(&v, "airbus-spatial")["base"], "airbus-defense");
        let cv = Profile::from_json(&renamed)
            .unwrap()
            .cv("airbus-defense")
            .unwrap();
        assert_eq!(
            cv.file_name("airbus-defense"),
            "CV_Camille_MARTIN_airbus-defense"
        );
        let general = value(&rename_version(EXAMPLE, "default", "Général").unwrap());
        assert_eq!(version(&general, "default")["name"], "Général");
        assert_eq!(
            rename_version(EXAMPLE, "backend", "").unwrap_err(),
            NAME_ERROR
        );
    }

    #[test]
    fn heirs_of_lists_direct_heirs() {
        assert_eq!(heirs_of(EXAMPLE, "default").unwrap(), ["backend"]);
        assert!(heirs_of(EXAMPLE, "backend").unwrap().is_empty());
    }

    #[test]
    fn removing_a_version_keeps_its_heirs_unchanged() {
        let mut p = value(&add_version(EXAMPLE, "backend", "Airbus").unwrap());
        let backend = p["x-cv"]["versions"][1].as_object_mut().unwrap();
        backend.insert(
            "settings".into(),
            json!({ "accent": "#aa0000", "margins": { "x": 2.0 } }),
        );
        backend.insert("photo".into(), json!(false));
        let airbus = p["x-cv"]["versions"][2].as_object_mut().unwrap();
        airbus.insert("settings".into(), json!({ "margins": { "y": 1.5 } }));
        let before = p.to_string();
        let after = remove_version(&before, "backend").unwrap();
        assert_eq!(cv(&after, "airbus"), cv(&before, "airbus"));
        let a = value(&after);
        assert_eq!(version(&a, "airbus")["base"], "default");
        assert!(
            a["x-cv"]["versions"]
                .as_array()
                .unwrap()
                .iter()
                .all(|v| v["id"] != "backend")
        );
        assert!(remove_version(EXAMPLE, DEFAULT_VERSION).is_err());
        let alone = remove_version(EXAMPLE, "backend").unwrap();
        assert_eq!(
            value(&alone)["x-cv"]["versions"].as_array().unwrap().len(),
            1
        );
    }

    #[test]
    fn base_choices_avoid_loops() {
        assert!(base_choices(EXAMPLE, "default").unwrap().is_empty());
        assert_eq!(base_choices(EXAMPLE, "backend").unwrap(), ["default"]);
        let new = r#"{ "basics": { "name": "" } }"#;
        assert!(base_choices(new, "default").unwrap().is_empty());
    }

    #[test]
    fn offer_link_is_checked_on_write() {
        let link = Some("https://exemple.fr/offre/42".to_string());
        let p = set_version_field(EXAMPLE, "backend", "offer", link).unwrap();
        assert_eq!(
            version(&value(&p), "backend")["offer"],
            "https://exemple.fr/offre/42"
        );
        let e = set_version_field(&p, "backend", "offer", Some("exemple.fr/offre".into()));
        assert_eq!(
            e.unwrap_err(),
            "Lien de l'offre invalide : il doit commencer par http:// ou https://"
        );
        let p = set_version_field(&p, "backend", "offer", Some(String::new())).unwrap();
        assert!(version(&value(&p), "backend").get("offer").is_none());
    }

    #[test]
    fn version_fields_are_set_and_removed() {
        let p = set_version_field(EXAMPLE, "backend", "base", Some("default".into())).unwrap();
        assert_eq!(version(&value(&p), "backend")["base"], "default");
        let p = set_version_field(&p, "backend", "base", None).unwrap();
        assert!(version(&value(&p), "backend").get("base").is_none());
        let p = set_version_field(&p, "backend", "notes", Some("Envoyé le 3".into())).unwrap();
        assert_eq!(version(&value(&p), "backend")["notes"], "Envoyé le 3");
        let p = set_version_field(&p, "backend", "notes", Some(String::new())).unwrap();
        assert!(version(&value(&p), "backend").get("notes").is_none());
        let p = set_version_field(&p, "backend", "offerText", Some("Stage Java".into())).unwrap();
        assert_eq!(version(&value(&p), "backend")["offerText"], "Stage Java");
        assert!(Profile::from_json(&p).is_ok());
        let p = set_version_field(&p, "backend", "offerText", Some(String::new())).unwrap();
        assert!(version(&value(&p), "backend").get("offerText").is_none());
        let plain = r#"{"basics":{"name":"A B","summary":"Mon résumé"}}"#;
        let noted = set_version_field(plain, "default", "notes", Some("x".into())).unwrap();
        assert_eq!(cv(&noted, DEFAULT_VERSION), cv(plain, DEFAULT_VERSION));
    }

    #[test]
    fn new_summary_is_named_after_the_version() {
        let p = new_summary(EXAMPLE, "backend").unwrap();
        let v = value(&p);
        assert_eq!(version(&v, "backend")["summary"], "backend-2");
        let last = v["x-cv"]["summaries"]
            .as_array()
            .unwrap()
            .last()
            .unwrap()
            .clone();
        assert_eq!(last, json!({ "id": "backend-2", "text": "" }));
        Profile::from_json(&p).unwrap();
    }

    #[test]
    fn first_change_copies_the_inherited_list() {
        let p = value(&toggle_entry(EXAMPLE, "backend", "work", "job").unwrap());
        assert_eq!(version(&p, "backend")["work"], json!([{ "id": "stage" }]));
        assert_eq!(
            version(&p, "default")["work"],
            json!([{ "id": "stage" }, { "id": "job" }])
        );
        let shown = value(&content_of(EXAMPLE, "backend", "work").unwrap());
        assert_eq!(
            shown,
            json!({ "own": false, "shown": [{ "id": "stage" }, { "id": "job" }] })
        );
    }

    #[test]
    fn toggling_an_entry() {
        let hidden = toggle_entry(EXAMPLE, "backend", "projects", "meteo").unwrap();
        let list = version(&value(&hidden), "backend")["projects"].clone();
        assert_eq!(list, json!([{ "id": "biblio" }, { "id": "bdd" }]));
        assert!(!cv(&hidden, "backend").contains("Station météo"));
        let back = toggle_entry(&hidden, "backend", "projects", "meteo").unwrap();
        let list = version(&value(&back), "backend")["projects"].clone();
        assert_eq!(
            list,
            json!([{ "id": "biblio" }, { "id": "bdd" }, { "id": "meteo" }])
        );
    }

    #[test]
    fn toggling_bullets() {
        let off = toggle_bullet(EXAMPLE, "default", "projects", "meteo", 2).unwrap();
        let list = version(&value(&off), "default")["projects"].clone();
        assert_eq!(list[1], json!({ "id": "meteo", "bullets": [1, 3] }));
        let on = toggle_bullet(&off, "default", "projects", "meteo", 2).unwrap();
        assert_eq!(
            version(&value(&on), "default")["projects"][1],
            json!({ "id": "meteo" })
        );
    }

    #[test]
    fn moving_and_resetting() {
        let moved = move_shown(EXAMPLE, "backend", "work", "job", -1).unwrap();
        let list = version(&value(&moved), "backend")["work"].clone();
        assert_eq!(list, json!([{ "id": "job" }, { "id": "stage" }]));
        let content = value(&content_of(&moved, "backend", "work").unwrap());
        assert_eq!(content["own"], true);
        let reset = value(&reset_content(&moved, "backend", "work").unwrap());
        assert!(version(&reset, "backend").get("work").is_none());
    }
}
