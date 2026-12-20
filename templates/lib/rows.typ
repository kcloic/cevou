#let rows(items, width: none) = for (label, value) in items {
  if width == none {
    block(above: 0.8em, below: 0em)[#text(weight: "bold", label) \ #value]
  } else {
    block(above: 0.74em, below: 0em, grid(columns: (width, 1fr), column-gutter: 6pt, text(weight: "bold", label), value))
  }
}
