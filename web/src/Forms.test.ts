import { render, screen, cleanup, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, any>

const previewed = vi.fn()
const profiled = vi.fn()

function parse(json: string): Doc {
  return JSON.parse(json)
}

function nameParts(d: Doc) {
  const { name = '', 'x-givenName': given } = d.basics ?? {}
  if (given !== undefined && (name === given || name.startsWith(given + ' ')))
    return [given, name.slice(given.length).trim()]
  const at = name.lastIndexOf(' ')
  return at < 0 ? ['', name] : [name.slice(0, at), name.slice(at + 1)]
}

function plain(text: string): string {
  return text.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

const LANGUAGES = ['Anglais', 'Espagnol', 'Français', 'Langue des signes française (LSF)']

function needsName(d: Doc) {
  if (d.basics && nameParts(d)[1] === '') throw 'nom manquant'
  const seen = new Set<string>()
  for (const l of d.languages ?? []) {
    const key = plain(l.language ?? '')
    if (key && seen.has(key)) throw `Langue en double : ${l.language.trim()} (une seule ligne par langue).`
    seen.add(key)
  }
}

vi.mock('./lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => JSON.stringify({ basics: { name: 'Exemple' } }),
    profile: (json: string) => {
      profiled(json)
      needsName(parse(json))
      return {
        versions: [
          { id: 'default', name: 'default', template: 'simple' },
          { id: 'backend', name: 'backend', template: 'simple' },
        ],
        templates: [{ id: 'simple', name: 'Simple' }],
        photo: null,
      }
    },
    preview: (json: string) => {
      needsName(parse(json))
      previewed(json)
      return ['<svg/>']
    },
    exportPdf: () => new Uint8Array(),
    fileName: () => 'CV.pdf',
    nameParts: (json: string) => nameParts(parse(json)),
    languageNames: () => LANGUAGES,
    canonicalLanguage: (name: string) => LANGUAGES.find((l) => plain(l) === plain(name)),
    withIds: (json: string) => {
      const d = parse(json)
      d.work?.forEach((w: Doc, i: number) => (w.id ??= `work-${i + 1}`))
      return JSON.stringify(d)
    },
    emptyProfile: () => JSON.stringify({ basics: { name: '' }, 'x-cv': { format: 1 } }),
    normalize: (json: string) => {
      const d = parse(json)
      needsName(d)
      return JSON.stringify(d, null, 2) + '\n'
    },
    summaryOf: (_json: string, version: string) => (version === 'backend' ? 'backend' : null),
    addEntry: (json: string, _version: string, section: string) => {
      const d = parse(json)
      ;(d[section] ??= []).push({ id: `${section}-1` })
      return JSON.stringify(d)
    },
    missingFrom: (_json: string, _section: string, id: string) => (id === 'compilo' ? ['backend'] : []),
    usedBy: (_json: string, _section: string, id: string) => (id === 'stage' ? ['default'] : []),
    removeEntry: (json: string, section: string, index: number) => {
      const d = parse(json)
      d[section].splice(index, 1)
      return JSON.stringify(d)
    },
    setBullets: (json: string, section: string, index: number, order: number[]) => {
      const d = parse(json)
      const old = d[section][index].highlights
      d[section][index].highlights = order.map((i) => old[i])
      return JSON.stringify(d)
    },
  },
}))

const { default: App } = await import('./App.svelte')

const PROFILE = {
  basics: { name: 'Camille', email: 'c@exemple.fr', summary: 'Résumé de base' },
  work: [
    { id: 'stage', position: 'Stagiaire', startDate: '2025-04', endDate: '2025-06', highlights: ['A', 'B', 'C'] },
    { id: 'job', position: 'Employée', startDate: '2023' },
  ],
  projects: [{ id: 'compilo', name: 'Compilo', startDate: '2024-02-15' }],
  skills: [{ name: 'Langages', keywords: ['Java'] }],
  'x-cv': {
    summaries: [{ id: 'backend', text: 'Résumé backend' }],
    versions: [{ id: 'default', work: [{ id: 'stage' }, { id: 'job' }] }],
  },
}

function file(content: object, lastModified = 1): File {
  return new File([JSON.stringify(content)], 'profile.json', { type: 'application/json', lastModified })
}

function last(): Doc {
  return parse(previewed.mock.calls.at(-1)![0])
}

async function open(content: object = PROFILE) {
  await userEvent.upload(screen.getByLabelText('Ouvrir mon profil'), file(content))
}

async function section(label: string) {
  await userEvent.click(screen.getByRole('button', { name: label }))
}

async function retype(field: HTMLElement, value: string) {
  await userEvent.clear(field)
  if (value) await userEvent.type(field, value)
}

beforeEach(() => {
  previewed.mockClear()
  profiled.mockClear()
})

afterEach(() => {
  cleanup()
  delete (window as { showOpenFilePicker?: unknown }).showOpenFilePicker
  delete (window as { showSaveFilePicker?: unknown }).showSaveFilePicker
  vi.useRealTimers()
})

describe('R1 formulaires', () => {
  beforeEach(() => render(App))

  it('chaque rubrique a son formulaire, et l’aperçu suit', async () => {
    await open()
    for (const label of ['Identité', 'Liens', 'Résumé', 'Expériences', 'Formations', 'Projets', 'Compétences']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
    for (const label of ['Langues', 'Certifications', 'Bénévolat', 'Prix', 'Publications', "Centres d'intérêt"]) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
    await section('Expériences')
    const positions = screen.getAllByLabelText('Poste')
    expect(positions.map((p) => (p as HTMLInputElement).value)).toEqual(['Stagiaire', 'Employée'])
    await retype(positions[0], 'Alternante')
    expect(last().work[0].position).toBe('Alternante')
  })

  it('mots-clés séparés par des virgules', async () => {
    await open()
    await section('Compétences')
    await retype(screen.getByLabelText('Compétences (séparées par des virgules)'), 'Java, SQL ,  Git')
    expect(last().skills[0].keywords).toEqual(['Java', 'SQL', 'Git'])
  })

  it('correcteur en français sur le texte, pas sur les coordonnées', async () => {
    await open()
    await section('Identité')
    expect(screen.getByLabelText('Titre')).toHaveAttribute('spellcheck', 'true')
    expect(screen.getByLabelText('Titre')).toHaveAttribute('lang', 'fr')
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('spellcheck', 'false')
    await section('Expériences')
    expect(screen.getAllByLabelText('Puce 1')[0]).toHaveAttribute('spellcheck', 'true')
    expect(screen.getAllByLabelText('Début : année')[0]).toHaveAttribute('spellcheck', 'false')
  })
})

describe('prénom et nom', () => {
  beforeEach(() => render(App))

  it('montre la coupure du cœur et écrit les deux clés ensemble', async () => {
    await open({ basics: { name: 'Camille MARTIN' } })
    await section('Identité')
    expect(screen.getByLabelText('Prénom')).toHaveValue('Camille')
    expect(screen.getByLabelText('Nom')).toHaveValue('MARTIN')
    await retype(screen.getByLabelText('Prénom'), 'Marie')
    await retype(screen.getByLabelText('Nom'), 'de La Fontaine')
    expect(last().basics).toMatchObject({ name: 'Marie de La Fontaine', 'x-givenName': 'Marie' })
    expect(screen.getByLabelText('Prénom')).toHaveValue('Marie')
    expect(screen.getByLabelText('Nom')).toHaveValue('de La Fontaine')
  })

  it('un prénom composé se tape espace compris', async () => {
    await open({ basics: { name: 'X Dupont' } })
    await section('Identité')
    await retype(screen.getByLabelText('Prénom'), 'Jean Paul')
    expect(screen.getByLabelText('Prénom')).toHaveValue('Jean Paul')
    expect(last().basics).toMatchObject({ name: 'Jean Paul Dupont', 'x-givenName': 'Jean Paul' })
  })

  it('le prénom peut rester vide, pas le nom', async () => {
    await open({ basics: { name: 'Camille MARTIN' } })
    await section('Identité')
    await userEvent.clear(screen.getByLabelText('Prénom'))
    await retype(screen.getByLabelText('Nom'), 'Sukarno')
    expect(last().basics).toMatchObject({ name: 'Sukarno', 'x-givenName': '' })
    await userEvent.type(screen.getByLabelText('Prénom'), 'Marie')
    await userEvent.clear(screen.getByLabelText('Nom'))
    expect(screen.getByRole('alert')).toHaveTextContent('nom manquant')
    expect(last().basics).toMatchObject({ name: 'Marie Sukarno', 'x-givenName': 'Marie' })
  })
})

describe('niveau de langue', () => {
  beforeEach(() => render(App))

  it('se choisit dans la liste', async () => {
    await open({ basics: { name: 'A' }, languages: [{ language: 'Anglais', fluency: 'Notions (A2)' }] })
    await section('Langues')
    const level = screen.getByLabelText('Niveau') as HTMLSelectElement
    expect(level.value).toBe('Notions (A2)')
    await userEvent.selectOptions(level, 'Courant (C1)')
    expect(last().languages[0].fluency).toBe('Courant (C1)')
  })

  it('un niveau hors liste reste tel quel jusqu’au choix', async () => {
    await open({ basics: { name: 'A' }, languages: [{ language: 'Anglais', fluency: 'niveau B2' }] })
    await section('Langues')
    const level = screen.getByLabelText('Niveau') as HTMLSelectElement
    expect(level.value).toBe('')
    expect(level.selectedOptions[0]).toHaveTextContent('Choisir un niveau')
    await retype(screen.getByLabelText('Langue'), 'Espagnol')
    expect(last().languages[0]).toEqual({ language: 'Espagnol', fluency: 'niveau B2' })
  })
})

describe('langue dans une liste', () => {
  beforeEach(() => render(App))

  it('le champ propose la liste des langues', async () => {
    await open({ basics: { name: 'A' }, languages: [{ language: 'Anglais' }] })
    await section('Langues')
    const field = screen.getByLabelText('Langue') as HTMLInputElement
    const list = field.list!
    expect([...list.options].map((o) => o.value)).toContain('Espagnol')
  })

  it('harmonise l’écriture en quittant le champ, avertit hors liste', async () => {
    await open({ basics: { name: 'A' }, languages: [{ language: 'Anglais' }] })
    await section('Langues')
    await retype(screen.getByLabelText('Langue'), 'langue des signes française (lsf)')
    await userEvent.tab()
    expect(last().languages[0].language).toBe('Langue des signes française (LSF)')
    expect(screen.getByLabelText('Langue')).toHaveValue('Langue des signes française (LSF)')
    expect(screen.queryByText("Langue absente de la liste : vérifiez l'orthographe.")).toBeNull()
    await retype(screen.getByLabelText('Langue'), 'Créole haïtien du Nord')
    await userEvent.tab()
    expect(last().languages[0].language).toBe('Créole haïtien du Nord')
    expect(screen.getByText("Langue absente de la liste : vérifiez l'orthographe.")).toBeInTheDocument()
  })

  it('une langue en double est refusée', async () => {
    await open({ basics: { name: 'A' }, languages: [{ language: 'Anglais' }, { language: 'Espagnol' }] })
    await section('Langues')
    await retype(screen.getAllByLabelText('Langue')[1], 'anglais')
    expect(screen.getByRole('alert')).toHaveTextContent('Langue en double : anglais (une seule ligne par langue).')
    expect(last().languages[1].language).not.toBe('anglais')
  })
})

describe('langue en double avec accès direct', () => {
  it('rien n’est écrit tant que le doublon reste', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess({ basics: { name: 'A' }, languages: [{ language: 'Anglais' }, { language: 'Espagnol' }] })
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon profil' }))
    await section('Langues')
    await retype(screen.getAllByLabelText('Langue')[1], 'anglais')
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.written).toHaveLength(0)
    expect(screen.getByRole('alert')).toHaveTextContent('Langue en double : anglais')
    await retype(screen.getAllByLabelText('Langue')[1], 'Allemand')
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.written).toHaveLength(1)
  })
})

describe('R2 dates', () => {
  beforeEach(() => render(App))

  it('mois et année, année sur 4 chiffres', async () => {
    await open()
    await section('Expériences')
    expect((screen.getAllByLabelText('Début : mois')[0] as HTMLSelectElement).value).toBe('04')
    const year = screen.getAllByLabelText('Début : année')[0]
    expect(year).toHaveValue('2025')
    await userEvent.type(year, '25', { initialSelectionStart: 0, initialSelectionEnd: 4 })
    expect(year).toHaveValue('25')
    expect(screen.getByText('Année sur 4 chiffres')).toBeInTheDocument()
    expect(last().work[0].startDate).toBe('2025-04')
    await retype(year, '2024')
    expect(last().work[0].startDate).toBe('2024-04')
    await userEvent.selectOptions(screen.getAllByLabelText('Début : mois')[0], '')
    expect(last().work[0].startDate).toBe('2024')
    await retype(year, '')
    expect(last().work[0]).not.toHaveProperty('startDate')
  })

  it('une date au jour près reste telle quelle', async () => {
    await open()
    await section('Projets')
    expect((screen.getByLabelText('Début : mois') as HTMLSelectElement).value).toBe('02')
    await retype(screen.getByLabelText('Nom'), 'Compilateur')
    expect(last().projects[0]).toMatchObject({ name: 'Compilateur', startDate: '2024-02-15' })
  })

  it('une année en cours de saisie ne reste pas sur une autre entrée', async () => {
    await open()
    await section('Expériences')
    await userEvent.type(screen.getAllByLabelText('Fin : année')[0], '20', {
      initialSelectionStart: 0,
      initialSelectionEnd: 4,
    })
    expect(screen.getByText('Année sur 4 chiffres')).toBeInTheDocument()
    await userEvent.click(screen.getAllByLabelText('En cours')[0])
    expect(screen.queryByText('Année sur 4 chiffres')).toBeNull()
    expect(screen.getAllByLabelText('Fin : année')[0]).toHaveValue('')
  })

  it('« en cours » vide la fin et la désactive', async () => {
    await open()
    await section('Expériences')
    const ongoing = screen.getAllByLabelText('En cours') as HTMLInputElement[]
    expect(ongoing.map((o) => o.checked)).toEqual([false, true])
    expect(screen.getAllByLabelText('Fin : année')[1]).toBeDisabled()
    await userEvent.click(ongoing[0])
    expect(last().work[0]).not.toHaveProperty('endDate')
    expect(screen.getAllByLabelText('Fin : année')[0]).toBeDisabled()
  })
})

describe('R3 résumé', () => {
  beforeEach(() => render(App))

  it('celui de la version affichée', async () => {
    await open()
    await section('Résumé')
    const summary = screen.getByLabelText('Résumé') as HTMLTextAreaElement
    expect(summary.value).toBe('Résumé de base')
    await retype(summary, 'Nouveau')
    expect(last().basics.summary).toBe('Nouveau')
    await userEvent.selectOptions(screen.getByLabelText('Version'), 'backend')
    const backend = screen.getByLabelText('Résumé') as HTMLTextAreaElement
    expect(backend.value).toBe('Résumé backend')
    await retype(backend, 'Ciblé')
    expect(last()['x-cv'].summaries[0].text).toBe('Ciblé')
    expect(last().basics.summary).toBe('Nouveau')
  })
})

describe('R4 ajouter et réordonner', () => {
  beforeEach(() => render(App))

  it('ajoute et déplace une entrée, signale les versions qui ne la montrent pas', async () => {
    await open()
    await section('Expériences')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    expect(last().work.map((w: Doc) => w.id)).toEqual(['stage', 'job', 'work-1'])
    expect(screen.getAllByLabelText('Poste')).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: "Descendre l'entrée 1" }))
    expect(last().work.map((w: Doc) => w.id)).toEqual(['job', 'stage', 'work-1'])
    expect(last()['x-cv'].versions[0].work).toEqual([{ id: 'stage' }, { id: 'job' }])
    expect(screen.queryByDisplayValue('stage')).toBeNull()
    await section('Projets')
    expect(screen.getByText('Absente des versions : backend')).toBeInTheDocument()
  })

  it('les entrées sans identifiant en reçoivent un au chargement, qui les suit', async () => {
    await open({ basics: { name: 'A' }, work: [{ position: 'X' }, { position: 'Y' }] })
    await section('Expériences')
    await userEvent.click(screen.getByRole('button', { name: "Descendre l'entrée 1" }))
    expect(last().work).toEqual([
      { position: 'Y', id: 'work-2' },
      { position: 'X', id: 'work-1' },
    ])
  })

  it('ajoute, déplace et supprime des puces', async () => {
    await open()
    await section('Expériences')
    const first = within(screen.getAllByRole('group', { name: /Entrée/ })[0])
    await userEvent.click(first.getByRole('button', { name: 'Supprimer la puce 2' }))
    expect(last().work[0].highlights).toEqual(['A', 'C'])
    await userEvent.click(first.getByRole('button', { name: 'Monter la puce 2' }))
    expect(last().work[0].highlights).toEqual(['C', 'A'])
    await userEvent.click(first.getByRole('button', { name: 'Ajouter une puce' }))
    expect(last().work[0].highlights).toEqual(['C', 'A', ''])
  })
})

describe('R5 supprimer une entrée', () => {
  beforeEach(() => render(App))

  it('confirme si des versions l’utilisent', async () => {
    await open()
    await section('Expériences')
    await userEvent.click(screen.getByRole('button', { name: "Supprimer l'entrée 1" }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Cette entrée est utilisée par les versions : default. La supprimer partout ?')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    expect(screen.getAllByLabelText('Poste')).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: "Supprimer l'entrée 1" }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }))
    expect(last().work.map((w: Doc) => w.id)).toEqual(['job'])
    await userEvent.click(screen.getByRole('button', { name: "Supprimer l'entrée 1" }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(last().work).toEqual([])
  })
})

describe('R6 nouveau profil', () => {
  beforeEach(() => render(App))

  it('part d’un profil vide et demande un nom', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau profil' }))
    expect(screen.getByLabelText('Nom')).toHaveValue('')
    expect(screen.getByRole('alert')).toHaveTextContent('nom manquant')
    await userEvent.type(screen.getByLabelText('Nom'), 'Léa')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(last().basics.name).toBe('Léa')
  })

  it('demande confirmation s’il y a des modifications non enregistrées', async () => {
    await open()
    await section('Identité')
    await userEvent.type(screen.getByLabelText('Titre'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau profil' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Les modifications non enregistrées seront perdues.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    expect(screen.getByLabelText('Nom')).toHaveValue('Camille')
  })
})

function directAccess(initial: object) {
  const written: string[] = []
  let current = file(initial, 1)
  const handle = {
    getFile: async () => current,
    requestPermission: async () => 'granted',
    createWritable: async () => ({
      write: async (text: string) => {
        written.push(text)
        current = new File([text], 'profile.json', { lastModified: current.lastModified + 1 })
      },
      close: async () => {},
    }),
  }
  Object.assign(window, { showOpenFilePicker: async () => [handle], showSaveFilePicker: vi.fn(async () => handle) })
  return {
    written,
    change: (content: object) => (current = file(content, current.lastModified + 1)),
  }
}

describe('R7 enregistrement', () => {
  it('Chrome/Edge : écrit 1 s après la dernière modification, seulement si valide', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess(PROFILE)
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon profil' }))
    await section('Identité')
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    expect(disk.written).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.written).toHaveLength(1)
    expect(disk.written[0]).toBe(JSON.stringify({ ...PROFILE, basics: { ...PROFILE.basics, label: 'Dev' } }, null, 2) + '\n')
    const loads = profiled.mock.calls.length
    await vi.advanceTimersByTimeAsync(2100)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(profiled.mock.calls.length).toBe(loads)
    await retype(screen.getByLabelText('Nom'), '')
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.written).toHaveLength(1)
    expect(screen.getByRole('alert')).toHaveTextContent('nom manquant')
  })

  it('Chrome/Edge : un nouveau profil demande où créer le fichier', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess({})
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau profil' }))
    await userEvent.type(screen.getByLabelText('Nom'), 'Léa')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer le profil' }))
    const picker = (window as unknown as { showSaveFilePicker: ReturnType<typeof vi.fn> }).showSaveFilePicker
    expect(picker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: 'profile.json' }))
    await waitFor(() => expect(disk.written).toHaveLength(1))
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.written).toHaveLength(2)
  })

  it('Firefox/Safari : bouton de téléchargement, indicateur et alerte en quittant', async () => {
    render(App)
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), 'blob:profil'))
    URL.revokeObjectURL = vi.fn()
    await open()
    expect(screen.queryByText('Modifications non téléchargées')).toBeNull()
    await section('Identité')
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    expect(screen.getByText('Modifications non téléchargées')).toBeInTheDocument()
    const leaving = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(leaving)
    expect(leaving.defaultPrevented).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger le profil' }))
    expect(await blobs[0].text()).toContain('"label": "Dev"')
    expect(screen.queryByText('Modifications non téléchargées')).toBeNull()
    const after = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(after)
    expect(after.defaultPrevented).toBe(false)
  })
})

describe('R8 fichier modifié à côté', () => {
  it('sans accès direct, recharger ou ouvrir un autre profil demande confirmation', async () => {
    render(App)
    await open()
    await section('Identité')
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    await userEvent.upload(screen.getByLabelText('Recharger le profil'), file(PROFILE))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Les modifications non enregistrées seront perdues.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    expect(screen.getByLabelText('Titre')).toHaveValue('Dev')
    await userEvent.click(screen.getByRole('button', { name: "Essayer avec l'exemple" }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Continuer' }))
    expect(screen.getByLabelText('Nom')).toHaveValue('Exemple')
  })

  it('demande lequel garder quand la page a des modifications', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess(PROFILE)
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon profil' }))
    await section('Identité')
    await retype(screen.getByLabelText('Nom'), '')
    disk.change({ ...PROFILE, basics: { name: 'Autre' } })
    await vi.advanceTimersByTimeAsync(1100)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Le fichier a changé sur le disque.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Recharger le fichier' }))
    expect(screen.getByLabelText('Nom')).toHaveValue('Autre')
    await userEvent.type(screen.getByLabelText('Titre'), 'x')
    disk.change({ ...PROFILE, basics: { name: 'Encore' } })
    await vi.advanceTimersByTimeAsync(1100)
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Garder mes modifications' }))
    await waitFor(() => expect(disk.written.at(-1)).toContain('"label": "x"'))
    expect(screen.getByLabelText('Nom')).toHaveValue('Autre')
  })

  it('sans modification en cours, recharge seule', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess(PROFILE)
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon profil' }))
    await section('Identité')
    disk.change({ ...PROFILE, basics: { name: 'Autre' } })
    await vi.advanceTimersByTimeAsync(1100)
    await waitFor(() => expect(screen.getByLabelText('Nom')).toHaveValue('Autre'))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})
