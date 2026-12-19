#let cv = json("/cv.json")

#let rich(s) = {
  let pos = 0
  let parts = ()
  for m in s.matches(regex("\[([^\]]+)\]\(([^)\s]+)\)")) {
    parts.push(s.slice(pos, m.start))
    parts.push(link(m.captures.at(1), m.captures.at(0)))
    pos = m.end
  }
  parts.push(s.slice(pos))
  parts.join()
}

#let id = cv.identity
#let full-name = id.first_name + " " + id.last_name

#let contacts(order) = order.map(c => {
  if c == "city" { id.city }
  else if c == "phone" { id.phone }
  else if c == "email" and id.email != "" { link("mailto:" + id.email, id.email) }
  else if c == "links" { id.links.map(l => link(l.url, l.label)) }
}).flatten().filter(x => x != none and x != "")
