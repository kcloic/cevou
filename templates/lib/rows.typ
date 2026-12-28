#import "data.typ": spread

#let rows(items, width: none) = {
  let labelled = items.any(((label, _)) => label != "")
  for (label, value) in items {
    let parts = (if label != "" { text(weight: "bold", label) }, if value != "" { value }).filter(p => p != none)
    if width == none {
      block(above: 0.8em * spread, below: 0em, parts.join(linebreak()))
    } else if width == auto {
      block(above: 0.8em * spread, below: 0em, parts.join([ : ]))
    } else if labelled {
      block(above: 0.74em * spread, below: 0em, grid(columns: (width, 1fr), column-gutter: 6pt, text(weight: "bold", label), value))
    } else {
      block(above: 0.74em * spread, below: 0em, value)
    }
  }
}
