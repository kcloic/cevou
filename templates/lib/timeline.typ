#import "rich.typ": rich

#let timeline-entry(e, accent: black, muted: luma(115), dates-width: 2.6cm) = block(above: 0em, below: 0em, breakable: false, grid(
  columns: (dates-width, 1fr),
  column-gutter: 0pt,
  inset: (x, _) => if x == 0 { (right: 0.45cm, bottom: 0.9em) } else { (left: 0.45cm, bottom: 0.9em) },
  stroke: (x, _) => if x == 1 { (left: 0.8pt + accent.lighten(40%)) },
  align(right, text(size: 0.92em, fill: muted, e.dates)),
  {
    place(left + top, dx: -0.45cm - 3pt, dy: 0.2em, circle(radius: 3pt, fill: accent))
    text(weight: "bold", rich(e.title))
    linebreak()
    text(style: "italic", fill: muted, rich(e.place))
    if e.bullets.len() > 0 {
      v(-0.3em)
      list(..e.bullets.map(rich))
    }
  },
))
