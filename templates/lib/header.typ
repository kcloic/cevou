#import "data.typ": id, full-name, contacts

#let photo(size) = if id.at("photo", default: none) != none {
  box(clip: true, radius: 50%, image(id.photo, width: size, height: size, fit: "cover", alt: "Photo de " + full-name))
}

#let contact-line(order, separator) = contacts(order).join(separator)
