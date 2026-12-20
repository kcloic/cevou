#import "/lib/data.typ": cv, settings, accent, id, full-name, page-setup
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/timeline.typ": timeline-entry
#import "/lib/header.typ": contact-line
#import "/lib/sections.typ": sections

#show: page-setup
#set par(justify: false, leading: 0.66em, spacing: 0.9em)
#set list(marker: [–], indent: 0em, body-indent: 0.4em, spacing: 0.4em)

#heading(level: 1, text(size: 2.3em, weight: "bold", full-name))
#v(-0.8em)
#text(size: 1.2em, fill: accent, id.title)
#v(-0.3em)
#text(fill: luma(90), contact-line(("city", "phone", "email", "links"), [#h(0.4em) · #h(0.4em)]))
#v(-0.2em)
#line(length: 100%, stroke: 1.2pt + accent)

#rich(cv.summary)

#sections(
  settings.sections,
  heading: section.with(accent: accent, caps: true, tracking: 0.6pt, size: 1.1em, above: 1.1em, below: 0.7em),
  item: timeline-entry.with(accent: accent, dates-width: 3.1cm),
  rows-width: 4cm,
)
