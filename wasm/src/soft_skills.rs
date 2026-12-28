use cv_core::ats::{same_term, search_soft_skills, soft_skill_named};
use serde_json::{Value, json};
use wasm_bindgen::prelude::wasm_bindgen;

use crate::edit::{entries, parse, pretty, push};

const GROUP: &str = "Savoir-être";
const GROUP_NAMES: [&str; 3] = [GROUP, "Qualités", "Soft skills"];

fn is_same(keyword: &Value, label: &str) -> bool {
    keyword.as_str().is_some_and(|k| same_term(k, label))
}

fn has(p: &Value, label: &str) -> bool {
    entries(p, "skills")
        .iter()
        .filter_map(|g| g["keywords"].as_array())
        .flatten()
        .any(|k| is_same(k, label))
}

fn group(p: &Value) -> Option<usize> {
    entries(p, "skills").iter().position(|g| {
        let name = g["name"].as_str().unwrap_or_default();
        GROUP_NAMES.iter().any(|n| same_term(n, name))
    })
}

#[wasm_bindgen(js_name = softSkills)]
pub fn soft_skills(json: &str, query: &str) -> Result<String, String> {
    let p = parse(json)?;
    let (found, total) = search_soft_skills(query);
    let found: Vec<Value> = found
        .iter()
        .map(|label| json!({ "label": label, "chosen": has(&p, label) }))
        .collect();
    let typed: Vec<&str> = query
        .split(',')
        .map(str::trim)
        .filter(|t| !same_term(t, "") && !has(&p, t))
        .map(|t| soft_skill_named(t).unwrap_or(t))
        .collect();
    let own = !typed.is_empty() && soft_skill_named(query).is_none();
    Ok(json!({ "found": found, "total": total, "typed": typed, "own": own }).to_string())
}

#[wasm_bindgen(js_name = addSoftSkills)]
pub fn add_soft_skills(json: &str, labels: Vec<String>) -> Result<String, String> {
    let mut p = parse(json)?;
    for label in labels {
        if has(&p, &label) {
            continue;
        }
        match group(&p) {
            Some(at) => push(&mut p["skills"][at], "keywords", json!(label)),
            None => push(
                &mut p,
                "skills",
                json!({ "name": GROUP, "keywords": [label] }),
            ),
        }
    }
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = removeSoftSkill)]
pub fn remove_soft_skill(json: &str, label: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    let group = group(&p);
    let Some(groups) = p.get_mut("skills").and_then(Value::as_array_mut) else {
        return Ok(pretty(&p));
    };
    let mut emptied = None;
    for (at, g) in groups.iter_mut().enumerate() {
        if let Some(keywords) = g.get_mut("keywords").and_then(Value::as_array_mut) {
            let before = keywords.len();
            keywords.retain(|k| !is_same(k, label));
            if keywords.is_empty() && before > 0 && group == Some(at) {
                emptied = Some(at);
            }
        }
    }
    if let Some(at) = emptied {
        groups.remove(at);
    }
    Ok(pretty(&p))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::edit::empty_profile;
    use cv_core::profile::Profile;

    const EXAMPLE: &str = include_str!("../../example/profile.json");

    fn value(json: &str) -> Value {
        serde_json::from_str(json).unwrap()
    }

    fn with_skills(skills: Value) -> String {
        json!({ "basics": { "name": "Léa" }, "skills": skills }).to_string()
    }

    fn add(json: &str, labels: &[&str]) -> String {
        let json = add_soft_skills(json, labels.iter().map(|l| l.to_string()).collect()).unwrap();
        Profile::from_json(&json).unwrap();
        json
    }

    fn skills(json: &str) -> Value {
        value(json)["skills"].clone()
    }

    fn state(json: &str, query: &str) -> Value {
        value(&soft_skills(json, query).unwrap())
    }

    fn chosen(json: &str, label: &str) -> bool {
        state(json, label)["found"]
            .as_array()
            .unwrap()
            .iter()
            .any(|s| s["label"] == label && s["chosen"] == true)
    }

    #[test]
    fn soft_skill_creates_its_group() {
        let first = add_soft_skills(&empty_profile(), vec!["Rigueur".into()]).unwrap();
        assert_eq!(
            skills(&first),
            json!([{ "name": "Savoir-être", "keywords": ["Rigueur"] }])
        );
        let both = add(&add(EXAMPLE, &["Rigueur"]), &["Autonomie"]);
        let mut expected = skills(EXAMPLE);
        expected
            .as_array_mut()
            .unwrap()
            .push(json!({ "name": "Savoir-être", "keywords": ["Rigueur", "Autonomie"] }));
        assert_eq!(skills(&both), expected);
    }

    #[test]
    fn soft_skill_goes_to_the_existing_group() {
        for name in ["Savoir-être", " qualites ", "QUALITÉS", "Soft skills"] {
            let json = add(
                &with_skills(json!([
                    { "name": name, "keywords": ["Humour"] },
                    { "name": "Savoir-être" },
                    { "name": "Langages", "keywords": ["Java"] }
                ])),
                &["Rigueur"],
            );
            assert_eq!(
                skills(&json),
                json!([
                    { "name": name, "keywords": ["Humour", "Rigueur"] },
                    { "name": "Savoir-être" },
                    { "name": "Langages", "keywords": ["Java"] }
                ])
            );
        }
        let bare = add(&with_skills(json!([{ "name": "Qualités" }])), &["Rigueur"]);
        assert_eq!(skills(&bare)[0]["keywords"], json!(["Rigueur"]));
    }

    #[test]
    fn soft_skill_is_never_added_twice() {
        let json = with_skills(json!([{ "name": "Divers", "keywords": ["rigueur"] }]));
        assert_eq!(skills(&add(&json, &["Rigueur"])), skills(&json));
        assert_eq!(
            skills(&add(&json, &["Humour", "humour"]))[1]["keywords"],
            json!(["Humour"])
        );
    }

    #[test]
    fn soft_skill_is_found_in_any_group() {
        let json = with_skills(json!([
            { "name": "Divers", "keywords": ["Permis B", "rigueur"] },
            { "name": "Qualités", "keywords": ["Rigueur", "Humour"] }
        ]));
        assert!(chosen(&json, "Rigueur"));
        assert!(!chosen(&json, "Autonomie"));
        let typed_on_a_phone = with_skills(json!([{ "keywords": ["sens de l’organisation"] }]));
        assert!(chosen(&typed_on_a_phone, "Sens de l'organisation"));
        let json = remove_soft_skill(&json, "Rigueur").unwrap();
        assert_eq!(
            skills(&json),
            json!([
                { "name": "Divers", "keywords": ["Permis B"] },
                { "name": "Qualités", "keywords": ["Humour"] }
            ])
        );
    }

    #[test]
    fn removing_the_last_soft_skill_removes_its_group() {
        let there_and_back = remove_soft_skill(&add(EXAMPLE, &["Rigueur"]), "Rigueur").unwrap();
        assert_eq!(skills(&there_and_back), skills(EXAMPLE));
        let json = with_skills(json!([
            { "name": "Divers", "keywords": ["rigueur"] },
            { "name": "Qualités", "keywords": ["Rigueur"] },
            { "name": "Savoir-être", "keywords": [] }
        ]));
        assert_eq!(
            skills(&remove_soft_skill(&json, "Rigueur").unwrap()),
            json!([
                { "name": "Divers", "keywords": [] },
                { "name": "Savoir-être", "keywords": [] }
            ])
        );
        let untouched = with_skills(json!([{ "name": "Qualités", "keywords": [] }]));
        assert_eq!(
            skills(&remove_soft_skill(&untouched, "Rigueur").unwrap()),
            skills(&untouched)
        );
    }

    #[test]
    fn typed_soft_skills_say_what_would_be_added() {
        let json = with_skills(json!([{ "name": "Qualités", "keywords": ["Humour"] }]));
        let typed = |query: &str| {
            let s = state(&json, query);
            (s["typed"].clone(), s["own"].clone())
        };
        assert_eq!(typed("rigueur"), (json!(["Rigueur"]), json!(false)));
        assert_eq!(typed("franchise"), (json!(["franchise"]), json!(true)));
        assert_eq!(
            typed("rigueur, humour,franchise"),
            (json!(["Rigueur", "franchise"]), json!(true))
        );
        assert_eq!(
            typed("rigueur, autonomie"),
            (json!(["Rigueur", "Autonomie"]), json!(true))
        );
        assert_eq!(typed("rigueur, humour"), (json!(["Rigueur"]), json!(true)));
        for nothing in ["humour", "", "  ", " , ,"] {
            assert_eq!(typed(nothing), (json!([]), json!(false)), "{nothing}");
        }
    }

    #[test]
    fn soft_skill_shows_in_the_preview() {
        let pages = |json: &str| crate::preview_pages(json, "default", "simple", None).unwrap();
        assert_ne!(pages(&add(EXAMPLE, &["Rigueur"])), pages(EXAMPLE));
    }

    #[test]
    fn soft_skill_search_reaches_the_page() {
        assert_eq!(state(EXAMPLE, "")["found"].as_array().unwrap().len(), 12);
        let s = state(EXAMPLE, "e");
        assert_eq!(s["found"].as_array().unwrap().len(), 20);
        assert!(s["total"].as_u64().unwrap() > 100);
    }
}
