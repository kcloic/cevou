use std::{fs, path::Path, process::ExitCode};

use cv_core::{
    ats::Taxonomy,
    profile::{self, Cv, DEFAULT_VERSION, Profile},
    render,
};

const USAGE: &str = "usage :
  cv-outil pdf     <profile.json> [version] [-o dossier]   PDF de chaque version et modèle
  cv-outil score   <profile.json> <version> <offre.txt>    compétences de l'offre présentes / absentes
  cv-outil suggest <profile.json> <offre.txt> <nom>        ajoute au profil une version adaptée à l'offre
  cv-outil schema                                         JSON Schema du profil";

fn read(path: &str) -> Result<String, String> {
    fs::read_to_string(path).map_err(|e| format!("{path} : {e}"))
}

fn load(path: &str) -> Result<Profile, String> {
    Profile::from_json(&read(path)?).map_err(|e| format!("{path} : {e}"))
}

fn file_name(cv: &Cv, version: &str) -> String {
    let mut n = format!("CV {} {}", cv.identity.first_name, cv.identity.last_name);
    if version != DEFAULT_VERSION {
        n += &format!(" {version}");
    }
    n.split(|c: char| c.is_whitespace() || "/\\:".contains(c))
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join("_")
}

fn pdf(path: &str, version: Option<&str>, out: &str) -> Result<(), String> {
    let p = load(path)?;
    let local_image = p
        .basics
        .image
        .as_ref()
        .filter(|f| !f.is_empty() && !f.contains("://"));
    let photo = match local_image {
        Some(f) => {
            let f = Path::new(path).parent().unwrap_or(Path::new(".")).join(f);
            Some((
                fs::read(&f).map_err(|e| format!("photo {} : {e}", f.display()))?,
                f,
            ))
        }
        None => None,
    };
    let versions: Vec<&str> = match version {
        Some(v) => vec![p.version(v)?.id.as_str()],
        None => p.extension.versions.iter().map(|v| v.id.as_str()).collect(),
    };
    let mut too_long = Vec::new();
    for v in versions {
        let cv = p.cv(v)?;
        for t in render::TEMPLATES.iter().map(|t| t.name) {
            let photo = photo.as_ref().map(|(bytes, f)| render::Photo {
                bytes,
                extension: f.extension().and_then(|e| e.to_str()).unwrap_or(""),
            });
            let doc = render::compile(&cv, photo, t).map_err(|e| format!("{v}/{t} : {e}"))?;
            let dir = Path::new(out).join(v).join(t);
            fs::create_dir_all(&dir).map_err(|e| format!("{} : {e}", dir.display()))?;
            let f = dir.join(file_name(&cv, v) + ".pdf");
            fs::write(&f, render::pdf(&doc)?).map_err(|e| format!("{} : {e}", f.display()))?;
            let pages = doc.pages().len();
            println!(
                "{} ({pages} page{})",
                f.display(),
                if pages > 1 { "s" } else { "" }
            );
            if pages > 1 {
                too_long.push(f.display().to_string());
            }
        }
    }
    if too_long.is_empty() {
        Ok(())
    } else {
        Err(format!("plus d'une page : {}", too_long.join(", ")))
    }
}

fn score(path: &str, version: &str, offer: &str) -> Result<(), String> {
    let c = Taxonomy::default().coverage(&read(offer)?, &load(path)?.cv(version)?);
    println!(
        "Couverture : {}/{} compétences de l'offre ({} %)",
        c.present.len(),
        c.present.len() + c.missing.len(),
        c.percentage()
    );
    println!("Présentes  : {}", c.present.join(", "));
    println!("Absentes   : {}", c.missing.join(", "));
    Ok(())
}

fn suggest(path: &str, offer: &str, name: &str) -> Result<(), String> {
    let mut p = load(path)?;
    let v = Taxonomy::default().suggest_version(&p, &read(offer)?, name, DEFAULT_VERSION)?;
    println!("{}", serde_json::to_string_pretty(&v).unwrap());
    p.extension.versions.push(v);
    p.validate()?;
    fs::write(path, serde_json::to_string_pretty(&p).unwrap() + "\n")
        .map_err(|e| format!("{path} : {e}"))?;
    println!("Version {name} ajoutée à {path}. À relire, puis : cv-outil pdf {path} {name}");
    Ok(())
}

fn main() -> ExitCode {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let a: Vec<&str> = a.iter().map(String::as_str).collect();
    let r = match a[..] {
        ["pdf", profile] => pdf(profile, None, "pdf"),
        ["pdf", profile, "-o", out] => pdf(profile, None, out),
        ["pdf", profile, version] => pdf(profile, Some(version), "pdf"),
        ["pdf", profile, version, "-o", out] => pdf(profile, Some(version), out),
        ["score", profile, version, offer] => score(profile, version, offer),
        ["suggest", profile, offer, name] => suggest(profile, offer, name),
        ["schema"] => {
            print!("{}", profile::schema());
            Ok(())
        }
        _ => Err(USAGE.into()),
    };
    match r {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("{e}");
            ExitCode::FAILURE
        }
    }
}
