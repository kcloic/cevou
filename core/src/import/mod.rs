mod contact;
mod dates;
mod entries;
mod lines;
mod sections;

use serde_json::{Value, json};

use crate::Error;
use contact::Contact;
use lines::Line;
use sections::Kind;

pub const MAX_BYTES: usize = 10 * 1024 * 1024;
pub const MAX_PAGES: usize = 10;

#[derive(Debug, Clone, PartialEq)]
pub struct Imported {
    pub profile: Value,
    pub summary: String,
    pub leftovers: Vec<String>,
}

pub fn import(bytes: &[u8]) -> Result<Imported, Error> {
    let mut lines = lines::read(bytes)?;
    let mut contact = Contact::default();
    contact::take_name(&mut lines, &mut contact);
    let mut leftovers = vec![];
    let mut summary: Vec<String> = vec![];
    let mut profile = json!({});
    let (headers, sections): (Vec<_>, Vec<_>) = sections::split(lines)
        .into_iter()
        .partition(|(kind, _)| *kind == Kind::Header);
    for (_, lines) in headers {
        leftovers.extend(contact::take(lines, &mut contact));
    }
    for (kind, mut lines) in sections {
        for line in &mut lines {
            leftovers.extend(contact::hidden_links(line));
            contact::take_anywhere(line, &mut contact);
        }
        lines.retain(|l| !l.parts.is_empty());
        let key = match kind {
            Kind::Work => "work",
            Kind::Education => "education",
            Kind::Projects => "projects",
            Kind::Skills => "skills",
            Kind::Languages => "languages",
            Kind::Certificates => "certificates",
            Kind::Volunteer => "volunteer",
            Kind::Awards => "awards",
            Kind::Publications => "publications",
            Kind::Interests => "interests",
            Kind::Summary => {
                summary.extend(lines.iter().map(Line::text));
                continue;
            }
            Kind::Header | Kind::Unknown => {
                leftovers.extend(lines.iter().map(Line::text));
                continue;
            }
        };
        let built = entries::build(kind, lines, &mut leftovers);
        match profile[key].as_array_mut() {
            Some(all) => all.extend(built),
            None if !built.is_empty() => profile[key] = Value::Array(built),
            None => {}
        }
    }
    let mut basics = json!({ "name": contact.name });
    for (key, text) in [
        ("label", contact.title),
        ("email", contact.email),
        ("phone", contact.phone),
    ] {
        if !text.is_empty() {
            basics[key] = json!(text);
        }
    }
    if !contact.links.is_empty() {
        let link = |(network, url)| json!({ "network": network, "url": url });
        basics["profiles"] = contact.links.into_iter().map(link).collect();
    }
    profile["basics"] = basics;
    Ok(Imported {
        profile,
        summary: summary.join(" "),
        leftovers,
    })
}

#[cfg(test)]
mod tests;
