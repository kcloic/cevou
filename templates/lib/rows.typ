#import "data.typ": spread

#let rows(items, width: none) = for (label, value) in items {
  if width == none {
    block(above: 0.8em * spread, below: 0em)[#text(weight: "bold", label) \ #value]
  } else if width == auto {
    block(above: 0.8em * spread, below: 0em)[#text(weight: "bold", label)#if value != "" [ : #value]]
  } else {
    block(above: 0.74em * spread, below: 0em, grid(columns: (width, 1fr), column-gutter: 6pt, text(weight: "bold", label), value))
  }
}
