import { render, screen, cleanup, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, any>

const previewed = vi.fn()
const coverageAsked = vi.fn()

function parse(json: string): Doc {
  return JSON.parse(json)
}

function versionOf(d: Doc, id: string): Doc {
  return (d['x-cv']?.versions ?? [{ id: 'default' }]).find((v: Doc) => v.id === id)
}

vi.mock('./lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => '{}',
    profile: (json: string) => ({
      versions: (parse(json)['x-cv']?.versions ?? [{ id: 'default' }]).map((v: Doc) => ({
        id: v.id,
        name: v.name ?? v.id,
        template: 'simple',
      })),
      templates: [{ id: 'simple', name: 'Simple' }],
      photo: null,
    }),
    preview: (json: string) => {
      previewed(json)
      return ['<svg/>']
    },
    exportPdf: () => new Uint8Array(),
    fileName: () => 'CV.pdf',
    withIds: (json: string) => json,
    nameParts: () => ['Camille', 'MARTIN'],
    languageNames: () => [],
    canonicalLanguage: () => undefined,
    normalize: (json: string) => json,
    baseChoices: () => [],
    contentOf: () => JSON.stringify({ own: false, shown: [] }),
    setVersionField: (json: string, version: string, key: string, value?: string) => {
      if (key === 'offer' && value && !/^https?:\/\//.test(value))
        throw "Lien de l'offre invalide : il doit commencer par http:// ou https://"
      const d = parse(json)
      const v = versionOf(d, version)
      if (value) v[key] = value
      else delete v[key]
      return JSON.stringify(d)
    },
    palette: () => [],
    defaultTitles: () => ({}),
    settingsOf: () =>
      JSON.stringify({
        values: { template: 'simple', sections: ['skills'], titles: {}, margins: { x: 1, y: 1 }, photo: true },
        origins: {},
        elsewhere: {},
        templatePhoto: false,
      }),
    suggestVersion: (json: string, from: string, name: string, offer: string, link: string) => {
      const id = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      if (!id) throw 'Donnez un nom à la version (au moins une lettre ou un chiffre).'
      if (link && !/^https?:\/\//.test(link)) throw "Lien de l'offre invalide : il doit commencer par http:// ou https://"
      const d = parse(json)
      const matched = !offer.includes('Boulanger')
      d['x-cv'].versions.push({
        id,
        name: name.trim(),
        base: from,
        ...(matched ? { projects: [{ id: 'biblio' }] } : {}),
        ...(link ? { offer: link } : {}),
      })
      const notice = matched
        ? null
        : "Aucun de vos projets ne correspond aux compétences de l'offre : ils sont repris tels quels. Le score ci-dessous montre ce qui manque."
      return JSON.stringify({ json: JSON.stringify(d), id, notice })
    },
    searchJobs: (query: string) => {
      const found = JOBS.filter(([, name]) => name.toLowerCase().includes(query.toLowerCase()))
      return JSON.stringify({
        found: found.slice(0, 2).map(([code, name]) => ({ code, name, title: '' })),
        total: found.length,
      })
    },
    jobsOf: (json: string, version: string) => {
      const d = parse(json)
      if (d.basics?.label === 'cassé') throw 'date invalide'
      const chain: Doc[] = []
      for (let v: Doc | undefined = versionOf(d, version); v; v = v.base ? versionOf(d, v.base) : undefined) chain.push(v)
      const i = chain.findIndex((v) => Array.isArray(v.jobs))
      const codes: string[] = i >= 0 ? chain[i].jobs : (d['x-cv']?.jobs ?? [])
      const origin = i === 0 ? 'own' : i > 0 ? `base:${chain[i].id}` : d['x-cv']?.jobs ? 'profile' : 'none'
      const jobs = codes.map((code) => ({ code, name: JOBS.find(([c]) => c === code)?.[1] ?? '' }))
      return JSON.stringify({ jobs, origin })
    },
    setJobs: (json: string, version: string, codes: string[] | null, everywhere: boolean) => {
      const d = parse(json)
      const v = versionOf(d, version)
      const unique = codes && [...new Set(codes)]
      if (unique && everywhere) {
        d['x-cv'].jobs = unique
        delete v.jobs
      } else if (unique) v.jobs = unique
      else delete v.jobs
      return JSON.stringify(d)
    },
    coverageOf: (json: string, version: string, offer: string) => {
      coverageAsked(json, version, offer)
      const inCv = ['Java', 'Docker', ...(version === 'acme' ? ['Autonomie'] : [])]
      const known = Object.entries(SKILLS).filter(([label]) => offer.includes(label))
      const as = ([label, group]: string[]) => ({ label, group })
      const present = known.filter(([l]) => inCv.includes(l)).map(as)
      const missing = known.filter(([l]) => !inCv.includes(l)).map(as)
      return JSON.stringify({
        percentage: known.length ? Math.floor((100 * present.length) / known.length) : null,
        present,
        missing,
        toCheck: offer.includes('Zorglub') ? ['Zorglub'] : [],
        jobMissing: offer ? ['Anglais technique'] : [],
      })
    },
  },
}))

const JOBS = [
  ['M1805', 'Développeur / Développeuse informatique'],
  ['M1855', 'Développeur / Développeuse web'],
  ['M1877', 'Développeur / Développeuse blockchain'],
  ['A1101', 'Conducteur / Conductrice d\'engins agricoles'],
]

const SKILLS: Record<string, string> = {
  Java: 'Skills',
  Docker: 'Skills',
  Kubernetes: 'Skills',
  Autonomie: 'SoftSkills',
}

const { default: App } = await import('./App.svelte')

const PROFILE = {
  basics: { name: 'Camille MARTIN' },
  'x-cv': {
    versions: [
      { id: 'default', offer: 'https://exemple.fr/offre/1', jobs: ['M1805'] },
      { id: 'acme', base: 'default' },
    ],
  },
}

function last(): Doc {
  return parse(previewed.mock.calls.at(-1)![0])
}

function versionIn(d: Doc, id: string): Doc {
  return d['x-cv'].versions.find((v: Doc) => v.id === id)
}

async function open(content: object = PROFILE) {
  const file = new File([JSON.stringify(content)], 'profile.json', { type: 'application/json' })
  await userEvent.upload(screen.getByLabelText('Ouvrir mon profil'), file)
  await userEvent.click(screen.getByRole('button', { name: 'Offre' }))
}

async function choose(version: string) {
  await userEvent.selectOptions(screen.getByLabelText('Version'), version)
}

async function retype(field: HTMLElement, text: string) {
  await userEvent.clear(field)
  if (text) await userEvent.type(field, text)
  await userEvent.tab()
}

beforeEach(async () => {
  previewed.mockClear()
  coverageAsked.mockClear()
  render(App)
  await open()
})

afterEach(() => cleanup())

describe('R2 lien de l\'offre', () => {
  it('l\'onglet vient après « Mise en page », le lien de la version est cliquable', async () => {
    const tabs = within(screen.getByRole('navigation')).getAllByRole('button')
    expect(tabs.map((t) => t.textContent?.trim()).slice(0, 3)).toEqual(['Version', 'Mise en page', 'Offre'])
    const link = screen.getByRole('link', { name: 'Ouvrir l\'offre' })
    expect(link).toHaveAttribute('href', 'https://exemple.fr/offre/1')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('écrit dans la version affichée, refuse un lien invalide, retire un lien vidé', async () => {
    await choose('acme')
    expect(screen.queryByRole('link', { name: 'Ouvrir l\'offre' })).toBeNull()
    await retype(screen.getByLabelText('Lien de l\'offre'), 'https://acme.fr/offre')
    expect(versionIn(last(), 'acme').offer).toBe('https://acme.fr/offre')
    expect(versionIn(last(), 'default').offer).toBe('https://exemple.fr/offre/1')
    const before = previewed.mock.calls.length
    await retype(screen.getByLabelText('Lien de l\'offre'), 'javascript:alert(1)')
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Lien de l'offre invalide : il doit commencer par http:// ou https://",
    )
    expect(previewed.mock.calls.length).toBe(before)
    await retype(screen.getByLabelText('Lien de l\'offre'), '')
    expect(versionIn(last(), 'acme').offer).toBeUndefined()
  })
})

describe('R1 score', () => {
  const offerField = () => screen.getByLabelText('Texte de l\'offre')
  const score = () => screen.getByRole('region', { name: 'Score' })

  it('champ vide : un message, pas de score', () => {
    expect(screen.getByText('Collez le texte de l\'offre pour voir le score.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Score' })).toBeNull()
  })

  it('affiche le pourcentage et les compétences par groupe, sans groupe vide', async () => {
    await userEvent.type(offerField(), 'Java, Docker et Kubernetes, Zorglub')
    expect(score()).toHaveTextContent('66 % des compétences de l\'offre')
    const groups = within(score()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(groups).toEqual(['Compétences et outils', 'Termes à vérifier', 'Mots-clés du métier absents du CV'])
    const skills = screen.getByRole('group', { name: 'Compétences et outils' })
    expect(skills).toHaveTextContent('Présentes : Java, Docker')
    expect(skills).toHaveTextContent('Absentes : Kubernetes')
    expect(score()).toHaveTextContent('Zorglub')
    expect(score()).toHaveTextContent('Anglais technique')
  })

  it('les groupes suivent l\'ordre fixé', async () => {
    await userEvent.type(offerField(), 'Autonomie, Kubernetes')
    const groups = within(score()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(groups.slice(0, 2)).toEqual(['Compétences et outils', 'Savoir-être'])
  })

  it('offre sans compétence connue : un message au lieu du pourcentage', async () => {
    await userEvent.type(offerField(), 'Boulanger')
    expect(score()).toHaveTextContent('Aucune compétence connue trouvée dans l\'offre.')
    expect(score()).not.toHaveTextContent('%')
  })

  it('se met à jour avec la version, garde le texte, ne l\'écrit jamais', async () => {
    await userEvent.type(offerField(), 'Autonomie')
    expect(score()).toHaveTextContent('0 %')
    await choose('acme')
    expect(coverageAsked).toHaveBeenLastCalledWith(expect.any(String), 'acme', 'Autonomie')
    expect(score()).toHaveTextContent('100 %')
    await userEvent.click(screen.getByRole('button', { name: 'Version' }))
    await userEvent.click(screen.getByRole('button', { name: 'Offre' }))
    expect(offerField()).toHaveValue('Autonomie')
    await retype(screen.getByLabelText('Lien de l\'offre'), 'https://acme.fr/offre')
    expect(previewed.mock.calls.every(([json]) => !json.includes('Autonomie'))).toBe(true)
  })
})

describe('R3 métiers visés', () => {
  const jobs = () => screen.getByRole('group', { name: 'Métiers visés' })

  it('cherche, propose « Ajouter », signale le reste et l\'absence de résultat', async () => {
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'développeur')
    const results = screen.getByRole('list', { name: 'Résultats' })
    expect(results).toHaveTextContent('M1805 Développeur / Développeuse informatique')
    expect(within(results).getAllByRole('button', { name: /^Ajouter/ })).toHaveLength(2)
    expect(jobs()).toHaveTextContent('… et 1 autres : précisez la recherche')
    await userEvent.clear(screen.getByLabelText('Chercher un métier'))
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'zzzz')
    expect(jobs()).toHaveTextContent('Aucun métier ne correspond à « zzzz ».')
  })

  it('ajoute à la version affichée, ignore un doublon, retire jusqu\'à une liste vide', async () => {
    await choose('acme')
    expect(jobs()).toHaveTextContent('Héritée de default')
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'web')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter Développeur / Développeuse web' }))
    expect(versionIn(last(), 'acme').jobs).toEqual(['M1805', 'M1855'])
    expect(jobs()).toHaveTextContent('Propre à cette version')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter Développeur / Développeuse web' }))
    expect(versionIn(last(), 'acme').jobs).toEqual(['M1805', 'M1855'])
    await userEvent.click(screen.getByRole('button', { name: 'Retirer Développeur / Développeuse web' }))
    await userEvent.click(screen.getByRole('button', { name: 'Retirer Développeur / Développeuse informatique' }))
    expect(versionIn(last(), 'acme').jobs).toEqual([])
    await userEvent.click(within(jobs()).getByRole('button', { name: 'Reprendre la valeur héritée' }))
    expect(versionIn(last(), 'acme').jobs).toBeUndefined()
    expect(jobs()).toHaveTextContent('Héritée de default')
  })

  it('ajouter un métier hérité déjà présent n\'écrit rien', async () => {
    await choose('acme')
    const before = previewed.mock.calls.length
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'informatique')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter Développeur / Développeuse informatique' }))
    expect(previewed.mock.calls.length).toBe(before)
    expect(jobs()).toHaveTextContent('Héritée de default')
  })

  it('« Pour toutes les versions » écrit dans le profil, case partagée avec « Mise en page »', async () => {
    await choose('acme')
    await userEvent.click(screen.getByLabelText('Pour toutes les versions'))
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'agricoles')
    await userEvent.click(screen.getByRole('button', { name: /^Ajouter Conducteur/ }))
    expect(last()['x-cv'].jobs).toEqual(['M1805', 'A1101'])
    expect(versionIn(last(), 'acme').jobs).toBeUndefined()
    await userEvent.click(screen.getByRole('button', { name: 'Mise en page' }))
    expect(screen.getByLabelText('Pour toutes les versions')).toBeChecked()
  })

  it('le score se recalcule après un ajout', async () => {
    await userEvent.type(screen.getByLabelText('Texte de l\'offre'), 'Java')
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'web')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter Développeur / Développeuse web' }))
    expect(coverageAsked).toHaveBeenLastCalledWith(expect.stringContaining('M1855'), 'default', 'Java')
  })
})

describe('profil illisible', () => {
  it('les métiers et le score affichent l\'erreur au lieu de planter', async () => {
    cleanup()
    render(App)
    await open({ basics: { name: 'A', label: 'cassé' } })
    expect(screen.getByRole('alert')).toHaveTextContent('Métiers indisponibles : date invalide')
    expect(screen.getByLabelText('Texte de l\'offre')).toBeInTheDocument()
  })
})

describe('R4 version créée pour l\'offre', () => {
  const create = () => screen.getByRole('button', { name: 'Créer une version pour cette offre' })

  it('bouton désactivé tant que le texte de l\'offre est vide', async () => {
    expect(create()).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Texte de l\'offre'), 'Java')
    expect(create()).toBeEnabled()
  })

  it('crée la version depuis la version affichée, avec le lien, et l\'affiche', async () => {
    await userEvent.type(screen.getByLabelText('Texte de l\'offre'), 'Stage Java Docker')
    await userEvent.click(create())
    await userEvent.type(screen.getByLabelText('Nom de la version'), 'Globex')
    await userEvent.type(screen.getByLabelText('Lien de l\'offre (facultatif)'), 'https://globex.fr/offre')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(versionIn(last(), 'globex')).toMatchObject({ base: 'default', offer: 'https://globex.fr/offre' })
    expect(versionIn(last(), 'default').offer).toBe('https://exemple.fr/offre/1')
    expect(screen.getByLabelText('Version')).toHaveValue('globex')
    expect(screen.getByRole('link', { name: 'Ouvrir l\'offre' })).toHaveAttribute('href', 'https://globex.fr/offre')
    expect(coverageAsked).toHaveBeenLastCalledWith(expect.any(String), 'globex', 'Stage Java Docker')
    expect(screen.queryByText(/Aucun de vos projets/)).toBeNull()
  })

  it('vider le texte après avoir ouvert la boîte empêche la création', async () => {
    await userEvent.type(screen.getByLabelText('Texte de l\'offre'), 'Java')
    await userEvent.click(create())
    await userEvent.clear(screen.getByLabelText('Texte de l\'offre'))
    await userEvent.type(screen.getByLabelText('Nom de la version'), 'X')
    expect(screen.getByRole('button', { name: 'Créer' })).toBeDisabled()
  })

  it('refuse un nom vide ou un lien invalide sans rien créer', async () => {
    await userEvent.type(screen.getByLabelText('Texte de l\'offre'), 'Java')
    await userEvent.click(create())
    const before = previewed.mock.calls.length
    await userEvent.type(screen.getByLabelText('Nom de la version'), '!!')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Donnez un nom à la version')
    await userEvent.clear(screen.getByLabelText('Nom de la version'))
    await userEvent.type(screen.getByLabelText('Nom de la version'), 'Globex')
    await userEvent.type(screen.getByLabelText('Lien de l\'offre (facultatif)'), 'globex.fr')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(screen.getByRole('alert')).toHaveTextContent("Lien de l'offre invalide")
    expect(previewed.mock.calls.length).toBe(before)
  })

  it('reconversion : aucun projet ne correspond, la version est créée avec un message', async () => {
    await userEvent.type(screen.getByLabelText('Texte de l\'offre'), 'Boulanger')
    await userEvent.click(create())
    await userEvent.type(screen.getByLabelText('Nom de la version'), 'Fournil')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(screen.getByLabelText('Version')).toHaveValue('fournil')
    expect(versionIn(last(), 'fournil').projects).toBeUndefined()
    expect(screen.getByRole('status')).toHaveTextContent(
      "Aucun de vos projets ne correspond aux compétences de l'offre : ils sont repris tels quels. Le score ci-dessous montre ce qui manque.",
    )
  })
})
