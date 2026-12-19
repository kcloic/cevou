#import "/common.typ": *

#set document(title: "CV - " + full-name, author: full-name)
#set page(paper: "a4", margin: (x: 1.4cm, y: 1.05cm))
#set text(font: "Lato", size: 9.5pt, lang: "fr")
#set par(justify: false, leading: 0.68em, spacing: 0.96em)
#show link: set text(fill: rgb("#1a4fa0"))
#set list(marker: [•], indent: 0.4em, body-indent: 0.5em, spacing: 0.45em)

#let accent = rgb("#1a1a1a")

#show heading.where(level: 1): it => block(above: 0.85em, below: 0.15em, breakable: false)[
  #set text(size: 11.5pt, weight: "bold", fill: accent)
  #upper(it.body)
  #v(-0.45em)
  #line(length: 100%, stroke: 0.8pt + accent)
]

#let entry(e) = block(above: 0.74em, below: 0.4em, breakable: false)[
  #grid(
    columns: (1fr, auto),
    column-gutter: 10pt,
    align: (left + bottom, right + bottom),
    text(weight: "bold", rich(e.title)), text(size: 9pt, style: "italic", e.dates),
  )
  #v(-0.5em)
  #text(style: "italic", rich(e.place))
  #v(-0.2em)
  #if e.bullets.len() > 0 { list(..e.bullets.map(rich)) }
]

#let row(cat, val) = block(above: 0.74em, below: 0em, grid(
  columns: (5.2cm, 1fr),
  column-gutter: 6pt,
  text(weight: "bold", cat), val,
))

#align(center)[
  #text(size: 20pt, weight: "bold", tracking: 0.5pt, full-name)
  #v(-0.3em)
  #text(size: 11.5pt, id.title)
  #v(-0.1em)
  #contacts(("city", "phone", "email", "links")).join[#h(0.4em) · #h(0.4em)]
]

#v(0.3em)

#rich(cv.summary)

#if cv.education.len() > 0 [
  = Formation
  #for e in cv.education { entry(e) }
]

#if cv.projects.len() > 0 [
  = Projets
  #for e in cv.projects { entry(e) }
]

#if cv.experience.len() > 0 [
  = Expérience professionnelle
  #for e in cv.experience { entry(e) }
]

#if cv.skills.len() > 0 [
  = Compétences techniques
  #for c in cv.skills { row(c.category, c.items.join(", ")) }
]

#if cv.languages.len() > 0 [
  = Langues
  #for l in cv.languages { row(l.language, l.level) }
]
