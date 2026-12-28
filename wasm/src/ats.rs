use std::sync::LazyLock;

use cv_core::Error;
use cv_core::ats::{self, Found, NO_MATCHING_PROJECT, SkillCatalog, is_known_job, job_name};
use serde_json::{Value, json};
use wasm_bindgen::prelude::*;

use crate::edit::{chain, chain_ids, parse, pretty};
use crate::versions::{completed, explicit, find_mut, free_id};

static CATALOG: LazyLock<SkillCatalog> = LazyLock::new(SkillCatalog::default);

fn found(list: &[Found]) -> Vec<serde_json::Value> {
    list.iter()
        .map(|f| json!({ "label": f.label, "group": f.group }))
        .collect()
}

#[wasm_bindgen(js_name = coverageOf)]
pub fn coverage_of(json: &str, version: &str, offer: &str) -> Result<String, String> {
    let p = completed(&parse(json)?)?;
    let cv = p.cv(version).map_err(|e| e.to_string())?;
    let jobs = p.jobs(version).map_err(|e| e.to_string())?;
    let c = CATALOG.coverage(offer, &cv, &jobs);
    let known = !c.present.is_empty() || !c.missing.is_empty();
    Ok(json!({
        "percentage": known.then(|| c.percentage()),
        "present": found(&c.present),
        "missing": found(&c.missing),
        "toCheck": c.to_check,
        "jobMissing": c.job_missing,
    })
    .to_string())
}

#[wasm_bindgen(js_name = offerMarks)]
pub fn offer_marks(json: &str, version: &str, offer: &str) -> Result<String, String> {
    let p = completed(&parse(json)?)?;
    let cv = p.cv(version).map_err(|e| e.to_string())?;
    serde_json::to_string(&CATALOG.offer_segments(offer, &cv)).map_err(|e| e.to_string())
}

#[wasm_bindgen(js_name = searchJobs)]
pub fn search_jobs(query: &str) -> String {
    let (found, total) = ats::search_jobs(query);
    let found: Vec<Value> = found
        .iter()
        .map(|j| json!({ "code": j.code, "name": j.name, "title": j.title }))
        .collect();
    json!({ "found": found, "total": total }).to_string()
}

#[wasm_bindgen(js_name = jobsOf)]
pub fn jobs_of(json: &str, version: &str) -> Result<String, String> {
    let p = parse(json)?;
    let codes = completed(&p)?.jobs(version).map_err(|e| e.to_string())?;
    let chain = chain(&p, version);
    let origin = match chain.iter().position(|v| v["jobs"].is_array()) {
        Some(0) => "own".to_string(),
        Some(i) => format!("base:{}", chain[i]["id"].as_str().unwrap_or_default()),
        None if p["x-cv"]["jobs"].is_array() => "profile".into(),
        None => "none".into(),
    };
    let jobs: Vec<Value> = codes
        .iter()
        .map(|c| json!({ "code": c, "name": job_name(c).unwrap_or_default() }))
        .collect();
    Ok(json!({ "jobs": jobs, "origin": origin }).to_string())
}

#[wasm_bindgen(js_name = setJobs)]
pub fn set_jobs(
    json: &str,
    version: &str,
    codes: Option<Vec<String>>,
    everywhere: bool,
) -> Result<String, String> {
    let codes = codes.map(|codes| {
        let mut unique: Vec<String> = Vec::new();
        for c in codes {
            if !unique.contains(&c) {
                unique.push(c);
            }
        }
        unique
    });
    if let Some(unknown) = codes.iter().flatten().find(|c| !is_known_job(c)) {
        return Err(Error::UnknownJob(unknown.clone()).to_string());
    }
    let mut p = parse(json)?;
    explicit(&mut p)?;
    match codes {
        Some(codes) if everywhere => {
            p["x-cv"]["jobs"] = json!(codes);
            for id in chain_ids(&p, version) {
                remove_jobs(find_mut(&mut p, &id)?);
            }
        }
        Some(codes) => find_mut(&mut p, version)?["jobs"] = json!(codes),
        None => remove_jobs(find_mut(&mut p, version)?),
    }
    Ok(pretty(&p))
}

#[wasm_bindgen(js_name = suggestVersion)]
pub fn suggest_version(json: &str, from: &str, name: &str, offer: &str) -> Result<String, String> {
    let mut p = parse(json)?;
    let id = free_id(&p, name, None)?;
    explicit(&mut p)?;
    let core = completed(&p)?;
    let mut v = CATALOG
        .suggest_version(&core, offer, &id, from)
        .map_err(|e| e.to_string())?;
    let notice = v.projects.is_none().then_some(NO_MATCHING_PROJECT);
    v.name = name.trim().into();
    v.offer_text = offer.into();
    let v = serde_json::to_value(&v).expect("a version always serializes");
    find_mut(&mut p, from)?
        .as_object_mut()
        .map(|from| from.remove("offerText"));
    p["x-cv"]["versions"]
        .as_array_mut()
        .ok_or("profil invalide : versions")?
        .push(v);
    Ok(json!({ "json": pretty(&p), "id": id, "notice": notice }).to_string())
}

fn remove_jobs(v: &mut Value) {
    v.as_object_mut().map(|v| v.remove("jobs"));
}

#[cfg(test)]
mod tests {
    use super::*;

    const EXAMPLE: &str = include_str!("../../example/profile.json");

    fn value(json: &str) -> Value {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn offer_marks_of_the_example() {
        let s = value(&offer_marks(EXAMPLE, "default", "Java, Docker et Kubernetes").unwrap());
        assert_eq!(
            s,
            json!([
                { "text": "Java", "mark": "present" },
                { "text": ", " },
                { "text": "Docker", "mark": "present" },
                { "text": " et " },
                { "text": "Kubernetes", "mark": "missing" }
            ])
        );
        assert!(offer_marks(EXAMPLE, "absente", "Java").is_err());
    }

    #[test]
    fn coverage_of_the_example() {
        let c = value(&coverage_of(EXAMPLE, "default", "Java, Docker et Kubernetes").unwrap());
        assert_eq!(c["percentage"], 66);
        assert_eq!(
            c["present"],
            json!([
                { "label": "Docker", "group": "Skills" },
                { "label": "Java", "group": "Skills" }
            ])
        );
        assert_eq!(
            c["missing"],
            json!([{ "label": "Kubernetes", "group": "Skills" }])
        );
        assert!(c["toCheck"].is_array());
        assert!(c["jobMissing"].is_array());
    }

    #[test]
    fn terms_to_check_and_missing_job_keywords_come_from_the_core() {
        let offer = "Stage Java, Docker, Kubernetes et Zorglub";
        let c = value(&coverage_of(EXAMPLE, "default", offer).unwrap());
        let p = cv_core::profile::Profile::from_json(EXAMPLE).unwrap();
        let core = CATALOG.coverage(
            offer,
            &p.cv("default").unwrap(),
            &p.jobs("default").unwrap(),
        );
        assert!(!core.to_check.is_empty() && !core.job_missing.is_empty());
        assert_ne!(core.to_check, core.job_missing);
        assert_eq!(c["toCheck"], serde_json::json!(core.to_check));
        assert_eq!(c["jobMissing"], serde_json::json!(core.job_missing));
    }

    #[test]
    fn offer_without_known_skill_has_no_percentage() {
        let c = value(&coverage_of(EXAMPLE, "default", "Boulanger").unwrap());
        assert!(c["percentage"].is_null());
        assert_eq!(c["present"], json!([]));
        assert!(!c["jobMissing"].as_array().unwrap().is_empty());
    }

    fn jobs(json: &str, version: &str) -> Value {
        value(&jobs_of(json, version).unwrap())
    }

    fn version<'a>(p: &'a Value, id: &str) -> &'a Value {
        p["x-cv"]["versions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|v| v["id"] == id)
            .unwrap()
    }

    fn codes(list: &[&str]) -> Option<Vec<String>> {
        Some(list.iter().map(|c| c.to_string()).collect())
    }

    #[test]
    fn search_finds_developer() {
        let s = value(&search_jobs("développeur"));
        let found = s["found"].as_array().unwrap();
        let m1805 = found.iter().find(|j| j["code"] == "M1805").unwrap();
        assert_eq!(m1805["name"], "Développeur / Développeuse informatique");
        assert!(m1805["title"].is_string());
    }

    #[test]
    fn search_shows_at_most_20() {
        let s = value(&search_jobs("ingénieur"));
        assert_eq!(s["found"].as_array().unwrap().len(), 20);
        assert_eq!(s["total"], 124);
        let none = value(&search_jobs("zzzz"));
        assert_eq!(none["found"], serde_json::json!([]));
        assert_eq!(none["total"], 0);
    }

    #[test]
    fn jobs_origins_follow_the_chain() {
        let j = jobs(EXAMPLE, "backend");
        assert_eq!(j["origin"], "profile");
        assert_eq!(
            j["jobs"],
            serde_json::json!([{ "code": "M1805", "name": "Développeur / Développeuse informatique" }])
        );
        let p = set_jobs(EXAMPLE, "default", codes(&["A1101"]), false).unwrap();
        assert_eq!(jobs(&p, "default")["origin"], "own");
        assert_eq!(jobs(&p, "backend")["origin"], "base:default");
        assert_eq!(jobs(&p, "backend")["jobs"][0]["code"], "A1101");
        let p = set_jobs(&p, "default", None, false).unwrap();
        assert_eq!(jobs(&p, "default")["origin"], "profile");
        let bare = r#"{"basics":{"name":"A B"}}"#;
        assert_eq!(jobs(bare, "default")["origin"], "none");
    }

    #[test]
    fn jobs_go_to_the_version_or_to_all() {
        let p = value(&set_jobs(EXAMPLE, "backend", codes(&["A1101"]), false).unwrap());
        assert_eq!(version(&p, "backend")["jobs"], serde_json::json!(["A1101"]));
        assert_eq!(p["x-cv"]["jobs"], serde_json::json!(["M1805"]));
        let p = value(&set_jobs(&p.to_string(), "backend", codes(&["M1810"]), true).unwrap());
        assert_eq!(p["x-cv"]["jobs"], serde_json::json!(["M1810"]));
        assert!(version(&p, "backend").get("jobs").is_none());
        let base = set_jobs(EXAMPLE, "default", codes(&["A1101"]), false).unwrap();
        let all = set_jobs(&base, "backend", codes(&["M1810"]), true).unwrap();
        assert_eq!(jobs(&all, "backend")["jobs"][0]["code"], "M1810");
    }

    #[test]
    fn duplicates_are_dropped_and_unknown_codes_refused() {
        let p = value(&set_jobs(EXAMPLE, "backend", codes(&["A1101", "A1101"]), false).unwrap());
        assert_eq!(version(&p, "backend")["jobs"], serde_json::json!(["A1101"]));
        let p = value(&set_jobs(EXAMPLE, "backend", codes(&[]), false).unwrap());
        assert_eq!(version(&p, "backend")["jobs"], serde_json::json!([]));
        let e = set_jobs(EXAMPLE, "backend", codes(&["Z9999"]), false).unwrap_err();
        assert!(e.starts_with("métier inconnu « Z9999 »"), "{e}");
    }

    #[test]
    fn jobs_weigh_in_the_score() {
        let offer = "Engins agricoles, Agronomie et Docker";
        let bare = set_jobs(EXAMPLE, "default", codes(&[]), false).unwrap();
        assert_eq!(
            value(&coverage_of(&bare, "default", offer).unwrap())["percentage"],
            33
        );
        let farm = set_jobs(EXAMPLE, "default", codes(&["A1101"]), false).unwrap();
        assert_eq!(
            value(&coverage_of(&farm, "default", offer).unwrap())["percentage"],
            25
        );
    }

    const ACME: &str =
        "Stage développeur backend Java Spring Boot, API REST, PostgreSQL, Docker, Kubernetes.";

    fn suggested(json: &str, from: &str, name: &str, offer: &str) -> Value {
        value(&suggest_version(json, from, name, offer).unwrap())
    }

    #[test]
    fn suggested_version_for_acme() {
        let pasted =
            crate::versions::set_version_field(EXAMPLE, "default", "offerText", Some(ACME.into()))
                .unwrap();
        let s = suggested(&pasted, "default", "Acme", ACME);
        assert_eq!(s["id"], "acme");
        assert!(s["notice"].is_null());
        let p = value(s["json"].as_str().unwrap());
        let acme = version(&p, "acme");
        assert_eq!(acme["name"], "Acme");
        assert_eq!(acme["base"], "default");
        assert_eq!(acme["offerText"], ACME);
        assert!(acme.get("offer").is_none());
        assert!(version(&p, "default").get("offerText").is_none());
        let projects = acme["projects"].as_array().unwrap();
        assert_eq!(projects[0]["id"], "biblio");
        assert!(projects.len() <= 4);
        assert!(version(&p, "default").get("offer").is_none());
        cv_core::profile::Profile::from_json(s["json"].as_str().unwrap()).unwrap();
    }

    #[test]
    fn suggested_ids_and_names_follow_the_rules() {
        let first = suggested(EXAMPLE, "default", "Acme", ACME);
        let again = suggested(first["json"].as_str().unwrap(), "default", "Acme", ACME);
        assert_eq!(again["id"], "acme-2");
        let e = suggest_version(EXAMPLE, "default", "!!", ACME).unwrap_err();
        assert_eq!(e, crate::versions::NAME_ERROR);
    }

    #[test]
    fn unrelated_offer_still_gives_a_version() {
        let s = suggested(EXAMPLE, "backend", "Boulangerie", "Boulanger, pâtisserie");
        assert_eq!(s["notice"], NO_MATCHING_PROJECT);
        let p = value(s["json"].as_str().unwrap());
        assert_eq!(version(&p, "boulangerie")["base"], "backend");
        assert!(version(&p, "boulangerie").get("projects").is_none());
    }
}
