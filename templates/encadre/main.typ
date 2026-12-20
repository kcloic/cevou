#import "/lib/data.typ": spread, tight, cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": photo, contact-line
#import "/lib/sections.typ": sections

#show: page-setup
#set text(fill: luma(25))
#set par(justify: false, leading: 0.6em * tight, spacing: 0.8em * spread)
#set list(marker: text(fill: accent)[▪], indent: 0.2em, body-indent: 0.5em, spacing: 0.35em * tight)

#let has-photo = id.at("photo", default: none) != none

#grid(
  columns: if has-photo { (1fr, 2.6cm) } else { (1fr,) },
  column-gutter: 0.7cm,
  align: horizon,
  [
    #heading(level: 1, text(size: 3em, weight: "bold", full-name))
    #v(-0.8em)
    #text(size: 1.2em, fill: accent, id.title)
    #v(-0.2em)
    #text(fill: luma(90), contact-line(("city", "phone", "email", "links"), [#h(0.4em) / #h(0.4em)]))
  ],
  ..if has-photo { (photo(2.6cm),) },
)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section.with(rule: false),
  item: entry,
  rows-width: 4.4cm,
  card: (stroke: 0.7pt + accent),
)
