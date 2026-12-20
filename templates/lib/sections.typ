#import "data.typ": cv, settings, spread
#import "section.typ": section
#import "entry.typ": entry
#import "skills.typ": skills
#import "languages.typ": languages

#let default-titles = (
  education: "Formation",
  projects: "Projets",
  experience: "Expérience professionnelle",
  skills: "Compétences",
  languages: "Langues",
  certificates: "Certifications",
  volunteer: "Bénévolat",
  awards: "Prix et distinctions",
  publications: "Publications",
  interests: "Centres d'intérêt",
)

#let entries = (
  education: cv.education,
  projects: cv.projects,
  experience: cv.experience,
  certificates: cv.certificates,
  volunteer: cv.volunteer,
  awards: cv.awards,
  publications: cv.publications,
)

#let sections(keys, heading: section, item: entry, rows-width: none, skill-list: skills, card: none) = for key in keys {
  let title = settings.titles.at(key, default: default-titles.at(key))
  let body = if key in entries and entries.at(key).len() > 0 {
    entries.at(key).map(item).join()
  } else if key == "skills" and cv.skills.len() > 0 {
    skill-list(cv.skills, width: rows-width)
  } else if key == "interests" and cv.interests.len() > 0 {
    skills(cv.interests, width: rows-width)
  } else if key == "languages" and cv.languages.len() > 0 {
    languages(cv.languages, width: rows-width)
  }
  if body != none {
    if card == none {
      heading(title)
      body
    } else {
      block(width: 100%, above: 1.3em * spread, below: 0em, inset: (x: 0.9em, top: 0.7em, bottom: 0.9em), ..card)[
        #heading(title)
        #body
      ]
    }
  }
}
