use serde_json::{Map, Value, json};

use super::dates;
use super::lines::Line;
use super::sections::Kind;
use crate::profile::{Period, canonical_language, comparable};

const FIELD_GAP: f64 = 2.0;
const MAX_HEAD: usize = 3;
const DEFAULT_GROUP: &str = "Compétences";

const LEVELS: [&str; 8] = [
    "Langue maternelle",
    "Bilingue",
    "Courant (C2)",
    "Courant (C1)",
    "Intermédiaire (B2)",
    "Intermédiaire (B1)",
    "Notions (A2)",
    "Débutant (A1)",
];

const LEVEL_WORDS: &[&str] = &[
    "a1",
    "a2",
    "b1",
    "b2",
    "c1",
    "c2",
    "langue",
    "maternelle",
    "natif",
    "native",
    "bilingue",
    "courant",
    "intermediaire",
    "notions",
    "debutant",
    "niveau",
    "level",
];

struct Item {
    bullet: bool,
    fields: Vec<String>,
    period: Option<Period>,
    text: String,
}

fn trimmed(text: &str) -> &str {
    text.trim_matches(|c: char| {
        c.is_whitespace() || matches!(c, ',' | '|' | '·' | '-' | '–' | '—' | ':' | '/')
    })
}

fn without_date(text: &str) -> Option<(String, Period)> {
    let (range, period) = dates::find(text)?;
    let before = text[..range.start].trim_end_matches('(');
    let after = text[range.end..].trim_start_matches(')');
    let rest = match (trimmed(before), trimmed(after)) {
        ("", rest) | (rest, "") => rest.to_string(),
        (a, b) => format!("{a} {b}"),
    };
    Some((rest, period))
}

fn wraps(previous: &Line, line: &Line, joined: bool) -> bool {
    let inside = if joined {
        line.x > previous.x - 1.0
    } else {
        line.x > previous.x + 1.0
    };
    let sentence = line.text().starts_with(char::is_lowercase);
    !line.bullet
        && (line.page, line.column) == (previous.page, previous.column)
        && line.y - previous.y <= line.size() * 1.9
        && (inside || sentence)
}

fn items(lines: Vec<Line>) -> Vec<Item> {
    let mut out: Vec<Item> = vec![];
    let mut last: Option<(Line, bool)> = None;
    for line in lines {
        if let Some((previous, joined)) = &last
            && wraps(previous, &line, *joined)
            && let Some(item) = out.last_mut()
        {
            item.text = format!("{} {}", item.text, line.text());
            last = Some((line, true));
            continue;
        }
        let mut period = None;
        let mut fields: Vec<String> = vec![];
        for part in &line.parts {
            let mut text = part.text.clone();
            if period.is_none()
                && !line.bullet
                && let Some((rest, found)) = without_date(&text)
            {
                period = Some(found);
                text = rest;
            }
            if trimmed(&text).is_empty() {
                continue;
            }
            match fields.last_mut() {
                Some(field) if part.gap < FIELD_GAP => *field = format!("{field} {text}"),
                _ => fields.push(text),
            }
        }
        out.push(Item {
            bullet: line.bullet,
            fields,
            period,
            text: line.text(),
        });
        last = line.bullet.then_some((line, false));
    }
    out
}

fn starts(items: &[Item]) -> Vec<usize> {
    let dated: Vec<usize> = (0..items.len())
        .filter(|&i| items[i].period.is_some())
        .collect();
    let after_bullets = |i: usize| i == 0 || items[i - 1].bullet;
    let Some(&first) = dated.first() else {
        let bulleted = items.iter().any(|i| i.bullet);
        return (0..items.len())
            .filter(|&i| bulleted && !items[i].bullet && after_bullets(i))
            .collect();
    };
    let head = first.min(MAX_HEAD);
    let mut from = first - head;
    let mut out = vec![];
    for at in dated {
        out.extend((from..at).filter(|&i| {
            let followed = items[i..at].iter().any(|x| x.bullet);
            i > 0 && !items[i].bullet && items[i - 1].bullet && followed
        }));
        let bullets = (from..at).rev().find(|&i| items[i].bullet);
        out.push(match bullets {
            Some(bullet) => bullet + 1,
            None => at.saturating_sub(head).max(from),
        });
        from = at + 1;
    }
    out.extend((from..items.len()).filter(|&i| {
        !items[i].bullet && items[i - 1].bullet && items[i..].iter().any(|x| x.bullet)
    }));
    out
}

fn put(entry: &mut Map<String, Value>, key: &str, text: &str) {
    if !text.is_empty() {
        entry.insert(key.into(), json!(text));
    }
}

fn dated(kind: Kind, lines: Vec<Line>, leftovers: &mut Vec<String>) -> Vec<Value> {
    let items = items(lines);
    let starts = starts(&items);
    let first = starts.first().copied().unwrap_or(items.len());
    leftovers.extend(items[..first].iter().map(|i| i.text.clone()));
    let mut out = vec![];
    for (n, &from) in starts.iter().enumerate() {
        let block = &items[from..starts.get(n + 1).copied().unwrap_or(items.len())];
        let mut fields = vec![];
        let mut bullets = vec![];
        let mut period = Period::default();
        for item in block {
            if item.bullet {
                bullets.push(item.text.clone());
            } else if bullets.is_empty() {
                let mut all = item.fields.iter().cloned();
                let continued = item.text.starts_with(char::is_lowercase);
                if let Some(previous) = fields.last_mut().filter(|_| continued) {
                    *previous = format!("{previous} {}", all.next().unwrap_or_default());
                }
                fields.extend(all);
                period = item.period.clone().unwrap_or(period);
            } else {
                leftovers.push(item.text.clone());
            }
        }
        let mut fields = fields.into_iter();
        let title = fields.next().unwrap_or_default();
        let mut entry = Map::new();
        if kind == Kind::Projects {
            put(&mut entry, "name", &title);
            put(
                &mut entry,
                "description",
                &fields.by_ref().collect::<Vec<_>>().join(" "),
            );
        } else {
            let (title_key, place_key) = match kind {
                Kind::Education => ("studyType", "institution"),
                Kind::Volunteer => ("position", "organization"),
                _ => ("position", "name"),
            };
            entry.insert(title_key.into(), json!(title));
            entry.insert(place_key.into(), json!(fields.next().unwrap_or_default()));
        }
        leftovers.extend(fields);
        put(&mut entry, "startDate", &period.start);
        put(&mut entry, "endDate", &period.end);
        if kind == Kind::Education {
            leftovers.extend(bullets);
        } else {
            entry.insert("highlights".into(), json!(bullets));
        }
        out.push(Value::Object(entry));
    }
    out
}

fn listed(name: &str, date: &str, lines: Vec<Line>) -> Vec<Value> {
    items(lines)
        .into_iter()
        .map(|item| {
            let (text, period) = match without_date(&item.text) {
                Some((text, period))
                    if !text.is_empty() && (period.start.is_empty() || period.end.is_empty()) =>
                {
                    (text, period)
                }
                _ => (item.text, Period::default()),
            };
            let mut entry = Map::new();
            put(&mut entry, name, &text);
            let day = if period.end.is_empty() {
                period.start
            } else {
                period.end
            };
            put(&mut entry, date, &day);
            Value::Object(entry)
        })
        .collect()
}

fn pieces(text: &str) -> Vec<String> {
    let mut out = vec![String::new()];
    let mut depth = 0;
    for c in text.chars() {
        match c {
            '(' => depth += 1,
            ')' => depth -= 1,
            _ => {}
        }
        if depth <= 0 && matches!(c, ',' | ';' | '•' | '·' | '|') {
            out.push(String::new());
        } else if let Some(last) = out.last_mut() {
            last.push(c);
        }
    }
    out.iter()
        .map(|p| p.trim().trim_end_matches('.').to_string())
        .filter(|p| !p.is_empty())
        .collect()
}

fn has_label_column(lines: &[Line]) -> bool {
    lines.iter().any(|l| {
        matches!(&l.parts[..], [label, rest, ..] if !label.text.contains(',') && rest.text.contains(','))
    })
}

fn labelled(line: &Line, columns: bool) -> Option<(String, String)> {
    if let Some((label, rest)) = line.text().split_once(':') {
        return Some((label.trim().into(), rest.trim().into()));
    }
    let [label, rest @ ..] = &line.parts[..] else {
        return None;
    };
    let values: Vec<&str> = rest.iter().map(|p| p.text.as_str()).collect();
    (columns && !rest.is_empty() && !label.text.contains(','))
        .then(|| (label.text.clone(), values.join(" ")))
}

fn separate_labels(lines: Vec<Line>) -> Vec<Line> {
    lines
        .into_iter()
        .flat_map(|line| {
            let labels = line.parts.iter().filter(|p| p.text.contains(':')).count();
            if labels < 2 {
                return vec![line];
            }
            let mut out: Vec<Line> = vec![];
            for part in line.parts.clone() {
                match out.last_mut() {
                    Some(last) if !part.text.contains(':') => last.parts.push(part),
                    _ => out.push(Line {
                        parts: vec![part],
                        ..line.clone()
                    }),
                }
            }
            out
        })
        .collect()
}

fn listed_in(line: &Line) -> Vec<String> {
    line.parts.iter().flat_map(|p| pieces(&p.text)).collect()
}

fn skills(lines: Vec<Line>) -> Vec<Value> {
    let lines = separate_labels(lines);
    let columns = has_label_column(&lines);
    let mut groups: Vec<(String, String)> = vec![];
    let mut loose = vec![];
    let mut open = false;
    for (i, line) in lines.iter().enumerate() {
        let text = line.text();
        let listed = lines
            .get(i + 1)
            .is_some_and(|next| next.text().contains(',') && labelled(next, columns).is_none());
        if let Some(group) = labelled(line, columns) {
            groups.push(group);
            open = true;
        } else if open
            && groups
                .last()
                .is_some_and(|g| g.1.is_empty() || g.1.ends_with(','))
        {
            if let Some(last) = groups.last_mut() {
                last.1 = format!("{} {text}", last.1);
            }
        } else if !line.bullet && !text.contains(',') && listed {
            groups.push((text, String::new()));
            open = true;
        } else {
            loose.extend(listed_in(line));
            open = false;
        }
    }
    let mut out: Vec<Value> = groups
        .into_iter()
        .map(|(name, all)| json!({ "name": name, "keywords": pieces(&all) }))
        .collect();
    if !loose.is_empty() {
        out.push(json!({ "name": DEFAULT_GROUP, "keywords": loose }));
    }
    out
}

fn level(text: &str) -> Option<&'static str> {
    let text = comparable(text);
    let words: Vec<&str> = text
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| !w.is_empty())
        .collect();
    let code = LEVELS.iter().find(|l| {
        l.split_once('(').is_some_and(|(_, code)| {
            words.contains(&comparable(code.trim_end_matches(')')).as_str())
        })
    });
    if code.is_some() {
        return code.copied();
    }
    if words
        .iter()
        .any(|w| ["maternelle", "natif", "native"].contains(w))
    {
        return Some(LEVELS[0]);
    }
    let mut same = LEVELS.iter().filter(|l| {
        let base = comparable(l.split('(').next().unwrap_or(l));
        words.contains(&base.trim())
    });
    same.next().copied().filter(|_| same.next().is_none())
}

fn spoken(text: &str) -> Option<(&'static str, String)> {
    let ends = text
        .char_indices()
        .filter(|(_, c)| !c.is_alphanumeric())
        .map(|(i, _)| i);
    let mut ends: Vec<usize> = ends.chain([text.len()]).collect();
    ends.extend(
        text.char_indices()
            .filter(|(_, c)| *c == ')')
            .map(|(i, _)| i + 1),
    );
    ends.sort_unstable();
    ends.into_iter().rev().find_map(|end| {
        Some((
            canonical_language(&text[..end])?,
            trimmed(&text[end..]).to_string(),
        ))
    })
}

fn only_level(text: &str) -> bool {
    comparable(text)
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| !w.is_empty())
        .all(|w| LEVEL_WORDS.contains(&w))
}

fn languages(lines: Vec<Line>, leftovers: &mut Vec<String>) -> Vec<Value> {
    let mut out: Vec<(&str, &str)> = vec![];
    for piece in lines.iter().flat_map(listed_in) {
        let new = spoken(&piece).filter(|(language, _)| !out.iter().any(|l| l.0 == *language));
        if let Some((language, rest)) = new {
            let mixed = rest
                .split(|c: char| !c.is_alphanumeric())
                .any(|w| canonical_language(w).is_some());
            let found = level(&rest).filter(|_| !mixed);
            out.push((language, found.unwrap_or_default()));
            if rest.is_empty() || (found.is_some() && only_level(&rest)) {
                continue;
            }
        } else if let (Some(last), Some(found)) = (out.last_mut(), level(&piece))
            && last.1.is_empty()
            && spoken(&piece).is_none()
        {
            last.1 = found;
            if only_level(&piece) {
                continue;
            }
        }
        leftovers.push(piece);
    }
    out.into_iter()
        .map(|(language, fluency)| json!({ "language": language, "fluency": fluency }))
        .collect()
}

fn interests(lines: Vec<Line>) -> Vec<Value> {
    let columns = has_label_column(&lines);
    lines
        .iter()
        .flat_map(|line| match labelled(line, columns) {
            Some((name, all)) => vec![json!({ "name": name, "keywords": pieces(&all) })],
            None => listed_in(line)
                .into_iter()
                .map(|p| json!({ "name": p }))
                .collect(),
        })
        .collect()
}

pub fn build(kind: Kind, lines: Vec<Line>, leftovers: &mut Vec<String>) -> Vec<Value> {
    match kind {
        Kind::Work | Kind::Education | Kind::Projects | Kind::Volunteer => {
            dated(kind, lines, leftovers)
        }
        Kind::Skills => skills(lines),
        Kind::Languages => languages(lines, leftovers),
        Kind::Certificates => listed("name", "date", lines),
        Kind::Awards => listed("title", "date", lines),
        Kind::Publications => listed("name", "releaseDate", lines),
        Kind::Interests => interests(lines),
        Kind::Header | Kind::Summary | Kind::Unknown => vec![],
    }
}
