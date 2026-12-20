#let section(title, accent: black, rule: false, caps: false, centered: false, tracking: 0pt, size: 11pt, above: 1em, below: 0.5em) = block(
  above: above,
  below: below,
  sticky: true,
  width: 100%,
)[
  #set text(size: size, weight: "bold", fill: accent, tracking: tracking)
  #set align(if centered { center } else { left })
  #heading(level: 2, text(weight: "bold", if caps { upper(title) } else { title }))
  #if rule {
    v(-0.45em)
    line(length: 100%, stroke: 0.8pt + accent)
  }
]
