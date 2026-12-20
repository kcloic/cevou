#import "rows.typ": rows

#let skills(groups, width: none) = rows(groups.map(g => (g.category, g.items.join(", "))), width: width)
