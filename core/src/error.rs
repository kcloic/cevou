use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Error {
    InvalidJson(String),
    MissingName,
    UnknownJob(String),
    NewerFormat(u64),
    InvalidDate {
        kind: &'static str,
        id: String,
        value: String,
    },
    InvalidId {
        kind: &'static str,
        id: String,
    },
    DuplicateId {
        kind: &'static str,
        id: String,
    },
    UnknownVersion(String),
    VersionExists(String),
    InheritanceLoop(Vec<String>),
    UnknownSummary {
        version: String,
        id: String,
    },
    UnknownEntry {
        version: String,
        id: String,
    },
    DuplicateSelection {
        version: String,
        id: String,
    },
    MissingBullet {
        version: String,
        entry: String,
        number: usize,
    },
    UnknownTemplate(String),
    InvalidColor(String),
    LowContrast(String),
    DuplicateLanguage(String),
    InvalidOfferLink,
    SettingOutOfRange {
        label: &'static str,
        value: String,
        range: &'static str,
    },
    UnknownSection(String),
    UnknownFont(String),
    InvalidPhoto(String),
    Typst(String),
    Inaccessible(String),
    MissingGlyph(String),
    PdfWithoutText,
    ProtectedPdf,
    UnreadablePdf,
    PdfTooBig,
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Error::InvalidJson(m) => write!(f, "profil invalide : {m}"),
            Error::MissingName => write!(f, "nom manquant"),
            Error::UnknownJob(code) => write!(
                f,
                "métier inconnu « {code} » : cherchez le code avec cv-outil metiers <intitulé>"
            ),
            Error::NewerFormat(found) => write!(
                f,
                "ce profil est au format {found}, plus récent que cet outil (format {}) : mettez l'outil à jour",
                crate::profile::FORMAT
            ),
            Error::InvalidDate { kind, id, value } => write!(
                f,
                "{kind} {id} : date invalide « {value} » (attendu : 2025, 2025-04 ou 2025-04-01)"
            ),
            Error::InvalidId { kind, id } => write!(
                f,
                "{kind} : identifiant invalide « {id} » (lettres sans accent, chiffres, - et _ uniquement)"
            ),
            Error::DuplicateId { kind, id } => write!(f, "{kind} : identifiant en double « {id} »"),
            Error::UnknownVersion(id) => write!(f, "version inconnue : {id}"),
            Error::VersionExists(id) => write!(f, "la version {id} existe déjà"),
            Error::InheritanceLoop(chain) => {
                write!(f, "héritage en boucle : {}", chain.join(" -> "))
            }
            Error::UnknownSummary { version, id } => {
                write!(f, "version {version} : résumé inconnu : {id}")
            }
            Error::UnknownEntry { version, id } => {
                write!(f, "version {version} : entrée inconnue : {id}")
            }
            Error::DuplicateSelection { version, id } => {
                write!(f, "version {version} : {id} est choisi deux fois")
            }
            Error::MissingBullet {
                version,
                entry,
                number,
            } => {
                write!(f, "version {version} : {entry} n'a pas de puce n°{number}")
            }
            Error::UnknownTemplate(name) => write!(
                f,
                "modèle inconnu « {name} » : la liste est donnée par cv-outil modeles"
            ),
            Error::InvalidColor(c) => {
                write!(f, "couleur invalide « {c} » : attendu #RRGGBB, ex. #1a4fa0")
            }
            Error::InvalidOfferLink => write!(
                f,
                "Lien de l'offre invalide : il doit commencer par http:// ou https://"
            ),
            Error::DuplicateLanguage(language) => write!(
                f,
                "Langue en double : {language} (une seule ligne par langue)."
            ),
            Error::LowContrast(ratio) => write!(
                f,
                "Couleur trop claire : le texte serait difficile à lire (contraste {ratio}:1, il faut au moins 4,5:1)."
            ),
            Error::SettingOutOfRange {
                label,
                value,
                range,
            } => write!(f, "{label} {value} hors limites : {range}"),
            Error::UnknownSection(s) => write!(
                f,
                "rubrique inconnue « {s} » : {}",
                crate::profile::SECTIONS.join(", ")
            ),
            Error::UnknownFont(name) => write!(
                f,
                "police inconnue « {name} » : {}",
                crate::render::FONT_NAMES.join(", ")
            ),
            Error::InvalidPhoto(ext) => write!(
                f,
                "format de photo non pris en charge : « {ext} » (formats acceptés : {})",
                crate::render::PHOTO_FORMATS.join(", ")
            ),
            Error::Typst(m) => write!(f, "erreur de mise en page : {m}"),
            Error::PdfWithoutText => write!(
                f,
                "Ce PDF ne contient que des images, sans texte à lire. Créez votre CV, ou exportez un PDF depuis Word ou LibreOffice."
            ),
            Error::ProtectedPdf => write!(
                f,
                "Ce PDF est protégé par un mot de passe. Enregistrez-en une copie sans mot de passe."
            ),
            Error::UnreadablePdf => write!(f, "Ce PDF n'a pas pu être lu."),
            Error::PdfTooBig => write!(f, "Ce fichier est trop gros pour un CV."),
            Error::MissingGlyph(text) => write!(
                f,
                "caractère impossible à imprimer : « {text} » (emoji ou alphabet absent des polices). Retirez-le du CV pour créer le PDF."
            ),
            Error::Inaccessible(m) => write!(
                f,
                "le PDF ne respecte pas la norme d'accessibilité (PDF/UA-1) : {m}. C'est un défaut du modèle, à signaler."
            ),
        }
    }
}

impl std::error::Error for Error {}

impl From<Error> for String {
    fn from(e: Error) -> String {
        e.to_string()
    }
}
