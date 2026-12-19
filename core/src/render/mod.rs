mod sandbox;

use typst::diag::SourceDiagnostic;
pub use typst_layout::PagedDocument;

use crate::Error;
use crate::profile::Cv;
use sandbox::Sandbox;

pub struct Template {
    pub name: &'static str,
    source: &'static str,
}

pub const TEMPLATES: &[Template] = &[
    Template {
        name: "classic",
        source: include_str!("../../../templates/classic.typ"),
    },
    Template {
        name: "minimal",
        source: include_str!("../../../templates/minimal.typ"),
    },
];

pub struct Photo<'a> {
    pub bytes: &'a [u8],
    pub extension: &'a str,
}

fn typst_error(diags: &[SourceDiagnostic]) -> Error {
    Error::Typst(
        diags
            .iter()
            .map(|d| d.message.to_string())
            .collect::<Vec<_>>()
            .join("\n"),
    )
}

pub fn compile(cv: &Cv, photo: Option<Photo>, template: &str) -> Result<PagedDocument, Error> {
    let t = TEMPLATES
        .iter()
        .find(|t| t.name == template)
        .ok_or_else(|| Error::UnknownTemplate(template.into()))?;
    let mut cv = cv.clone();
    let photo = match (photo, &cv.identity.photo) {
        (Some(p), Some(_)) => {
            if p.extension.is_empty() || !p.extension.chars().all(|c| c.is_ascii_alphanumeric()) {
                return Err(Error::InvalidPhoto(p.extension.into()));
            }
            let path = format!("/photo.{}", p.extension.to_lowercase());
            cv.identity.photo = Some(path.clone());
            Some((path, p.bytes.to_vec()))
        }
        _ => {
            cv.identity.photo = None;
            None
        }
    };
    let json = serde_json::to_vec(&cv).expect("Cv always serializes");
    typst::compile::<PagedDocument>(&Sandbox::new(t.name, t.source, json, photo))
        .output
        .map_err(|e| typst_error(&e))
}

pub fn pdf(doc: &PagedDocument) -> Result<Vec<u8>, Error> {
    typst_pdf::pdf(doc, &typst_pdf::PdfOptions::default()).map_err(|e| typst_error(&e))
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

    #[test]
    fn links_render_and_special_characters_stay_literal() {
        let mut p = example();
        p.projects[0].highlights[0] =
            "C# et *gras* _x_ @ref $x$ #sys <a> voir [le site](https://exemple.org)".into();
        let doc = compile(&p.cv(DEFAULT_VERSION).unwrap(), None, "classic").unwrap();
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
            compile(&cv, Some(photo), "minimal").unwrap_err(),
            Error::InvalidPhoto("x/y".into())
        );
    }
}
