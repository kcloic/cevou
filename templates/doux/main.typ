#import "/lib/data.typ": spread, tight, cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": photo, contact-line
#import "/lib/sections.typ": sections

#show: page-setup
#set text(fill: luma(30))
#set par(justify: false, leading: 0.6em * tight, spacing: 0.8em * spread)
#set list(marker: text(fill: accent)[•], indent: 0.2em, body-indent: 0.5em, spacing: 0.35em * tight)

#let has-photo = id.at("photo", default: none) != none

#grid(
  columns: if has-photo { (2.6cm, 1fr) } else { (1fr,) },
  column-gutter: 0.7cm,
  align: horizon,
  ..if has-photo { (photo(2.6cm),) },
  [
    #heading(level: 1, text(size: 3em, weight: "bold", fill: accent, full-name))
    #v(-0.8em)
    #text(size: 1.2em, id.title)
    #v(-0.2em)
    #text(fill: luma(80), contact-line(("city", "phone", "email", "links"), h(1em)))
  ],
)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section.with(rule: false),
  item: entry,
  rows-width: 4.4cm,
  card: (fill: accent.lighten(90%), radius: 8pt),
)
