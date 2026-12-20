#import "data.typ": settings, accent, on-accent, spread

#let section(title, centered: false, rule: true, band: false) = block(
  above: 2em * spread,
  below: 0.6em * spread,
  sticky: true,
  width: 100%,
  fill: if band { accent },
  inset: if band { (x: 0.5em, y: 0.45em) } else { 0pt },
)[
  #set text(size: settings.size * 0.9pt, weight: "bold", fill: if band { on-accent } else { accent }, tracking: 0.06em)
  #set align(if centered { center } else { left })
  #heading(level: 2, text(weight: "bold", upper(title)))
  #if rule and not band {
    v(-0.55em)
    line(length: if centered { 2cm } else { 100% }, stroke: 0.5pt + accent.lighten(65%))
  }
]
