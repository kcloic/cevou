use pdf_extract::{Dictionary, Document, Object, Stream, dictionary};
use serde_json::{Value, json};

use super::*;
use crate::profile::{Profile, comparable, example};
use crate::render;
use lines::{Line, Part};
use sections::Kind;

const ONE_COLUMN: &[u8] = include_bytes!("fixtures/one-column.pdf");
const TWO_COLUMNS: &[u8] = include_bytes!("fixtures/two-columns.pdf");
const TABLE: &[u8] = include_bytes!("fixtures/table.pdf");
const PROTECTED: &[u8] = include_bytes!("fixtures/protected.pdf");

fn exported(template: &str) -> Vec<u8> {
    let cv = example().cv("default").unwrap();
    render::pdf(&render::fit(&cv, None, template).unwrap()).unwrap()
}

fn texts(bytes: &[u8]) -> Vec<String> {
    lines::read(bytes).unwrap().iter().map(Line::text).collect()
}

fn position(all: &[String], text: &str) -> usize {
    all.iter()
        .position(|t| t == text)
        .unwrap_or_else(|| panic!("« {text} » absent de {all:#?}"))
}

fn line(text: &str) -> Line {
    let bullet = text.starts_with("• ");
    let mut gap = 0.0;
    let parts = text
        .trim_start_matches("• ")
        .split("  ")
        .map(|t| Part {
            gap: std::mem::replace(&mut gap, 5.0),
            size: 10.0,
            text: t.into(),
        })
        .collect();
    Line {
        page: 1,
        x: if bullet { 10.0 } else { 0.0 },
        bullet,
        parts,
        ..Line::default()
    }
}

fn stacked(all: &[&str]) -> Vec<Line> {
    all.iter()
        .enumerate()
        .map(|(i, t)| Line {
            y: i as f64 * 14.0,
            ..line(t)
        })
        .collect()
}

fn pages(contents: &[&str]) -> Vec<u8> {
    let mut doc = Document::with_version("1.5");
    let root = doc.new_object_id();
    let font = doc.add_object(dictionary! {
        "Type" => "Font", "Subtype" => "Type1", "BaseFont" => "Helvetica", "Encoding" => "WinAnsiEncoding",
    });
    let kids: Vec<Object> = contents
        .iter()
        .map(|c| {
            let content = doc.add_object(Stream::new(Dictionary::new(), c.as_bytes().to_vec()));
            doc.add_object(dictionary! {
                "Type" => "Page", "Parent" => root, "Contents" => content,
                "MediaBox" => vec![0.into(), 0.into(), 595.into(), 842.into()],
                "Resources" => dictionary! { "Font" => dictionary! { "F1" => font } },
            })
            .into()
        })
        .collect();
    let count = kids.len() as i64;
    doc.objects.insert(
        root,
        Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => kids, "Count" => count }),
    );
    let catalog = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => root });
    doc.trailer.set("Root", catalog);
    let mut out = vec![];
    doc.save_to(&mut out).unwrap();
    out
}

fn dates_of(all: &Value) -> Vec<(String, String)> {
    let text = |v: &Value| v.as_str().unwrap_or_default().to_string();
    all.as_array()
        .into_iter()
        .flatten()
        .map(|e| (text(&e["startDate"]), text(&e["endDate"])))
        .collect()
}

mod r2_reading_order {
    use super::*;

    #[test]
    fn separate_texts_are_not_glued() {
        let all = texts(&exported("simple"));
        position(&all, "Université de Lyon");
        assert!(
            all.iter().any(|t| t.ends_with("Licence Informatique")),
            "{all:#?}"
        );
        assert!(all.iter().all(|t| !t.contains("InformatiqueUniversité")));
    }

    #[test]
    fn columns_do_not_mix() {
        let all = texts(TWO_COLUMNS);
        let order = [
            "CONTACT",
            "Métrologie",
            "Boxe, cuisine",
            "Karim Benali",
            "EXPÉRIENCE",
            "Lycée Exemple, Lille",
        ];
        let found: Vec<usize> = order.iter().map(|t| position(&all, t)).collect();
        assert!(found.is_sorted(), "{all:#?}");
        for template in ["moderne", "creatif"] {
            let all = texts(&exported(template)).join("\n").to_uppercase();
            for title in ["FORMATION", "COMPÉTENCES", "LANGUES", "PROJETS"] {
                assert!(all.lines().any(|l| l == title), "{template} {title}\n{all}");
            }
        }
    }

    #[test]
    fn pages_in_order() {
        let all = texts(TABLE);
        assert!(position(&all, "Études") < position(&all, "Bénévolat"));
        assert!(position(&all, "Léa Moreau") < position(&all, "Banque alimentaire"));
    }

    #[test]
    fn wrapped_bullet_is_joined() {
        let imported = import(ONE_COLUMN).unwrap();
        assert_eq!(
            imported.profile["work"][0]["highlights"],
            json!([
                "Suivi des factures de quarante clients, relances comprises, et préparation des éléments demandés chaque mois par le cabinet comptable",
                "Accueil téléphonique"
            ])
        );
    }
}

mod r3_contact {
    use super::*;

    fn basics(bytes: &[u8]) -> Value {
        import(bytes).unwrap().profile["basics"].clone()
    }

    #[test]
    fn name_is_the_largest_line() {
        assert_eq!(basics(ONE_COLUMN)["name"], "Nadia Lefèvre");
        assert_eq!(basics(TWO_COLUMNS)["name"], "Karim Benali");
        for wrong in [
            "Curriculum Vitae",
            "Dossier 2024",
            "nadia@exemple.fr",
            "Nadia",
        ] {
            let page = format!(
                "BT /F1 24 Tf 50 700 Td ({wrong}) Tj /F1 10 Tf 0 -40 Td (Assistante) Tj ET"
            );
            assert_eq!(basics(&pages(&[&page]))["name"], "", "{wrong}");
        }
    }

    #[test]
    fn email_inside_a_line() {
        assert_eq!(basics(ONE_COLUMN)["email"], "nadia.lefevre@exemple.fr");
        assert_eq!(basics(TABLE)["email"], "lea.moreau@exemple.fr");
    }

    #[test]
    fn phone_formats() {
        for good in [
            "06 12 34 56 78",
            "06.12.34.56.78",
            "0612345678",
            "+33 6 12 34 56 78",
        ] {
            let text = format!("Tél : {good}, Lyon");
            let range = contact::phone(&text).unwrap_or_else(|| panic!("{good}"));
            assert_eq!(&text[range], good);
        }
        for bad in [
            "2022 - 2025",
            "69000 Lyon",
            "01/2020 - 12/2024",
            "01000 Bourg 2020",
            "05.06.2020 - 07.2021",
        ] {
            assert_eq!(contact::phone(bad), None, "{bad}");
        }
    }

    #[test]
    fn links_from_text_and_annotations() {
        assert_eq!(
            basics(ONE_COLUMN)["profiles"],
            json!([{ "network": "LinkedIn", "url": "https://linkedin.com/in/nadia-lefevre" }])
        );
        assert_eq!(
            basics(&exported("simple"))["profiles"],
            json!([
                { "network": "LinkedIn", "url": "https://www.linkedin.com/in/exemple" },
                { "network": "GitHub", "url": "https://github.com/exemple" }
            ])
        );
        let mut found = contact::Contact::default();
        contact::take(
            vec![line("www.camille-martin.fr/cv | github.com/camille")],
            &mut found,
        );
        assert_eq!(
            found.links,
            [
                (
                    "camille-martin.fr".to_string(),
                    "https://www.camille-martin.fr/cv".to_string()
                ),
                (
                    "GitHub".to_string(),
                    "https://github.com/camille".to_string()
                )
            ]
        );
    }

    #[test]
    fn title_follows_the_name() {
        assert_eq!(basics(ONE_COLUMN)["label"], "Assistante de gestion");
        assert_eq!(basics(TABLE)["label"], "Vendeuse");
        let page =
            "BT /F1 24 Tf 50 700 Td (Nadia Martin) Tj /F1 10 Tf 0 -40 Td (nadia@exemple.fr) Tj ET";
        assert_eq!(basics(&pages(&[page]))["label"], Value::Null);
    }
}

mod r4_sections {
    use super::*;

    #[test]
    fn headings_ignore_case_accents_and_punctuation() {
        for text in [
            "EXPÉRIENCES",
            "Expériences :",
            "experiences",
            "• Expériences",
            "E X P É R I E N C E S",
        ] {
            assert_eq!(sections::heading(text), Some(Kind::Work), "{text}");
        }
    }

    #[test]
    fn every_listed_heading_is_known() {
        for (kind, names) in [
            (
                Kind::Summary,
                "profil, résumé, à propos, présentation, objectif, summary, about me",
            ),
            (
                Kind::Work,
                "expérience, expérience professionnelle, expériences professionnelles, parcours professionnel, stages, experience, work experience, employment",
            ),
            (
                Kind::Education,
                "formation, formations, études, diplômes, parcours scolaire, scolarité, education",
            ),
            (
                Kind::Projects,
                "projet, projets, réalisations, projets personnels, projects",
            ),
            (
                Kind::Skills,
                "compétences, compétences techniques, savoir-faire, outils, logiciels, skills",
            ),
            (Kind::Languages, "langue, langues, languages"),
            (Kind::Certificates, "certifications"),
            (Kind::Volunteer, "bénévolat, associatif, volunteering"),
            (Kind::Awards, "prix, distinctions, awards"),
            (Kind::Publications, "publications"),
            (
                Kind::Interests,
                "centres d'intérêt, centres d’intérêt, loisirs, hobbies, interests",
            ),
        ] {
            for name in names.split(", ") {
                assert_eq!(sections::heading(name), Some(kind), "{name}");
            }
        }
        for (_, title) in crate::profile::SECTION_TITLES {
            assert!(sections::heading(title).is_some(), "{title}");
        }
    }

    #[test]
    fn heading_must_be_alone() {
        assert_eq!(sections::heading("Formation des nouveaux arrivants"), None);
        let imported = import(TWO_COLUMNS).unwrap().profile;
        assert_eq!(
            imported["work"][0]["highlights"][1],
            "Formation des nouveaux arrivants"
        );
        assert_eq!(imported["education"].as_array().unwrap().len(), 1);
        let split = sections::split(stacked(&["Projets", "Site", "• Formation"]));
        assert_eq!(split.last().unwrap().0, Kind::Projects);
    }

    #[test]
    fn unknown_heading_goes_to_leftovers() {
        let imported = import(ONE_COLUMN).unwrap();
        let at = position(&imported.leftovers, "Références");
        assert_eq!(imported.leftovers[at + 1], "Sur demande");
        assert_eq!(
            imported.profile["languages"],
            json!([
                { "language": "Français", "fluency": "Langue maternelle" },
                { "language": "Anglais", "fluency": "Intermédiaire (B1)" }
            ])
        );
        assert_eq!(
            imported.profile["interests"],
            json!([{ "name": "Randonnée" }, { "name": "chorale" }])
        );
        assert!(imported.summary.starts_with("Assistante rigoureuse"));
        assert!(imported.summary.ends_with("région lyonnaise."));
    }
}

mod r5_entries {
    use super::*;

    fn entries(kind: Kind, all: &[&str]) -> (Value, Vec<String>) {
        let mut left = vec![];
        let built = entries::build(kind, stacked(all), &mut left);
        (Value::Array(built), left)
    }

    #[test]
    fn date_formats() {
        for (text, start, end) in [
            ("04/2025 - 06/2025", "2025-04", "2025-06"),
            ("avril 2025 – juin 2025", "2025-04", "2025-06"),
            ("avr. 2025 à juin 2025", "2025-04", "2025-06"),
            ("avril à juin 2025", "2025-04", "2025-06"),
            ("2023 - aujourd'hui", "2023", ""),
            ("2023-aujourd’hui", "2023", ""),
            ("depuis 2023", "2023", ""),
            ("2022", "", "2022"),
            ("Sept 2022 - Present", "2022-09", ""),
            ("2019–2021", "2019", "2021"),
            ("2021/2022", "2021", "2022"),
            ("de 2019 à 2021", "2019", "2021"),
        ] {
            let (range, period) = dates::find(text).unwrap_or_else(|| panic!("{text}"));
            assert_eq!(
                (period.start.as_str(), period.end.as_str()),
                (start, end),
                "{text}"
            );
            assert_eq!(&text[range], text);
        }
        for text in [
            "13/2025",
            "Refonte 2022 du site",
            "Hackathon 2024",
            "12 personnes",
            "rue de Lyon",
        ] {
            assert_eq!(dates::find(text), None, "{text}");
        }
        let (work, _) = entries(Kind::Work, &["Vendeur  2020 - 2021", "Caissier 13/2025"]);
        assert_eq!(work[0]["name"], "Caissier 13/2025");
    }

    #[test]
    fn one_entry_per_dated_block() {
        let (work, left) = entries(
            Kind::Work,
            &[
                "Vendeuse",
                "Boutique, 2022 - 2023",
                "• Conseil",
                "• Caisse",
                "Serveuse",
                "Café, 2020 - 2021",
            ],
        );
        assert_eq!(
            work,
            json!([
                { "position": "Vendeuse", "name": "Boutique", "startDate": "2022", "endDate": "2023", "highlights": ["Conseil", "Caisse"] },
                { "position": "Serveuse", "name": "Café", "startDate": "2020", "endDate": "2021", "highlights": [] }
            ])
        );
        assert!(left.is_empty(), "{left:?}");
        let table = import(TABLE).unwrap().profile;
        assert_eq!(table["work"].as_array().unwrap().len(), 2);
        assert_eq!(table["work"][0]["position"], "Vendeuse");
        assert_eq!(
            table["work"][1]["highlights"],
            json!(["Encaissement", "Mise en rayon"])
        );
        assert_eq!(table["volunteer"][0]["position"], "Bénévole");
        assert_eq!(table["volunteer"][0]["organization"], "Banque alimentaire");
        assert_eq!(
            table["certificates"],
            json!([{ "name": "Permis B" }, { "name": "Sauveteur secouriste du travail", "date": "2022" }])
        );
    }

    #[test]
    fn organization_only_when_clear() {
        let (work, _) = entries(Kind::Work, &["Vendeuse  Boutique  2022"]);
        assert_eq!(
            (&work[0]["position"], &work[0]["name"]),
            (&json!("Vendeuse"), &json!("Boutique"))
        );
        let (work, _) = entries(Kind::Work, &["2022  Vendeuse chez Boutique, Lyon"]);
        assert_eq!(
            (&work[0]["position"], &work[0]["name"]),
            (&json!("Vendeuse chez Boutique, Lyon"), &json!(""))
        );
        let (school, _) = entries(Kind::Education, &["2018 BTS Gestion", "Lycée Ampère"]);
        assert_eq!(
            school,
            json!([{ "studyType": "BTS Gestion", "institution": "Lycée Ampère", "endDate": "2018" }])
        );
        let (_, left) = entries(
            Kind::Education,
            &["2018 BTS Gestion", "Lycée Ampère", "Mention bien"],
        );
        assert_eq!(left, ["Mention bien"]);
    }

    #[test]
    fn skills_and_languages() {
        let (skills, _) = entries(
            Kind::Skills,
            &[
                "Langages : Java, Python",
                "Permis B",
                "• Excel",
                "Word, Sage",
            ],
        );
        assert_eq!(
            skills,
            json!([
                { "name": "Langages", "keywords": ["Java", "Python"] },
                { "name": "Compétences", "keywords": ["Permis B", "Excel", "Word", "Sage"] }
            ])
        );
        let (languages, left) = entries(
            Kind::Languages,
            &[
                "Anglais (B2)",
                "Espagnol : courant",
                "Français",
                "Langue maternelle",
                "Allemand notions, Klingon",
            ],
        );
        assert_eq!(
            languages,
            json!([
                { "language": "Anglais", "fluency": "Intermédiaire (B2)" },
                { "language": "Espagnol", "fluency": "" },
                { "language": "Français", "fluency": "Langue maternelle" },
                { "language": "Allemand", "fluency": "Notions (A2)" }
            ])
        );
        assert_eq!(left, ["Espagnol : courant", "Klingon"]);
    }

    #[test]
    fn a_lone_slash_does_not_hide_the_date() {
        let (range, period) = dates::find("Vendeur / Caissier, 2023").unwrap();
        assert_eq!((range.start, period.end.as_str()), (20, "2023"));
    }

    #[test]
    fn every_template_round_trips() {
        let expected = serde_json::to_value(example()).unwrap();
        for t in render::TEMPLATES {
            let got = import(&exported(t.name)).unwrap().profile;
            let name = |v: &Value| comparable(v["basics"]["name"].as_str().unwrap_or_default());
            assert_eq!(name(&got), name(&expected), "{}", t.name);
            for key in ["email", "phone"] {
                assert_eq!(
                    got["basics"][key], expected["basics"][key],
                    "{} {key}",
                    t.name
                );
            }
            let shown = render::info(t.name)
                .unwrap()
                .settings
                .sections
                .unwrap_or_default();
            for (key, section) in [
                ("work", "experience"),
                ("education", "education"),
                ("projects", "projects"),
            ] {
                if !shown.is_empty() && !shown.iter().any(|s| s == section) {
                    continue;
                }
                assert_eq!(
                    dates_of(&got[key]),
                    dates_of(&expected[key]),
                    "{} {key} {:#}",
                    t.name,
                    got[key]
                );
            }
            let names = |v: &Value| -> Vec<Value> {
                v["languages"]
                    .as_array()
                    .into_iter()
                    .flatten()
                    .map(|l| l["language"].clone())
                    .collect()
            };
            assert_eq!(names(&got), names(&expected), "{}", t.name);
        }
    }

    #[test]
    fn no_line_is_lost() {
        let mut files = vec![ONE_COLUMN.to_vec(), TWO_COLUMNS.to_vec(), TABLE.to_vec()];
        files.extend(render::TEMPLATES.iter().map(|t| exported(t.name)));
        for bytes in files {
            let imported = import(&bytes).unwrap();
            let kept = comparable(&format!(
                "{} {} {}",
                imported.profile,
                imported.summary,
                imported.leftovers.join(" ")
            ));
            let all = texts(&bytes);
            assert!(all.len() > 15, "{all:?}");
            for text in all {
                if sections::heading(&text).is_some() {
                    continue;
                }
                let rest = match dates::find(&text) {
                    Some((range, _)) => format!("{} {}", &text[..range.start], &text[range.end..]),
                    None => text.clone(),
                };
                for word in comparable(&rest).split(|c: char| !c.is_alphanumeric()) {
                    assert!(
                        word.len() < 3 || kept.contains(word),
                        "« {word} » de « {text} » perdu : {kept}"
                    );
                }
            }
        }
    }
}

mod r7_failures {
    use super::*;

    #[test]
    fn import_errors() {
        let big = vec![b' '; MAX_BYTES + 1];
        let text = "BT /F1 10 Tf 50 700 Td (Bonjour) Tj ET";
        for (bytes, expected) in [
            (pages(&["0 0 10 10 re f"]), Error::PdfWithoutText),
            (PROTECTED.to_vec(), Error::ProtectedPdf),
            (ONE_COLUMN[..2000].to_vec(), Error::UnreadablePdf),
            (b"%PDF-1.7 rien".to_vec(), Error::UnreadablePdf),
            (pages(&[text; 11]), Error::PdfTooBig),
            (big, Error::PdfTooBig),
        ] {
            assert_eq!(import(&bytes), Err(expected));
        }
        assert!(import(&pages(&[text; 10])).is_ok());
    }

    #[test]
    fn no_heading_keeps_everything() {
        let page = "BT /F1 24 Tf 50 700 Td (Nadia Martin) Tj /F1 10 Tf 0 -40 Td (Vendeuse) Tj 0 -20 Td (nadia@exemple.fr) Tj 0 -20 Td (Dix ans de vente) Tj ET";
        let imported = import(&pages(&[page])).unwrap();
        assert_eq!(
            imported.profile["basics"],
            json!({ "name": "Nadia Martin", "label": "Vendeuse", "email": "nadia@exemple.fr" })
        );
        assert_eq!(imported.leftovers, ["Dix ans de vente"]);
    }

    #[test]
    fn imported_profiles_are_valid() {
        for bytes in [ONE_COLUMN, TWO_COLUMNS, TABLE] {
            Profile::from_json(&import(bytes).unwrap().profile.to_string()).unwrap();
        }
    }
}

mod tidy_leftovers {
    use super::*;

    #[test]
    fn contacts_are_not_repeated_and_sentences_stay_whole() {
        for t in render::TEMPLATES {
            let left = import(&exported(t.name)).unwrap().leftovers;
            assert!(
                left.iter().all(|l| !l.contains('@') && l != "CM"),
                "{} {left:#?}",
                t.name
            );
            assert!(
                left.contains(&"Lyon (69)".to_string()),
                "{} {left:#?}",
                t.name
            );
        }
        let left = import(&exported("simple")).unwrap().leftovers;
        assert!(
            left.iter().any(|l| l.contains("Informatique, orientée")),
            "{left:#?}"
        );
    }

    #[test]
    fn wrapped_titles_and_other_bullets() {
        let narrow = import(&exported("creatif")).unwrap().profile;
        assert_eq!(
            narrow["work"][0]["position"],
            "Stagiaire développeuse - outil interne de suivi de tickets"
        );
        assert_eq!(narrow["work"][0]["name"], "Entreprise Exemple, Lyon");
        let technical = import(&exported("technique")).unwrap().profile;
        assert_eq!(
            technical["work"][0]["highlights"].as_array().unwrap().len(),
            2
        );
        let initials = import(&exported("monogramme")).unwrap().profile;
        assert_eq!(
            initials["basics"]["label"],
            "Étudiante en Master Informatique - Génie logiciel"
        );
    }
}

mod review {
    use super::*;

    fn entries(kind: Kind, all: &[&str]) -> (Value, Vec<String>) {
        let mut left = vec![];
        let built = entries::build(kind, stacked(all), &mut left);
        (Value::Array(built), left)
    }

    fn named(all: &[(&str, f64)]) -> (contact::Contact, Vec<String>) {
        let mut lines: Vec<Line> = stacked(&all.iter().map(|l| l.0).collect::<Vec<_>>());
        for (line, (_, size)) in lines.iter_mut().zip(all) {
            line.parts[0].size = *size;
        }
        let mut found = contact::Contact::default();
        contact::take_name(&mut lines, &mut found);
        (found, lines.iter().map(Line::text).collect())
    }

    #[test]
    fn several_languages_on_one_line() {
        let (all, left) = entries(Kind::Languages, &["Français (natif)  Anglais (B2)"]);
        assert_eq!(
            all,
            json!([
                { "language": "Français", "fluency": "Langue maternelle" },
                { "language": "Anglais", "fluency": "Intermédiaire (B2)" }
            ])
        );
        assert!(left.is_empty());
        let (all, left) = entries(Kind::Languages, &["Français natif Anglais B2"]);
        assert_eq!(all, json!([{ "language": "Français", "fluency": "" }]));
        assert_eq!(left, ["Français natif Anglais B2"]);
    }

    #[test]
    fn text_after_a_language_level_is_kept() {
        let (all, left) = entries(Kind::Languages, &["Anglais : B2 (TOEIC 850)"]);
        assert_eq!(all[0]["fluency"], "Intermédiaire (B2)");
        assert_eq!(left, ["Anglais : B2 (TOEIC 850)"]);
    }

    #[test]
    fn initials_do_not_shift_the_title() {
        let (found, left) = named(&[("CM", 40.0), ("Lyon", 10.0), ("Camille Martin", 24.0)]);
        assert_eq!(
            (found.name.as_str(), left),
            ("Camille Martin", vec!["Lyon".to_string()])
        );
        let (found, left) = named(&[
            ("CM", 40.0),
            ("Lyon", 10.0),
            ("Camille Martin", 24.0),
            ("Développeuse", 10.0),
            ("Dix ans de Java", 10.0),
        ]);
        assert_eq!(found.title, "Développeuse");
        assert_eq!(left, ["Lyon", "Dix ans de Java"]);
    }

    #[test]
    fn columns_of_skills_are_not_a_category() {
        let (all, _) = entries(Kind::Skills, &["Word  Excel  PowerPoint", "Sage  Ciel"]);
        assert_eq!(
            all,
            json!([{ "name": "Compétences", "keywords": ["Word", "Excel", "PowerPoint", "Sage", "Ciel"] }])
        );
        let (all, _) = entries(Kind::Skills, &["Langages  Java, C", "Divers  Permis B"]);
        assert_eq!(
            all[1],
            json!({ "name": "Divers", "keywords": ["Permis B"] })
        );
        let (all, _) = entries(Kind::Skills, &["Front : React  Back : Node, Go"]);
        assert_eq!(
            all,
            json!([{ "name": "Front", "keywords": ["React"] }, { "name": "Back", "keywords": ["Node", "Go"] }])
        );
        let (all, _) = entries(Kind::Interests, &["Lecture  Cinéma"]);
        assert_eq!(all, json!([{ "name": "Lecture" }, { "name": "Cinéma" }]));
    }

    #[test]
    fn unknown_ends_are_not_guessed() {
        for text in [
            "2023 - à ce jour",
            "2023 - auj.",
            "2023 - maintenant",
            "2023 à ce jour",
        ] {
            let (range, period) = dates::find(text).unwrap_or_else(|| panic!("{text}"));
            assert_eq!(
                (period.start.as_str(), period.end.as_str()),
                ("2023", ""),
                "{text}"
            );
            assert_eq!(text[range.end..].trim_matches('.'), "", "{text}");
        }
        for text in ["04/2025 - 13/2025", "13/2025 - 04/2026"] {
            assert_eq!(dates::find(text), None, "{text}");
        }
    }

    #[test]
    fn an_address_is_not_a_title() {
        for address in [
            "12 rue des Lilas, 69003 Lyon",
            "Résidence des Lilas, 69003 Lyon",
        ] {
            let (found, left) = named(&[("Camille Martin", 24.0), (address, 10.0)]);
            assert_eq!(found.title, "");
            assert_eq!(left, [address]);
        }
    }

    #[test]
    fn undated_entry_keeps_its_bullets() {
        let (all, left) = entries(
            Kind::Projects,
            &[
                "Site web  2023",
                "• A",
                "Application mobile",
                "• B",
                "suite de B",
            ],
        );
        assert_eq!(all[0]["highlights"], json!(["A"]));
        assert_eq!(
            all[1],
            json!({ "name": "Application mobile", "highlights": ["B suite de B"] })
        );
        assert!(left.is_empty(), "{left:?}");
    }

    #[test]
    fn any_domain_is_a_link_but_technologies_are_not() {
        let mut found = contact::Contact::default();
        contact::take(
            vec![line("https://camille-martin.tech  www.camille.paris")],
            &mut found,
        );
        assert_eq!(found.links[0].1, "https://camille-martin.tech");
        assert_eq!(found.links[1].1, "https://www.camille.paris");
        let (found, _) = named(&[("Camille Martin", 24.0), ("Développeur ASP.NET", 10.0)]);
        assert_eq!(found.title, "Développeur ASP.NET");
    }

    #[test]
    fn clickable_links_outside_the_header_are_shown() {
        assert_eq!(sections::heading("RÉSEAUX"), Some(Kind::Header));
        let mut project = line("Voir le site");
        project.links = vec![("https://exemple.fr/site".into(), "Voir le site".into())];
        assert_eq!(
            contact::hidden_links(&project),
            ["Voir le site : https://exemple.fr/site"]
        );
        project.parts[0].text = "exemple.fr/site".into();
        assert!(contact::hidden_links(&project).is_empty());
    }

    #[test]
    fn email_after_another_at_sign() {
        let mut found = contact::Contact::default();
        contact::take(
            vec![line("@camille, camille.martin@exemple.fr")],
            &mut found,
        );
        assert_eq!(found.email, "camille.martin@exemple.fr");
    }

    #[test]
    fn french_international_number_stops_at_its_end() {
        for text in ["+33 6 12 34 56 78 26 ans", "+33 6 12 34 56 78 69000 Lyon"] {
            assert_eq!(
                contact::phone(text).map(|r| &text[r]),
                Some("+33 6 12 34 56 78"),
                "{text}"
            );
        }
        let zero = "+33 (0)6 12 34 56 78 Lyon";
        assert_eq!(
            contact::phone(zero).map(|r| &zero[r]),
            Some("+33 (0)6 12 34 56 78")
        );
    }

    #[test]
    fn a_range_stays_in_the_certificate() {
        let (all, _) = entries(
            Kind::Certificates,
            &["CACES 2020 - 2025", "Permis B (2019)"],
        );
        assert_eq!(
            all,
            json!([{ "name": "CACES 2020 - 2025" }, { "name": "Permis B", "date": "2019" }])
        );
    }

    #[test]
    fn word_symbol_bullets_are_bullets() {
        assert_eq!(lines::clean("\u{f0b7}"), "•");
        assert_eq!(lines::clean("\u{f0a7}"), "•");
        assert_eq!(lines::clean("\u{f0e0}"), "");
    }
}
