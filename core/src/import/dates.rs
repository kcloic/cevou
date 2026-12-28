use std::ops::Range;

use crate::profile::{Period, comparable};

const MONTHS: [&[&str]; 12] = [
    &["janvier", "janv", "jan", "january"],
    &["fevrier", "fevr", "fev", "feb", "february"],
    &["mars", "mar", "march"],
    &["avril", "avr", "apr", "april"],
    &["mai", "may"],
    &["juin", "jun", "june"],
    &["juillet", "juil", "jul", "july"],
    &["aout", "aug", "august"],
    &["septembre", "sept", "sep", "september"],
    &["octobre", "oct", "october"],
    &["novembre", "nov", "november"],
    &["decembre", "dec", "december"],
];
const NOW: &[&str] = &[
    "aujourd'hui",
    "present",
    "actuel",
    "actuellement",
    "now",
    "today",
    "auj",
    "maintenant",
];
const SINCE: &[&str] = &["depuis", "since"];
const FROM: &[&str] = &["de", "du", "from"];
const TO: &[&str] = &["-", "–", "—", "a", "au", "to"];

struct Token {
    range: Range<usize>,
    key: String,
}

#[derive(Clone, Copy)]
struct Date {
    year: Option<u16>,
    month: Option<usize>,
}

impl Date {
    fn text(self) -> String {
        match (self.year, self.month) {
            (Some(y), Some(m)) => format!("{y}-{m:02}"),
            (Some(y), None) => y.to_string(),
            _ => String::new(),
        }
    }
}

fn tokens(text: &str) -> Vec<Token> {
    let mut out: Vec<Token> = vec![];
    let mut open = false;
    for (i, c) in text.char_indices() {
        let end = i + c.len_utf8();
        if c.is_alphanumeric() || matches!(c, '/' | '\'' | '’' | '.' | '@' | '+') {
            match out.last_mut() {
                Some(last) if open => last.range.end = end,
                _ => out.push(Token {
                    range: i..end,
                    key: String::new(),
                }),
            }
            open = true;
        } else {
            open = false;
            if !c.is_whitespace() {
                out.push(Token {
                    range: i..end,
                    key: String::new(),
                });
            }
        }
    }
    for t in &mut out {
        t.key = comparable(&text[t.range.clone()])
            .replace('’', "'")
            .trim_end_matches('.')
            .to_string();
    }
    out
}

fn year(text: &str) -> Option<u16> {
    let digits = text.len() == 4 && text.bytes().all(|b| b.is_ascii_digit());
    text.parse()
        .ok()
        .filter(|y| digits && (1950..=2100).contains(y))
}

fn date(tokens: &[Token]) -> Option<(Date, usize)> {
    let first = tokens.first()?;
    let month = |m: &str| -> Option<usize> { m.parse().ok().filter(|m| (1..=12).contains(m)) };
    if let Some(y) = year(&first.key) {
        return Some((
            Date {
                year: Some(y),
                month: None,
            },
            1,
        ));
    }
    match first.key.split('/').collect::<Vec<_>>()[..] {
        [m, y] if m.len() <= 2 => {
            return Some((
                Date {
                    year: Some(year(y)?),
                    month: Some(month(m)?),
                },
                1,
            ));
        }
        [d, m, y] if d.len() <= 2 && m.len() <= 2 => {
            return Some((
                Date {
                    year: Some(year(y)?),
                    month: Some(month(m)?),
                },
                1,
            ));
        }
        _ => {}
    }
    let named = MONTHS
        .iter()
        .position(|names| names.contains(&first.key.as_str()))?
        + 1;
    let year = tokens.get(1).and_then(|t| year(&t.key));
    Some((
        Date {
            year,
            month: Some(named),
        },
        1 + usize::from(year.is_some()),
    ))
}

fn now(tokens: &[Token]) -> Option<usize> {
    let first = tokens.first()?;
    if NOW.contains(&first.key.as_str()) {
        return Some(1);
    }
    if first.key == "a" {
        return now(&tokens[1..]).map(|used| used + 1);
    }
    let two = format!("{} {}", first.key, tokens.get(1)?.key);
    ["ce jour", "en cours", "en poste"]
        .contains(&two.as_str())
        .then_some(2)
}

fn period(tokens: &[Token]) -> Option<(Period, usize)> {
    let is = |at: usize, words: &[&str]| {
        tokens
            .get(at)
            .is_some_and(|t| words.contains(&t.key.as_str()))
    };
    let since = is(0, SINCE);
    let from = usize::from(since || is(0, FROM));
    if let Some((start, end)) = tokens.get(from).and_then(|t| t.key.split_once('/'))
        && year(start).is_some()
        && year(end).is_some()
    {
        return Some((
            Period {
                start: start.into(),
                end: end.into(),
            },
            from + 1,
        ));
    }
    let (mut start, used) = date(&tokens[from..])?;
    let next = from + used;
    if !since && is(next, TO) {
        let rest = &tokens[next + 1..];
        if let Some(used) = now(rest)
            && start.year.is_some()
        {
            return Some((
                Period {
                    start: start.text(),
                    end: String::new(),
                },
                next + 1 + used,
            ));
        }
        if let Some((end, used)) = date(rest)
            && end.year.is_some()
        {
            start.year = start.year.or(end.year);
            return Some((
                Period {
                    start: start.text(),
                    end: end.text(),
                },
                next + 1 + used,
            ));
        }
    }
    start.year?;
    if since {
        return Some((
            Period {
                start: start.text(),
                end: String::new(),
            },
            next,
        ));
    }
    (from == 0).then(|| {
        (
            Period {
                start: String::new(),
                end: start.text(),
            },
            next,
        )
    })
}

pub fn find(text: &str) -> Option<(Range<usize>, Period)> {
    let tokens = tokens(text);
    let impossible = |t: &Token| {
        t.key.contains('/')
            && t.key != "/"
            && t.key.chars().all(|c| c.is_ascii_digit() || c == '/')
            && period(std::slice::from_ref(t)).is_none()
    };
    if tokens.iter().any(impossible) {
        return None;
    }
    for at in 0..tokens.len() {
        let Some((period, used)) = period(&tokens[at..]) else {
            continue;
        };
        let last = at + used;
        let range = tokens[at].range.start..tokens[last - 1].range.end;
        let punctuated = |i: usize| {
            tokens
                .get(i)
                .is_some_and(|t| !t.key.chars().any(char::is_alphanumeric))
        };
        let alone = used == 1 && period.start.is_empty() && period.end.len() == 4;
        let before = at == 0 || (at > 0 && punctuated(at - 1)) || !alone;
        let after = last == tokens.len() || punctuated(last) || at == 0;
        if before && after {
            return Some((range, period));
        }
    }
    None
}
