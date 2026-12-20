export type Kind = 'text' | 'long' | 'email' | 'tel' | 'url' | 'date' | 'keywords' | 'plain' | 'level' | 'language'
export type Field = { key: string; label: string; kind: Kind }
export type Section = {
  key: string
  label: string
  path: string[]
  fields: Field[]
  list?: boolean
  dates?: boolean
  bullets?: boolean
}

const text = (key: string, label: string): Field => ({ key, label, kind: 'text' })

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
      text('label', 'Titre'),
      { key: 'email', label: 'E-mail', kind: 'email' },
      { key: 'phone', label: 'Téléphone', kind: 'tel' },
      text('location.city', 'Ville'),
    ],
  },
  {
    key: 'profiles',
    label: 'Liens',
    path: ['basics', 'profiles'],
    list: true,
    fields: [
      { key: 'network', label: 'Nom du lien', kind: 'plain' },
      { key: 'url', label: 'Adresse', kind: 'url' },
    ],
  },
  { key: 'summary', label: 'Résumé', path: [], fields: [{ key: 'summary', label: 'Résumé', kind: 'long' }] },
  {
    key: 'work',
    label: 'Expériences',
    path: ['work'],
    list: true,
    dates: true,
    bullets: true,
    fields: [text('position', 'Poste'), text('name', 'Entreprise'), text('location', 'Lieu')],
  },
  {
    key: 'education',
    label: 'Formations',
    path: ['education'],
    list: true,
    dates: true,
    fields: [text('studyType', 'Diplôme'), text('area', 'Domaine'), text('institution', 'Établissement')],
  },
  {
    key: 'projects',
    label: 'Projets',
    path: ['projects'],
    list: true,
    dates: true,
    bullets: true,
    fields: [text('name', 'Nom'), { key: 'description', label: 'Description', kind: 'long' }],
  },
  {
    key: 'skills',
    label: 'Compétences',
    path: ['skills'],
    list: true,
    fields: [text('name', 'Catégorie'), { key: 'keywords', label: 'Compétences (séparées par des virgules)', kind: 'keywords' }],
  },
  {
    key: 'languages',
    label: 'Langues',
    path: ['languages'],
    list: true,
    fields: [
      { key: 'language', label: 'Langue', kind: 'language' },
      { key: 'fluency', label: 'Niveau', kind: 'level' },
    ],
  },
  {
    key: 'certificates',
    label: 'Certifications',
    path: ['certificates'],
    list: true,
    fields: [text('name', 'Nom'), text('issuer', 'Organisme'), { key: 'date', label: 'Date', kind: 'date' }],
  },
  {
    key: 'volunteer',
    label: 'Bénévolat',
    path: ['volunteer'],
    list: true,
    dates: true,
    bullets: true,
    fields: [text('position', 'Rôle'), text('organization', 'Organisation')],
  },
  {
    key: 'awards',
    label: 'Prix',
    path: ['awards'],
    list: true,
    fields: [
      text('title', 'Prix'),
      text('awarder', 'Décerné par'),
      { key: 'date', label: 'Date', kind: 'date' },
      { key: 'summary', label: 'Détail', kind: 'long' },
    ],
  },
  {
    key: 'publications',
    label: 'Publications',
    path: ['publications'],
    list: true,
    fields: [text('name', 'Titre'), text('publisher', 'Éditeur'), { key: 'releaseDate', label: 'Date', kind: 'date' }],
  },
  {
    key: 'interests',
    label: "Centres d'intérêt",
    path: ['interests'],
    list: true,
    fields: [text('name', 'Thème'), { key: 'keywords', label: 'Détails (séparés par des virgules)', kind: 'keywords' }],
  },
]

export function checksSpelling(kind: Kind | 'bullets'): boolean {
  return kind === 'text' || kind === 'long' || kind === 'bullets'
}

export function splitKeywords(value: string): string[] {
  return value
    .split(',')
    .map((k) => k.trim())
    .filter((k) => k !== '')
}
