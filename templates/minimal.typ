#import "/common.typ": *

#set document(title: "CV - " + full-name, author: full-name)

#let navy = rgb("#2B3A55")
#let grey = luma(115)
#let rule = 0.6pt + luma(200)

#set page(paper: "a4", margin: (x: 1.4cm, y: 1.2cm))
#set text(font: "Lato", size: 10pt, lang: "fr", fill: luma(30))
#set par(justify: false, leading: 0.72em, spacing: 1em)
#show link: set text(fill: navy)
#set list(marker: text(fill: navy)[•], indent: 0.2em, body-indent: 0.5em, spacing: 0.6em)

#show heading.where(level: 1): it => block(above: 2.1em, below: 0.9em)[
  #set text(size: 11pt, weight: "bold", fill: navy)
  #it.body
]

#let entry(e, narrow: false) = block(above: 1.3em, below: 0.5em, breakable: false)[
  #text(weight: "bold", rich(e.title))
  #block(above: 0.45em)[
    #set text(fill: grey)
    #if narrow [#rich(e.place) \ #e.dates] else { grid(columns: (1fr, auto), column-gutter: 1em, rich(e.place), e.dates) }
  ]
  #if e.bullets.len() > 0 {
    v(-0.3em)
    list(..e.bullets.map(rich))
  }
]

#let photo = cv.identity.at("photo", default: none) != none

#grid(
  columns: if photo { (2.7cm, 1fr) } else { (1fr,) },
  column-gutter: 0.7cm,
  align: horizon,
  ..if photo {
    (box(clip: true, radius: 50%, image(cv.identity.photo, width: 2.7cm, height: 2.7cm, fit: "cover")),)
  },
  [
    #text(size: 24pt)[#id.first_name #text(weight: "bold", fill: navy, id.last_name)]
    #v(-0.9em)
    #text(size: 11pt, fill: navy, id.title)
    #v(-0.2em)
    #rich(cv.summary)
    #v(0.1em)
    #text(fill: grey, contacts(("phone", "email", "city", "links")).join(h(0.8em)))
  ],
)

#v(0.4em)
#line(length: 100%, stroke: rule)

#let left-col = [
  #if cv.education.len() > 0 [
    = Formation
    #for e in cv.education { entry(e, narrow: true) }
  ]
  #if cv.skills.len() > 0 [
    = Compétences
    #for c in cv.skills {
      block(below: 0.9em)[#text(weight: "bold", c.category) \ #c.items.join(", ")]
    }
  ]
  #if cv.languages.len() > 0 [
    = Langues
    #for l in cv.languages [#text(weight: "bold", l.language) : #l.level \ ]
  ]
]

#let right-col = [
  #if cv.projects.len() > 0 [
    = Projets
    #for e in cv.projects { entry(e) }
  ]
  #if cv.experience.len() > 0 [
    = Expérience professionnelle
    #for e in cv.experience { entry(e) }
  ]
]

#grid(
  columns: (5.6cm, 1fr),
  inset: (x, _) => if x == 0 { (right: 0.75cm) } else { (left: 0.75cm) },
  grid.vline(x: 1, stroke: rule),
  left-col, right-col,
)
