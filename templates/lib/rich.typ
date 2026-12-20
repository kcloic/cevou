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
