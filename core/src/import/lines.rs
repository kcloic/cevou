use pdf_extract::{
    Document, MediaBox, Object, ObjectId, OutputDev, OutputError, Transform, output_doc,
};

use super::sections;
use super::{MAX_BYTES, MAX_PAGES};
use crate::Error;

const MAX_GLYPHS: i64 = 65_535;
const SYMBOL_BULLETS: &[char] = &[
    '\u{f0b7}', '\u{f0a7}', '\u{f0d8}', '\u{f0fc}', '\u{f076}', '\u{f0a8}',
];
const WORD_GAP: f64 = 0.18;
const PART_GAP: f64 = 1.0;
const ROW_TOLERANCE: f64 = 0.35;
const BULLETS: &[char] = &[
    '•', '-', '–', '—', '*', '▪', '●', '◦', '‣', '·', '■', '►', '➢', '✓', '›', '◆', '→',
];

#[derive(Debug, Clone, PartialEq)]
pub struct Part {
    pub gap: f64,
    pub size: f64,
    pub text: String,
}

#[derive(Debug, Clone, Default, PartialEq)]
pub struct Line {
    pub page: u32,
    pub column: usize,
    pub x: f64,
    pub end: f64,
    pub y: f64,
    pub bullet: bool,
    pub parts: Vec<Part>,
    pub links: Vec<(String, String)>,
}

impl Line {
    pub fn text(&self) -> String {
        let texts: Vec<&str> = self.parts.iter().map(|p| p.text.as_str()).collect();
        texts.join(" ")
    }

    pub fn size(&self) -> f64 {
        self.parts.iter().map(|p| p.size).fold(0.0, f64::max)
    }
}

#[derive(Debug, Clone)]
struct Glyph {
    page: u32,
    x: f64,
    end: f64,
    y: f64,
    size: f64,
    text: String,
}

#[derive(Debug, Clone)]
struct Segment {
    x: f64,
    end: f64,
    y: f64,
    size: f64,
    text: String,
    links: Vec<(String, String)>,
}

#[derive(Default)]
struct Collector {
    page: u32,
    tops: Vec<(u32, f64)>,
    glyphs: Vec<Glyph>,
}

impl OutputDev for Collector {
    fn begin_page(
        &mut self,
        page: u32,
        media: &MediaBox,
        _: Option<(f64, f64, f64, f64)>,
    ) -> Result<(), OutputError> {
        self.page = page;
        self.tops.push((page, media.ury));
        Ok(())
    }

    fn end_page(&mut self) -> Result<(), OutputError> {
        Ok(())
    }

    fn output_character(
        &mut self,
        at: &Transform,
        width: f64,
        _: f64,
        font_size: f64,
        text: &str,
    ) -> Result<(), OutputError> {
        let scale = (at.m11 * at.m22 - at.m12 * at.m21).abs().sqrt();
        let size = scale * font_size.abs();
        let top = self.tops.last().map_or(0.0, |t| t.1);
        let glyph = Glyph {
            page: self.page,
            x: at.m31,
            end: at.m31 + width * size,
            y: top - at.m32,
            size,
            text: clean(text),
        };
        if [glyph.x, glyph.end, glyph.y, glyph.size]
            .iter()
            .all(|v| v.is_finite())
        {
            self.glyphs.push(glyph);
        }
        Ok(())
    }

    fn begin_word(&mut self) -> Result<(), OutputError> {
        Ok(())
    }

    fn end_word(&mut self) -> Result<(), OutputError> {
        Ok(())
    }

    fn end_line(&mut self) -> Result<(), OutputError> {
        Ok(())
    }
}

pub fn clean(text: &str) -> String {
    text.chars()
        .filter_map(|c| match c {
            c if SYMBOL_BULLETS.contains(&c) => Some('•'),
            '\u{e000}'..='\u{f8ff}' => None,
            c if c.is_control() => None,
            c if c.is_whitespace() => Some(' '),
            c => Some(c),
        })
        .collect()
}

struct Area {
    page: u32,
    left: f64,
    right: f64,
    top: f64,
    bottom: f64,
    url: String,
}

fn expand_width_ranges(doc: &mut Document) {
    let expanded = |doc: &Document, widths: &Object| -> Option<Object> {
        let all = doc.dereference(widths).ok()?.1.as_array().ok()?;
        let mut out = vec![];
        let mut i = 0;
        while i + 1 < all.len() {
            let first = all[i].as_i64().ok()?;
            if let Ok((_, Object::Array(list))) = doc.dereference(&all[i + 1]) {
                out.extend([first.into(), Object::Array(list.clone())]);
                i += 2;
            } else {
                let last = all[i + 1].as_i64().ok()?.min(first + MAX_GLYPHS);
                let width = all.get(i + 2)?.clone();
                let count = usize::try_from(last - first + 1).ok()?;
                out.extend([first.into(), Object::Array(vec![width; count])]);
                i += 3;
            }
        }
        Some(Object::Array(out))
    };
    let fonts: Vec<(ObjectId, Object)> = doc
        .objects
        .iter()
        .filter_map(|(id, object)| {
            let widths = object.as_dict().ok()?.get(b"W").ok()?;
            Some((*id, expanded(doc, widths)?))
        })
        .collect();
    for (id, widths) in fonts {
        if let Ok(font) = doc.get_dictionary_mut(id) {
            font.set("W", widths);
        }
    }
}

fn number(object: &Object) -> Option<f64> {
    object.as_float().ok().map(f64::from)
}

fn areas(doc: &Document, tops: &[(u32, f64)]) -> Vec<Area> {
    let area = |page: u32, id: ObjectId, top: f64| -> Vec<Area> {
        let all = doc.get_page_annotations(id).unwrap_or_default();
        all.into_iter()
            .filter_map(|a| {
                let action = a.get_deref(b"A", doc).ok()?.as_dict().ok()?;
                let url = action.get_deref(b"URI", doc).ok()?.as_str().ok()?;
                let sides: Vec<f64> = a
                    .get_deref(b"Rect", doc)
                    .ok()?
                    .as_array()
                    .ok()?
                    .iter()
                    .filter_map(number)
                    .collect();
                let [a, b, c, d] = sides[..] else { return None };
                Some(Area {
                    page,
                    left: a.min(c),
                    right: a.max(c),
                    top: top - b.max(d),
                    bottom: top - b.min(d),
                    url: String::from_utf8_lossy(url).into_owned(),
                })
            })
            .collect()
    };
    doc.get_pages()
        .into_iter()
        .flat_map(|(page, id)| {
            let top = tops.iter().find(|t| t.0 == page).map_or(0.0, |t| t.1);
            area(page, id, top)
        })
        .collect()
}

fn rows<T>(mut all: Vec<T>, place: impl Fn(&T) -> (f64, f64, f64)) -> Vec<Vec<T>> {
    all.sort_by(|a, b| place(a).1.total_cmp(&place(b).1));
    let mut rows: Vec<Vec<T>> = vec![];
    for item in all {
        let (_, y, size) = place(&item);
        match rows.last_mut() {
            Some(row) if y - place(&row[0]).1 <= size.max(place(&row[0]).2) * ROW_TOLERANCE => {
                row.push(item)
            }
            _ => rows.push(vec![item]),
        }
    }
    for row in &mut rows {
        row.sort_by(|a, b| place(a).0.total_cmp(&place(b).0));
    }
    rows
}

fn segments(row: Vec<Glyph>, areas: &[Area]) -> Vec<Segment> {
    let mut out: Vec<Segment> = vec![];
    let mut spaced = false;
    for g in row {
        if g.text.trim().is_empty() {
            spaced = true;
            continue;
        }
        let link = areas.iter().find(|a| {
            let (x, y) = ((g.x + g.end) / 2.0, g.y - g.size * 0.3);
            a.page == g.page && (a.left..=a.right).contains(&x) && (a.top..=a.bottom).contains(&y)
        });
        let gap = out
            .last()
            .map(|s| (g.x - s.end) / g.size.max(s.size).max(1.0));
        let segment = match (gap, out.last_mut()) {
            (Some(gap), Some(last)) if gap <= PART_GAP => {
                if (spaced || gap > WORD_GAP) && !last.text.ends_with(' ') {
                    last.text.push(' ');
                }
                last
            }
            _ => {
                out.push(Segment {
                    x: g.x,
                    end: g.end,
                    y: g.y,
                    size: g.size,
                    text: String::new(),
                    links: vec![],
                });
                out.last_mut().expect("just pushed")
            }
        };
        let start = segment.text.len();
        segment.text.push_str(g.text.trim());
        segment.end = segment.end.max(g.end);
        segment.size = segment.size.max(g.size);
        if let Some(area) = link {
            match segment.links.last_mut() {
                Some((url, text)) if *url == area.url => {
                    if spaced {
                        text.push(' ');
                    }
                    text.push_str(&segment.text[start..]);
                }
                _ => segment
                    .links
                    .push((area.url.clone(), segment.text[start..].to_string())),
            }
        }
        spaced = false;
    }
    out
}

fn line(page: u32, column: usize, row: Vec<Segment>) -> Line {
    let mut line = Line {
        page,
        column,
        x: row[0].x,
        end: row.iter().map(|s| s.end).fold(0.0, f64::max),
        y: row[0].y,
        ..Line::default()
    };
    let mut end = row[0].x;
    for (i, s) in row.into_iter().enumerate() {
        let gap = (s.x - end) / s.size.max(1.0);
        end = s.end;
        line.links.extend(s.links);
        let mut text = s.text.as_str();
        if i == 0 && text == "o" {
            line.bullet = true;
            text = "";
        }
        if i == 0
            && let Some(rest) = text.strip_prefix(BULLETS)
            && (rest.is_empty() || rest.starts_with(' ') || text.starts_with('•'))
        {
            line.bullet = true;
            text = rest.trim_start();
        }
        if !text.is_empty() {
            line.parts.push(Part {
                gap: if line.parts.is_empty() { 0.0 } else { gap },
                size: s.size,
                text: text.into(),
            });
        }
    }
    line
}

fn gutter(rows: &[Vec<Segment>]) -> Option<(f64, usize, usize)> {
    let heading = |mut side: std::iter::Peekable<std::vec::IntoIter<&Segment>>| {
        side.next()
            .is_some_and(|s| side.peek().is_none() && sections::heading(&s.text).is_some())
    };
    let mut best: Option<(usize, f64, usize, usize)> = None;
    let mut starts: Vec<f64> = rows.iter().flatten().map(|s| s.x - 0.5).collect();
    starts.sort_by(f64::total_cmp);
    starts.dedup_by(|a, b| (*a - *b).abs() < 0.5);
    for x in starts {
        let mut from = 0;
        for to in 0..=rows.len() {
            let crossed = rows
                .get(to)
                .is_none_or(|r| r.iter().any(|s| s.x < x && s.end > x));
            if !crossed {
                continue;
            }
            let band = &rows[from..to];
            let titled = |left: bool| {
                band.iter().any(|r| {
                    let side: Vec<&Segment> = r.iter().filter(|s| (s.x < x) == left).collect();
                    heading(side.into_iter().peekable())
                })
            };
            let count = band.iter().map(Vec::len).sum();
            if count > 0
                && best.is_none_or(|b| (count, x) > (b.0, b.1))
                && titled(true)
                && titled(false)
            {
                best = Some((count, x, from, to));
            }
            from = to + 1;
        }
    }
    best.map(|(_, x, from, to)| (x, from, to))
}

fn page_lines(page: u32, glyphs: Vec<Glyph>, areas: &[Area]) -> Vec<Line> {
    let rows_of = |all: Vec<Segment>| rows(all, |s| (s.x, s.y, s.size));
    let mut all: Vec<Vec<Segment>> = rows(glyphs, |g| (g.x, g.y, g.size))
        .into_iter()
        .map(|row| segments(row, areas))
        .filter(|row| !row.is_empty())
        .collect();
    let Some((x, from, to)) = gutter(&all) else {
        return all.into_iter().map(|r| line(page, 0, r)).collect();
    };
    let below = all.split_off(to);
    let (left, right): (Vec<Segment>, Vec<Segment>) = all
        .split_off(from)
        .into_iter()
        .flatten()
        .partition(|s| s.x < x);
    [
        (0, all),
        (1, rows_of(left)),
        (2, rows_of(right)),
        (0, below),
    ]
    .into_iter()
    .flat_map(|(column, rows)| rows.into_iter().map(move |r| line(page, column, r)))
    .collect()
}

pub fn read(bytes: &[u8]) -> Result<Vec<Line>, Error> {
    if bytes.len() > MAX_BYTES {
        return Err(Error::PdfTooBig);
    }
    let mut doc = Document::load_mem(bytes).map_err(|_| Error::UnreadablePdf)?;
    if doc.is_encrypted() {
        doc.decrypt("").map_err(|_| Error::ProtectedPdf)?;
    }
    let count = doc.get_pages().len();
    if count > MAX_PAGES {
        return Err(Error::PdfTooBig);
    }
    if count == 0 {
        return Err(Error::UnreadablePdf);
    }
    expand_width_ranges(&mut doc);
    let mut collected = Collector::default();
    output_doc(&doc, &mut collected).map_err(|_| Error::UnreadablePdf)?;
    let areas = areas(&doc, &collected.tops);
    let mut lines = vec![];
    for (page, _) in &collected.tops {
        let glyphs = collected
            .glyphs
            .iter()
            .filter(|g| g.page == *page)
            .cloned()
            .collect();
        lines.extend(page_lines(*page, glyphs, &areas));
    }
    lines.retain(|l| !l.parts.is_empty());
    if lines.is_empty() {
        return Err(Error::PdfWithoutText);
    }
    Ok(lines)
}
