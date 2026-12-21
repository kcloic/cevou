import { render, screen, cleanup, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, any>

const previewed = vi.fn()
const coverageAsked = vi.fn()
const skillAdded = vi.fn()

function parse(json: string): Doc {
  return JSON.parse(json)
}

function versionOf(d: Doc, id: string): Doc {
  return (d['x-cv']?.versions ?? [{ id: 'default' }]).find((v: Doc) => v.id === id)
}

vi.mock('../lib/core', () => ({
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
    suggestVersion: (json: string, from: string, name: string, offer: string) => {
      const id = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      if (!id) throw 'Donnez un nom à la version (au moins une lettre ou un chiffre).'
      const d = parse(json)
      delete versionOf(d, from).offerText
      const matched = !offer.includes('Boulanger')
      d['x-cv'].versions.push({
        id,
        name: name.trim(),
        base: from,
        ...(matched ? { projects: [{ id: 'biblio' }] } : {}),
        offerText: offer,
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
    offerMarks: (json: string, version: string, offer: string) => {
      const inCv = [
        'Java',
        'Docker',
        ...(version === 'acme' ? ['Autonomie'] : []),
        ...(parse(json).skills ?? []).flatMap((g: Doc) => g.keywords ?? []),
      ]
      const labels = Object.keys(SKILLS).filter((label) => offer.includes(label))
      const parts = labels.length ? offer.split(new RegExp(`(${labels.join('|')})`)) : [offer]
      return JSON.stringify(
        parts
          .filter(Boolean)
          .map((text) => (labels.includes(text) ? { text, mark: inCv.includes(text) ? 'present' : 'missing' } : { text })),
      )
    },
    addSkill: (json: string, group: number, label: string) => {
      skillAdded(group, label)
      const d = parse(json)
      if (!d.skills?.length) d.skills = [{ name: 'Compétences', keywords: [] }]
      d.skills[group].keywords.push(label)
      return JSON.stringify(d)
    },
    summaryOf: () => null,
    coverageOf: (json: string, version: string, offer: string) => {
      coverageAsked(json, version, offer)
      const inCv = [
        'Java',
        'Docker',
        ...(version === 'acme' ? ['Autonomie'] : []),
        ...(parse(json).skills ?? []).flatMap((g: Doc) => g.keywords ?? []),
      ]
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

const { default: App } = await import('../App.svelte')

const PROFILE = {
  basics: { name: 'Camille MARTIN' },
  skills: [
    { name: 'Langages', keywords: ['Java'] },
    { name: 'Outils', keywords: ['Docker'] },
  ],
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
  await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file)
  await userEvent.click(screen.getAllByRole('button', { name: /^Ouvrir / })[0])
  await userEvent.click(screen.getByRole('tab', { name: 'Offre' }))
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
  skillAdded.mockClear()
  render(App)
  await open()
})

afterEach(() => cleanup())

describe('R12 « Je l\'ai »', () => {
  const offerField = () => screen.getByLabelText('Collez l\'annonce')
  const absent = () => screen.getByRole('region', { name: 'Absentes de votre CV' })

  it('un bouton par compétence absente, aucun pour les présentes, avec le rappel', async () => {
    await userEvent.type(offerField(), 'Java, Docker et Kubernetes')
    expect(within(absent()).getByText('Ajoutez seulement ce que vous savez vraiment faire.')).toBeInTheDocument()
    expect(within(absent()).getByRole('button', { name: 'J\'ai Kubernetes' })).toHaveTextContent('Je l\'ai')
    expect(screen.queryByRole('button', { name: 'J\'ai Java' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'J\'ai Docker' })).toBeNull()
  })

  it('la boîte propose les groupes, le premier par défaut, et l\'ajout met le score à jour', async () => {
    await userEvent.type(offerField(), 'Java, Docker et Kubernetes')
    expect(screen.getByRole('region', { name: 'Score' })).toHaveTextContent('66 %')
    await userEvent.click(screen.getByRole('button', { name: 'J\'ai Kubernetes' }))
    const dialog = screen.getByRole('dialog', { name: 'Ajouter « Kubernetes » à vos compétences' })
    const group = within(dialog).getByLabelText('Groupe') as HTMLSelectElement
    expect([...group.options].map((o) => o.text)).toEqual(['Langages', 'Outils'])
    expect(group.value).toBe('0')
    expect(group).toHaveFocus()
    await userEvent.selectOptions(group, '1')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ajouter' }))
    expect(skillAdded).toHaveBeenLastCalledWith(1, 'Kubernetes')
    expect(last().skills[1].keywords).toEqual(['Docker', 'Kubernetes'])
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('region', { name: 'Score' })).toHaveTextContent('100 %')
    expect(screen.queryByRole('button', { name: 'J\'ai Kubernetes' })).toBeNull()
  })

  it('« Annuler » n\'ajoute rien ; sans groupe, un groupe « Compétences » est annoncé', async () => {
    await userEvent.type(offerField(), 'Kubernetes')
    await userEvent.click(screen.getByRole('button', { name: 'J\'ai Kubernetes' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }))
    expect(skillAdded).not.toHaveBeenCalled()
    cleanup()
    render(App)
    await open({ basics: { name: 'A' }, 'x-cv': { versions: [{ id: 'default' }] } })
    await userEvent.type(offerField(), 'Kubernetes')
    await userEvent.click(screen.getByRole('button', { name: 'J\'ai Kubernetes' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Un groupe « Compétences » sera créé.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ajouter' }))
    expect(skillAdded).toHaveBeenLastCalledWith(0, 'Kubernetes')
  })
})

describe('R11 détails de l\'offre', () => {
  const details = () => screen.getByText('Détails de l\'offre', { selector: 'summary' }).closest('details')!

  it('lien et métiers visés sont dans le repli, ouvert car remplis', () => {
    expect(details().open).toBe(true)
    expect(within(details()).getByLabelText('Lien de l\'offre')).toBeInTheDocument()
    expect(within(details()).getByRole('group', { name: 'Métiers visés' })).toBeInTheDocument()
  })

  it('fermé au départ quand ni lien ni métier', async () => {
    cleanup()
    render(App)
    await open({ basics: { name: 'A' }, 'x-cv': { versions: [{ id: 'default' }] } })
    expect(details().open).toBe(false)
  })
})

describe('R2 lien de l\'offre', () => {
  it('l\'onglet vient après « Mise en page », le lien de la version est cliquable', async () => {
    expect(within(screen.getByRole('tablist', { name: 'Onglets de la version' })).getAllByRole('tab').map((t) => t.textContent?.trim())).toEqual(['Offre', 'Contenu', 'Mise en page'])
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
  const offerField = () => screen.getByLabelText('Collez l\'annonce')
  const score = () => screen.getByRole('region', { name: 'Score' })

  const headings = () => within(score()).getAllByRole('heading').map((h) => h.textContent)
  const absent = () => screen.getByRole('region', { name: 'Absentes de votre CV' })
  const present = () => screen.getByRole('region', { name: 'Présentes dans votre CV' })
  const follows = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

  it('sans annonce : la zone et une phrase seulement, ni score ni bouton de création', () => {
    expect(
      screen.getByText('Collez le texte de l\'offre pour voir ce que votre CV montre et ce qu\'il oublie.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Score' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Créer une version pour cette offre' })).toBeNull()
    expect(offerField()).toHaveAttribute('rows', '8')
  })

  it('ordre : annonce, pourcentage et annonce surlignée, absentes, présentes et à vérifier, création', async () => {
    await userEvent.type(offerField(), 'Java, Docker et Kubernetes, Zorglub')
    const steps = [
      offerField(),
      screen.getByText('66 % des compétences de l\'offre'),
      screen.getByRole('region', { name: 'Annonce surlignée' }),
      absent(),
      present(),
      screen.getByRole('heading', { name: 'À vérifier vous-même' }),
      screen.getByRole('button', { name: 'Créer une version pour cette offre' }),
    ]
    for (let i = 1; i < steps.length; i++) expect(follows(steps[i - 1], steps[i])).toBe(true)
  })

  it('compétences par groupe, sans groupe vide', async () => {
    await userEvent.type(offerField(), 'Java, Docker et Kubernetes, Zorglub')
    expect(within(absent()).getByRole('group', { name: 'Compétences et outils' })).toHaveTextContent('Kubernetes')
    expect(within(present()).getByRole('group', { name: 'Compétences et outils' })).toHaveTextContent('Java, Docker')
    expect(within(absent()).getAllByRole('group')).toHaveLength(1)
    expect(headings()).toContain('Souvent demandés pour ce métier, absents de votre CV')
    expect(score()).toHaveTextContent('Zorglub')
    expect(score()).toHaveTextContent('Anglais technique')
  })

  it('les groupes suivent l\'ordre fixé', async () => {
    await userEvent.type(offerField(), 'Autonomie, Kubernetes')
    const groups = within(score()).getAllByRole('group').map((g) => g.getAttribute('aria-label'))
    expect(groups).toEqual(['Compétences et outils', 'Savoir-être'])
  })

  it('offre sans compétence connue : un message au lieu du pourcentage', async () => {
    await userEvent.type(offerField(), 'Boulanger')
    expect(score()).toHaveTextContent('Aucune compétence connue trouvée dans l\'offre.')
    expect(score()).not.toHaveTextContent('%')
    expect(screen.queryByRole('region', { name: 'Annonce surlignée' })).toBeNull()
  })

  it('l\'annonce surlignée : présentes et absentes, légende, au-dessus du détail', async () => {
    await userEvent.type(offerField(), 'Java, Docker et Kubernetes')
    const reading = screen.getByRole('region', { name: 'Annonce surlignée' })
    const marks = [...reading.querySelectorAll('.offer-text mark')] as HTMLElement[]
    expect(marks.map((m) => [m.textContent, m.dataset.mark])).toEqual([
      ['Java : dans votre CV', 'present'],
      ['Docker : dans votre CV', 'present'],
      ['Kubernetes : absent de votre CV', 'missing'],
    ])
    expect(marks[0].querySelector('.sr-only')).toHaveTextContent(': dans votre CV')
    expect(reading.textContent).toContain(', ')
    expect(reading).toHaveTextContent('Dans votre CV')
    expect(reading).toHaveTextContent('Absent de votre CV')
    expect(follows(reading, absent())).toBe(true)
    expect(score()).toHaveTextContent('66 %')
  })

  it('le score suit l\'annonce de la version affichée ; l\'annonce reste en changeant d\'étape', async () => {
    await userEvent.type(offerField(), 'Autonomie')
    expect(score()).toHaveTextContent('0 %')
    await choose('acme')
    expect(offerField()).toHaveValue('')
    await userEvent.type(offerField(), 'Autonomie')
    expect(coverageAsked).toHaveBeenLastCalledWith(expect.any(String), 'acme', 'Autonomie')
    expect(score()).toHaveTextContent('100 %')
    await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Offre' }))
    expect(offerField()).toHaveValue('Autonomie')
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
    expect(jobs()).toHaveTextContent('Comme dans la version « default »')
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'web')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter Développeur / Développeuse web' }))
    expect(versionIn(last(), 'acme').jobs).toEqual(['M1805', 'M1855'])
    expect(jobs()).toHaveTextContent('Choisi pour cette version')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter Développeur / Développeuse web' }))
    expect(versionIn(last(), 'acme').jobs).toEqual(['M1805', 'M1855'])
    await userEvent.click(screen.getByRole('button', { name: 'Retirer Développeur / Développeuse web' }))
    await userEvent.click(screen.getByRole('button', { name: 'Retirer Développeur / Développeuse informatique' }))
    expect(versionIn(last(), 'acme').jobs).toEqual([])
    await userEvent.click(within(jobs()).getByRole('button', { name: 'Annuler ce choix' }))
    expect(versionIn(last(), 'acme').jobs).toBeUndefined()
    expect(jobs()).toHaveTextContent('Comme dans la version « default »')
  })

  it('ajouter un métier hérité déjà présent n\'écrit rien', async () => {
    await choose('acme')
    const before = previewed.mock.calls.length
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'informatique')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter Développeur / Développeuse informatique' }))
    expect(previewed.mock.calls.length).toBe(before)
    expect(jobs()).toHaveTextContent('Comme dans la version « default »')
  })

  it('« Pour toutes les versions » écrit dans le profil, case partagée avec « Mise en page »', async () => {
    await choose('acme')
    await userEvent.click(screen.getByLabelText('Pour toutes les versions'))
    await userEvent.type(screen.getByLabelText('Chercher un métier'), 'agricoles')
    await userEvent.click(screen.getByRole('button', { name: /^Ajouter Conducteur/ }))
    expect(last()['x-cv'].jobs).toEqual(['M1805', 'A1101'])
    expect(versionIn(last(), 'acme').jobs).toBeUndefined()
    await userEvent.click(screen.getByRole('tab', { name: 'Mise en page' }))
    expect(screen.getByLabelText('Pour toutes les versions')).toBeChecked()
  })

  it('le score se recalcule après un ajout', async () => {
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Java')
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
    expect(screen.getByLabelText('Collez l\'annonce')).toBeInTheDocument()
  })
})

describe('R4 version créée pour l\'offre', () => {
  const create = () => screen.getByRole('button', { name: 'Créer une version pour cette offre' })

  it('bouton absent tant que l\'annonce est vide', async () => {
    expect(screen.queryByRole('button', { name: 'Créer une version pour cette offre' })).toBeNull()
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Java')
    expect(create()).toBeEnabled()
  })

  it('crée la version depuis la version affichée ; l\'annonce passe à la nouvelle version, affichée', async () => {
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Stage Java Docker')
    await userEvent.click(create())
    const form = screen.getByLabelText('Nom de la version').closest('form')!
    expect([...form.querySelectorAll('input, textarea, select')].map((i) => i.closest('label')?.firstChild?.textContent?.trim())).toEqual([
      'Nom de la version',
    ])
    await userEvent.type(screen.getByLabelText('Nom de la version'), 'Globex')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(versionIn(last(), 'globex')).toMatchObject({ base: 'default', offerText: 'Stage Java Docker' })
    expect(versionIn(last(), 'globex').offer).toBeUndefined()
    expect(versionIn(last(), 'default').offerText).toBeUndefined()
    expect(versionIn(last(), 'default').offer).toBe('https://exemple.fr/offre/1')
    expect(screen.getByLabelText('Version')).toHaveValue('globex')
    expect(screen.getByLabelText('Collez l\'annonce')).toHaveValue('Stage Java Docker')
    expect(coverageAsked).toHaveBeenLastCalledWith(expect.any(String), 'globex', 'Stage Java Docker')
    expect(screen.queryByText(/Aucun de vos projets/)).toBeNull()
  })

  it('vider l\'annonce après avoir ouvert la création la retire', async () => {
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Java')
    await userEvent.click(create())
    await userEvent.clear(screen.getByLabelText('Collez l\'annonce'))
    expect(screen.queryByLabelText('Nom de la version')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Créer' })).toBeNull()
  })

  it('refuse un nom sans lettre ni chiffre sans rien créer ; l\'annonce reste sur la version de départ', async () => {
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Java')
    await userEvent.click(create())
    const before = previewed.mock.calls.length
    await userEvent.type(screen.getByLabelText('Nom de la version'), '!!')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Donnez un nom à la version')
    expect(previewed.mock.calls.length).toBe(before)
    expect(versionIn(last(), 'default').offerText).toBe('Java')
  })

  it('nom vide : l\'erreur s\'affiche dans le formulaire, sur le champ, qui reprend le focus', async () => {
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Java')
    await userEvent.click(create())
    const name = screen.getByLabelText('Nom de la version')
    expect(name).toHaveAttribute('placeholder', 'Ex. : Stage Globex')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    const form = name.closest('form')!
    expect(within(form).getByRole('alert')).toHaveTextContent('Donnez un nom à la version')
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveFocus()
    await userEvent.type(name, 'Globex')
    expect(name).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('reconversion : aucun projet ne correspond, la version est créée avec un message', async () => {
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Boulanger')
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

describe('R1 (versions) chaque version garde son annonce', () => {
  const field = () => screen.getByLabelText('Collez l\'annonce')

  it('l’annonce est écrite dans la version affichée, et chaque version a la sienne', async () => {
    await choose('acme')
    await userEvent.type(field(), 'Stage Java')
    expect(versionIn(last(), 'acme').offerText).toBe('Stage Java')
    expect(versionIn(last(), 'default').offerText).toBeUndefined()
    await choose('default')
    expect(field()).toHaveValue('')
    await choose('acme')
    expect(field()).toHaveValue('Stage Java')
    await userEvent.clear(field())
    expect(versionIn(last(), 'acme').offerText).toBeUndefined()
  })

  it('rouvrir le fichier montre la même annonce et le même score', async () => {
    const saved = structuredClone(PROFILE) as Doc
    versionIn(saved, 'default').offerText = 'Java et Docker'
    cleanup()
    render(App)
    await open(saved)
    expect(field()).toHaveValue('Java et Docker')
    expect(coverageAsked).toHaveBeenLastCalledWith(expect.any(String), 'default', 'Java et Docker')
  })
})

describe('finitions R5 « Détails de l’offre » ouvert seulement avec des données propres', () => {
  const details = () => screen.getByText("Détails de l'offre", { selector: 'summary' }).closest('details')!

  it('métiers repris d’ailleurs, sans lien → fermé ; lien propre ou métiers propres → ouvert', async () => {
    expect(details().open).toBe(true)
    await choose('acme')
    expect(details().open).toBe(false)
    const content = structuredClone(PROFILE) as Doc
    content['x-cv'].versions = [{ id: 'default', jobs: ['M1805'] }, { id: 'acme', base: 'default' }]
    await open(content)
    expect(details().open).toBe(true)
    content['x-cv'].versions = [{ id: 'default' }, { id: 'acme', base: 'default' }]
    content['x-cv'].jobs = ['M1805']
    await open(content)
    expect(details().open).toBe(false)
    content['x-cv'].versions = [{ id: 'default', offer: 'https://exemple.fr/offre/2' }, { id: 'acme', base: 'default' }]
    await open(content)
    expect(details().open).toBe(true)
  })
})
