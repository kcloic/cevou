#import "data.typ": accent, spread
#import "rows.typ": rows

#let skills(groups, width: none) = rows(groups.map(g => (g.category, g.items.join(", "))), width: width)

#let tags(groups, width: none) = for g in groups {
  let named = g.category != ""
  if named {
    block(above: 0.9em * spread, below: 0em, text(weight: "bold", g.category))
  }
  block(above: if named { 0.5em } else { 0.9em } * spread, below: 0em, {
    set par(leading: 0.4em)
    g.items.map(i => box(fill: accent.lighten(75%), radius: 0.7em, inset: (x: 0.5em, y: 0.3em), i)).join(h(0.3em))
  })
}
