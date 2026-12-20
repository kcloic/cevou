#import "rows.typ": rows

#let languages(list, width: none) = rows(list.map(l => (l.language, l.level)), width: width)
