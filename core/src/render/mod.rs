mod sandbox;

use typst::diag::SourceDiagnostic;
pub use typst_layout::PagedDocument;

use crate::Error;
#[cfg(test)]
use crate::profile::Entry;
#[cfg(test)]
use crate::profile::Margins;
use crate::profile::{Cv, Settings};
use sandbox::Sandbox;

pub(crate) const FILES: &[(&str, &str)] = &[
    (
        "/lib/data.typ",
        include_str!("../../../templates/lib/data.typ"),
    ),
    (
        "/lib/rich.typ",
        include_str!("../../../templates/lib/rich.typ"),
    ),
    (
        "/lib/section.typ",
        include_str!("../../../templates/lib/section.typ"),
    ),
    (
        "/lib/entry.typ",
        include_str!("../../../templates/lib/entry.typ"),
    ),
    (
        "/lib/rows.typ",
        include_str!("../../../templates/lib/rows.typ"),
    ),
    (
        "/lib/skills.typ",
        include_str!("../../../templates/lib/skills.typ"),
    ),
    (
        "/lib/languages.typ",
        include_str!("../../../templates/lib/languages.typ"),
    ),
    (
        "/lib/header.typ",
        include_str!("../../../templates/lib/header.typ"),
    ),
    (
        "/lib/sections.typ",
        include_str!("../../../templates/lib/sections.typ"),
    ),
    (
        "/simple/main.typ",
        include_str!("../../../templates/simple/main.typ"),
    ),
    (
        "/moderne/main.typ",
        include_str!("../../../templates/moderne/main.typ"),
    ),
    (
        "/simple/settings.json",
        include_str!("../../../templates/simple/settings.json"),
    ),
    (
        "/moderne/settings.json",
        include_str!("../../../templates/moderne/settings.json"),
    ),
    (
        "/lib/timeline.typ",
        include_str!("../../../templates/lib/timeline.typ"),
    ),
    (
        "/creatif/main.typ",
        include_str!("../../../templates/creatif/main.typ"),
    ),
    (
        "/creatif/settings.json",
        include_str!("../../../templates/creatif/settings.json"),
    ),
    (
        "/professionnel/main.typ",
        include_str!("../../../templates/professionnel/main.typ"),
    ),
    (
        "/professionnel/settings.json",
        include_str!("../../../templates/professionnel/settings.json"),
    ),
    (
        "/chronologique/main.typ",
        include_str!("../../../templates/chronologique/main.typ"),
    ),
    (
        "/chronologique/settings.json",
        include_str!("../../../templates/chronologique/settings.json"),
    ),
    (
        "/elegant/main.typ",
        include_str!("../../../templates/elegant/main.typ"),
    ),
    (
        "/elegant/settings.json",
        include_str!("../../../templates/elegant/settings.json"),
    ),
    (
        "/minimaliste/main.typ",
        include_str!("../../../templates/minimaliste/main.typ"),
    ),
    (
        "/minimaliste/settings.json",
        include_str!("../../../templates/minimaliste/settings.json"),
    ),
    (
        "/technique/main.typ",
        include_str!("../../../templates/technique/main.typ"),
    ),
    (
        "/technique/settings.json",
        include_str!("../../../templates/technique/settings.json"),
    ),
    (
        "/bandes/main.typ",
        include_str!("../../../templates/bandes/main.typ"),
    ),
    (
        "/bandes/settings.json",
        include_str!("../../../templates/bandes/settings.json"),
    ),
    (
        "/doux/main.typ",
        include_str!("../../../templates/doux/main.typ"),
    ),
    (
        "/doux/settings.json",
        include_str!("../../../templates/doux/settings.json"),
    ),
    (
        "/encadre/main.typ",
        include_str!("../../../templates/encadre/main.typ"),
    ),
    (
        "/encadre/settings.json",
        include_str!("../../../templates/encadre/settings.json"),
    ),
    (
        "/monogramme/main.typ",
        include_str!("../../../templates/monogramme/main.typ"),
    ),
    (
        "/monogramme/settings.json",
        include_str!("../../../templates/monogramme/settings.json"),
    ),
];

pub const FONT_NAMES: [&str; 3] = ["Lato", "Source Serif 4", "Inter"];

pub struct Template {
    pub name: &'static str,
}

#[derive(serde::Deserialize)]
pub struct TemplateInfo {
    pub name: String,
    pub description: String,
    pub photo: bool,
    pub settings: Settings,
}

pub fn info(template: &str) -> Option<TemplateInfo> {
    let json = file(&format!("/{template}/settings.json"))?;
    Some(serde_json::from_str(json).expect("template settings are checked by tests"))
}

pub const TEMPLATES: &[Template] = &[
    Template { name: "simple" },
    Template { name: "moderne" },
    Template { name: "creatif" },
    Template {
        name: "professionnel",
    },
    Template {
        name: "chronologique",
    },
    Template { name: "elegant" },
    Template {
        name: "minimaliste",
    },
    Template { name: "technique" },
    Template { name: "bandes" },
    Template { name: "doux" },
    Template { name: "encadre" },
    Template { name: "monogramme" },
];

fn file(path: &str) -> Option<&'static str> {
    FILES
        .iter()
        .find(|(p, _)| *p == path)
        .map(|(_, text)| *text)
}

#[derive(Clone, Copy)]
pub struct Photo<'a> {
    pub bytes: &'a [u8],
    pub extension: &'a str,
}

fn typst_error(diags: &[SourceDiagnostic]) -> Error {
    Error::Typst(messages(diags))
}

fn messages(diags: &[SourceDiagnostic]) -> String {
    diags
        .iter()
        .map(|d| d.message.to_string())
        .collect::<Vec<_>>()
        .join("\n")
}

pub const PHOTO_FORMATS: [&str; 6] = ["png", "jpg", "jpeg", "gif", "webp", "svg"];

pub fn compile(cv: &Cv, photo: Option<Photo>, template: &str) -> Result<PagedDocument, Error> {
    let t = TEMPLATES
        .iter()
        .find(|t| t.name == template)
        .ok_or_else(|| Error::UnknownTemplate(template.into()))?;
    let info = info(t.name).expect("every template has a settings.json");
    let mut cv = cv.clone();
    let titles = Settings {
        titles: Some(
            crate::profile::SECTION_TITLES
                .iter()
                .map(|(k, t)| (k.to_string(), t.to_string()))
                .collect(),
        ),
        ..Default::default()
    };
    cv.settings = cv.settings.over(&info.settings).over(&titles);
    if let Some(p) = &photo
        && !PHOTO_FORMATS.contains(&p.extension.to_lowercase().as_str())
    {
        return Err(Error::InvalidPhoto(p.extension.into()));
    }
    let photo = match (photo, &cv.identity.photo) {
        (Some(p), Some(_)) if info.photo => {
            let path = format!("/photo.{}", p.extension.to_lowercase());
            cv.identity.photo = Some(path.clone());
            Some((path, p.bytes.to_vec()))
        }
        _ => {
            cv.identity.photo = None;
            None
        }
    };
    let main = format!("/{}/main.typ", t.name);
    run(
        &main,
        file(&main).expect("every template has a main.typ"),
        &cv,
        photo,
    )
}

fn run(
    main: &str,
    source: &str,
    cv: &Cv,
    photo: Option<(String, Vec<u8>)>,
) -> Result<PagedDocument, Error> {
    let json = serde_json::to_vec(cv).expect("Cv always serializes");
    typst::compile::<PagedDocument>(&Sandbox::new(main, source, json, photo))
        .output
        .map_err(|e| typst_error(&e))
}

pub fn fit(cv: &Cv, photo: Option<Photo>, template: &str) -> Result<PagedDocument, Error> {
    let mut cv = cv.clone();
    cv.spacing = fit_spacing(|spacing| {
        cv.spacing = spacing;
        Ok(compile(&cv, photo, template)?.pages().len())
    })?;
    let doc = compile(&cv, photo, template);
    typst::comemo::evict(KEPT_RENDERS);
    doc
}

const SPACING: (f64, f64) = (0.7, 1.5);

const KEPT_RENDERS: usize = 10;

fn fit_spacing(mut pages: impl FnMut(f64) -> Result<usize, Error>) -> Result<f64, Error> {
    let (tightest, widest) = SPACING;
    let (mut fits, mut overflows) = if pages(1.0)? == 1 {
        if pages(widest)? == 1 {
            return Ok(widest);
        }
        (1.0, widest)
    } else {
        if pages(tightest)? > 1 {
            return Ok(tightest);
        }
        (tightest, 1.0)
    };
    while overflows - fits >= 0.05 {
        let middle = (fits + overflows) / 2.0;
        if pages(middle)? == 1 {
            fits = middle;
        } else {
            overflows = middle;
        }
    }
    Ok(fits)
}

pub fn pdf(doc: &PagedDocument) -> Result<Vec<u8>, Error> {
    let options = typst_pdf::PdfOptions {
        standards: typst_pdf::PdfStandards::new(&[typst_pdf::PdfStandard::Ua_1])
            .expect("PDF/UA-1 alone is a valid standard set"),
        ..Default::default()
    };
    typst_pdf::pdf(doc, &options).map_err(|e| {
        let missing: Vec<&str> = e.iter().filter_map(|d| missing_glyph(&d.message)).collect();
        if missing.is_empty() {
            Error::Inaccessible(messages(&e))
        } else {
            Error::MissingGlyph(missing.join(" "))
        }
    })
}

fn missing_glyph(message: &str) -> Option<&str> {
    let (_, rest) = message.split_once("the text `\"")?;
    let (text, end) = rest.split_once("\"`")?;
    end.contains("could not be displayed").then_some(text)
}

pub fn svg(doc: &PagedDocument) -> Vec<String> {
    doc.pages()
        .iter()
        .map(|p| typst_svg::svg(p, &Default::default()))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::profile::{DEFAULT_VERSION, example};

    #[test]
    fn every_example_version_fits_one_page_in_every_template() {
        let p = example();
        for v in &p.extension.versions {
            let cv = p.cv(&v.id).unwrap();
            for t in TEMPLATES {
                let doc = compile(&cv, None, t.name)
                    .unwrap_or_else(|e| panic!("{}/{}: {e}", v.id, t.name));
                assert_eq!(doc.pages().len(), 1, "{}/{} exceeds 1 page", v.id, t.name);
                assert!(pdf(&doc).unwrap().starts_with(b"%PDF"));
            }
        }
    }

    fn files_on_disk(dir: &std::path::Path, root: &std::path::Path, out: &mut Vec<String>) {
        for entry in std::fs::read_dir(dir).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                files_on_disk(&path, root, out);
            } else {
                let relative = path.strip_prefix(root).unwrap().to_str().unwrap();
                out.push(format!("/{relative}"));
            }
        }
    }

    #[test]
    fn every_template_file_is_embedded() {
        let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../templates");
        let mut on_disk = Vec::new();
        files_on_disk(&root, &root, &mut on_disk);
        on_disk.sort();
        let mut embedded: Vec<String> = FILES.iter().map(|(p, _)| p.to_string()).collect();
        embedded.sort();
        assert_eq!(embedded, on_disk);
    }

    #[test]
    fn missing_import_is_a_typst_error() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let e = run("/test.typ", "#import \"/lib/nope.typ\": x", &cv, None).unwrap_err();
        assert!(
            matches!(&e, Error::Typst(m) if m.contains("/lib/nope.typ")),
            "{e}"
        );
    }

    #[test]
    fn shared_bricks_are_not_redefined() {
        for (path, source) in FILES
            .iter()
            .filter(|(p, _)| p.ends_with(".typ") && !p.starts_with("/lib/"))
        {
            for brick in ["let entry", "let section", "let rich"] {
                assert!(!source.contains(brick), "{path} redefines {brick}");
            }
        }
    }

    fn text(doc: &PagedDocument) -> String {
        fn walk(frame: &typst::layout::Frame, out: &mut String) {
            for (_, item) in frame.items() {
                match item {
                    typst::layout::FrameItem::Text(t) => {
                        out.push_str(&t.text);
                        out.push(' ');
                    }
                    typst::layout::FrameItem::Group(g) => walk(&g.frame, out),
                    _ => {}
                }
            }
        }
        let mut out = String::new();
        for page in doc.pages() {
            walk(&page.frame, &mut out);
        }
        out.to_lowercase()
    }

    fn render_with(settings: Settings, template: &str) -> PagedDocument {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        cv.settings = settings;
        compile(&cv, None, template).unwrap()
    }

    #[test]
    fn sections_choose_and_order() {
        let t = text(&render_with(
            Settings {
                sections: Some(vec!["skills".into(), "education".into()]),
                ..Default::default()
            },
            "simple",
        ));
        let skills = t.find("compétences").unwrap();
        assert!(skills < t.find("formation").unwrap());
        for hidden in ["projets", "expérience professionnelle", "langues"] {
            assert!(!t.contains(hidden), "{hidden}");
        }
    }

    #[test]
    fn titles_override_defaults() {
        let titles = [("experience".to_string(), "Expériences".to_string())].into();
        let t = text(&render_with(
            Settings {
                titles: Some(titles),
                ..Default::default()
            },
            "simple",
        ));
        assert!(t.contains("expériences"));
        assert!(!t.contains("expérience professionnelle"));
    }

    #[test]
    fn accent_size_and_margins_change_rendering() {
        let svg = |s: Settings| svg(&render_with(s, "simple")).concat();
        let default = svg(Settings::default());
        let green = svg(Settings {
            accent: Some("#00aa00".into()),
            ..Default::default()
        });
        assert!(green.contains("#00aa00"));
        let bigger = svg(Settings {
            size: Some(11.0),
            ..Default::default()
        });
        let wider = svg(Settings {
            margins: Some(Margins {
                x: Some(2.5),
                y: Some(2.0),
            }),
            ..Default::default()
        });
        assert_ne!(default, bigger);
        assert_ne!(default, wider);
    }

    #[test]
    fn template_settings_are_complete_and_valid() {
        for t in TEMPLATES {
            let info = info(t.name).unwrap();
            assert!(
                !info.name.is_empty() && !info.description.is_empty(),
                "{}",
                t.name
            );
            let s = &info.settings;
            let complete = s.accent.is_some()
                && s.font.is_some()
                && s.size.is_some()
                && s.margins.is_some_and(|m| m.x.is_some() && m.y.is_some())
                && s.sections.is_some()
                && s.titles.is_some();
            assert!(complete, "{} settings are incomplete", t.name);
            crate::profile::check_settings(s).unwrap_or_else(|e| panic!("{}: {e}", t.name));
        }
    }

    fn extra_cv(sections: &[&str]) -> Cv {
        let mut cv = crate::profile::example_with(crate::profile::extra_sections())
            .unwrap()
            .cv(DEFAULT_VERSION)
            .unwrap();
        cv.settings.sections = Some(sections.iter().map(|s| s.to_string()).collect());
        cv
    }

    #[test]
    fn certificates_show_in_every_template() {
        let cv = extra_cv(&["certificates"]);
        for t in TEMPLATES {
            let t_text = text(&compile(&cv, None, t.name).unwrap());
            let title = t_text
                .find("certifications")
                .unwrap_or_else(|| panic!("{}", t.name));
            assert!(
                title < t_text.find("iso 27001 lead implementer").unwrap(),
                "{}",
                t.name
            );
            assert!(t_text.contains("pecb"), "{}", t.name);
        }
    }

    #[test]
    fn volunteer_awards_publications_interests_render() {
        let cv = extra_cv(&["volunteer", "awards", "publications", "interests"]);
        let t = text(&compile(&cv, None, "simple").unwrap());
        for expected in [
            "bénévolat",
            "bénévole logistique",
            "restos du cœur",
            "prix et distinctions",
            "prix du meilleur projet",
            "publications",
            "analyse de logs en rust",
            "centres d'intérêt",
            "escalade",
            "bloc, falaise",
        ] {
            assert!(t.contains(expected), "{expected}");
        }
    }

    fn pdf_mentions(doc: &PagedDocument, font: &str) -> bool {
        let bytes = pdf(doc).unwrap();
        bytes.windows(font.len()).any(|w| w == font.as_bytes())
    }

    #[test]
    fn font_setting_embeds_the_chosen_font() {
        for (name, postscript) in [
            ("Inter", "Inter"),
            ("Source Serif 4", "SourceSerif4"),
            ("Lato", "Lato"),
        ] {
            let doc = render_with(
                Settings {
                    font: Some(name.into()),
                    ..Default::default()
                },
                "simple",
            );
            assert!(pdf_mentions(&doc, postscript), "{name}");
        }
    }

    const PIXEL: &[u8] = &[
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
        0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f,
        0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0xf8,
        0xcf, 0xc0, 0xf0, 0x1f, 0x00, 0x05, 0x00, 0x01, 0xff, 0x89, 0x99, 0x3d, 0x1d, 0x00, 0x00,
        0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ];

    #[test]
    fn twelve_templates_are_listed() {
        let names: Vec<&str> = TEMPLATES.iter().map(|t| t.name).collect();
        assert_eq!(
            names,
            [
                "simple",
                "moderne",
                "creatif",
                "professionnel",
                "chronologique",
                "elegant",
                "minimaliste",
                "technique",
                "bandes",
                "doux",
                "encadre",
                "monogramme"
            ]
        );
        let names: Vec<String> = TEMPLATES[6..]
            .iter()
            .map(|t| info(t.name).unwrap().name)
            .collect();
        assert_eq!(
            names,
            [
                "Minimaliste",
                "Technique",
                "Bandes",
                "Doux",
                "Encadré",
                "Monogramme"
            ]
        );
        let with_photo: Vec<&str> = TEMPLATES
            .iter()
            .filter(|t| info(t.name).unwrap().photo)
            .map(|t| t.name)
            .collect();
        assert_eq!(
            with_photo,
            [
                "moderne",
                "creatif",
                "professionnel",
                "bandes",
                "doux",
                "encadre"
            ]
        );
    }

    #[test]
    fn every_filled_section_shows_in_every_template() {
        let cv = crate::profile::example_with(crate::profile::extra_sections())
            .unwrap()
            .cv(DEFAULT_VERSION)
            .unwrap();
        for t in TEMPLATES {
            let shown = text(&compile(&cv, None, t.name).unwrap());
            for (key, title) in crate::profile::SECTION_TITLES {
                assert!(shown.contains(&title.to_lowercase()), "{} : {key}", t.name);
            }
        }
    }

    fn text_offsets(doc: &PagedDocument) -> f64 {
        fn walk(frame: &typst::layout::Frame, origin: typst::layout::Point, sum: &mut f64) {
            for (pos, item) in frame.items() {
                let at = origin + *pos;
                match item {
                    typst::layout::FrameItem::Text(_) => *sum += at.x.to_pt() + at.y.to_pt(),
                    typst::layout::FrameItem::Group(g) => walk(&g.frame, at, sum),
                    _ => {}
                }
            }
        }
        let mut sum = 0.0;
        walk(
            &doc.pages()[0].frame,
            typst::layout::Point::zero(),
            &mut sum,
        );
        sum
    }

    #[test]
    fn no_empty_photo_slot_without_photo() {
        let mut with = example().cv(DEFAULT_VERSION).unwrap();
        with.identity.photo = Some("photo.png".into());
        let mut without = with.clone();
        without.identity.photo = None;
        for t in TEMPLATES.iter().filter(|t| info(t.name).unwrap().photo) {
            let photo = Photo {
                bytes: PIXEL,
                extension: "png",
            };
            let shown = text_offsets(&compile(&with, Some(photo), t.name).unwrap());
            let absent = text_offsets(&compile(&without, None, t.name).unwrap());
            assert!(absent < shown, "{}: text does not move up or left", t.name);
        }
    }

    #[test]
    fn partial_margins_take_the_template_default() {
        let doc = render_with(
            Settings {
                margins: Some(Margins {
                    x: Some(2.0),
                    y: None,
                }),
                ..Default::default()
            },
            "simple",
        );
        let top = |doc: &PagedDocument| {
            let (runs, _) = layout(doc);
            runs.iter().map(|r| r.y).fold(f64::MAX, f64::min)
        };
        let default = render_with(Settings::default(), "simple");
        assert!((top(&doc) - top(&default)).abs() < 0.01);
        let left = |doc: &PagedDocument| {
            let (runs, _) = layout(doc);
            runs.iter().map(|r| r.x).fold(f64::MAX, f64::min)
        };
        assert!((left(&doc) - 2.0 * 72.0 / 2.54).abs() < 0.5);
    }

    #[test]
    fn photo_only_where_the_template_has_a_slot() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        cv.identity.photo = Some("photo.png".into());
        let has_image = |cv: &Cv, t: &str| {
            let photo = Photo {
                bytes: PIXEL,
                extension: "png",
            };
            svg(&compile(cv, Some(photo), t).unwrap())
                .concat()
                .contains("<image")
        };
        for t in TEMPLATES {
            let slot = info(t.name).unwrap().photo;
            assert_eq!(has_image(&cv, t.name), slot, "{}", t.name);
        }
        cv.identity.photo = None;
        for t in TEMPLATES {
            assert!(
                !svg(&compile(&cv, None, t.name).unwrap())
                    .concat()
                    .contains("<image"),
                "{}",
                t.name
            );
        }
    }

    #[test]
    fn elegant_defaults_to_source_serif() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        assert!(pdf_mentions(
            &compile(&cv, None, "elegant").unwrap(),
            "SourceSerif4"
        ));
    }

    #[test]
    fn section_titles_come_from_one_place() {
        let source = file("/lib/sections.typ").unwrap();
        for (_, title) in crate::profile::SECTION_TITLES {
            assert!(!source.contains(title), "{title} written in sections.typ");
        }
        let text = pdf_text("simple");
        for key in ["education", "projects", "experience"] {
            let title = crate::profile::SECTION_TITLES
                .iter()
                .find(|(k, _)| *k == key)
                .unwrap()
                .1;
            assert!(text.contains(&title.to_lowercase()), "{title}");
        }
    }

    #[test]
    fn palette_is_readable_in_every_template() {
        for (name, accent) in crate::profile::PALETTE {
            for t in TEMPLATES {
                let doc = render_with(
                    Settings {
                        accent: Some(accent.into()),
                        ..Default::default()
                    },
                    t.name,
                );
                let (runs, marks) = layout(&doc);
                for r in runs.iter().filter(|r| !r.text.trim().is_empty()) {
                    let background = marks
                        .iter()
                        .filter(|m| m.fill.is_some_and(|f| f[3] == 255) && encloses(m, r))
                        .min_by(|a, b| (a.w * a.h).total_cmp(&(b.w * b.h)))
                        .and_then(|m| m.fill)
                        .unwrap_or([255, 255, 255, 255]);
                    let ratio = contrast(r.fill, background);
                    assert!(
                        ratio >= 4.5,
                        "{name} in {}: {} at {ratio:.1}",
                        t.name,
                        r.text
                    );
                }
            }
        }
    }

    #[test]
    fn empty_section_is_not_shown() {
        let doc = render_with(
            Settings {
                sections: Some(vec!["education".into(), "awards".into()]),
                ..Default::default()
            },
            "simple",
        );
        let titles: Vec<String> = headings(&doc).into_iter().map(|h| h.1).collect();
        assert!(titles.contains(&squash("Formation")));
        assert!(!titles.contains(&squash("Prix et distinctions")));
    }

    #[test]
    fn version_name_is_not_printed() {
        let mut p = example();
        p.extension.versions[0].name = "Zorglub Candidature".into();
        let cv = p.cv(DEFAULT_VERSION).unwrap();
        assert!(!pdf_text_of(&cv, "simple").contains("zorglub"));
    }

    #[test]
    fn notes_are_not_printed() {
        let p = example();
        let notes = &p.version(DEFAULT_VERSION).unwrap().notes;
        assert!(!notes.is_empty());
        let words = notes
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
            .to_lowercase();
        for t in TEMPLATES {
            assert!(!pdf_text(t.name).contains(&words), "{}", t.name);
        }
    }

    #[test]
    fn offer_link_is_not_printed() {
        let mut p = example();
        p.extension.versions[0].offer = "https://acme.fr/offre".into();
        let cv = p.cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            assert!(!pdf_text_of(&cv, t.name).contains("acme"), "{}", t.name);
        }
    }

    fn pdf_text(template: &str) -> String {
        pdf_text_of(&example().cv(DEFAULT_VERSION).unwrap(), template)
    }

    fn pdf_text_of(cv: &Cv, template: &str) -> String {
        let bytes = pdf(&compile(cv, None, template).unwrap()).unwrap();
        let text = pdf_extract::extract_text_from_mem(&bytes).unwrap();
        text.split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
            .to_lowercase()
    }

    fn squash(s: &str) -> String {
        s.split_whitespace().collect::<String>().to_lowercase()
    }

    fn letter_spaced(text: &str) -> bool {
        let single = |t: &&str| t.chars().count() == 1 && t.chars().all(char::is_alphabetic);
        text.split(' ')
            .collect::<Vec<_>>()
            .windows(4)
            .any(|w| w.iter().all(single))
    }

    fn shown_sections(cv: &Cv, template: &str) -> Vec<(&'static str, Vec<Entry>)> {
        let titles = [
            ("education", "formation", &cv.education),
            ("projects", "projets", &cv.projects),
            ("experience", "expérience professionnelle", &cv.experience),
        ];
        let shown = info(template).unwrap().settings.sections.unwrap();
        let mut out: Vec<(&str, Vec<Entry>)> = titles
            .into_iter()
            .filter(|(key, _, entries)| shown.contains(&key.to_string()) && !entries.is_empty())
            .map(|(_, title, entries)| (title, entries.clone()))
            .collect();
        for (key, title, present) in [
            ("skills", "compétences", !cv.skills.is_empty()),
            ("languages", "langues", !cv.languages.is_empty()),
        ] {
            if present && shown.contains(&key.to_string()) {
                out.push((title, vec![]));
            }
        }
        out
    }

    #[test]
    fn pdf_text_has_key_information() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let id = &cv.identity;
        for t in TEMPLATES {
            let spaced = pdf_text(t.name);
            assert!(!letter_spaced(&spaced), "{}: letter-spaced words", t.name);
            let text = squash(&spaced);
            for expected in [&id.first_name, &id.last_name, &id.email, &id.phone] {
                assert!(text.contains(&squash(expected)), "{}: {expected}", t.name);
            }
            for (title, entries) in shown_sections(&cv, t.name) {
                assert!(text.contains(&squash(title)), "{}: {title}", t.name);
                for e in entries {
                    assert!(text.contains(&squash(&e.title)), "{}: {}", t.name, e.title);
                }
            }
        }
    }

    #[test]
    fn entry_title_precedes_its_first_bullet() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let text = squash(&pdf_text(t.name));
            for (heading, entries) in shown_sections(&cv, t.name) {
                let mut from = text.find(&squash(heading)).unwrap();
                for e in &entries {
                    let found = text[from..].find(&squash(&e.title));
                    from += found.unwrap_or_else(|| panic!("{}: {}", t.name, e.title));
                    for b in &e.bullets {
                        let words: Vec<&str> = b.split_whitespace().take(4).collect();
                        let found = text[from..].find(&squash(&words.join(" ")));
                        from += found.unwrap_or_else(|| panic!("{}: {b}", t.name));
                    }
                }
            }
        }
    }

    #[test]
    fn markdown_links_extract_as_labels() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        cv.summary = "Voir [mon portfolio](https://example.org/p) en ligne.".into();
        for t in TEMPLATES {
            let text = squash(&pdf_text_of(&cv, t.name));
            assert!(text.contains("monportfolioenligne"), "{}", t.name);
            assert!(!text.contains("example.org"), "{}", t.name);
        }
    }

    fn headings(doc: &PagedDocument) -> Vec<(i64, String, bool)> {
        use typst::foundations::{NativeElement, Value};
        use typst::introspection::Introspector;
        doc.introspector()
            .query(&typst::model::HeadingElem::ELEM.select())
            .iter()
            .map(|h| {
                let level = match h.get_by_name("level") {
                    Ok(Value::Int(n)) => n,
                    _ => 0,
                };
                let body = match h.get_by_name("body") {
                    Ok(Value::Content(c)) => squash(&c.plain_text()),
                    _ => String::new(),
                };
                let numbered = !matches!(h.get_by_name("numbering"), Ok(Value::None) | Err(_));
                (level, body, numbered)
            })
            .collect()
    }

    #[test]
    fn name_is_the_only_level_one_heading() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let top: Vec<String> = headings(&compile(&cv, None, t.name).unwrap())
                .into_iter()
                .filter(|h| h.0 == 1)
                .map(|h| h.1)
                .collect();
            assert_eq!(top, ["camillemartin"], "{}", t.name);
        }
    }

    #[test]
    fn sections_are_level_two_in_order() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let level_two = |t: &str| -> Vec<String> {
            headings(&compile(&cv, None, t).unwrap())
                .into_iter()
                .filter(|h| h.0 == 2)
                .map(|h| h.1)
                .collect()
        };
        let titles = [
            ("education", "Formation"),
            ("projects", "Projets"),
            ("experience", "Expérience professionnelle"),
            ("skills", "Compétences"),
            ("languages", "Langues"),
        ];
        let one_column = ["simple", "professionnel", "chronologique", "elegant"];
        for t in TEMPLATES {
            let mut in_template = cv.clone();
            in_template.settings.template = Some(t.name.into());
            let mut expected: Vec<String> = in_template
                .visible_sections()
                .iter()
                .filter_map(|k| titles.iter().find(|(key, _)| key == k))
                .map(|(_, title)| squash(title))
                .collect();
            let mut found = level_two(t.name);
            if t.name == "creatif" {
                expected.push("contact".into());
            }
            if !one_column.contains(&t.name) {
                expected.sort();
                found.sort();
            }
            assert_eq!(found, expected, "{}", t.name);
        }
    }

    #[test]
    fn long_sidebar_continues_on_next_page() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        let group = cv.skills[0].clone();
        cv.skills.extend(std::iter::repeat_n(group, 12));
        for t in ["creatif", "monogramme"] {
            let doc = compile(&cv, None, t).unwrap();
            assert_eq!(doc.pages().len(), 2, "{t}");
            let text = squash(&pdf_text_of(&cv, t));
            let category = squash(&cv.skills[0].category);
            assert_eq!(text.matches(&category).count(), 13, "{t}");
        }
    }

    #[test]
    fn headings_are_not_numbered() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let doc = compile(&cv, None, t.name).unwrap();
            assert!(!headings(&doc).is_empty(), "{}", t.name);
            assert!(headings(&doc).iter().all(|h| !h.2), "{}", t.name);
        }
    }

    #[test]
    fn photo_has_alt_text_for_pdf_ua() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        cv.identity.photo = Some("photo.png".into());
        for t in TEMPLATES.iter().filter(|t| info(t.name).unwrap().photo) {
            let photo = Photo {
                bytes: PIXEL,
                extension: "png",
            };
            let doc = compile(&cv, Some(photo), t.name).unwrap();
            pdf(&doc).unwrap_or_else(|e| panic!("{}: {e}", t.name));
        }
    }

    #[test]
    fn every_template_exports_pdf_ua() {
        let p = example();
        for v in &p.extension.versions {
            let mut cv = p.cv(&v.id).unwrap();
            for with_photo in [false, true] {
                cv.identity.photo = with_photo.then(|| "photo.png".into());
                for t in TEMPLATES {
                    let photo = with_photo.then_some(Photo {
                        bytes: PIXEL,
                        extension: "png",
                    });
                    let doc = compile(&cv, photo, t.name).unwrap();
                    let bytes = pdf(&doc).unwrap_or_else(|e| panic!("{} {}: {e}", v.id, t.name));
                    let ua = b"pdfuaid:part";
                    assert!(
                        bytes.windows(ua.len()).any(|w| w == ua),
                        "{} {}",
                        v.id,
                        t.name
                    );
                }
            }
        }
    }

    #[test]
    fn emoji_error_names_the_character() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        cv.summary = "Lancement 🚀".into();
        let doc = compile(&cv, None, "simple").unwrap();
        assert_eq!(
            pdf(&doc).map(|_| ()).unwrap_err(),
            Error::MissingGlyph("🚀".into())
        );
    }

    #[test]
    fn image_without_alt_is_inaccessible() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let source = "#set document(title: \"t\")\n#set text(lang: \"fr\")\n#image(\"/photo.png\")";
        let photo = Some(("/photo.png".to_string(), PIXEL.to_vec()));
        let doc = run("/test.typ", source, &cv, photo).unwrap();
        let e = pdf(&doc).map(|_| ()).unwrap_err();
        assert!(matches!(e, Error::Inaccessible(_)), "{e:?}");
        let message = e.to_string();
        assert!(message.contains("accessibilité (PDF/UA-1)"), "{message}");
        assert!(message.contains("défaut du modèle"), "{message}");
    }

    #[test]
    fn links_render_and_special_characters_stay_literal() {
        let mut p = example();
        p.projects[0].highlights[0] =
            "C# et *gras* _x_ @ref $x$ #sys <a> voir [le site](https://exemple.org)".into();
        let doc = compile(&p.cv(DEFAULT_VERSION).unwrap(), None, "simple").unwrap();
        assert!(svg(&doc).concat().contains("https://exemple.org"));
    }

    #[test]
    fn unknown_template_and_odd_photo_extension_are_errors() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        assert_eq!(
            compile(&cv, None, "nope").unwrap_err(),
            Error::UnknownTemplate("nope".into())
        );
        cv.identity.photo = Some("photo.x/y".into());
        let photo = Photo {
            bytes: b"",
            extension: "x/y",
        };
        assert_eq!(
            compile(&cv, Some(photo), "moderne").unwrap_err(),
            Error::InvalidPhoto("x/y".into())
        );
        for (extension, template) in [("heic", "moderne"), ("bmp", "simple")] {
            let photo = Photo {
                bytes: PIXEL,
                extension,
            };
            assert_eq!(
                compile(&cv, Some(photo), template).unwrap_err(),
                Error::InvalidPhoto(extension.into()),
                "{template}"
            );
        }
        let photo = Photo {
            bytes: PIXEL,
            extension: "PNG",
        };
        assert!(compile(&cv, Some(photo), "moderne").is_ok());
    }

    #[derive(Debug, Clone)]
    struct Run {
        text: String,
        x: f64,
        y: f64,
        w: f64,
        size: f64,
        fill: [u8; 4],
        italic: bool,
        font: String,
        advances: Vec<f64>,
    }

    #[derive(Debug, Clone)]
    struct Mark {
        x: f64,
        y: f64,
        w: f64,
        h: f64,
        line: bool,
        curve: bool,
        fill: Option<[u8; 4]>,
        stroke: Option<(f64, [u8; 4])>,
    }

    fn rgba(paint: &typst::visualize::Paint) -> [u8; 4] {
        match paint {
            typst::visualize::Paint::Solid(c) => {
                let c = c.to_rgb();
                [c.red, c.green, c.blue, c.alpha].map(|v| (v * 255.0).round() as u8)
            }
            _ => [0, 0, 0, 0],
        }
    }

    fn layout(doc: &PagedDocument) -> (Vec<Run>, Vec<Mark>) {
        layout_page(doc, 0)
    }

    fn layout_page(doc: &PagedDocument, page: usize) -> (Vec<Run>, Vec<Mark>) {
        use typst::layout::{Frame, FrameItem, Point};
        use typst::visualize::Geometry;
        fn walk(frame: &Frame, origin: Point, runs: &mut Vec<Run>, marks: &mut Vec<Mark>) {
            for (pos, item) in frame.items() {
                let at = origin + *pos;
                match item {
                    FrameItem::Text(t) => runs.push(Run {
                        text: t.text.to_string(),
                        x: at.x.to_pt(),
                        y: at.y.to_pt(),
                        w: t.width().to_pt()
                            - t.text
                                .chars()
                                .rev()
                                .zip(t.glyphs.iter().rev())
                                .take_while(|(c, _)| c.is_whitespace())
                                .map(|(_, g)| g.x_advance.at(t.size).to_pt())
                                .sum::<f64>(),
                        size: t.size.to_pt(),
                        fill: rgba(&t.fill),
                        italic: t.font.info().variant.style != typst::text::FontStyle::Normal,
                        font: t.font.info().family.clone(),
                        advances: t
                            .glyphs
                            .iter()
                            .map(|g| g.x_advance.at(t.size).to_pt())
                            .collect(),
                    }),
                    FrameItem::Shape(shape, _) => {
                        let (x, y, w, h, line) = match &shape.geometry {
                            Geometry::Line(p) => (
                                at.x.to_pt().min(at.x.to_pt() + p.x.to_pt()),
                                at.y.to_pt().min(at.y.to_pt() + p.y.to_pt()),
                                p.x.to_pt().abs(),
                                p.y.to_pt().abs(),
                                p.y.to_pt().abs() < 0.01,
                            ),
                            Geometry::Rect(s) => {
                                (at.x.to_pt(), at.y.to_pt(), s.x.to_pt(), s.y.to_pt(), false)
                            }
                            Geometry::Curve(c) => {
                                let b = c.bbox(None);
                                (
                                    at.x.to_pt() + b.min.x.to_pt(),
                                    at.y.to_pt() + b.min.y.to_pt(),
                                    (b.max.x - b.min.x).to_pt(),
                                    (b.max.y - b.min.y).to_pt(),
                                    false,
                                )
                            }
                        };
                        marks.push(Mark {
                            x,
                            y,
                            w,
                            h,
                            line,
                            curve: matches!(shape.geometry, Geometry::Curve(_)),
                            fill: shape.fill.as_ref().map(rgba),
                            stroke: shape
                                .stroke
                                .as_ref()
                                .map(|s| (s.thickness.to_pt(), rgba(&s.paint))),
                        });
                    }
                    FrameItem::Group(g) => walk(&g.frame, at, runs, marks),
                    _ => {}
                }
            }
        }
        let (mut runs, mut marks) = (Vec::new(), Vec::new());
        walk(
            &doc.pages()[page].frame,
            Point::zero(),
            &mut runs,
            &mut marks,
        );
        (runs, marks)
    }

    fn effective_size(template: &str) -> f64 {
        Settings::default()
            .over(&info(template).unwrap().settings)
            .size
            .unwrap()
    }

    fn run_starting<'a>(runs: &'a [Run], text: &str) -> &'a Run {
        runs.iter()
            .find(|r| {
                let t = r.text.trim();
                t.chars().count() >= 4 && squash(text).starts_with(&squash(t))
            })
            .unwrap_or_else(|| panic!("no run for {text}"))
    }

    fn line_above(runs: &[Run], target: &Run) -> Option<f64> {
        runs.iter()
            .filter(|r| {
                r.y < target.y - 1.0
                    && r.x < target.x + target.w.max(30.0)
                    && r.x + r.w > target.x
                    && !r.text.trim().is_empty()
            })
            .map(|r| r.y)
            .reduce(f64::max)
    }

    fn source_calls<'a>(source: &'a str, brick: &str) -> Vec<&'a str> {
        let mut out = Vec::new();
        for opening in [format!("{brick}("), format!("{brick}.with(")] {
            for (start, _) in source.match_indices(opening.as_str()) {
                let before = source[..start].chars().last();
                if before.is_some_and(|c| c.is_alphanumeric() || c == '_') {
                    continue;
                }
                let from = start + opening.len();
                let mut depth = 1;
                let end = source[from..]
                    .char_indices()
                    .find(|(_, c)| {
                        match c {
                            '(' => depth += 1,
                            ')' => depth -= 1,
                            _ => {}
                        }
                        depth == 0
                    })
                    .map(|(i, _)| from + i)
                    .unwrap_or(source.len());
                out.push(&source[from..end]);
            }
        }
        out
    }

    #[test]
    fn templates_do_not_override_spacing() {
        for t in TEMPLATES {
            let source = file(&format!("/{}/main.typ", t.name)).unwrap();
            for brick in ["section", "entry", "timeline-entry"] {
                for args in source_calls(source, brick) {
                    assert!(
                        !args.contains("above:") && !args.contains("below:"),
                        "{}: {brick}({args})",
                        t.name
                    );
                }
            }
        }
    }

    #[test]
    fn sections_breathe_more_than_entries() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let (runs, _) = layout(&compile(&cv, None, t.name).unwrap());
            let mut entry_gaps = Vec::new();
            let mut section_gaps = Vec::new();
            for (title, entries) in shown_sections(&cv, t.name) {
                if entries.is_empty() {
                    continue;
                }
                let heading = runs
                    .iter()
                    .find(|r| squash(&r.text) == squash(title))
                    .unwrap_or_else(|| panic!("{}: {title}", t.name));
                let first = run_starting(&runs, &entries[0].title);
                if let Some(above) = line_above(&runs, heading) {
                    let before = heading.y - above;
                    section_gaps.push(before);
                    assert!(
                        first.y - heading.y < before,
                        "{}: {title} is closer to what precedes it",
                        t.name
                    );
                }
                for e in &entries[1..] {
                    let r = run_starting(&runs, &e.title);
                    entry_gaps.push(r.y - line_above(&runs, r).unwrap());
                }
            }
            let tightest = section_gaps.iter().copied().fold(f64::MAX, f64::min);
            let widest = entry_gaps.iter().copied().fold(0.0, f64::max);
            assert!(
                tightest >= 1.5 * widest,
                "{}: section gap {tightest:.1} < 1.5 × entry gap {widest:.1}",
                t.name
            );
        }
    }

    fn luminance(c: [u8; 4]) -> f64 {
        let channel = |v: u8| {
            let v = v as f64 / 255.0;
            if v <= 0.03928 {
                v / 12.92
            } else {
                ((v + 0.055) / 1.055).powf(2.4)
            }
        };
        0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2])
    }

    const WITHOUT_RULE: [&str; 4] = ["minimaliste", "bandes", "doux", "encadre"];

    fn hex(c: &str) -> [u8; 4] {
        let byte = |i: usize| u8::from_str_radix(&c[i..i + 2], 16).unwrap();
        [byte(1), byte(3), byte(5), 255]
    }

    fn accent_of(template: &str) -> [u8; 4] {
        hex(&info(template).unwrap().settings.accent.unwrap())
    }

    fn section_title_runs(doc: &PagedDocument, runs: &[Run]) -> Vec<Run> {
        headings(doc)
            .into_iter()
            .filter(|h| h.0 == 2)
            .map(|h| {
                runs.iter()
                    .find(|r| squash(&r.text) == h.1)
                    .unwrap_or_else(|| panic!("no run for {}", h.1))
                    .clone()
            })
            .collect()
    }

    #[test]
    fn section_titles_are_small_caps_in_accent() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let doc = compile(&cv, None, t.name).unwrap();
            let (runs, _) = layout(&doc);
            let size = effective_size(t.name);
            for r in section_title_runs(&doc, &runs) {
                assert_eq!(r.text, r.text.to_uppercase(), "{}", t.name);
                let ratio = r.size / size;
                assert!(
                    (0.85..=0.95).contains(&ratio),
                    "{}: {} at {ratio:.2}",
                    t.name,
                    r.text
                );
                if t.name == "bandes" {
                    assert!(
                        contrast(r.fill, accent_of(t.name)) >= 4.5,
                        "bandes: {}",
                        r.text
                    );
                } else {
                    assert_eq!(r.fill, accent_of(t.name), "{}: {}", t.name, r.text);
                }
            }
        }
        let doc = render_with(
            Settings {
                accent: Some("#aa0000".into()),
                ..Default::default()
            },
            "simple",
        );
        let (runs, _) = layout(&doc);
        let formation = runs.iter().find(|r| r.text == "FORMATION").unwrap();
        assert_eq!(formation.fill, [170, 0, 0, 255]);
    }

    #[test]
    fn section_titles_have_a_light_rule() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let doc = compile(&cv, None, t.name).unwrap();
            let (runs, marks) = layout(&doc);
            let accent = luminance(accent_of(t.name));
            for r in section_title_runs(&doc, &runs) {
                let under = |m: &&Mark| {
                    m.line
                        && m.y > r.y
                        && m.y < r.y + 1.2 * r.size
                        && m.x < r.x + r.w
                        && m.x + m.w > r.x
                };
                if WITHOUT_RULE.contains(&t.name) {
                    assert!(
                        !marks.iter().any(|m| under(&m)),
                        "{}: rule under {}",
                        t.name,
                        r.text
                    );
                    continue;
                }
                let rule = marks
                    .iter()
                    .find(|m| {
                        m.line
                            && m.y > r.y
                            && m.y < r.y + 1.2 * r.size
                            && m.x < r.x + r.w
                            && m.x + m.w > r.x
                    })
                    .unwrap_or_else(|| panic!("{}: no rule under {}", t.name, r.text));
                let (thickness, color) = rule.stroke.unwrap();
                assert!((0.4..=0.6).contains(&thickness), "{}: {thickness}", t.name);
                assert!(luminance(color) > accent, "{}: rule not lighter", t.name);
                if t.name == "elegant" {
                    let centre = |x: f64, w: f64| x + w / 2.0;
                    assert!((centre(rule.x, rule.w) - centre(r.x, r.w)).abs() < 1.0);
                    assert!(rule.w < 90.0, "elegant: rule is not short");
                }
            }
        }
    }

    fn name_runs(runs: &[Run]) -> (Run, Run) {
        let pick = |word: &str| {
            runs.iter()
                .filter(|r| r.text.to_lowercase().contains(word) && !r.text.contains('@'))
                .max_by(|a, b| a.size.total_cmp(&b.size))
                .unwrap()
                .clone()
        };
        (pick("camille"), pick("martin"))
    }

    #[test]
    fn name_is_three_times_the_text() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let (runs, _) = layout(&compile(&cv, None, t.name).unwrap());
            let (first, last) = name_runs(&runs);
            let size = effective_size(t.name);
            for r in [&first, &last] {
                let ratio = r.size / size;
                assert!(
                    (2.8..=3.2).contains(&ratio),
                    "{}: name at {ratio:.2}",
                    t.name
                );
            }
            assert!(
                (first.y - last.y).abs() < 0.5,
                "{}: name on two lines",
                t.name
            );
        }
        let (runs, _) = layout(&render_with(
            Settings {
                size: Some(12.0),
                ..Default::default()
            },
            "simple",
        ));
        let (first, _) = name_runs(&runs);
        assert!((33.6..=38.4).contains(&first.size), "{}", first.size);
    }

    fn plain(s: &str) -> String {
        squash(&s.replace('’', "'"))
    }

    fn entry_detail_runs<'a>(cv: &Cv, template: &str, runs: &'a [Run]) -> Vec<&'a Run> {
        let details: Vec<String> = shown_sections(cv, template)
            .into_iter()
            .flat_map(|(_, entries)| entries)
            .flat_map(|e| [plain(&e.place), plain(&e.dates)])
            .filter(|d| !d.is_empty() && !d.contains("]("))
            .collect();
        let matches = |r: &Run, d: &str| plain(&r.text).trim_end_matches(',') == d;
        for d in &details {
            assert!(
                runs.iter().any(|r| matches(r, d)),
                "{template}: {d} not found"
            );
        }
        runs.iter()
            .filter(|r| details.iter().any(|d| matches(r, d)))
            .collect()
    }

    #[test]
    fn place_and_dates_are_dark_grey_upright() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let (runs, _) = layout(&compile(&cv, None, t.name).unwrap());
            for r in entry_detail_runs(&cv, t.name, &runs) {
                let [red, green, blue, _] = r.fill;
                assert!(
                    red == green && green == blue && (85..=95).contains(&red),
                    "{}: {} in {:?}",
                    t.name,
                    r.text,
                    r.fill
                );
                assert!(!r.italic, "{}: {} is italic", t.name, r.text);
            }
        }
    }

    #[test]
    fn dates_use_tabular_figures() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        cv.experience[0].dates = "11/2011 - 01/2021".into();
        for t in TEMPLATES {
            let (runs, _) = layout(&compile(&cv, None, t.name).unwrap());
            let digits: Vec<f64> = runs
                .iter()
                .filter(|r| r.text.contains("11/2011"))
                .flat_map(|r| {
                    r.text
                        .chars()
                        .zip(&r.advances)
                        .filter(|(c, _)| c.is_ascii_digit())
                        .map(|(_, a)| *a)
                        .collect::<Vec<_>>()
                })
                .collect();
            assert!(!digits.is_empty(), "{}: dates not found", t.name);
            let spread = digits.iter().copied().fold(f64::MIN, f64::max)
                - digits.iter().copied().fold(f64::MAX, f64::min);
            assert!(spread < 0.01, "{}: digits differ by {spread:.2} pt", t.name);
        }
    }

    #[test]
    fn template_defaults_are_readable() {
        for t in TEMPLATES {
            let s = info(t.name).unwrap().settings;
            assert!(s.size.unwrap() >= 10.0, "{}: size", t.name);
            let m = s.margins.unwrap();
            assert!(
                m.x.unwrap() >= 1.0 && m.y.unwrap() >= 1.0,
                "{}: margins",
                t.name
            );
        }
    }

    #[test]
    fn dates_sit_left_of_titles() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in ["simple", "professionnel"] {
            let (runs, _) = layout(&compile(&cv, None, t).unwrap());
            let internship = &cv.experience[0];
            let title = run_starting(&runs, &internship.title);
            let dates = runs
                .iter()
                .find(|r| plain(&r.text) == plain(&internship.dates))
                .unwrap_or_else(|| panic!("{t}: dates not on one line"));
            assert!(dates.x + dates.w < title.x, "{t}: dates not left of title");
            assert!(
                (dates.y - title.y).abs() < 0.5,
                "{t}: dates not on the title line"
            );
            for (_, entries) in shown_sections(&cv, t) {
                let mut xs = Vec::new();
                for e in &entries {
                    assert!(
                        runs.iter().any(|r| plain(&r.text) == plain(&e.dates)),
                        "{t}: {} on two lines",
                        e.dates
                    );
                    xs.push(run_starting(&runs, &e.title).x);
                }
                assert!(
                    xs.windows(2).all(|w| (w[0] - w[1]).abs() < 0.5),
                    "{t}: titles not aligned"
                );
            }
        }
    }

    #[test]
    fn moderne_education_in_main_column() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let doc = compile(&cv, None, "moderne").unwrap();
        let (runs, marks) = layout(&doc);
        let divider = marks
            .iter()
            .find(|m| m.w < 0.01 && m.h > 100.0 && m.stroke.is_some())
            .expect("no vertical rule")
            .x;
        let formation = runs.iter().find(|r| plain(&r.text) == "formation").unwrap();
        assert!(formation.x > divider, "FORMATION is in the side column");
        let master = &cv.education[0].title;
        assert!(
            runs.iter().any(|r| plain(&r.text) == plain(master)),
            "{master} is on two lines"
        );
        let mut in_template = cv.clone();
        in_template.settings.template = Some("moderne".into());
        let visible = in_template.visible_sections();
        let titles = section_title_runs(&doc, &runs);
        for main in [false, true] {
            let mut shown: Vec<&Run> = titles.iter().filter(|r| (r.x > divider) == main).collect();
            shown.sort_by(|a, b| a.y.total_cmp(&b.y));
            let order: Vec<usize> = shown
                .iter()
                .map(|r| {
                    visible
                        .iter()
                        .position(|k| plain(&r.text) == plain(section_title(k)))
                        .unwrap_or_else(|| panic!("{} not visible", r.text))
                })
                .collect();
            assert!(order.windows(2).all(|w| w[0] < w[1]), "order {order:?}");
        }
    }

    fn section_title(key: &str) -> &'static str {
        match key {
            "education" => "Formation",
            "projects" => "Projets",
            "experience" => "Expérience professionnelle",
            "skills" => "Compétences",
            "languages" => "Langues",
            "certificates" => "Certifications",
            "volunteer" => "Bénévolat",
            "awards" => "Prix et distinctions",
            "publications" => "Publications",
            _ => "Centres d'intérêt",
        }
    }

    fn contrast(a: [u8; 4], b: [u8; 4]) -> f64 {
        let (la, lb) = (luminance(a), luminance(b));
        (la.max(lb) + 0.05) / (la.min(lb) + 0.05)
    }

    fn sidebar(marks: &[Mark]) -> &Mark {
        marks
            .iter()
            .find(|m| m.fill.is_some() && m.x < 1.0 && m.h > 800.0)
            .expect("no sidebar")
    }

    #[test]
    fn creatif_sidebar_is_pale_with_dark_text() {
        for accent in [None, Some("#aa0000")] {
            let doc = render_with(
                Settings {
                    accent: accent.map(Into::into),
                    ..Default::default()
                },
                "creatif",
            );
            let (runs, marks) = layout(&doc);
            let bar = sidebar(&marks);
            let fill = bar.fill.unwrap();
            assert!(luminance(fill) > 0.85, "{accent:?}: bar too dark {fill:?}");
            let side_runs: Vec<&Run> = runs.iter().filter(|r| r.x + r.w <= bar.w).collect();
            assert!(side_runs.len() > 10);
            for r in side_runs {
                let ratio = contrast(r.fill, fill);
                assert!(ratio >= 4.5, "{accent:?}: {} at {ratio:.1}", r.text);
            }
        }
        let (_, plain_marks) = layout(&render_with(Settings::default(), "creatif"));
        let (_, red_marks) = layout(&render_with(
            Settings {
                accent: Some("#aa0000".into()),
                ..Default::default()
            },
            "creatif",
        ));
        assert_ne!(sidebar(&plain_marks).fill, sidebar(&red_marks).fill);
    }

    #[test]
    fn creatif_skills_are_tags() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let (runs, marks) = layout(&compile(&cv, None, "creatif").unwrap());
        for item in cv.skills.iter().flat_map(|g| &g.items) {
            let r = runs
                .iter()
                .find(|r| plain(&r.text) == plain(item))
                .unwrap_or_else(|| panic!("{item} is not its own run"));
            assert!(
                marks.iter().any(|m| m.curve
                    && m.fill.is_some()
                    && m.x <= r.x
                    && r.x + r.w <= m.x + m.w
                    && m.y <= r.y
                    && r.y <= m.y + m.h),
                "{item} has no rounded tag"
            );
        }
        let text = squash(&pdf_text("creatif"));
        for g in &cv.skills {
            let at = text.find(&squash(&g.category)).unwrap();
            assert!(text[at..].contains(&squash(&g.items[0])), "{}", g.category);
        }
        let list = squash(&cv.skills[0].items.join(", "));
        for t in TEMPLATES.iter().filter(|t| t.name != "creatif") {
            assert!(squash(&pdf_text(t.name)).contains(&list), "{}", t.name);
        }
    }

    #[test]
    fn skills_without_category_leave_no_gap() {
        for t in TEMPLATES {
            let gap = |category: &str| {
                let mut cv = example().cv(DEFAULT_VERSION).unwrap();
                cv.settings.sections = Some(vec!["skills".into()]);
                cv.skills.truncate(1);
                cv.skills[0].category = category.into();
                let (runs, _) = layout(&compile(&cv, None, t.name).unwrap());
                let title = runs
                    .iter()
                    .find(|r| squash(&r.text) == "compétences")
                    .unwrap();
                let first = runs.iter().find(|r| r.text.contains("Java")).unwrap();
                assert!(runs.iter().all(|r| r.text.trim() != ":"), "{}", t.name);
                (first.y - title.y, first.x - title.x)
            };
            let (down, right) = gap("");
            assert!(down < 32.0, "{}: {down:.0} pt under the title", t.name);
            assert!(down <= gap("Langages").0 + 0.5, "{}", t.name);
            if t.name != "elegant" {
                assert!(right < 10.0, "{}: {right:.0} pt to the right", t.name);
            }
        }
    }

    #[test]
    fn creatif_keeps_a_long_email_in_the_sidebar() {
        let right_edge = (6.2 - 0.6) / 2.54 * 72.0;
        let sidebar = |email: &str| -> Vec<Run> {
            let mut cv = example().cv(DEFAULT_VERSION).unwrap();
            cv.identity.email = email.into();
            let (runs, _) = layout(&compile(&cv, None, "creatif").unwrap());
            runs.into_iter().filter(|r| r.x < right_edge).collect()
        };
        for email in [
            "camille.martin.dupont@exemple.fr",
            "alexandrine.vandenberghe.lefebvre@etudiant.universite.exemple.fr",
        ] {
            for r in sidebar(email) {
                assert!(
                    r.x + r.w <= right_edge + 0.5,
                    "{email}: {} sticks out",
                    r.text
                );
                assert!(r.size >= 6.5, "{email}: {} is too small", r.text);
            }
        }
        let whole = "camille.martin.dupont@exemple.fr";
        assert!(sidebar(whole).iter().any(|r| r.text == whole));
    }

    #[test]
    fn elegant_is_centered() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let doc = compile(&cv, None, "elegant").unwrap();
        let centre = doc.pages()[0].frame.width().to_pt() / 2.0;
        let (runs, _) = layout(&doc);
        let hanging = |r: &Run| match (r.text.trim_end().chars().last(), r.advances.last()) {
            (Some('.' | ',' | ';' | ':'), Some(a)) if r.text == r.text.trim_end() => *a,
            _ => 0.0,
        };
        let mut lines: Vec<(f64, f64, f64, String)> = Vec::new();
        for r in runs.iter().filter(|r| !r.text.trim().is_empty()) {
            let right = r.x + r.w - hanging(r);
            match lines.iter_mut().find(|l| (l.0 - r.y).abs() < 0.5) {
                Some(l) => {
                    l.1 = l.1.min(r.x);
                    l.2 = l.2.max(right);
                    l.3.push_str(&r.text);
                }
                None => lines.push((r.y, r.x, right, r.text.clone())),
            }
        }
        for (_, left, right, text) in &lines {
            let off = (left + right) / 2.0 - centre;
            assert!(off.abs() < 1.0, "elegant: {text} is {off:.1} pt off centre");
        }
        for r in &runs {
            assert!(
                !["•", "·", "–", "‣"].contains(&r.text.trim()),
                "elegant: bullet marker {}",
                r.text
            );
        }
    }

    #[test]
    fn body_text_is_at_least_the_template_size() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let doc = compile(&cv, None, t.name).unwrap();
            let (runs, _) = layout(&doc);
            let titles: Vec<String> = section_title_runs(&doc, &runs)
                .into_iter()
                .map(|r| r.text)
                .collect();
            let size = effective_size(t.name);
            for r in runs.iter().filter(|r| !titles.contains(&r.text)) {
                assert!(
                    r.size >= size - 0.01,
                    "{}: {} at {:.1} pt",
                    t.name,
                    r.text,
                    r.size
                );
            }
        }
    }

    #[test]
    fn fit_spacing_finds_the_widest_that_fits() {
        for (limit, low, high, max_calls) in [
            (1.23, 1.18, 1.23, 6),
            (9.0, 1.5, 1.5, 2),
            (0.82, 0.77, 0.82, 6),
            (0.5, 0.7, 0.7, 6),
        ] {
            let mut calls = 0;
            let s = fit_spacing(|s| {
                calls += 1;
                Ok(if s <= limit { 1 } else { 2 })
            })
            .unwrap();
            assert!((low..=high).contains(&s), "limit {limit}: {s}");
            assert!(calls <= max_calls, "limit {limit}: {} calls", calls);
        }
    }

    #[test]
    fn fit_spacing_returns_render_errors() {
        let mut calls = 0;
        let e = fit_spacing(|_| {
            calls += 1;
            Err(Error::UnknownTemplate("nope".into()))
        })
        .unwrap_err();
        assert_eq!(e, Error::UnknownTemplate("nope".into()));
        assert_eq!(calls, 1);
    }

    fn summary_line_gap(runs: &[Run], cv: &Cv) -> f64 {
        let start = squash(&cv.summary.chars().take(20).collect::<String>());
        let first = runs
            .iter()
            .find(|r| squash(&r.text).starts_with(&start))
            .unwrap();
        let summary = squash(&cv.summary);
        runs.iter()
            .filter(|r| r.y > first.y + 1.0 && summary.contains(&squash(&r.text)))
            .map(|r| r.y - first.y)
            .fold(f64::MAX, f64::min)
    }

    fn first_section_gap(runs: &[Run], cv: &Cv, template: &str) -> f64 {
        let heading = shown_sections(cv, template)
            .into_iter()
            .filter_map(|(title, _)| runs.iter().find(|r| squash(&r.text) == squash(title)))
            .min_by(|a, b| a.y.total_cmp(&b.y))
            .unwrap();
        heading.y - line_above(runs, heading).unwrap()
    }

    #[test]
    fn spacing_scales_gaps_not_text() {
        for t in TEMPLATES {
            let at = |spacing: f64| {
                let mut cv = example().cv(DEFAULT_VERSION).unwrap();
                cv.spacing = spacing;
                let (runs, _) = layout(&compile(&cv, None, t.name).unwrap());
                (cv, runs)
            };
            let (cv, normal) = at(1.0);
            assert_eq!(example().cv(DEFAULT_VERSION).unwrap().spacing, 1.0);
            let (_, tight) = at(0.7);
            let (_, wide) = at(1.5);
            let gap = |runs: &[Run]| first_section_gap(runs, &cv, t.name);
            let leading = |runs: &[Run]| summary_line_gap(runs, &cv);
            assert!(
                gap(&wide) > gap(&normal) + 1.0,
                "{}: wide section gap",
                t.name
            );
            assert!(
                gap(&tight) < gap(&normal) - 1.0,
                "{}: tight section gap",
                t.name
            );
            assert!(
                (leading(&wide) - leading(&normal)).abs() < 0.01,
                "{}: wide leading",
                t.name
            );
            assert!(
                leading(&tight) < leading(&normal) - 0.1,
                "{}: tight leading",
                t.name
            );
            for runs in [&tight, &wide] {
                for (a, b) in runs.iter().zip(&normal) {
                    assert_eq!(a.text, b.text, "{}: same text order", t.name);
                    assert!(
                        (a.size - b.size).abs() < 0.01,
                        "{}: size of {}",
                        t.name,
                        a.text
                    );
                }
                let corner = |r: &[Run]| {
                    (
                        r.iter().map(|r| r.x).fold(f64::MAX, f64::min),
                        r.iter().map(|r| r.y).fold(f64::MAX, f64::min),
                    )
                };
                let (a, b) = (corner(runs), corner(&normal));
                assert!(
                    (a.0 - b.0).abs() < 0.01 && (a.1 - b.1).abs() < 0.01,
                    "{}: corner",
                    t.name
                );
            }
        }
    }

    fn lowest_text(doc: &PagedDocument) -> f64 {
        let (runs, _) = layout(doc);
        runs.iter().map(|r| r.y).fold(f64::MIN, f64::max)
    }

    #[test]
    fn fit_fills_elegant() {
        let cv = example().cv("backend").unwrap();
        let fitted = fit(&cv, None, "elegant").unwrap();
        assert_eq!(fitted.pages().len(), 1);
        let normal = compile(&cv, None, "elegant").unwrap();
        assert!(lowest_text(&fitted) > lowest_text(&normal) + 20.0);
    }

    #[test]
    fn fit_saves_a_slightly_long_cv() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        while compile(&cv, None, "simple").unwrap().pages().len() == 1 {
            let bullet = cv.experience[0].bullets[0].clone();
            cv.experience[0].bullets.push(bullet);
        }
        assert_eq!(fit(&cv, None, "simple").unwrap().pages().len(), 1);
    }

    #[test]
    fn fit_keeps_long_sidebar_on_two_pages() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        let group = cv.skills[0].clone();
        cv.skills.extend(std::iter::repeat_n(group, 12));
        assert_eq!(fit(&cv, None, "creatif").unwrap().pages().len(), 2);
    }

    #[test]
    fn fitted_cv_exports_pdf_ua() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        for t in TEMPLATES {
            let doc = fit(&cv, None, t.name).unwrap();
            assert!(pdf(&doc).unwrap().starts_with(b"%PDF"), "{}", t.name);
        }
    }

    #[test]
    fn minimaliste_is_grey_without_marks() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let (runs, marks) = layout(&compile(&cv, None, "minimaliste").unwrap());
        assert!(marks.is_empty(), "minimaliste: {marks:?}");
        let grey = |c: [u8; 4]| c[0] == c[1] && c[1] == c[2];
        assert!(runs.iter().all(|r| grey(r.fill)));
        let margins = info("minimaliste").unwrap().settings.margins.unwrap();
        assert!(margins.x.unwrap() >= 1.8);
        let doc = render_with(
            Settings {
                accent: Some("#aa0000".into()),
                ..Default::default()
            },
            "minimaliste",
        );
        let (runs, _) = layout(&doc);
        let titles: Vec<Run> = section_title_runs(&doc, &runs);
        for r in &runs {
            let is_title = titles.iter().any(|t| t.text == r.text && t.y == r.y);
            assert_eq!(r.fill == [170, 0, 0, 255], is_title, "{}", r.text);
            assert!(is_title || grey(r.fill), "{}", r.text);
        }
    }

    #[test]
    fn technique_skills_first_in_grid() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let doc = compile(&cv, None, "technique").unwrap();
        let (runs, _) = layout(&doc);
        assert_eq!(section_title_runs(&doc, &runs)[0].text, "COMPÉTENCES");
        let categories: Vec<&Run> = cv
            .skills
            .iter()
            .map(|g| {
                runs.iter()
                    .find(|r| plain(&r.text) == plain(&g.category))
                    .unwrap()
            })
            .collect();
        assert!(
            categories.iter().any(|a| categories
                .iter()
                .any(|b| (a.y - b.y).abs() < 0.5 && (a.x - b.x).abs() > 20.0)),
            "technique: skill groups are not in a grid"
        );
    }

    #[test]
    fn technique_details_are_monospace() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let (runs, _) = layout(&compile(&cv, None, "technique").unwrap());
        let font_of = |text: &str| {
            runs.iter()
                .find(|r| squash(text).starts_with(&squash(&r.text)) && squash(&r.text).len() >= 4)
                .unwrap_or_else(|| panic!("no run for {text}"))
                .font
                .clone()
        };
        let entries = cv
            .experience
            .iter()
            .chain(&cv.education)
            .chain(&cv.projects);
        for e in entries.clone() {
            assert_eq!(font_of(&e.dates), "JetBrains Mono", "{}", e.dates);
            for b in &e.bullets {
                assert_eq!(font_of(b), "Inter", "{b}");
            }
        }
        for item in cv.skills.iter().flat_map(|g| &g.items) {
            assert!(
                runs.iter()
                    .any(|r| r.font == "JetBrains Mono" && plain(&r.text).contains(&plain(item))),
                "{item}"
            );
        }
        assert_eq!(font_of(&cv.summary), "Inter");
    }

    #[test]
    fn bandes_titles_on_full_width_band() {
        let margin = info("bandes").unwrap().settings.margins.unwrap().x.unwrap() * 72.0 / 2.54;
        for (accent, dark_text) in [
            (None, false),
            (Some("#1a4fa0"), false),
            (Some("#f5d000"), true),
        ] {
            let doc = render_with(
                Settings {
                    accent: accent.map(Into::into),
                    ..Default::default()
                },
                "bandes",
            );
            let colour = accent.map(hex).unwrap_or(accent_of("bandes"));
            let (runs, marks) = layout(&doc);
            let width = doc.pages()[0].frame.width().to_pt() - 2.0 * margin;
            let titles = section_title_runs(&doc, &runs);
            assert!(!titles.is_empty());
            for r in titles {
                assert!(
                    marks.iter().any(|m| m.fill == Some(colour)
                        && m.x <= r.x
                        && m.x + m.w >= r.x + r.w
                        && m.y <= r.y - r.size * 0.7
                        && m.y + m.h >= r.y
                        && m.w >= 0.95 * width),
                    "bandes {accent:?}: no band behind {}",
                    r.text
                );
                if dark_text {
                    assert!(luminance(r.fill) <= 0.15, "{}", r.text);
                } else {
                    assert_eq!(r.fill, [255, 255, 255, 255], "{}", r.text);
                }
            }
        }
    }

    fn encloses(m: &Mark, r: &Run) -> bool {
        m.x <= r.x && r.x + r.w <= m.x + m.w && m.y <= r.y - 0.7 * r.size && r.y <= m.y + m.h
    }

    fn is_card(m: &Mark) -> bool {
        m.curve && m.fill.is_some_and(|f| luminance(f) >= 0.85)
    }

    #[test]
    fn doux_sections_on_pale_rounded_cards() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let doc = compile(&cv, None, "doux").unwrap();
        let (runs, marks) = layout(&doc);
        let cards: Vec<&Mark> = marks.iter().filter(|m| is_card(m)).collect();
        for (title, entries) in shown_sections(&cv, "doux") {
            let heading = runs
                .iter()
                .find(|r| squash(&r.text) == squash(title))
                .unwrap();
            let card = cards
                .iter()
                .find(|m| encloses(m, heading))
                .unwrap_or_else(|| panic!("doux: no card behind {title}"));
            if let Some(first) = entries.first() {
                let r = run_starting(&runs, &first.title);
                assert!(encloses(card, r), "doux: {} outside its card", first.title);
            }
        }
        for r in runs.iter().filter(|r| !r.text.trim().is_empty()) {
            if let Some(card) = cards.iter().find(|m| encloses(m, r)) {
                let c = contrast(r.fill, card.fill.unwrap());
                assert!(c >= 4.5, "doux: {} at {c:.1}", r.text);
            }
        }
    }

    #[test]
    fn photo_is_round_in_the_header() {
        use typst::layout::{Frame, FrameItem, Point};
        use typst::visualize::CurveItem;
        fn round_clips(frame: &Frame, origin: Point, found: &mut Vec<f64>) {
            for (pos, item) in frame.items() {
                if let FrameItem::Group(g) = item {
                    let at = origin + *pos;
                    let size = g.frame.size();
                    let has_image = g
                        .frame
                        .items()
                        .any(|(_, i)| matches!(i, FrameItem::Image(..)));
                    let curved = g
                        .clip
                        .as_ref()
                        .is_some_and(|c| c.0.iter().any(|i| matches!(i, CurveItem::Cubic(..))));
                    if curved && has_image && (size.x - size.y).to_pt().abs() < 0.1 {
                        found.push(at.y.to_pt());
                    }
                    round_clips(&g.frame, at, found);
                }
            }
        }
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        cv.identity.photo = Some("photo.png".into());
        for t in ["bandes", "doux", "encadre"] {
            let photo = Photo {
                bytes: PIXEL,
                extension: "png",
            };
            let doc = compile(&cv, Some(photo), t).unwrap();
            let mut found = Vec::new();
            round_clips(&doc.pages()[0].frame, Point::zero(), &mut found);
            assert_eq!(found.len(), 1, "{t}");
            let height = doc.pages()[0].frame.height().to_pt();
            assert!(found[0] < 0.15 * height, "{t}: photo at {:.0}", found[0]);
        }
    }

    #[test]
    fn long_cards_continue_on_page_two() {
        for (t, on_page_two) in [
            ("doux", is_card as fn(&Mark) -> bool),
            ("encadre", |m: &Mark| {
                m.stroke.is_some_and(|(_, c)| c == accent_of("encadre"))
            }),
        ] {
            let mut cv = example().cv(DEFAULT_VERSION).unwrap();
            let first = cv.experience[0].clone();
            while compile(&cv, None, t).unwrap().pages().len() == 1 {
                cv.experience.push(first.clone());
            }
            let doc = compile(&cv, None, t).unwrap();
            assert_eq!(doc.pages().len(), 2, "{t}");
            let (_, marks) = layout_page(&doc, 1);
            assert!(
                marks.iter().any(on_page_two),
                "{t}: nothing framed on page 2"
            );
            let text = squash(&pdf_text_of(&cv, t));
            for b in &first.bullets {
                let occurrences = text.matches(&squash(b)).count();
                let copies = cv
                    .experience
                    .iter()
                    .filter(|e| e.title == first.title)
                    .count();
                assert_eq!(occurrences, copies, "{t}: {b}");
            }
        }
    }

    #[test]
    fn encadre_sections_are_framed() {
        let cv = example().cv(DEFAULT_VERSION).unwrap();
        let (runs, marks) = layout(&compile(&cv, None, "encadre").unwrap());
        let accent = accent_of("encadre");
        let frames: Vec<&Mark> = marks
            .iter()
            .filter(|m| {
                m.fill.is_none()
                    && m.stroke
                        .is_some_and(|(w, c)| (0.5..=1.0).contains(&w) && c == accent)
            })
            .collect();
        for (title, entries) in shown_sections(&cv, "encadre") {
            let heading = runs
                .iter()
                .find(|r| squash(&r.text) == squash(title))
                .unwrap();
            let frame = frames
                .iter()
                .find(|m| encloses(m, heading))
                .unwrap_or_else(|| panic!("encadre: no frame around {title}"));
            for e in &entries {
                let r = run_starting(&runs, &e.title);
                assert!(encloses(frame, r), "encadre: {} outside its frame", e.title);
            }
        }
    }

    #[test]
    fn monogramme_initials_in_accent_circle() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        for (first, last, initials) in [("Camille", "MARTIN", "CM"), ("Élodie", "durand", "ÉD")] {
            cv.identity.first_name = first.into();
            cv.identity.last_name = last.into();
            let (runs, marks) = layout(&compile(&cv, None, "monogramme").unwrap());
            let r = runs
                .iter()
                .find(|r| r.text == initials)
                .unwrap_or_else(|| panic!("no {initials}"));
            assert!(
                marks.iter().any(|m| m.curve
                    && m.fill == Some(accent_of("monogramme"))
                    && (m.w - m.h).abs() < 0.5
                    && encloses(m, r)),
                "{initials} not in an accent circle"
            );
            assert_eq!(r.fill, [255, 255, 255, 255]);
        }
    }

    #[test]
    fn monogramme_initials_follow_the_given_name() {
        let mut p = example();
        p.basics.name = "Marie de La Fontaine".into();
        p.basics.given_name = Some("Marie".into());
        let cv = p.cv(DEFAULT_VERSION).unwrap();
        let (runs, _) = layout(&compile(&cv, None, "monogramme").unwrap());
        assert!(runs.iter().any(|r| r.text == "MD"));
    }

    #[test]
    fn monogramme_initials_are_decorative() {
        let source = file("/monogramme/main.typ").unwrap();
        assert!(source.contains("pdf.artifact(circle("));
        let text = pdf_text("monogramme");
        assert!(text.contains("camille martin"));
        assert!(!text.contains("cmcamille"));
    }

    #[test]
    fn monogramme_sidebar_is_narrow() {
        let mut cv = example().cv(DEFAULT_VERSION).unwrap();
        let doc = compile(&cv, None, "monogramme").unwrap();
        let (runs, _) = layout(&doc);
        let limit = 0.35 * doc.pages()[0].frame.width().to_pt();
        let labels = cv
            .skills
            .iter()
            .map(|g| &g.category)
            .chain(cv.languages.iter().map(|l| &l.language));
        for label in labels {
            let r = runs
                .iter()
                .find(|r| plain(&r.text) == plain(label))
                .unwrap();
            assert!(r.x + r.w < limit, "{label} at {:.0}", r.x + r.w);
        }
        cv.identity.photo = Some("photo.png".into());
        let photo = Photo {
            bytes: PIXEL,
            extension: "png",
        };
        let doc = compile(&cv, Some(photo), "monogramme").unwrap();
        assert!(!svg(&doc)[0].contains("<image"));
    }
}
