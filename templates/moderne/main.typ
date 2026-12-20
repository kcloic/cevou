#import "/lib/data.typ": cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": photo, contact-line
#import "/lib/sections.typ": sections

#let grey = luma(115)
#let rule = 0.6pt + luma(200)
#let side = ("education", "skills", "languages", "interests", "certificates", "awards")

#show: page-setup
#set text(fill: luma(30))
#set par(justify: false, leading: 0.72em, spacing: 1em)
#set list(marker: text(fill: accent)[•], indent: 0.2em, body-indent: 0.5em, spacing: 0.6em)

#let column-title = section.with(accent: accent, size: 1.1em, above: 2.1em, below: 0.9em)
#let has-photo = id.at("photo", default: none) != none

#grid(
  columns: if has-photo { (2.7cm, 1fr) } else { (1fr,) },
  column-gutter: 0.7cm,
  align: horizon,
  ..if has-photo { (photo(2.7cm),) },
  [
    #heading(level: 1, text(size: 2.4em)[#id.first_name #text(weight: "bold", fill: accent, id.last_name)])
    #v(-0.9em)
    #text(size: 1.1em, fill: accent, id.title)
    #v(-0.2em)
    #rich(cv.summary)
    #v(0.1em)
    #text(fill: grey, contact-line(("phone", "email", "city", "links"), h(0.8em)))
  ],
)

#v(0.4em)
#line(length: 100%, stroke: rule)

#grid(
  columns: (5.6cm, 1fr),
  inset: (x, _) => if x == 0 { (right: 0.75cm) } else { (left: 0.75cm) },
  grid.vline(x: 1, stroke: rule),
  sections(settings.sections.filter(k => k in side), heading: column-title, item: entry.with(dates-right: false, narrow: true, above: 1.3em)),
  sections(settings.sections.filter(k => k not in side), heading: column-title, item: entry.with(dates-right: false, above: 1.3em)),
)
