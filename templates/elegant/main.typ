#import "/lib/data.typ": spread, tight, cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": contact-line
#import "/lib/sections.typ": sections

#show: page-setup
#set par(justify: false, leading: 0.7em * tight, spacing: 0.95em * spread)
#set align(center)

#align(center)[
  #heading(level: 1, text(size: 3em, tracking: 1.5pt, upper(full-name)))
  #v(-0.7em)
  #text(size: 1.1em, style: "italic", id.title)
  #v(-0.3em)
  #text(contact-line(("city", "phone", "email", "links"), [#h(0.5em) ◆ #h(0.5em)]))
]

#line(length: 100%, stroke: 0.5pt + accent)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section.with(centered: true),
  item: entry.with(centered: true),
  rows-width: auto,
)
