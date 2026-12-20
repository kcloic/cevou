#import "/lib/data.typ": cv, settings, accent, id, full-name, page-setup, contacts
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": photo
#import "/lib/sections.typ": sections

#let side = ("skills", "languages", "interests")
#let side-width = 6.2cm
#let pad = settings.margins.x * 1cm

#show: page-setup
#set page(
  margin: (left: 0cm, right: pad, y: settings.margins.y * 1cm),
  background: place(left + top, rect(width: side-width, height: 100%, fill: accent)),
)
#set par(justify: false, leading: 0.68em, spacing: 0.9em)
#set list(marker: text(fill: accent)[•], indent: 0.1em, body-indent: 0.45em, spacing: 0.45em)

#let has-photo = id.at("photo", default: none) != none

#let sidebar = {
  set text(fill: white, size: 0.95em)
  show link: set text(fill: white)
  if has-photo {
    align(center, photo(3.2cm))
    v(0.4em)
  }
  section("Contact", accent: white, size: 1.1em, above: 0.4em)
  contacts(("phone", "email", "city", "links")).join(linebreak())
  sections(settings.sections.filter(k => k in side), heading: section.with(accent: white, size: 1.1em, above: 1.4em))
}

#let main-column = {
  heading(level: 1, text(size: 2.3em, weight: "bold", full-name))
  v(-0.8em)
  text(size: 1.2em, fill: accent, id.title)
  v(-0.2em)
  rich(cv.summary)
  sections(
    settings.sections.filter(k => k not in side),
    heading: section.with(accent: accent, rule: true, caps: true, size: 1.1em, above: 1.1em, below: 0.3em),
    item: entry.with(above: 0.75em),
  )
}

#let left-to-right(body) = {
  set text(dir: ltr)
  body
}

#{
  set text(dir: rtl)
  grid(
    columns: (1fr, side-width),
    inset: (x, _) => if x == 1 { (x: 0.6cm) } else { (left: 0.7cm) },
    left-to-right(main-column),
    left-to-right(sidebar),
  )
}
