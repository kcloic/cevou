#import "/lib/data.typ": cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": photo, contact-line
#import "/lib/sections.typ": sections

#show: page-setup
#set page(margin: (x: settings.margins.x * 1cm, top: 0cm, bottom: settings.margins.y * 1cm))
#set par(justify: false, leading: 0.68em, spacing: 0.9em)
#set list(marker: text(fill: accent)[•], indent: 0.3em, body-indent: 0.5em, spacing: 0.45em)

#let has-photo = id.at("photo", default: none) != none

#block(
  width: 100%,
  fill: accent,
  inset: (y: 0.8cm),
  outset: (x: settings.margins.x * 1cm),
  below: 1em,
  {
    set text(fill: white)
    show link: set text(fill: white)
    grid(
      columns: if has-photo { (2.5cm, 1fr) } else { (1fr,) },
      column-gutter: 0.7cm,
      align: horizon,
      ..if has-photo { (photo(2.5cm),) },
      [
        #heading(level: 1, text(size: 2.4em, weight: "bold", full-name))
        #v(-0.8em)
        #text(size: 1.25em, id.title)
        #v(-0.3em)
        #contact-line(("city", "phone", "email", "links"), [#h(0.4em) | #h(0.4em)])
      ],
    )
  },
)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section.with(accent: accent, caps: true, tracking: 0.5pt, size: 1.1em, above: 1.1em, below: 0.35em),
  item: entry.with(above: 0.7em),
  rows-width: 4.6cm,
)
