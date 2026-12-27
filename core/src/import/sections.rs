use super::lines::Line;
use crate::profile::comparable;

const MAX_HEADING_WORDS: usize = 5;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Header,
    Summary,
    Work,
    Education,
    Projects,
    Skills,
    Languages,
    Certificates,
    Volunteer,
    Awards,
    Publications,
    Interests,
    Unknown,
}

const HEADINGS: &[(Kind, &[&str])] = &[
    (
        Kind::Header,
        &[
            "contact",
            "contacts",
            "coordonnées",
            "liens",
            "réseaux",
            "réseaux sociaux",
            "informations personnelles",
            "me contacter",
        ],
    ),
    (
        Kind::Summary,
        &[
            "profil",
            "résumé",
            "à propos",
            "à propos de moi",
            "présentation",
            "objectif",
            "profile",
            "summary",
            "about",
            "about me",
        ],
    ),
    (
        Kind::Work,
        &[
            "expérience",
            "expériences",
            "expérience professionnelle",
            "expériences professionnelles",
            "parcours professionnel",
            "stage",
            "stages",
            "stages et expériences",
            "experience",
            "experiences",
            "work experience",
            "professional experience",
            "employment",
            "employment history",
        ],
    ),
    (
        Kind::Education,
        &[
            "formation",
            "formations",
            "études",
            "diplômes",
            "formation et diplômes",
            "formations et diplômes",
            "diplômes et formations",
            "parcours scolaire",
            "parcours académique",
            "scolarité",
            "education",
        ],
    ),
    (
        Kind::Projects,
        &[
            "projet",
            "projets",
            "réalisations",
            "projets personnels",
            "projets académiques",
            "projects",
        ],
    ),
    (
        Kind::Skills,
        &[
            "compétence",
            "compétences",
            "compétences techniques",
            "compétences professionnelles",
            "savoir-faire",
            "outils",
            "logiciels",
            "compétences informatiques",
            "skills",
            "technical skills",
        ],
    ),
    (
        Kind::Languages,
        &["langue", "langues", "languages", "langues étrangères"],
    ),
    (
        Kind::Certificates,
        &[
            "certification",
            "certifications",
            "certificats",
            "certificates",
        ],
    ),
    (
        Kind::Volunteer,
        &[
            "bénévolat",
            "associatif",
            "vie associative",
            "engagement associatif",
            "volunteering",
            "volunteer",
        ],
    ),
    (
        Kind::Awards,
        &["prix", "distinctions", "prix et distinctions", "awards"],
    ),
    (Kind::Publications, &["publication", "publications"]),
    (
        Kind::Interests,
        &[
            "centre d'intérêt",
            "centres d'intérêt",
            "centres d'intérêts",
            "loisirs",
            "hobbies",
            "interests",
        ],
    ),
];

fn key(text: &str) -> String {
    comparable(text)
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}

pub fn heading(text: &str) -> Option<Kind> {
    let wanted = key(text);
    HEADINGS
        .iter()
        .find(|(_, names)| names.iter().any(|n| key(n) == wanted))
        .map(|(kind, _)| *kind)
}

fn upper(text: &str) -> bool {
    text.chars().any(char::is_alphabetic) && !text.chars().any(char::is_lowercase)
}

fn body_size(lines: &[Line]) -> f64 {
    let mut sizes: Vec<f64> = lines
        .iter()
        .flat_map(|l| l.parts.iter())
        .flat_map(|p| std::iter::repeat_n(p.size, p.text.len()))
        .collect();
    sizes.sort_by(f64::total_cmp);
    sizes.get(sizes.len() / 2).copied().unwrap_or_default()
}

fn looks_like(line: &Line, known: &[Line], body: f64) -> bool {
    let text = line.text();
    let distinct = upper(&text) || line.size() > body * 1.1;
    let centre = |l: &Line| (l.x + l.end) / 2.0;
    distinct
        && !line.bullet
        && line.parts.len() == 1
        && text.split_whitespace().count() <= MAX_HEADING_WORDS
        && !text.chars().any(|c| c.is_ascii_digit() || c == '@')
        && known.iter().any(|k| {
            (k.size() - line.size()).abs() <= k.size() * 0.03
                && upper(&k.text()) == upper(&text)
                && ((k.x - line.x).abs() < 2.0 || (centre(k) - centre(line)).abs() < 2.0)
        })
}

pub fn split(lines: Vec<Line>) -> Vec<(Kind, Vec<Line>)> {
    let is_heading = |l: &Line| if l.bullet { None } else { heading(&l.text()) };
    let known: Vec<Line> = lines
        .iter()
        .filter(|l| is_heading(l).is_some())
        .cloned()
        .collect();
    let body = body_size(&lines);
    let mut current: [Option<Kind>; 3] = [Some(Kind::Header), None, None];
    let mut last = Kind::Header;
    let mut column = 0;
    let mut out: Vec<(Kind, Vec<Line>)> = vec![(Kind::Header, vec![])];
    for line in lines {
        if line.column != column {
            column = line.column;
            let kind = match column {
                0 => last,
                c => current[c].unwrap_or(Kind::Header),
            };
            out.push((kind, vec![]));
        }
        let opened = is_heading(&line);
        let unknown = opened.is_none() && looks_like(&line, &known, body);
        if let Some(kind) = opened.or(unknown.then_some(Kind::Unknown)) {
            out.push((kind, vec![]));
        }
        let section = out.last_mut().expect("starts with the header");
        last = section.0;
        current[column] = Some(section.0);
        if opened.is_none() {
            section.1.push(line);
        }
    }
    out
}
