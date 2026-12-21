export type View = 'home' | 'help' | 'info' | 'versions' | 'version'
export type Tab = 'offer' | 'content' | 'settings'
export type Screen = { view: View; section?: string; version?: string; tab?: Tab }

const PROFILE: Record<string, string> = {
  identite: 'basics',
  liens: 'profiles',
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
const TABS: Record<string, Tab> = { offre: 'offer', contenu: 'content', 'mise-en-page': 'settings' }

export function screenOf(hash: string): Screen | null {
  if (hash === '' || hash === '#/') return { view: 'home' }
  if (hash === '#/aide') return { view: 'help' }
  if (hash === '#/versions') return { view: 'versions' }
  if (hash.startsWith('#/versions/')) {
    const [, id, tab] = hash.match(/^#\/versions\/([^/]+)\/([^/]+)$/) ?? []
    try {
      if (id && Object.hasOwn(TABS, tab)) return { view: 'version', version: decodeURIComponent(id), tab: TABS[tab] }
    } catch {}
    return { view: 'versions' }
  }
  const [, name] = hash.match(/^#\/informations\/(.+)$/) ?? []
  return Object.hasOwn(PROFILE, name ?? '') ? { view: 'info', section: PROFILE[name] } : null
}

export function hashOf(screen: Screen): string {
  if (screen.view === 'help') return '#/aide'
  if (screen.view === 'versions') return '#/versions'
  if (screen.view === 'version') {
    const tab = Object.keys(TABS).find((t) => TABS[t] === screen.tab)
    return `#/versions/${encodeURIComponent(screen.version!)}/${tab}`
  }
  const name = Object.keys(PROFILE).find((n) => PROFILE[n] === screen.section)
  return screen.view === 'info' && name ? `#/informations/${name}` : '#/'
}
