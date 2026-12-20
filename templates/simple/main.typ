#import "/lib/data.typ": spread, tight, cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": contact-line
#import "/lib/sections.typ": sections

#show: page-setup
#set par(justify: false, leading: 0.6em * tight, spacing: 0.85em * spread)
#set list(marker: [•], indent: 0.4em, body-indent: 0.5em, spacing: 0.4em * tight)

#align(center)[
  #heading(level: 1, text(size: 3em, weight: "bold", tracking: 0.5pt, full-name))
  #v(-0.3em)
  #text(size: 1.2em, id.title)
  #v(-0.1em)
  #contact-line(("city", "phone", "email", "links"), [#h(0.4em) · #h(0.4em)])
]

#v(0.3em)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section,
  item: entry.with(dates-left: true),
  rows-width: 5.2cm,
)
