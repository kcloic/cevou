#import "rich.typ": rich

#let entry(e, muted: luma(115), dates-right: true, narrow: false, above: 0.8em) = block(
  above: above,
  below: 0.4em,
  breakable: false,
)[
  #if dates-right {
    grid(
      columns: (1fr, auto),
      column-gutter: 10pt,
      align: (left + bottom, right + bottom),
      text(weight: "bold", rich(e.title)), text(size: 0.95em, style: "italic", fill: muted, e.dates),
    )
    v(-0.5em)
    text(style: "italic", fill: muted, rich(e.place))
  } else {
    text(weight: "bold", rich(e.title))
    block(above: 0.45em, text(fill: muted, if narrow [#rich(e.place) \ #e.dates] else {
      grid(columns: (1fr, auto), column-gutter: 1em, rich(e.place), e.dates)
    }))
  }
  #if e.bullets.len() > 0 {
    v(-0.2em)
    list(..e.bullets.map(rich))
  }
]
