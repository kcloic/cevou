#import "/lib/data.typ": spread, tight, cv, settings, accent, id, full-name, page-setup, contacts
#import "/lib/rich.typ": rich
#import "/lib/section.typ": section
#import "/lib/entry.typ": entry
#import "/lib/header.typ": photo
#import "/lib/sections.typ": sections
#import "/lib/skills.typ": tags

#let side = ("skills", "languages", "interests")
#let side-width = 6.2cm
#let side-inset = 0.6cm
#let pad = settings.margins.x * 1cm

#show: page-setup
#set page(
  margin: (left: 0cm, right: pad, y: settings.margins.y * 1cm),
  background: place(left + top, rect(width: side-width, height: 100%, fill: accent.lighten(92%))),
)
#set par(justify: false, leading: 0.68em * tight, spacing: 0.9em * spread)
#set list(marker: text(fill: accent)[•], indent: 0.1em, body-indent: 0.45em, spacing: 0.45em * tight)

#let has-photo = id.at("photo", default: none) != none

#let one-line(contact) = context {
  let ratio = (side-width - 2 * side-inset) / measure(contact).width
  if ratio >= 1 {
    contact
  } else if ratio >= 0.7 {
    text(size: ratio * 1em, box(contact))
  } else {
    show regex("[^@./_\\s-]+[@./_-]*"): box
    contact
  }
}

#let sidebar = {
  set text(fill: luma(25))
  if has-photo {
    align(center, photo(3.2cm))
    v(0.4em)
  }
  section("Contact")
  contacts(("phone", "email", "city", "links")).map(one-line).join(linebreak())
  sections(settings.sections.filter(k => k in side), heading: section, skill-list: tags)
}

#let main-column = {
  heading(level: 1, text(size: 3em, weight: "bold", full-name))
  v(-0.8em)
  text(size: 1.2em, fill: accent, id.title)
  v(-0.2em)
  rich(cv.summary)
  sections(
    settings.sections.filter(k => k not in side),
    heading: section,
    item: entry,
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
    inset: (x, _) => if x == 1 { (x: side-inset) } else { (left: 0.7cm) },
    left-to-right(main-column),
    left-to-right(sidebar),
  )
}
