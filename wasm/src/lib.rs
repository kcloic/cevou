use cv_core::profile::{Cv, Profile};
use cv_core::render::{self, PagedDocument, Photo};
use serde::Serialize;
use wasm_bindgen::prelude::*;

pub mod ats;
pub mod edit;
pub mod import;
pub mod languages;
pub mod settings;
pub mod soft_skills;
pub mod versions;

#[derive(Debug, PartialEq, Serialize)]
pub struct VersionChoice {
    pub id: String,
    pub name: String,
    pub template: String,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct TemplateChoice {
    pub id: String,
    pub name: String,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct ProfileInfo {
    pub versions: Vec<VersionChoice>,
    pub templates: Vec<TemplateChoice>,
    pub photo: Option<String>,
}

pub fn profile_info(json: &str) -> Result<ProfileInfo, String> {
    let p = load(json)?;
    let versions = p
        .extension
        .versions
        .iter()
        .map(|v| {
            let cv = p.cv(&v.id).map_err(|e| e.to_string())?;
            Ok(VersionChoice {
                id: v.id.clone(),
                name: match (v.name.as_str(), v.id.as_str()) {
                    ("", "default") => "Version générale",
                    ("", id) => id,
                    (name, _) => name,
                }
                .into(),
                template: cv.template().into(),
            })
        })
        .collect::<Result<_, String>>()?;
    let templates = render::TEMPLATES
        .iter()
        .filter_map(|t| {
            render::info(t.name).map(|i| TemplateChoice {
                id: t.name.into(),
                name: i.name,
            })
        })
        .collect();
    Ok(ProfileInfo {
        versions,
        templates,
        photo: p.local_photo().map(String::from),
    })
}

pub fn preview_pages(
    json: &str,
    version: &str,
    template: &str,
    photo: Option<(&[u8], &str)>,
) -> Result<Vec<String>, String> {
    let (_, doc) = document(json, version, template, photo)?;
    Ok(render::svg(&doc))
}

pub fn export_pdf(
    json: &str,
    version: &str,
    template: &str,
    photo: Option<(&[u8], &str)>,
) -> Result<(Vec<u8>, String), String> {
    let (cv, doc) = document(json, version, template, photo)?;
    let bytes = render::pdf(&doc).map_err(|e| e.to_string())?;
    Ok((bytes, cv.file_name(version) + ".pdf"))
}

fn load(json: &str) -> Result<Profile, String> {
    Profile::from_json(json).map_err(|e| e.to_string())
}

fn document(
    json: &str,
    version: &str,
    template: &str,
    photo: Option<(&[u8], &str)>,
) -> Result<(Cv, PagedDocument), String> {
    let cv = load(json)?.cv(version).map_err(|e| e.to_string())?;
    let photo = photo.map(|(bytes, extension)| Photo { bytes, extension });
    let doc = render::fit(&cv, photo, template).map_err(|e| e.to_string())?;
    Ok((cv, doc))
}

#[wasm_bindgen]
pub fn example() -> String {
    include_str!("../../example/profile.json").into()
}

#[wasm_bindgen]
pub fn preview(
    json: &str,
    version: &str,
    template: &str,
    photo: Option<Vec<u8>>,
    photo_extension: Option<String>,
) -> Result<Vec<String>, String> {
    let photo = photo.as_deref().zip(photo_extension.as_deref());
    preview_pages(json, version, template, photo)
}

#[wasm_bindgen(js_name = exportPdf)]
pub fn export(
    json: &str,
    version: &str,
    template: &str,
    photo: Option<Vec<u8>>,
    photo_extension: Option<String>,
) -> Result<Vec<u8>, String> {
    let photo = photo.as_deref().zip(photo_extension.as_deref());
    export_pdf(json, version, template, photo).map(|(bytes, _)| bytes)
}

#[wasm_bindgen(js_name = fileName)]
pub fn file_name(json: &str, version: &str) -> Result<String, String> {
    let cv = load(json)?.cv(version).map_err(|e| e.to_string())?;
    Ok(cv.file_name(version) + ".pdf")
}

#[wasm_bindgen]
pub fn profile(json: &str) -> Result<JsValue, String> {
    let info = profile_info(json)?;
    serde_wasm_bindgen::to_value(&info).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    const EXAMPLE: &str = include_str!("../../example/profile.json");
    const PNG: &[u8] = &[
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
        0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f,
        0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0xf8,
        0xcf, 0xc0, 0xf0, 0x1f, 0x00, 0x05, 0x00, 0x01, 0xff, 0x89, 0x99, 0x3d, 0x1d, 0x00, 0x00,
        0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ];

    fn with_photo() -> String {
        EXAMPLE.replacen(
            "\"basics\": {",
            "\"basics\": {\n    \"image\": \"photo.png\",",
            1,
        )
    }

    #[test]
    fn example_is_the_embedded_profile() {
        assert_eq!(example(), EXAMPLE);
    }

    #[test]
    fn profile_lists_versions_and_templates() {
        let info = profile_info(EXAMPLE).unwrap();
        let versions: Vec<(&str, &str)> = info
            .versions
            .iter()
            .map(|v| (v.id.as_str(), v.template.as_str()))
            .collect();
        assert_eq!(versions, [("default", "simple"), ("backend", "simple")]);
        assert_eq!(info.templates.len(), 12);
        assert_eq!(
            info.templates[2],
            TemplateChoice {
                id: "creatif".into(),
                name: "Créatif".into()
            }
        );
    }

    #[test]
    fn version_choices_show_the_name() {
        let mut p: serde_json::Value = serde_json::from_str(EXAMPLE).unwrap();
        let names = |p: &serde_json::Value| {
            profile_info(&p.to_string())
                .unwrap()
                .versions
                .into_iter()
                .map(|v| v.name)
                .collect::<Vec<_>>()
        };
        assert_eq!(names(&p), ["Version générale", "Stage backend"]);
        p["x-cv"]["versions"][1]["name"] = "Airbus".into();
        p["x-cv"]["versions"][0]["name"] = "Générale".into();
        assert_eq!(names(&p), ["Générale", "Airbus"]);
    }

    #[test]
    fn profile_names_the_local_photo_to_ask_for() {
        assert_eq!(profile_info(EXAMPLE).unwrap().photo, None);
        assert_eq!(
            profile_info(&with_photo()).unwrap().photo,
            Some("photo.png".into())
        );
        let remote = with_photo().replace("photo.png", "https://exemple.fr/p.png");
        assert_eq!(profile_info(&remote).unwrap().photo, None);
    }

    #[test]
    fn invalid_profile_gives_french_message() {
        let json = EXAMPLE.replacen(
            "\"x-cv\": {",
            "\"x-cv\": {\n    \"settings\": { \"accent\": \"#12\" },",
            1,
        );
        assert_eq!(
            profile_info(&json).unwrap_err(),
            "couleur invalide « #12 » : attendu #RRGGBB, ex. #1a4fa0"
        );
        assert!(
            profile_info("pas du json")
                .unwrap_err()
                .starts_with("profil invalide : ")
        );
    }

    #[test]
    fn preview_gives_svg_pages() {
        let pages = preview_pages(EXAMPLE, "default", "simple", None).unwrap();
        assert_eq!(pages.len(), 1);
        let cv = load(EXAMPLE).unwrap().cv("default").unwrap();
        let fitted = render::fit(&cv, None, "elegant").unwrap();
        assert_eq!(
            preview_pages(EXAMPLE, "default", "elegant", None).unwrap(),
            render::svg(&fitted)
        );
        let (bytes, _) = export_pdf(EXAMPLE, "default", "elegant", None).unwrap();
        assert_eq!(bytes, render::pdf(&fitted).unwrap());
        assert!(pages[0].starts_with("<svg"));
        let creatif = preview_pages(EXAMPLE, "default", "creatif", None).unwrap();
        assert_ne!(creatif, pages);
    }

    #[test]
    fn preview_shows_the_chosen_photo() {
        let json = with_photo();
        let shown = preview_pages(&json, "default", "moderne", Some((PNG, "png"))).unwrap();
        assert!(shown[0].contains("<image"));
        let missing = preview_pages(&json, "default", "moderne", None).unwrap();
        assert!(!missing[0].contains("<image"));
        let bad = preview_pages(&json, "default", "moderne", Some((PNG, "heic")));
        assert!(
            bad.unwrap_err()
                .starts_with("format de photo non pris en charge")
        );
    }

    #[test]
    fn export_gives_pdf_and_file_name() {
        let (bytes, name) = export_pdf(EXAMPLE, "default", "simple", None).unwrap();
        assert!(bytes.starts_with(b"%PDF"));
        assert_eq!(name, "CV_Camille_MARTIN.pdf");
        let (_, name) = export_pdf(EXAMPLE, "backend", "elegant", None).unwrap();
        assert_eq!(name, "CV_Camille_MARTIN_backend.pdf");
    }
}
