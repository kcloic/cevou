#import "rich.typ": rich
#import "data.typ": spread

#let muted = luma(90)
#let entry-dates(e, font: none) = text(fill: muted, number-width: "tabular", ..if font != none { (font: font) }, e.dates)
#let entry-place(e) = text(fill: muted, rich(e.place))
#let bullets(e) = if e.bullets.len() > 0 {
  v(-0.2em)
  list(..e.bullets.map(rich))
}

#let entry(e, dates-right: true, dates-left: false, narrow: false, centered: false, dates-font: none) = block(
  above: 0.7em * spread,
  below: 0.4em * spread,
  breakable: false,
)[
  #if centered {
    text(weight: "bold", rich(e.title))
    linebreak()
    if e.place != "" [#entry-place(e)#text(fill: muted)[, ]]
    entry-dates(e, font: dates-font)
    if e.bullets.len() > 0 {
      block(above: 0.5em, e.bullets.map(rich).join(linebreak()))
    }
  } else if dates-left {
    grid(
      columns: (3.1cm, 1fr),
      column-gutter: 0.35cm,
      entry-dates(e, font: dates-font),
      [#text(weight: "bold", rich(e.title)) \ #entry-place(e) #bullets(e)],
    )
  } else if dates-right {
    grid(
      columns: (1fr, auto),
      column-gutter: 10pt,
      align: (left + bottom, right + bottom),
      text(weight: "bold", rich(e.title)), entry-dates(e, font: dates-font),
    )
    v(-0.5em)
    entry-place(e)
    bullets(e)
  } else {
    text(weight: "bold", rich(e.title))
    block(above: 0.45em, if narrow [#entry-place(e) \ #entry-dates(e, font: dates-font)] else {
      grid(columns: (1fr, auto), column-gutter: 1em, entry-place(e), entry-dates(e, font: dates-font))
    })
    bullets(e)
  }
]
