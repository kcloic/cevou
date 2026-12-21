export type View = 'home' | 'help' | 'edit' | 'versions'
export type Screen = { view: View; section?: string }

const PROFILE: Record<string, string> = {
  identite: 'basics',
  liens: 'profiles',
  resume: 'summary',
  experiences: 'work',
  formations: 'education',
  projets: 'projects',
  competences: 'skills',
  langues: 'languages',
  certifications: 'certificates',
  benevolat: 'volunteer',
  prix: 'awards',
  publications: 'publications',
  interets: 'interests',
}
const STEPS: Record<string, string> = { '#/offre': 'offer', '#/mise-en-page': 'settings' }

export function screenOf(hash: string): Screen | null {
  if (hash === '' || hash === '#/') return { view: 'home' }
  if (hash === '#/aide') return { view: 'help' }
  if (hash === '#/versions') return { view: 'versions' }
  if (Object.hasOwn(STEPS, hash)) return { view: 'edit', section: STEPS[hash] }
  const [, name] = hash.match(/^#\/informations\/(.+)$/) ?? []
  return Object.hasOwn(PROFILE, name ?? '') ? { view: 'edit', section: PROFILE[name] } : null
}

export function hashOf(view: View, section: string): string {
  if (view === 'home') return '#/'
  if (view === 'help') return '#/aide'
  if (view === 'versions') return '#/versions'
  const step = Object.keys(STEPS).find((hash) => STEPS[hash] === section)
  const name = Object.keys(PROFILE).find((n) => PROFILE[n] === section)
  return step ?? (name ? `#/informations/${name}` : '#/')
}
