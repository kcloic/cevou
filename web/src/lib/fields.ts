import { splitDate } from './dates'
type Kind = 'text' | 'long' | 'email' | 'tel' | 'url' | 'date' | 'keywords' | 'plain' | 'level' | 'language'
export type Field = { key: string; label: string; kind: Kind; example?: string; capital?: boolean }
export type Section = {
  key: string
  label: string
  path: string[]
  fields: Field[]
  list?: boolean
  dates?: boolean
  bullets?: string
}

const text = (key: string, label: string, example: string): Field => ({ key, label, kind: 'text', example })
const title = (key: string, label: string, example: string): Field => ({ ...text(key, label, example), capital: true })

export const LEVELS = [
  'Langue maternelle',
  'Bilingue',
  'Courant (C2)',
  'Courant (C1)',
  'Intermédiaire (B2)',
  'Intermédiaire (B1)',
  'Notions (A2)',
  'Débutant (A1)',
]

export const SECTIONS: Section[] = [
  {
    key: 'basics',
    label: 'Identité',
    path: ['basics'],
    fields: [
      text('label', 'Titre', 'Étudiante en BTS SIO, option SLAM'),
      { key: 'email', label: 'E-mail', kind: 'email', example: 'camille.martin@exemple.fr' },
      { key: 'phone', label: 'Téléphone', kind: 'tel', example: '06 12 34 56 78' },
      text('location.city', 'Ville', 'Lyon (69)'),
    ],
  },
  {
    key: 'profiles',
    label: 'Liens',
    path: ['basics', 'profiles'],
    list: true,
    fields: [
      { key: 'network', label: 'Nom du lien', kind: 'plain', example: 'LinkedIn' },
      { key: 'url', label: 'Adresse', kind: 'url', example: 'https://www.linkedin.com/in/camille-martin' },
    ],
  },
  { key: 'summary', label: 'Résumé', path: [], fields: [{ key: 'summary', label: 'Résumé', kind: 'long', example: 'votre formation, ce que vous aimez faire et le poste que vous cherchez, en deux ou trois phrases' }] },
  {
    key: 'work',
    label: 'Expériences',
    path: ['work'],
    list: true,
    dates: true,
    bullets: 'Accueil et conseil de 50 clients par jour',
    fields: [title('position', 'Poste', 'Stagiaire développeur web'), text('name', 'Entreprise', 'Entreprise Exemple'), text('location', 'Lieu', 'Lyon')],
  },
  {
    key: 'education',
    label: 'Formations',
    path: ['education'],
    list: true,
    dates: true,
    fields: [title('studyType', 'Diplôme', 'BTS SIO'), title('area', 'Domaine', 'Informatique'), text('institution', 'Établissement', 'Lycée Ampère, Lyon')],
  },
  {
    key: 'projects',
    label: 'Projets',
    path: ['projects'],
    list: true,
    dates: true,
    bullets: 'Création du site avec React, utilisé par 200 étudiants',
    fields: [
      title('name', 'Nom', 'Application de gestion de stock'),
      { key: 'description', label: 'Description', kind: 'long', example: 'projet en équipe de 4, en Java et SQL', capital: true },
    ],
  },
  {
    key: 'skills',
    label: 'Compétences',
    path: ['skills'],
    list: true,
    fields: [
      text('name', 'Catégorie', 'Langages'),
      { key: 'keywords', label: 'Compétences (séparées par des virgules)', kind: 'keywords', example: 'Java, Python, SQL' },
    ],
  },
  {
    key: 'languages',
    label: 'Langues',
    path: ['languages'],
    list: true,
    fields: [
      { key: 'language', label: 'Langue', kind: 'language', example: 'Anglais' },
      { key: 'fluency', label: 'Niveau', kind: 'level' },
    ],
  },
  {
    key: 'certificates',
    label: 'Certifications',
    path: ['certificates'],
    list: true,
    fields: [text('name', 'Nom', 'TOEIC, 850 points'), text('issuer', 'Organisme', 'ETS Global'), { key: 'date', label: 'Date', kind: 'date' }],
  },
  {
    key: 'volunteer',
    label: 'Bénévolat',
    path: ['volunteer'],
    list: true,
    dates: true,
    bullets: 'Encadrement de 12 enfants chaque samedi',
    fields: [title('position', 'Rôle', 'Animatrice'), text('organization', 'Organisation', 'Club de football de Lyon')],
  },
  {
    key: 'awards',
    label: 'Prix',
    path: ['awards'],
    list: true,
    fields: [
      text('title', 'Prix', '1er prix du hackathon étudiant'),
      text('awarder', 'Décerné par', 'Université de Lyon'),
      { key: 'date', label: 'Date', kind: 'date' },
      { key: 'summary', label: 'Détail', kind: 'long', example: 'application réalisée en 48 heures, en équipe de 3' },
    ],
  },
  {
    key: 'publications',
    label: 'Publications',
    path: ['publications'],
    list: true,
    fields: [
      text('name', 'Titre', 'Comparer deux bases de données'),
      text('publisher', 'Éditeur', 'Blog de l’école'),
      { key: 'releaseDate', label: 'Date', kind: 'date' },
    ],
  },
  {
    key: 'interests',
    label: "Centres d'intérêt",
    path: ['interests'],
    list: true,
    fields: [
      text('name', 'Thème', 'Sport'),
      { key: 'keywords', label: 'Détails (séparés par des virgules)', kind: 'keywords', example: 'football, course à pied' },
    ],
  },
]

export function fieldProblem(kind: Kind, value: string): string {
  const text = value.trim()
  if (!text) return ''
  if (kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))
    return 'Adresse e-mail incomplète : elle ressemble à camille.martin@exemple.fr.'
  if (kind === 'url' && !/^https?:\/\/[^\s/]+\.\S+$/.test(text))
    return 'Adresse incomplète : elle commence par https://, par exemple https://github.com/camille.'
  return ''
}

export function checksSpelling(kind: Kind | 'bullets'): boolean {
  return kind === 'text' || kind === 'long' || kind === 'bullets'
}

export function capitalized(text: string): string {
  const [word] = text.trimStart().split(/\s/)
  const written = /[\p{Lu}\d]|\.\S/u.test(word)
  return written ? text : text.replace(/\S/, (letter) => letter.toUpperCase())
}

export function splitKeywords(value: string): string[] {
  return value
    .split(',')
    .map((k) => k.trim())
    .filter((k) => k !== '')
}

function shortDate(value: string | undefined): string {
  const { month, year } = splitDate(value)
  return month ? `${month}/${year}` : year
}

export function entrySummary(section: Section, item: Record<string, any>): string {
  const title = String(item[section.fields[0].key] ?? '').trim() || 'Entrée sans titre'
  const dateField = section.fields.find((f) => f.kind === 'date')
  const dates = section.dates
    ? item.startDate
      ? `${shortDate(item.startDate)} – ${item.endDate ? shortDate(item.endDate) : "aujourd'hui"}`
      : ''
    : shortDate(dateField && item[dateField.key])
  return dates ? `${title}, ${dates}` : title
}
