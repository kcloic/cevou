import { fireEvent, render, screen, cleanup, waitFor, within } from '@testing-library/svelte'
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

vi.mock('../lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => JSON.stringify({ basics: { name: 'Exemple' } }),
    profile: (json: string) => {
      profiled(json)
      needsName(parse(json))
      return {
        versions: [
          { id: 'default', name: 'Version générale', template: 'simple' },
          { id: 'backend', name: 'Airbus Défense', template: 'simple' },
        ],
        templates: [{ id: 'simple', name: 'Simple' }],
        photo: null,
      }
    },
    preview: (json: string) => {
      needsName(parse(json))
      if (json.includes('PANNE')) throw new Error('Aperçu impossible')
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

const { default: App } = await import('../App.svelte')

function dateField(group: string, part: string): HTMLElement {
  return within(screen.getAllByRole('group', { name: group })[0]).getByLabelText(part)
}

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
  await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file(content))
  await userEvent.click(screen.getByRole('link', { name: 'Mes informations' }))
}

async function section(label: string) {
  const name = new RegExp(`^${label}(, remplie)?$`)
  if (!screen.queryByRole('button', { name }))
    await userEvent.click(await screen.findByRole('link', { name: 'Mes informations' }))
  await userEvent.click(screen.getByRole('button', { name }))
}

const triggers = () => [...document.querySelectorAll<HTMLButtonElement>('.entry-trigger')]

async function openEntry(index: number) {
  await userEvent.click(triggers()[index])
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
    for (const label of ['Identité', 'Liens', 'Expériences', 'Formations', 'Projets', 'Compétences']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${label}(, remplie)?$`) })).toBeInTheDocument()
    }
    for (const label of ['Langues', 'Certifications', 'Bénévolat', 'Prix', 'Publications', "Centres d'intérêt"]) {
      expect(screen.getByRole('button', { name: new RegExp(`^${label}(, remplie)?$`) })).toBeInTheDocument()
    }
    await section('Expériences')
    expect(triggers().map((t) => t.textContent?.trim())).toEqual(['Stagiaire, 04/2025 – 06/2025', "Employée, 2023 – aujourd'hui"])
    await openEntry(0)
    await retype(screen.getByLabelText('Poste'), 'Alternante')
    expect(last().work[0].position).toBe('Alternante')
  })

  it('mots-clés séparés par des virgules', async () => {
    await open()
    await section('Compétences')
    await openEntry(0)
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
    await openEntry(0)
    expect(screen.getAllByLabelText('Ligne 1')[0]).toHaveAttribute('spellcheck', 'true')
    expect(dateField('Début', 'Année')).toHaveAttribute('spellcheck', 'false')
  })
})

describe('prénom et nom', () => {
  beforeEach(() => render(App))

  it('montre la coupure du cœur et écrit les deux clés ensemble', async () => {
    await open({ basics: { name: 'Camille MARTIN' } })
    await section('Identité')
    expect(screen.getByLabelText('Prénom')).toHaveValue('Camille')
    expect(screen.getByLabelText('Nom (obligatoire)')).toHaveValue('MARTIN')
    await retype(screen.getByLabelText('Prénom'), 'Marie')
    await retype(screen.getByLabelText('Nom (obligatoire)'), 'de La Fontaine')
    expect(last().basics).toMatchObject({ name: 'Marie de La Fontaine', 'x-givenName': 'Marie' })
    expect(screen.getByLabelText('Prénom')).toHaveValue('Marie')
    expect(screen.getByLabelText('Nom (obligatoire)')).toHaveValue('de La Fontaine')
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
    await retype(screen.getByLabelText('Nom (obligatoire)'), 'Sukarno')
    expect(last().basics).toMatchObject({ name: 'Sukarno', 'x-givenName': '' })
    await userEvent.type(screen.getByLabelText('Prénom'), 'Marie')
    await userEvent.clear(screen.getByLabelText('Nom (obligatoire)'))
    await userEvent.tab()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByLabelText('Nom (obligatoire)')).toHaveAttribute('aria-invalid', 'true')
    expect(last().basics).toMatchObject({ name: 'Marie Sukarno', 'x-givenName': 'Marie' })
  })
})

describe('niveau de langue', () => {
  beforeEach(() => render(App))

  it('se choisit dans la liste', async () => {
    await open({ basics: { name: 'A' }, languages: [{ language: 'Anglais', fluency: 'Notions (A2)' }] })
    await section('Langues')
    await openEntry(0)
    const level = screen.getByLabelText('Niveau') as HTMLSelectElement
    expect(level.value).toBe('Notions (A2)')
    await userEvent.selectOptions(level, 'Courant (C1)')
    expect(last().languages[0].fluency).toBe('Courant (C1)')
  })

  it('un niveau hors liste reste tel quel jusqu’au choix', async () => {
    await open({ basics: { name: 'A' }, languages: [{ language: 'Anglais', fluency: 'niveau B2' }] })
    await section('Langues')
    await openEntry(0)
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
    await openEntry(0)
    const field = screen.getByLabelText('Langue') as HTMLInputElement
    const list = field.list!
    expect([...list.options].map((o) => o.value)).toContain('Espagnol')
  })

  it('harmonise l’écriture en quittant le champ, avertit hors liste', async () => {
    await open({ basics: { name: 'A' }, languages: [{ language: 'Anglais' }] })
    await section('Langues')
    await openEntry(0)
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
    await openEntry(1)
    await retype(screen.getByLabelText('Langue'), 'anglais')
    expect(screen.getByRole('alert')).toHaveTextContent('Langue en double : anglais (une seule ligne par langue).')
    expect(last().languages[1].language).not.toBe('anglais')
  })
})

describe('langue en double avec accès direct', () => {
  it('rien n’est écrit tant que le doublon reste', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess({ basics: { name: 'A' }, languages: [{ language: 'Anglais' }, { language: 'Espagnol' }] })
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
    await section('Langues')
    await openEntry(1)
    await retype(screen.getByLabelText('Langue'), 'anglais')
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.written).toHaveLength(0)
    expect(screen.getByRole('alert')).toHaveTextContent('Langue en double : anglais')
    await retype(screen.getByLabelText('Langue'), 'Allemand')
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.written).toHaveLength(1)
  })
})

describe('R2 dates', () => {
  beforeEach(() => render(App))

  it('mois et année, année sur 4 chiffres', async () => {
    await open()
    await section('Expériences')
    await openEntry(0)
    expect((dateField('Début', 'Mois (facultatif)') as HTMLSelectElement).value).toBe('04')
    const year = dateField('Début', 'Année')
    expect(year).toHaveValue('2025')
    await userEvent.type(year, '25', { initialSelectionStart: 0, initialSelectionEnd: 4 })
    expect(year).toHaveValue('25')
    expect(screen.getByText('Année sur 4 chiffres')).toBeInTheDocument()
    expect(last().work[0].startDate).toBe('2025-04')
    await retype(year, '2024')
    expect(last().work[0].startDate).toBe('2024-04')
    await userEvent.selectOptions(dateField('Début', 'Mois (facultatif)'), '')
    expect(last().work[0].startDate).toBe('2024')
    await retype(year, '')
    expect(last().work[0]).not.toHaveProperty('startDate')
  })

  it('une date au jour près reste telle quelle', async () => {
    await open()
    await section('Projets')
    await openEntry(0)
    expect((dateField('Début', 'Mois (facultatif)') as HTMLSelectElement).value).toBe('02')
    await retype(screen.getByLabelText('Nom'), 'Compilateur')
    expect(last().projects[0]).toMatchObject({ name: 'Compilateur', startDate: '2024-02-15' })
  })

  it('une année en cours de saisie ne reste pas sur une autre entrée', async () => {
    await open()
    await section('Expériences')
    await openEntry(0)
    await userEvent.type(dateField('Fin', 'Année'), '20', {
      initialSelectionStart: 0,
      initialSelectionEnd: 4,
    })
    expect(screen.getByText('Année sur 4 chiffres')).toBeInTheDocument()
    await userEvent.click(screen.getAllByLabelText('En cours')[0])
    expect(screen.queryByText('Année sur 4 chiffres')).toBeNull()
    expect(dateField('Fin', 'Année')).toHaveValue('')
  })

  it('« en cours » vide la fin et la désactive', async () => {
    await open()
    await section('Expériences')
    await openEntry(1)
    expect(screen.getByLabelText('En cours')).toBeChecked()
    expect(dateField('Fin', 'Année')).toBeDisabled()
    await openEntry(0)
    expect(screen.getByLabelText('En cours')).not.toBeChecked()
    await userEvent.click(screen.getByLabelText('En cours'))
    expect(last().work[0]).not.toHaveProperty('endDate')
    expect(dateField('Fin', 'Année')).toBeDisabled()
  })
})

describe('R4 ajouter et réordonner', () => {
  beforeEach(() => render(App))

  it('ajoute et déplace une entrée, signale les versions qui ne la montrent pas', async () => {
    await open()
    await section('Expériences')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    expect(last().work.map((w: Doc) => w.id)).toEqual(['stage', 'job', 'work-1'])
    expect(triggers()).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: "Descendre l'entrée 1" }))
    expect(last().work.map((w: Doc) => w.id)).toEqual(['job', 'stage', 'work-1'])
    expect(last()['x-cv'].versions[0].work).toEqual([{ id: 'stage' }, { id: 'job' }])
    expect(screen.queryByDisplayValue('stage')).toBeNull()
    await section('Projets')
    await openEntry(0)
    expect(screen.getByText('Absente des versions : Airbus Défense')).toBeInTheDocument()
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
    await openEntry(0)
    const first = within(screen.getByRole('group', { name: 'Entrée 1' }))
    await userEvent.click(first.getByRole('button', { name: 'Supprimer la ligne 2' }))
    expect(last().work[0].highlights).toEqual(['A', 'C'])
    await userEvent.click(first.getByRole('button', { name: 'Monter la ligne 2' }))
    expect(last().work[0].highlights).toEqual(['C', 'A'])
    await userEvent.click(first.getByRole('button', { name: 'Ajouter une ligne' }))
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
    expect(dialog).toHaveTextContent('Cette entrée est utilisée par les versions : Version générale. La supprimer partout ?')
    expect((dialog as HTMLDialogElement).open).toBe(true)
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    expect(triggers()).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: "Supprimer l'entrée 1" }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }))
    expect(last().work.map((w: Doc) => w.id)).toEqual(['job'])
    await userEvent.click(screen.getByRole('button', { name: "Supprimer l'entrée 1" }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Son contenu sera perdu.')
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }))
    expect(last().work).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    await userEvent.click(screen.getByRole('button', { name: "Supprimer l'entrée 1" }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(last().work).toEqual([])
  })
})

describe('R6 nouveau profil', () => {
  beforeEach(() => render(App))

  it('part d’un profil vide : aucune erreur tant que le champ Nom n’a pas été quitté vide', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    const name = screen.getByLabelText('Nom (obligatoire)')
    expect(name).toHaveValue('')
    expect(name).toBeRequired()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(name).not.toHaveAttribute('aria-invalid', 'true')
    const preview = screen.getByRole('region', { name: /^Aperçu/ })
    expect(preview).toHaveTextContent("L'aperçu s'affiche dès que votre nom est écrit.")
    await userEvent.click(name)
    await userEvent.tab()
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription('Écrivez votre nom : il est obligatoire.')
    await userEvent.type(name, 'Léa')
    expect(name).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(last().basics.name).toBe('Léa')
  })

  it('un CV neuf ou l’exemple n’est « Pas encore enregistré » ; un fichier ouvert est « Tout est enregistré »', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    expect(screen.getByText('Pas encore enregistré')).toHaveAttribute('data-state', 'unsaved')
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    expect(screen.getByText('Pas encore enregistré')).toBeInTheDocument()
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file(PROFILE))
    expect(screen.getByText('Tout est enregistré')).toHaveAttribute('data-state', 'saved')
  })

  it('sans nom, « Télécharger mon fichier CV » dit quoi faire', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger mon fichier CV' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Écrivez votre nom dans « Mes informations » pour enregistrer le CV.')
  })

  it('demande confirmation s’il y a des modifications non enregistrées', async () => {
    await open()
    await section('Identité')
    await userEvent.type(screen.getByLabelText('Titre'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau CV' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Les modifications non enregistrées seront perdues.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    expect(screen.getByLabelText('Nom (obligatoire)')).toHaveValue('Camille')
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
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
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
    await retype(screen.getByLabelText('Nom (obligatoire)'), '')
    await vi.advanceTimersByTimeAsync(1100)
    expect(disk.written).toHaveLength(1)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('Modifications non enregistrées')).toBeInTheDocument()
  })

  it('Chrome/Edge : un nouveau profil demande où créer le fichier', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess({})
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await userEvent.type(screen.getByLabelText('Nom (obligatoire)'), 'Léa')
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer mon CV' }))
    const picker = (window as unknown as { showSaveFilePicker: ReturnType<typeof vi.fn> }).showSaveFilePicker
    expect(picker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: 'mon-cv.json' }))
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
    await userEvent.click(screen.getByRole('button', { name: 'Télécharger mon fichier CV' }))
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
    await userEvent.upload(screen.getByLabelText('Recharger mon CV'), file(PROFILE))
    const dialog = screen.getByRole('alertdialog', { name: 'Modifications non enregistrées' })
    expect(dialog).toHaveTextContent('Les modifications non enregistrées seront perdues.')
    expect((dialog as HTMLDialogElement).open).toBe(true)
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toHaveFocus()
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(screen.getByLabelText('Titre')).toHaveValue('Dev')
    await userEvent.upload(screen.getByLabelText('Recharger mon CV'), file(PROFILE))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Annuler' }))
    expect(screen.getByLabelText('Titre')).toHaveValue('Dev')
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Continuer' }))
    await section('Identité')
    expect(screen.getByLabelText('Nom (obligatoire)')).toHaveValue('Exemple')
  })

  it('demande lequel garder quand la page a des modifications', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess(PROFILE)
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
    await section('Identité')
    await retype(screen.getByLabelText('Nom (obligatoire)'), '')
    disk.change({ ...PROFILE, basics: { name: 'Autre' } })
    await vi.advanceTimersByTimeAsync(1100)
    const dialog = await screen.findByRole('alertdialog', { name: 'Fichier modifié' })
    expect(dialog).toHaveTextContent('Le fichier a changé sur le disque.')
    expect(within(dialog).getByRole('button', { name: 'Garder mes modifications' })).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Recharger le fichier' }))
    expect(screen.getByLabelText('Nom (obligatoire)')).toHaveValue('Autre')
    await userEvent.type(screen.getByLabelText('Titre'), 'x')
    disk.change({ ...PROFILE, basics: { name: 'Encore' } })
    await vi.advanceTimersByTimeAsync(1100)
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Garder mes modifications' }))
    await waitFor(() => expect(disk.written.at(-1)).toContain('"label": "x"'))
    expect(screen.getByLabelText('Nom (obligatoire)')).toHaveValue('Autre')
  })

  it('sans modification en cours, recharge seule', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const disk = directAccess(PROFILE)
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
    await section('Identité')
    disk.change({ ...PROFILE, basics: { name: 'Autre' } })
    await vi.advanceTimersByTimeAsync(1100)
    await waitFor(() => expect(screen.getByLabelText('Nom (obligatoire)')).toHaveValue('Autre'))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})

describe('refonte R3 en-tête', () => {
  const header = () => screen.getByRole('banner')

  it('nom du profil, ou « Nouveau CV »', async () => {
    render(App)
    await open()
    expect(within(header()).getByRole('heading', { level: 1 })).toHaveTextContent('Camille')
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau CV' }))
    expect(within(header()).getByRole('heading', { level: 1 })).toHaveTextContent('Nouveau CV')
  })

  it('état d’enregistrement toujours visible, selon l’accès au fichier', async () => {
    render(App)
    await open()
    expect(header()).toHaveTextContent('Tout est enregistré')
    await section('Identité')
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    expect(header()).toHaveTextContent('Modifications non téléchargées')
    cleanup()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    directAccess(PROFILE)
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
    await section('Identité')
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    expect(header()).toHaveTextContent('Enregistrement…')
    await vi.advanceTimersByTimeAsync(1100)
    await waitFor(() => expect(header()).toHaveTextContent('Tout est enregistré'))
    await userEvent.type(screen.getByLabelText('Titre'), 'PANNE')
    expect(screen.getByRole('alert')).toHaveTextContent('Aperçu impossible')
    expect(header()).toHaveTextContent('Enregistrement…')
    await vi.advanceTimersByTimeAsync(1100)
    await waitFor(() => expect(header()).toHaveTextContent('Tout est enregistré'))
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau CV' }))
    await userEvent.type(screen.getByLabelText('Nom (obligatoire)'), 'Léa')
    expect(header()).toHaveTextContent('Modifications non enregistrées')
  })

  it('pastille : verte enregistré, grise en cours, orange à enregistrer, rouge si l’écriture échoue', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    directAccess(PROFILE)
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
    const state = () => header().querySelector('.save-state')!
    expect(state()).toHaveAttribute('data-state', 'saved')
    const [handle] = await (window as unknown as { showOpenFilePicker: () => Promise<any[]> }).showOpenFilePicker()
    handle.createWritable = async () => {
      throw new Error('disque plein')
    }
    await section('Identité')
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    expect(state()).toHaveAttribute('data-state', 'saving')
    await vi.advanceTimersByTimeAsync(1100)
    await waitFor(() => expect(state()).toHaveAttribute('data-state', 'failed'))
    expect(screen.getByRole('alert')).toHaveTextContent('Enregistrement impossible')
    await retype(screen.getByLabelText('Nom (obligatoire)'), '')
    expect(state()).toHaveAttribute('data-state', 'unsaved')
  })
})

describe('R9 entrées repliées', () => {
  beforeEach(() => render(App))

  it('aucune ouverte à l’arrivée, une seule ouverte à la fois', async () => {
    await open()
    await section('Expériences')
    expect(triggers().map((t) => t.getAttribute('aria-expanded'))).toEqual(['false', 'false'])
    expect(screen.queryByLabelText('Poste')).toBeNull()
    await openEntry(1)
    expect(screen.getByLabelText('Poste')).toHaveValue('Employée')
    await openEntry(0)
    expect(triggers().map((t) => t.getAttribute('aria-expanded'))).toEqual(['true', 'false'])
    expect(screen.getByLabelText('Poste')).toHaveValue('Stagiaire')
    await openEntry(0)
    expect(screen.queryByLabelText('Poste')).toBeNull()
    await section('Projets')
    await section('Expériences')
    expect(triggers().map((t) => t.getAttribute('aria-expanded'))).toEqual(['false', 'false'])
  })

  it('une entrée ajoutée s’ouvre, et suit son déplacement', async () => {
    await open()
    await section('Expériences')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    expect(triggers().map((t) => t.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'true'])
    expect(triggers()[2]).toHaveTextContent('Entrée sans titre')
    await userEvent.click(screen.getByRole('button', { name: "Monter l'entrée 3" }))
    expect(triggers().map((t) => t.getAttribute('aria-expanded'))).toEqual(['false', 'true', 'false'])
  })

  it('boutons à icône, avec un nom et désactivés quand ils sont sans effet', async () => {
    await open()
    await section('Expériences')
    const up = screen.getByRole('button', { name: "Monter l'entrée 1" })
    expect(up).toBeDisabled()
    expect(up.textContent?.trim()).toBe('')
    expect(up.querySelector('svg')).not.toBeNull()
    expect(screen.getByRole('button', { name: "Descendre l'entrée 2" })).toBeDisabled()
    await openEntry(0)
    const bullet = screen.getByRole('button', { name: 'Supprimer la ligne 1' })
    expect(bullet.textContent?.trim()).toBe('')
    expect(screen.getByRole('button', { name: 'Monter la ligne 1' })).toBeDisabled()
  })
})

describe('ce que vous avez fait', () => {
  it('un titre, un conseil et un exemple propre à la rubrique disent quoi écrire', async () => {
    render(App)
    await open()
    for (const [name, example] of [
      ['Expériences', 'Ex. : Accueil et conseil de 50 clients par jour'],
      ['Projets', 'Ex. : Création du site avec React, utilisé par 200 étudiants'],
    ]) {
      await section(name)
      await openEntry(0)
      const lines = within(screen.getByRole('group', { name: 'Ce que vous avez fait' }))
      expect(lines.getByText(/^Une action par ligne, 2 à 4 lignes\./)).toBeVisible()
      if (!lines.queryByLabelText('Ligne 1')) await userEvent.click(lines.getByRole('button', { name: 'Ajouter une ligne' }))
      expect(lines.getByLabelText('Ligne 1')).toHaveAttribute('placeholder', example)
    }
  })
})

describe('exemples et contrôle des champs', () => {
  beforeEach(() => render(App))

  it('un exemple dans chaque champ ; l’erreur attend qu’on quitte le champ', async () => {
    await open()
    await section('Identité')
    const email = screen.getByLabelText('E-mail')
    expect(email).toHaveAttribute('placeholder', 'Ex. : camille.martin@exemple.fr')
    await retype(email, 'camille@')
    expect(email).not.toHaveAttribute('aria-invalid', 'true')
    await userEvent.tab()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription(/camille\.martin@exemple\.fr/)
    expect(last().basics.email).toBe('camille@')
    await retype(email, 'camille@exemple.fr')
    expect(email).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('téléphone : la France par défaut, l’indicatif ajouté pour un autre pays', async () => {
    await open()
    await section('Identité')
    const phone = screen.getByRole('group', { name: 'Téléphone' })
    const country = within(phone).getByRole('combobox', { name: 'Pays' })
    const number = within(phone).getByRole('textbox', { name: 'Numéro' })
    expect(country).toHaveValue('FR')
    expect(number).toHaveAttribute('placeholder', 'Ex. : 06 12 34 56 78')
    await userEvent.selectOptions(country, 'BE')
    await retype(number, '0470 12 34 56')
    expect(last().basics.phone).toBe('+32 470 12 34 56')
  })

  it('téléphone : un numéro étranger se relit avec son pays, un numéro faux est signalé', async () => {
    await open({ basics: { name: 'Camille MARTIN', phone: '+41 79 123 45 67' } })
    await section('Identité')
    const phone = screen.getByRole('group', { name: 'Téléphone' })
    expect(within(phone).getByRole('combobox', { name: 'Pays' })).toHaveValue('CH')
    const number = within(phone).getByRole('textbox', { name: 'Numéro' })
    expect(number).toHaveValue('79 123 45 67')
    await userEvent.selectOptions(within(phone).getByRole('combobox', { name: 'Pays' }), 'FR')
    await retype(number, '06 12')
    await userEvent.tab()
    expect(number).toHaveAttribute('aria-invalid', 'true')
    expect(number).toHaveAccessibleDescription(/10 chiffres/)
  })
})

describe('finitions R2 avancement et suite', () => {
  beforeEach(() => render(App))
  const rubrics = () => screen.getByRole('navigation', { name: 'Rubriques' })

  it('coche les rubriques remplies, dans la colonne et la liste « Rubrique »', async () => {
    await open()
    expect(within(rubrics()).getByRole('button', { name: 'Expériences, remplie' })).toBeInTheDocument()
    expect(within(rubrics()).getByRole('button', { name: 'Identité, remplie' })).toBeInTheDocument()
    expect(within(rubrics()).getByRole('button', { name: 'Formations' })).toBeInTheDocument()
    const options = [...(screen.getByLabelText('Rubrique') as HTMLSelectElement).options].map((o) => o.text)
    expect(options).toContain('Expériences ✓')
    expect(options).toContain('Formations')
  })

  it('Identité sans nom : pas de coche ni de « Voir mes versions » ; avec le nom, le bouton mène à « Mes versions »', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    expect(within(rubrics()).getByRole('button', { name: 'Identité' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voir mes versions' })).toBeNull()
    await userEvent.type(screen.getByLabelText('Nom (obligatoire)'), 'Martin')
    expect(within(rubrics()).getByRole('button', { name: 'Identité, remplie' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Voir mes versions' }))
    expect(location.hash).toBe('#/versions')
  })
})
