#import "data.typ": settings, accent, spread

#let section(title, centered: false) = block(
  above: 2em * spread,
  below: 0.6em * spread,
  sticky: true,
  width: 100%,
)[
  #set text(size: settings.size * 0.9pt, weight: "bold", fill: accent, tracking: 0.06em)
  #set align(if centered { center } else { left })
  #heading(level: 2, text(weight: "bold", upper(title)))
  #v(-0.55em)
  #line(length: if centered { 2cm } else { 100% }, stroke: 0.5pt + accent.lighten(65%))
]
