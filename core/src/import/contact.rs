use std::ops::Range;

use super::lines::Line;
use super::sections;
use crate::profile::comparable;

const LABELS: &[&str] = &[
    "tel",
    "telephone",
    "mobile",
    "portable",
    "email",
    "mail",
    "courriel",
    "linkedin",
    "github",
    "site",
    "web",
    "portfolio",
    "phone",
];
const SEPARATORS: &[char] = &['|', '·', '•', ',', ';', '–', '—'];
const DOMAINS: &[&str] = &[
    "fr", "com", "net", "org", "io", "dev", "me", "eu", "be", "ch",
];
const MAX_TITLE: usize = 120;

#[derive(Debug, Default, PartialEq)]
pub struct Contact {
    pub name: String,
    pub title: String,
    pub email: String,
    pub phone: String,
    pub links: Vec<(String, String)>,
}

fn is_name(text: &str) -> bool {
    (2..=5).contains(&text.split_whitespace().count())
        && !text.chars().any(|c| c.is_ascii_digit() || c == '@')
        && !comparable(text).contains("curriculum")
        && sections::heading(text).is_none()
}

pub fn take_name(lines: &mut Vec<Line>, contact: &mut Contact) {
    let page = lines.first().map_or(1, |l| l.page);
    let mut largest: Option<(usize, usize, f64)> = None;
    for (i, line) in lines.iter().enumerate().filter(|(_, l)| l.page == page) {
        for (j, part) in line.parts.iter().enumerate() {
            let initials = part.text.chars().filter(|c| c.is_alphanumeric()).count() <= 3;
            if !initials && largest.is_none_or(|(_, _, size)| part.size > size + 0.1) {
                largest = Some((i, j, part.size));
            }
        }
    }
    let Some((i, j, _)) = largest.filter(|&(i, j, _)| is_name(&lines[i].parts[j].text)) else {
        return;
    };
    contact.name = lines[i].parts.remove(j).text;
    let initials: String = contact
        .name
        .split_whitespace()
        .filter_map(|w| w.chars().next())
        .collect();
    let mut before = std::mem::take(lines);
    let mut after = before.split_off(i);
    let mut line = after.remove(0);
    for l in before.iter_mut().chain(&mut after).chain([&mut line]) {
        if l.page == page {
            l.parts.retain(|p| p.text != initials);
        }
    }
    before.retain(|l| !l.parts.is_empty());
    after.retain(|l| !l.parts.is_empty());
    if after
        .first()
        .is_some_and(|next| next.column == line.column && is_title(next))
    {
        contact.title = after.remove(0).text();
    }
    if !line.parts.is_empty() {
        before.push(line);
    }
    before.extend(after);
    *lines = before;
}

fn is_title(line: &Line) -> bool {
    let text = line.text();
    let digits = |w: &str| w.len() == 5 && w.bytes().all(|b| b.is_ascii_digit());
    !line.bullet
        && line.parts.len() == 1
        && line.links.is_empty()
        && text.len() <= MAX_TITLE
        && sections::heading(&text).is_none()
        && email(&text).is_none()
        && phone(&text).is_none()
        && !text.starts_with(|c: char| c.is_ascii_digit())
        && !text.split(|c: char| !c.is_alphanumeric()).any(digits)
        && !text.split_whitespace().any(|w| address(w).is_some())
}

fn email(text: &str) -> Option<Range<usize>> {
    let allowed = |c: char| c.is_alphanumeric() || matches!(c, '.' | '-' | '_' | '+');
    text.match_indices('@').find_map(|(at, _)| {
        let start = text[..at]
            .char_indices()
            .rev()
            .take_while(|(_, c)| allowed(*c))
            .last()?
            .0;
        let host: usize = text[at + 1..]
            .chars()
            .take_while(|c| allowed(*c))
            .map(char::len_utf8)
            .sum();
        let end = at + 1 + text[at + 1..at + 1 + host].trim_end_matches('.').len();
        text[at + 1..end].contains('.').then_some(start..end)
    })
}

pub fn phone(text: &str) -> Option<Range<usize>> {
    let chars: Vec<(usize, char)> = text.char_indices().collect();
    for from in 0..chars.len() {
        let (start, first) = chars[from];
        let glued = from > 0
            && (chars[from - 1].1.is_alphanumeric() || matches!(chars[from - 1].1, '/' | '+'));
        if glued || !(first == '+' || first == '0') {
            continue;
        }
        let mut digits = String::new();
        let mut end = start;
        let mut separated = false;
        for &(i, c) in &chars[from + usize::from(first == '+')..] {
            if c.is_ascii_digit() {
                digits.push(c);
                end = i + 1;
                separated = false;
            } else if matches!(c, ' ' | '.' | '-' | '(' | ')' | '\u{a0}')
                && (!separated || c == '(' || digits.ends_with('0'))
            {
                separated = true;
            } else {
                break;
            }
            let french = digits.starts_with("33")
                && digits.len() == if digits.starts_with("330") { 12 } else { 11 };
            if (first == '0' && digits.len() == 10) || (first == '+' && french) {
                break;
            }
        }
        let more = text[end..].starts_with(|c: char| c.is_ascii_digit() || c == '/');
        let valid = match first {
            '+' => (9..=15).contains(&digits.len()),
            _ => digits.len() == 10 && !text[start..end].contains(" - "),
        };
        if valid && !more {
            return Some(start..end);
        }
    }
    None
}

fn address(word: &str) -> Option<String> {
    let word = word.trim_matches(|c: char| !c.is_alphanumeric() && c != '/');
    let bare = word
        .trim_start_matches("https://")
        .trim_start_matches("http://");
    let host = bare.split('/').next()?;
    let (name, domain) = host.rsplit_once('.')?;
    let explicit = bare != word || bare.starts_with("www.");
    let lower = !host.chars().any(char::is_uppercase);
    let known = DOMAINS.contains(&domain.to_lowercase().as_str());
    let valid = !name.is_empty()
        && domain.len() >= 2
        && domain.chars().all(|c| c.is_ascii_alphabetic())
        && host
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '.'))
        && (explicit || (known && (lower || bare.contains('/'))));
    valid.then(|| {
        if bare == word {
            format!("https://{word}")
        } else {
            word.into()
        }
    })
}

fn network(url: &str) -> String {
    let host = url
        .split("://")
        .nth(1)
        .unwrap_or(url)
        .split('/')
        .next()
        .unwrap_or(url);
    let host = host.trim_start_matches("www.");
    match host {
        h if h.ends_with("linkedin.com") => "LinkedIn".into(),
        "github.com" => "GitHub".into(),
        other => other.into(),
    }
}

fn add(contact: &mut Contact, url: String) {
    let same =
        |known: &(String, String)| known.1.trim_end_matches('/') == url.trim_end_matches('/');
    if !contact.links.iter().any(same) {
        contact.links.push((network(&url), url));
    }
}

fn take_found(text: &mut String, contact: &mut Contact) {
    if contact.email.is_empty()
        && let Some(range) = email(text)
    {
        contact.email = text[range.clone()].into();
        text.replace_range(range, "|");
    }
    if contact.phone.is_empty()
        && let Some(range) = phone(text)
    {
        contact.phone = text[range.clone()].into();
        text.replace_range(range, "|");
    }
}

pub fn take_anywhere(line: &mut Line, contact: &mut Contact) {
    for part in &mut line.parts {
        take_found(&mut part.text, contact);
        part.text = part
            .text
            .trim_matches(|c: char| c == '|' || c.is_whitespace())
            .into();
    }
    line.parts.retain(|p| !p.text.is_empty());
}

pub fn take(lines: Vec<Line>, contact: &mut Contact) -> Vec<String> {
    let mut left = vec![];
    for line in lines {
        let texts: Vec<&str> = line.parts.iter().map(|p| p.text.as_str()).collect();
        let mut text = texts.join(" | ");
        let whole = text.split_whitespace().collect::<Vec<_>>().join(" ");
        for (url, shown) in &line.links {
            if let Some(found) = url.strip_prefix("mailto:") {
                if contact.email.is_empty() {
                    contact.email = found.into();
                }
                text = text.replacen(shown.trim(), "|", 1);
            } else if url.starts_with("http") {
                add(contact, url.clone());
                text = text.replacen(shown.trim(), "|", 1);
            }
        }
        take_found(&mut text, contact);
        let words: Vec<String> = text
            .split_whitespace()
            .map(|w| match address(w).filter(|_| !w.contains('@')) {
                Some(url) => {
                    add(contact, url);
                    "|".into()
                }
                None => w.into(),
            })
            .collect();
        let rest = words.join(" ");
        if rest == whole {
            left.push(line.text());
            continue;
        }
        for piece in rest.split(SEPARATORS).flat_map(|p| p.split(" - ")) {
            let piece =
                piece.trim_matches(|c: char| !c.is_alphanumeric() && !matches!(c, '(' | ')'));
            let key = comparable(piece).replace(|c: char| !c.is_alphanumeric(), "");
            if !key.is_empty() && !LABELS.contains(&key.as_str()) {
                left.push(piece.to_string());
            }
        }
    }
    left
}

pub fn hidden_links(line: &Line) -> Vec<String> {
    let text = line.text();
    line.links
        .iter()
        .filter(|(url, _)| url.starts_with("http"))
        .filter(|(url, _)| {
            let bare = url.split("://").nth(1).unwrap_or(url);
            !text.contains(bare.trim_start_matches("www.").trim_end_matches('/'))
        })
        .map(|(url, shown)| format!("{} : {url}", shown.trim()))
        .collect()
}
