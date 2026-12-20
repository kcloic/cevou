#import "/lib/data.typ": cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": contact-line
#import "/lib/sections.typ": sections

#show: page-setup
#set par(justify: true, leading: 0.7em, spacing: 0.95em)
#set list(marker: [·], indent: 0.4em, body-indent: 0.5em, spacing: 0.45em)

#align(center)[
  #heading(level: 1, text(size: 2.2em, tracking: 1.5pt, upper(full-name)))
  #v(-0.7em)
  #text(size: 1.1em, style: "italic", id.title)
  #v(-0.3em)
  #text(size: 0.95em, contact-line(("city", "phone", "email", "links"), [#h(0.5em) ◆ #h(0.5em)]))
]

#line(length: 100%, stroke: 0.5pt + accent)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section.with(accent: accent, caps: true, centered: true, tracking: 0.6pt, size: 1.05em, above: 1.2em, below: 0.5em),
  item: entry.with(muted: luma(60), above: 0.75em),
  rows-width: 4.4cm,
)
