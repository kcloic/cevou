#import "data.typ": cv, settings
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

#let sections(keys, heading: section, item: entry, rows-width: none, skill-list: skills) = for key in keys {
  let title = settings.titles.at(key, default: default-titles.at(key))
  if key in entries and entries.at(key).len() > 0 {
    heading(title)
    for e in entries.at(key) { item(e) }
  } else if key == "skills" and cv.skills.len() > 0 {
    heading(title)
    skill-list(cv.skills, width: rows-width)
  } else if key == "interests" and cv.interests.len() > 0 {
    heading(title)
    skills(cv.interests, width: rows-width)
  } else if key == "languages" and cv.languages.len() > 0 {
    heading(title)
    languages(cv.languages, width: rows-width)
  }
}
