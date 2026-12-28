use cv_core::profile::{FORMAT, Profile, split_name, strip_nulls};
use serde_json::{Value, json};
use wasm_bindgen::prelude::*;

use crate::versions::completed;

const PREFIXES: [(&str, &str); 3] = [
    ("education", "education"),
    ("projects", "project"),
    ("work", "work"),
];

pub(crate) fn parse(json: &str) -> Result<Value, String> {
    serde_json::from_str(json).map_err(|e| format!("profil invalide : {e}"))
}

pub(crate) fn versions(p: &Value) -> Vec<&Value> {
    p["x-cv"]["versions"]
        .as_array()
        .map(|v| v.iter().collect())
        .unwrap_or_default()
}

pub(crate) fn chain<'a>(p: &'a Value, version: &str) -> Vec<&'a Value> {
    let all = versions(p);
    let mut out: Vec<&Value> = Vec::new();
    let mut next = Some(version.to_string());
    while let Some(id) = next.take() {
        let Some(v) = all.iter().find(|v| v["id"] == id.as_str()) else {
            break;
        };
        if out.iter().any(|seen| seen["id"] == v["id"]) {
            break;
        }
        out.push(v);
        next = v["base"].as_str().map(String::from);
    }
    out
}

pub(crate) fn chain_ids(p: &Value, version: &str) -> Vec<String> {
    chain(p, version)
        .into_iter()
        .filter_map(|v| v["id"].as_str().map(String::from))
        .collect()
}

fn owner(p: &Value, version: &str, key: &str) -> Option<String> {
    chain(p, version)
        .into_iter()
        .find(|v| !v[key].is_null())
        .and_then(|v| v["id"].as_str().map(String::from))
}

pub(crate) fn version_mut<'a>(p: &'a mut Value, id: &str) -> &'a mut Value {
    p["x-cv"]["versions"]
        .as_array_mut()
        .and_then(|all| all.iter_mut().find(|v| v["id"] == id))
        .expect("the version was found before")
}

fn selections_mut<'a>(p: &'a mut Value, section: &str) -> Vec<&'a mut Vec<Value>> {
    p.get_mut("x-cv")
        .and_then(|x| x.get_mut("versions"))
        .and_then(Value::as_array_mut)
        .map(|all| {
            all.iter_mut()
                .filter_map(|v| v.get_mut(section).and_then(Value::as_array_mut))
                .collect()
        })
        .unwrap_or_default()
}

pub(crate) fn entries(p: &Value, section: &str) -> Vec<Value> {
    p[section].as_array().cloned().unwrap_or_default()
}

pub(crate) fn pretty(p: &Value) -> String {
    serde_json::to_string_pretty(p).expect("a JSON value always serializes")
}

#[wasm_bindgen(js_name = emptyProfile)]
pub fn empty_profile() -> String {
    pretty(&json!({ "basics": { "name": "" }, "x-cv": { "format": FORMAT } })) + "\n"
}

#[wasm_bindgen(js_name = withIds)]
pub fn with_ids(json: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    strip_nulls(&mut p);
    let core = completed(&p)?;
    let ids: [(&str, Vec<&String>); 3] = [
        ("education", core.education.iter().map(|e| &e.id).collect()),
        ("projects", core.projects.iter().map(|e| &e.id).collect()),
        ("work", core.work.iter().map(|e| &e.id).collect()),
    ];
    for (section, ids) in ids {
        if let Some(all) = p.get_mut(section).and_then(Value::as_array_mut) {
            for (e, id) in all.iter_mut().zip(ids) {
                e["id"] = json!(id);
            }
        }
    }
    Ok(pretty(&p))
}

#[wasm_bindgen]
pub fn normalize(json: &str) -> Result<String, String> {
    Profile::from_json(json).map_err(|e| e.to_string())?;
    let p: Profile = serde_json::from_str(json).map_err(|e| format!("profil invalide : {e}"))?;
    Ok(serde_json::to_string_pretty(&p).expect("a profile always serializes") + "\n")
}

#[wasm_bindgen(js_name = nameParts)]
pub fn name_parts(json: &str) -> Result<Vec<String>, String> {
    let p = parse(json)?;
    let b = &p["basics"];
    let (first, last) = split_name(
        b["name"].as_str().unwrap_or_default(),
        b["x-givenName"].as_str(),
    );
    Ok(vec![first, last])
}

#[wasm_bindgen(js_name = summaryOf)]
pub fn summary_of(json: &str, version: &str) -> Result<Option<String>, String> {
    let p = parse(json)?;
    Ok(chain(&p, version)
        .into_iter()
        .find_map(|v| v["summary"].as_str().map(String::from)))
}

#[wasm_bindgen(js_name = addEntry)]
pub fn add_entry(json: &str, version: &str, section: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    let Some((_, prefix)) = PREFIXES.iter().find(|(s, _)| *s == section) else {
        push(&mut p, section, json!({}));
        return Ok(pretty(&p));
    };
    let taken: Vec<String> = entries(&p, section)
        .iter()
        .enumerate()
        .map(|(n, e)| {
            e["id"]
                .as_str()
                .map_or(format!("{prefix}-{}", n + 1), String::from)
        })
        .collect();
    let id = (1..)
        .map(|n| format!("{prefix}-{n}"))
        .find(|id| !taken.contains(id))
        .expect("an unused number exists");
    push(&mut p, section, json!({ "id": id }));
    if let Some(owner) = owner(&p, version, section) {
        push(version_mut(&mut p, &owner), section, json!({ "id": id }));
    }
    Ok(pretty(&p))
}

pub(crate) fn push(target: &mut Value, key: &str, item: Value) {
    if !target[key].is_array() {
        target[key] = json!([]);
    }
    target[key]
        .as_array_mut()
        .expect("just made an array")
        .push(item);
}

#[wasm_bindgen(js_name = missingFrom)]
pub fn missing_from(json: &str, section: &str, id: &str) -> Result<Vec<String>, String> {
    let p = parse(json)?;
    Ok(versions(&p)
        .into_iter()
        .filter_map(|v| v["id"].as_str())
        .filter(|v| {
            chain(&p, v)
                .into_iter()
                .find_map(|w| w[section].as_array())
                .is_some_and(|list| !list.iter().any(|s| s["id"] == id))
        })
        .map(String::from)
        .collect())
}

#[wasm_bindgen(js_name = usedBy)]
pub fn used_by(json: &str, section: &str, id: &str) -> Result<Vec<String>, String> {
    let p = parse(json)?;
    Ok(versions(&p)
        .into_iter()
        .filter(|v| {
            v[section]
                .as_array()
                .is_some_and(|s| s.iter().any(|s| s["id"] == id))
        })
        .filter_map(|v| v["id"].as_str().map(String::from))
        .collect())
}

#[wasm_bindgen(js_name = removeEntry)]
pub fn remove_entry(json: &str, section: &str, index: usize) -> Result<String, String> {
    let mut p = parse(json)?;
    let removed = p
        .get_mut(section)
        .and_then(Value::as_array_mut)
        .filter(|all| index < all.len())
        .map(|all| all.remove(index))
        .ok_or_else(|| format!("entrée introuvable : {section} {}", index + 1))?;
    if let Some(id) = removed["id"].as_str() {
        for list in selections_mut(&mut p, section) {
            list.retain(|s| s["id"] != id);
        }
    }
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = addSkill)]
pub fn add_skill(json: &str, group: usize, label: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    let groups = p["skills"].as_array().map_or(0, Vec::len);
    if groups == 0 {
        p["skills"] = json!([{ "name": "Compétences", "keywords": [] }]);
    } else if group >= groups {
        return Err(format!("groupe de compétences introuvable : {}", group + 1));
    }
    let keywords = &mut p["skills"][if groups == 0 { 0 } else { group }]["keywords"];
    if !keywords.is_array() {
        *keywords = json!([]);
    }
    let keywords = keywords.as_array_mut().expect("just made an array");
    if !keywords.iter().any(|k| k == label) {
        keywords.push(label.into());
    }
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = setBullets)]
pub fn set_bullets(
    json: &str,
    section: &str,
    index: usize,
    order: Vec<usize>,
) -> Result<String, String> {
    let mut p = parse(json)?;
    let entry = p
        .get_mut(section)
        .and_then(|all| all.get_mut(index))
        .ok_or_else(|| format!("entrée introuvable : {section} {}", index + 1))?;
    let old = entry["highlights"].as_array().cloned().unwrap_or_default();
    if order.iter().any(|&i| i >= old.len()) {
        return Err(format!("puce introuvable : {section} {}", index + 1));
    }
    entry["highlights"] = order.iter().map(|&i| old[i].clone()).collect();
    let Some(id) = entry["id"].as_str().map(String::from) else {
        return Ok(pretty(&p));
    };
    for list in selections_mut(&mut p, section) {
        for s in list.iter_mut().filter(|s| s["id"] == id.as_str()) {
            if let Some(numbers) = s["bullets"].as_array() {
                s["bullets"] = numbers
                    .iter()
                    .filter_map(|n| n.as_u64())
                    .filter_map(|n| order.iter().position(|&i| i as u64 + 1 == n))
                    .map(|position| json!(position + 1))
                    .collect();
            }
        }
    }
    Ok(pretty(&p))
}

#[cfg(test)]
mod tests {
    use super::*;
    use cv_core::Error;
    use cv_core::profile::Profile;

    const EXAMPLE: &str = include_str!("../../example/profile.json");

    fn value(json: &str) -> Value {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn add_skill_puts_the_skill_in_the_chosen_group() {
        let group = value(EXAMPLE)["skills"]
            .as_array()
            .unwrap()
            .iter()
            .position(|g| g["name"] == "Outils & environnements")
            .unwrap();
        let offer = "Java, Docker et Kubernetes";
        let missing = |json: &str| {
            value(&crate::ats::coverage_of(json, "default", offer).unwrap())["missing"].clone()
        };
        assert_eq!(missing(EXAMPLE)[0]["label"], "Kubernetes");
        let json = add_skill(EXAMPLE, group, "Kubernetes").unwrap();
        assert_eq!(
            value(&json)["skills"][group]["keywords"]
                .as_array()
                .unwrap()
                .last()
                .unwrap(),
            "Kubernetes"
        );
        assert_eq!(missing(&json), json!([]));
        assert_eq!(add_skill(&json, group, "Kubernetes").unwrap(), json);
        Profile::from_json(&json).unwrap();
    }

    #[test]
    fn add_skill_without_group_creates_one() {
        let json = add_skill(&empty_profile(), 0, "Docker").unwrap();
        assert_eq!(
            value(&json)["skills"],
            json!([{ "name": "Compétences", "keywords": ["Docker"] }])
        );
    }

    #[test]
    fn add_skill_to_an_unknown_group_is_an_error() {
        assert!(add_skill(EXAMPLE, 99, "Docker").is_err());
    }

    fn list(json: &str, version: &str, section: &str) -> Vec<Value> {
        value(json)["x-cv"]["versions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|v| v["id"] == version)
            .unwrap()[section]
            .as_array()
            .cloned()
            .unwrap_or_default()
    }

    fn ids(selections: &[Value]) -> Vec<&str> {
        selections
            .iter()
            .map(|s| s["id"].as_str().unwrap())
            .collect()
    }

    #[test]
    fn empty_profile_has_a_default_version_and_needs_a_name() {
        let json = empty_profile();
        assert_eq!(Profile::from_json(&json).unwrap_err(), Error::MissingName);
        let mut named = value(&json);
        named["basics"]["name"] = "Camille Martin".into();
        let p = Profile::from_json(&named.to_string()).unwrap();
        assert_eq!(p.extension.versions.len(), 1);
        assert_eq!(p.extension.versions[0].id, "default");
        assert!(p.work.is_empty() && p.education.is_empty() && p.projects.is_empty());
    }

    #[test]
    fn normalize_keeps_every_value() {
        let mut original = value(EXAMPLE);
        original["basics"]["x-perso"] = 1.into();
        let written = normalize(&original.to_string()).unwrap();
        assert!(written.ends_with("}\n"));
        assert!(written.contains("\n  \"basics\": {\n    \""));
        assert_eq!(value(&written), original);
        assert!(normalize("{").unwrap_err().starts_with("profil invalide"));
        assert_eq!(normalize(&empty_profile()).unwrap_err(), "nom manquant");
    }

    #[test]
    fn name_parts_come_from_the_core() {
        assert_eq!(name_parts(EXAMPLE).unwrap(), ["Camille", "MARTIN"]);
        let given = r#"{"basics":{"name":"Marie de La Fontaine","x-givenName":"Marie"}}"#;
        assert_eq!(name_parts(given).unwrap(), ["Marie", "de La Fontaine"]);
    }

    #[test]
    fn summary_of_follows_the_version() {
        assert_eq!(
            summary_of(EXAMPLE, "backend").unwrap().as_deref(),
            Some("backend")
        );
        let mut p = value(EXAMPLE);
        p["x-cv"]["versions"][1]["summary"] = Value::Null;
        p["x-cv"]["versions"][0]
            .as_object_mut()
            .unwrap()
            .remove("summary");
        p["x-cv"]["versions"][1]
            .as_object_mut()
            .unwrap()
            .remove("summary");
        assert_eq!(summary_of(&p.to_string(), "backend").unwrap(), None);
    }

    #[test]
    fn added_entry_joins_the_list_the_version_shows() {
        let once = add_entry(EXAMPLE, "backend", "work").unwrap();
        let work = value(&once)["work"].as_array().unwrap().clone();
        assert_eq!(work.last().unwrap()["id"], "work-1");
        assert_eq!(
            ids(&list(&once, "default", "work")),
            ["stage", "job", "work-1"]
        );
        assert!(list(&once, "backend", "work").is_empty());
        let twice = add_entry(&once, "backend", "work").unwrap();
        assert_eq!(value(&twice)["work"][3]["id"], "work-2");
        let p = Profile::from_json(&twice).unwrap();
        assert_eq!(p.cv("backend").unwrap().experience.len(), 4);
        let certificates = add_entry(EXAMPLE, "default", "certificates").unwrap();
        let c = value(&certificates)["certificates"]
            .as_array()
            .unwrap()
            .clone();
        assert_eq!(c.last().unwrap(), &serde_json::json!({}));
        let all = value(EXAMPLE);
        let mut no_lists = all.clone();
        for v in no_lists["x-cv"]["versions"].as_array_mut().unwrap() {
            v.as_object_mut().unwrap().remove("work");
        }
        let added = add_entry(&no_lists.to_string(), "backend", "work").unwrap();
        assert_eq!(value(&added)["x-cv"], no_lists["x-cv"]);
    }

    #[test]
    fn new_ids_never_collide_with_implicit_ones() {
        let mut p = value(EXAMPLE);
        p["projects"][1].as_object_mut().unwrap().remove("id");
        p["x-cv"]["versions"].as_array_mut().unwrap().clear();
        let added = add_entry(&p.to_string(), "default", "projects").unwrap();
        assert_eq!(value(&added)["projects"][4]["id"], "project-1");
        let mut q = value(EXAMPLE);
        q["projects"][0]["id"] = "project-1".into();
        q["x-cv"]["versions"].as_array_mut().unwrap().clear();
        let added = add_entry(&q.to_string(), "default", "projects").unwrap();
        assert_eq!(value(&added)["projects"][4]["id"], "project-2");
    }

    #[test]
    fn missing_from_lists_versions_that_hide_the_entry() {
        assert_eq!(
            missing_from(EXAMPLE, "projects", "compilo").unwrap(),
            ["backend"]
        );
        assert!(
            missing_from(EXAMPLE, "projects", "biblio")
                .unwrap()
                .is_empty()
        );
        let added = add_entry(EXAMPLE, "default", "work").unwrap();
        assert!(missing_from(&added, "work", "work-1").unwrap().is_empty());
    }

    #[test]
    fn removed_entry_leaves_every_version() {
        assert_eq!(used_by(EXAMPLE, "work", "stage").unwrap(), ["default"]);
        assert_eq!(
            used_by(EXAMPLE, "projects", "meteo").unwrap(),
            ["default", "backend"]
        );
        let removed = remove_entry(EXAMPLE, "work", 0).unwrap();
        assert_eq!(value(&removed)["work"].as_array().unwrap().len(), 1);
        assert_eq!(ids(&list(&removed, "default", "work")), ["job"]);
        let removed = remove_entry(EXAMPLE, "projects", 1).unwrap();
        assert_eq!(
            ids(&list(&removed, "backend", "projects")),
            ["biblio", "bdd"]
        );
        assert!(Profile::from_json(&removed).is_ok());
        let certificates = add_entry(EXAMPLE, "default", "certificates").unwrap();
        let removed = remove_entry(&certificates, "certificates", 0).unwrap();
        assert!(
            value(&removed)["certificates"]
                .as_array()
                .unwrap()
                .is_empty()
        );
    }

    #[test]
    fn bullets_keep_their_meaning_in_versions() {
        let bullets = |json: &str| list(json, "backend", "projects")[2]["bullets"].clone();
        let highlights = |json: &str| value(json)["projects"][1]["highlights"].clone();
        let original = highlights(EXAMPLE);
        let without_second = set_bullets(EXAMPLE, "projects", 1, vec![0, 2]).unwrap();
        assert_eq!(bullets(&without_second), serde_json::json!([1, 2]));
        assert_eq!(
            highlights(&without_second),
            serde_json::json!([original[0], original[2]])
        );
        let without_first = set_bullets(EXAMPLE, "projects", 1, vec![1, 2]).unwrap();
        assert_eq!(bullets(&without_first), serde_json::json!([2]));
        let reversed = set_bullets(EXAMPLE, "projects", 1, vec![2, 1, 0]).unwrap();
        assert_eq!(bullets(&reversed), serde_json::json!([3, 1]));
        for json in [&without_second, &without_first, &reversed] {
            let p = Profile::from_json(json).unwrap();
            let meteo = &p.cv("backend").unwrap().projects[2];
            let kept: Vec<&str> = meteo.bullets.iter().map(String::as_str).collect();
            let expected: Vec<&str> = [0, 2]
                .iter()
                .map(|&i| original[i].as_str().unwrap())
                .filter(|b| kept.contains(b))
                .collect();
            assert_eq!(kept, expected);
        }
    }

    #[test]
    fn implicit_ids_become_explicit_and_stable() {
        let mut p = value(EXAMPLE);
        for e in p["work"].as_array_mut().unwrap() {
            e.as_object_mut().unwrap().remove("id");
        }
        p["x-cv"]["versions"][0]["work"] =
            serde_json::json!([{ "id": "work-2" }, { "id": "work-1" }]);
        let before = Profile::from_json(&p.to_string())
            .unwrap()
            .cv("default")
            .unwrap();
        let filled = with_ids(&p.to_string()).unwrap();
        assert_eq!(value(&filled)["work"][0]["id"], "work-1");
        assert_eq!(value(&filled)["work"][1]["id"], "work-2");
        let after = Profile::from_json(&filled).unwrap().cv("default").unwrap();
        assert_eq!(
            after
                .experience
                .iter()
                .map(|e| &e.title)
                .collect::<Vec<_>>(),
            before
                .experience
                .iter()
                .map(|e| &e.title)
                .collect::<Vec<_>>()
        );
        assert_eq!(value(&with_ids(EXAMPLE).unwrap()), value(EXAMPLE));
    }
}
