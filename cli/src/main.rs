use std::{fs, path::Path, process::ExitCode};

use cv_core::{
    ats::{self, Found, Group, SkillCatalog},
    profile::{self, Cv, DEFAULT_VERSION, Profile},
    render,
};

const USAGE: &str = "usage :
  cv-outil pdf     <profile.json> [version] [-o dossier] [--tous]
                   PDF de chaque version dans son modèle (--tous : dans chaque modèle)
  cv-outil score   <profile.json> <version> <offre.txt>    compétences de l'offre présentes / absentes
  cv-outil suggest <profile.json> <offre.txt> <nom>        ajoute au profil une version adaptée à l'offre
  cv-outil metiers <intitulé>                             codes ROME des métiers correspondants
  cv-outil modeles                                        modèles disponibles (réglage \"template\")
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

fn pdf(path: &str, version: Option<&str>, out: &str, all: bool) -> Result<(), String> {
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
        let templates: Vec<&str> = match all {
            true => render::TEMPLATES.iter().map(|t| t.name).collect(),
            false => vec![cv.template()],
        };
        for t in templates {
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
    let p = load(path)?;
    let c = SkillCatalog::default().coverage(&read(offer)?, &p.cv(version)?, &p.jobs(version)?);
    println!(
        "Couverture : {}/{} compétences de l'offre ({} %)",
        c.present.len(),
        c.present.len() + c.missing.len(),
        c.percentage()
    );
    for (group, title) in [
        (Group::Skills, "Compétences et outils"),
        (Group::SoftSkills, "Savoir-être"),
        (Group::Diplomas, "Diplômes et certifications"),
        (Group::Languages, "Langues"),
    ] {
        let labels = |found: &[Found]| {
            found
                .iter()
                .filter(|f| f.group == group)
                .map(|f| f.label.as_str())
                .collect::<Vec<_>>()
                .join(", ")
        };
        let (present, missing) = (labels(&c.present), labels(&c.missing));
        if !present.is_empty() || !missing.is_empty() {
            println!("\n{title}\n  Présentes : {present}\n  Absentes  : {missing}");
        }
    }
    if !c.to_check.is_empty() {
        println!(
            "\nTermes à vérifier (inconnus du référentiel) : {}",
            c.to_check.join(", ")
        );
    }
    if !c.job_missing.is_empty() {
        println!(
            "\nMots-clés du métier absents du CV : {}",
            c.job_missing.join(", ")
        );
    }
    Ok(())
}

fn suggest(path: &str, offer: &str, name: &str) -> Result<(), String> {
    let mut p = load(path)?;
    let v = SkillCatalog::default().suggest_version(&p, &read(offer)?, name, DEFAULT_VERSION)?;
    println!("{}", serde_json::to_string_pretty(&v).unwrap());
    p.extension.versions.push(v);
    p.validate()?;
    let tmp = format!("{path}.tmp");
    fs::write(&tmp, serde_json::to_string_pretty(&p).unwrap() + "\n")
        .and_then(|()| fs::rename(&tmp, path))
        .map_err(|e| format!("{path} : {e}"))?;
    println!("Version {name} ajoutée à {path}. À relire, puis : cv-outil pdf {path} {name}");
    Ok(())
}

fn jobs(query: &str) -> Result<(), String> {
    let (found, total) = ats::search_jobs(query);
    if found.is_empty() {
        return Err(format!("aucun métier ne correspond à « {query} »"));
    }
    for j in &found {
        match j.title.as_str() {
            "" => println!("{} {}", j.code, j.name),
            title => println!("{} {} ({title})", j.code, j.name),
        }
    }
    if total > found.len() {
        println!(
            "… et {} autres : précisez la recherche",
            total - found.len()
        );
    }
    Ok(())
}

fn main() -> ExitCode {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let all = a.iter().any(|x| x == "--tous");
    let a: Vec<&str> = a
        .iter()
        .map(String::as_str)
        .filter(|x| *x != "--tous")
        .collect();
    let r = match a[..] {
        ["pdf", profile] => pdf(profile, None, "pdf", all),
        ["pdf", profile, "-o", out] => pdf(profile, None, out, all),
        ["pdf", profile, version] => pdf(profile, Some(version), "pdf", all),
        ["pdf", profile, version, "-o", out] => pdf(profile, Some(version), out, all),
        _ if all => Err(USAGE.into()),
        ["modeles"] => {
            for t in render::TEMPLATES {
                let info = render::info(t.name).expect("every template has a settings.json");
                println!("{:<15}{} : {}", t.name, info.name, info.description);
            }
            Ok(())
        }
        ["score", profile, version, offer] => score(profile, version, offer),
        ["suggest", profile, offer, name] => suggest(profile, offer, name),
        ["metiers", ref query @ ..] if !query.is_empty() => jobs(&query.join(" ")),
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
