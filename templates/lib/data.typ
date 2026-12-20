#let cv = json("/cv.json")
#let settings = cv.settings
#let accent = rgb(settings.accent)
#let on-accent = if oklab(accent).components().first() > 65% { black } else { white }
#let id = cv.identity
#let full-name = id.first_name + " " + id.last_name
#let spread = cv.spacing
#let tight = calc.min(cv.spacing, 1)

#let page-setup(body) = {
  set document(title: "CV - " + full-name, author: full-name)
  set page(paper: "a4", margin: (x: settings.margins.x * 1cm, y: settings.margins.y * 1cm))
  set text(font: settings.font, size: settings.size * 1pt, lang: "fr")
  show link: set text(fill: accent)
  show heading: set text(weight: "regular")
  show heading.where(level: 1): set text(size: 1em / 1.4)
  show heading.where(level: 2): set text(size: 1em / 1.2)
  show heading: it => it.body
  body
}

#let contacts(order) = order.map(c => {
  if c == "city" { id.city }
  else if c == "phone" { id.phone }
  else if c == "email" and id.email != "" { link("mailto:" + id.email, id.email) }
  else if c == "links" { id.links.map(l => link(l.url, l.label)) }
}).flatten().filter(x => x != none and x != "")
