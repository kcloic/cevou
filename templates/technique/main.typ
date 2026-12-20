#import "/lib/data.typ": spread, tight, cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": contact-line
#import "/lib/sections.typ": sections

#let mono = "JetBrains Mono"

#show: page-setup
#set text(fill: luma(25))
#set par(justify: false, leading: 0.6em * tight, spacing: 0.85em * spread)
#set list(marker: text(fill: accent)[›], indent: 0.2em, body-indent: 0.5em, spacing: 0.4em * tight)

#let skill-grid(groups, width: none) = block(above: 0.8em * spread, grid(
  columns: (1fr, 1fr),
  column-gutter: 0.8cm,
  row-gutter: 0.8em * spread,
  ..groups.map(g => [#text(weight: "bold", g.category) \ #text(font: mono, fill: accent, g.items.join(", "))]),
))

#heading(level: 1, text(size: 3em, weight: "bold", full-name))
#v(-0.7em)
#text(size: 1.2em, fill: accent, id.title)
#v(-0.2em)
#text(fill: luma(90), contact-line(("city", "phone", "email", "links"), h(1em)))

#v(0.3em)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section,
  item: entry.with(dates-font: mono),
  rows-width: 4.2cm,
  skill-list: skill-grid,
)
