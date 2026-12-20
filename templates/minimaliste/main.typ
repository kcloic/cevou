#import "/lib/data.typ": spread, tight, cv, settings, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": contact-line
#import "/lib/sections.typ": sections

#show: page-setup
#show link: set text(fill: luma(20))
#set text(fill: luma(20))
#set par(justify: false, leading: 0.6em * tight, spacing: 0.85em * spread)
#set list(marker: [–], indent: 0em, body-indent: 0.5em, spacing: 0.4em * tight)

#heading(level: 1, text(size: 3em, weight: "regular", full-name))
#v(-0.6em)
#text(size: 1.15em, fill: luma(90), id.title)
#v(-0.2em)
#text(fill: luma(90), contact-line(("city", "phone", "email", "links"), h(1.2em)))

#v(0.6em)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section.with(rule: false),
  item: entry,
  rows-width: 4.8cm,
)
