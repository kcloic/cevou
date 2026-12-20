#import "/lib/data.typ": spread, tight, cv, settings, accent, on-accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": contact-line
#import "/lib/sections.typ": sections

#let side = ("skills", "languages", "interests")
#let initial(name) = upper(name.clusters().at(0, default: ""))

#show: page-setup
#set text(fill: luma(30))
#set par(justify: false, leading: 0.6em * tight, spacing: 0.8em * spread)
#set list(marker: text(fill: accent)[•], indent: 0.2em, body-indent: 0.5em, spacing: 0.35em * tight)

#grid(
  columns: (2.4cm, 1fr),
  column-gutter: 0.6cm,
  align: horizon,
  pdf.artifact(circle(width: 2.4cm, fill: accent, align(center + horizon, text(
    size: 2.4em,
    weight: "bold",
    fill: on-accent,
    initial(id.first_name) + initial(id.last_name),
  )))),
  [
    #set par(spacing: 0.8em)
    #heading(level: 1, text(size: 3em, weight: "bold", full-name))
    #v(-0.8em)
    #text(size: 1.2em, fill: accent, id.title)
    #v(-0.2em)
    #text(fill: luma(90), contact-line(("city", "phone", "email", "links"), h(1em)))
  ],
)

#rich(cv.summary)

#v(1em * spread)

#grid(
  columns: (5cm, 1fr),
  column-gutter: 0.7cm,
  sections(settings.sections.filter(k => k in side), heading: section, item: entry.with(dates-right: false, narrow: true)),
  sections(settings.sections.filter(k => k not in side), heading: section, item: entry),
)
