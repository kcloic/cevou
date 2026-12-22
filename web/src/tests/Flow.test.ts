import { fireEvent, render, screen, cleanup, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, any>

const previewed = vi.fn()
const exported = vi.fn()

function parse(json: string): Doc {
  return JSON.parse(json)
}

function change(json: string, edit: (d: Doc) => void): string {
  const d = parse(json)
  edit(d)
  return JSON.stringify(d)
}

function all(d: Doc): Doc[] {
  return d['x-cv']?.versions ?? [{ id: 'default' }]
}

function slug(name: string): string {
  const id = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  if (!id) throw 'Donnez un nom à la version (au moins une lettre ou un chiffre).'
  return id
}

function free(d: Doc, name: string): string {
  const wanted = slug(name)
  const taken = all(d).map((v) => v.id)
  let id = wanted
  for (let n = 2; taken.includes(id); n++) id = `${wanted}-${n}`
  return id
}

vi.mock('../lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => '{"basics":{"name":"X"}}',
    emptyProfile: () => JSON.stringify({ basics: { name: '' } }),
    profile: (json: string) => {
      if (!parse(json).basics?.name) throw 'Nom manquant'
      return {
      versions: all(parse(json)).map((v) => ({
        id: v.id,
        name: v.name ?? (v.id === 'default' ? 'Version générale' : v.id),
        template: v.template ?? 'simple',
      })),
      templates: [
        { id: 'simple', name: 'Simple' },
        { id: 'creatif', name: 'Créatif' },
      ],
      photo: null,
      }
    },
    preview: (json: string, version: string, template: string) => {
      previewed(json, version)
      if (version === 'casse' || !parse(json).basics?.name) throw 'Aperçu impossible'
      return [`<svg data-v="${version}" data-t="${template}"/>`]
    },
    exportPdf: (_json: string, version: string, template: string) => {
      exported(version, template)
      return new Uint8Array([37, 80, 68, 70])
    },
    fileName: (_json: string, version: string) => `CV_${version}.pdf`,
    withIds: (json: string) => json,
    nameParts: (json: string) => ['', parse(json).basics?.name ?? ''],
    languageNames: () => [],
    canonicalLanguage: () => undefined,
    normalize: (json: string) => json,
    summaryOf: (json: string, version: string) => (all(parse(json)).find((v) => v.id === version)?.summary ?? null),
    missingFrom: () => [],
    usedBy: () => [],
    versionId: (json: string, name: string) => free(parse(json), name),
    addVersion: (json: string, from: string, name: string) =>
      change(json, (d) => d['x-cv'].versions.push({ id: free(d, name), name, base: from })),
    renameVersion: (json: string, id: string, name: string) =>
      change(json, (d) => {
        const v = all(d).find((v) => v.id === id)!
        if (id !== 'default') v.id = slug(name)
        v.name = name
      }),
    heirsOf: (json: string, id: string) =>
      all(parse(json))
        .filter((v) => v.base === id)
        .map((v) => v.id),
    removeVersion: (json: string, id: string) =>
      change(json, (d) => (d['x-cv'].versions = all(d).filter((v) => v.id !== id))),
    baseChoices: (json: string, id: string) =>
      all(parse(json))
        .map((v) => v.id)
        .filter((v) => v !== id),
    setVersionField: (json: string, version: string, key: string, value: string | null) =>
      change(json, (d) => {
        const v = all(d).find((v) => v.id === version)!
        if (value) v[key] = value
        else delete v[key]
      }),
    contentOf: () => JSON.stringify({ own: false, shown: [] }),
    jobsOf: () => JSON.stringify({ jobs: [], origin: 'none' }),
    searchJobs: () => JSON.stringify({ found: [], total: 0 }),
    coverageOf: (_json: string, _version: string, offer: string) => {
      if (offer.includes('PANNE')) throw 'Score impossible'
      return JSON.stringify({
        percentage: offer.includes('Java') ? 80 : null,
        present: [],
        missing: [],
        toCheck: [],
        jobMissing: [],
      })
    },
    offerMarks: () => '[]',
    suggestVersion: (json: string, from: string, name: string, offer: string) => {
      const d = parse(json)
      const id = free(d, name)
      delete all(d).find((v) => v.id === from)!.offerText
      d['x-cv'].versions.push({ id, name, base: from, offerText: offer })
      return JSON.stringify({ json: JSON.stringify(d), id, notice: null })
    },
    setSetting: (json: string) => json,
    palette: () => [],
    defaultTitles: () => ({}),
    settingsOf: () =>
      JSON.stringify({ values: { template: 'simple', sections: [] }, origins: {}, elsewhere: {}, templatePhoto: false }),
  },
}))

const { default: App } = await import('../App.svelte')

const PROFILE = {
  basics: { name: 'Camille MARTIN', summary: 'Résumé général' },
  'x-cv': {
    summaries: [{ id: 'dev', text: 'Résumé développeur' }],
    versions: [
      { id: 'default' },
      { id: 'backend', name: 'Backend', base: 'default', offerText: 'Stage Java', summary: 'dev' },
      { id: 'globex', name: 'Globex', base: 'backend', offer: 'https://www.globex.fr/offres/42', offerText: 'Boulanger' },
    ],
  },
}

function last(): Doc {
  return parse(previewed.mock.calls.at(-1)![0])
}

async function open(content: object = PROFILE) {
  const file = new File([JSON.stringify(content)], 'mon-cv.json', { type: 'application/json' })
  await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file)
}

async function travel(step: () => void) {
  const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
  step()
  await arrived
  await tick()
}

const tab = (name: string) => screen.getByRole('tab', { name })
const versionsButton = () => within(screen.getByRole('banner')).getByRole('button', { name: 'Mes versions' })

async function versionsPage() {
  await userEvent.click(versionsButton())
}

beforeEach(() => {
  previewed.mockClear()
  exported.mockClear()
  history.replaceState(null, '', '/')
  render(App)
})

afterEach(() => cleanup())


const address = () => location.hash
const tabNamed = (name: string) => screen.getByRole('tab', { name })

async function openVersion(id: string) {
  await userEvent.click(screen.getByRole('link', { name: 'Mes versions' }))
  await userEvent.click(screen.getByRole('button', { name: `Ouvrir ${id}` }))
}

describe('la liste « Version » sépare la générale des autres', () => {
  const GENERAL = { id: 'default' }
  const ACME = { id: 'acme', name: 'Acme' }
  const GLOBEX = { id: 'globex', name: 'Globex' }

  it.each([
    [[ACME, GENERAL, GLOBEX], ['Version générale'], ['Acme', 'Globex']],
    [[GENERAL], ['Version générale'], null],
    [[ACME, GLOBEX], ['Acme', 'Globex'], null],
  ])('%j', async (versions, alone, grouped) => {
    await open({ basics: { name: 'A' }, 'x-cv': { versions } })
    await openVersion(alone[0])
    const select = screen.getByLabelText('Version') as HTMLSelectElement
    const texts = (from: Element, selector: string) => [...from.querySelectorAll(selector)].map((o) => o.textContent)
    expect(texts(select, ':scope > option')).toEqual(alone)
    const groups = [...select.querySelectorAll('optgroup')]
    expect(groups.map((g) => [g.label, texts(g, 'option')])).toEqual(grouped ? [['Autres versions', grouped]] : [])
    expect(select.options[0].text).toBe(alone[0])
    const last = select.options[select.options.length - 1]
    await userEvent.selectOptions(select, last.value)
    expect(address()).toBe(`#/versions/${last.value}/offre`)
  })
})

describe('R5 une version ouverte', () => {
  it('fil d’Ariane, titre, trois onglets ; ouverture sur « Offre »', async () => {
    await open()
    await openVersion('Globex')
    expect(address()).toBe('#/versions/globex/offre')
    const crumbs = screen.getByRole('navigation', { name: "Fil d'Ariane" })
    expect(within(crumbs).getByRole('link', { name: 'Mes versions' })).toHaveAttribute('href', '#/versions')
    expect(within(crumbs).getByLabelText('Version')).toHaveValue('globex')
    expect(screen.getByRole('heading', { level: 1, name: 'Globex' })).toBeInTheDocument()
    const tabs = within(screen.getByRole('tablist')).getAllByRole('tab').map((t) => t.textContent?.trim())
    expect(tabs).toEqual(['Offre', 'Contenu', 'Mise en page'])
    expect(tabNamed('Offre')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText("Collez l'annonce")).toHaveValue('Boulanger')
    expect(screen.getByText("Détails de l'offre")).toBeInTheDocument()
    expect(previewed).toHaveBeenLastCalledWith(expect.any(String), 'globex')
  })

  it('la liste « Version » change de version en gardant l’onglet', async () => {
    await open()
    await openVersion('Globex')
    await userEvent.click(tabNamed('Contenu'))
    expect(address()).toBe('#/versions/globex/contenu')
    await userEvent.selectOptions(screen.getByLabelText('Version'), 'backend')
    expect(address()).toBe('#/versions/backend/contenu')
    expect(screen.getByRole('heading', { level: 1, name: 'Backend' })).toBeInTheDocument()
    expect(tabNamed('Contenu')).toHaveAttribute('aria-selected', 'true')
  })

  it('les flèches passent d’un onglet à l’autre, en boucle', async () => {
    await open()
    await openVersion('Globex')
    tabNamed('Offre').focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(tabNamed('Contenu')).toHaveFocus()
    expect(address()).toBe('#/versions/globex/contenu')
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(tabNamed('Mise en page')).toHaveFocus()
    expect(address()).toBe('#/versions/globex/mise-en-page')
  })

  it('« Contenu » : le résumé de la version en premier, puis ce qu’elle montre', async () => {
    await open()
    await openVersion('Backend')
    await userEvent.click(tabNamed('Contenu'))
    const panel = screen.getByRole('tabpanel')
    const summary = within(panel).getByRole('textbox', { name: 'Texte du résumé' })
    expect(summary).toHaveValue('Résumé développeur')
    const shows = within(panel).getByRole('heading', { name: 'Ce que montre cette version' })
    expect(summary.compareDocumentPosition(shows) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await userEvent.type(summary, ' Java')
    expect(last()['x-cv'].summaries[0].text).toBe('Résumé développeur Java')
    await userEvent.selectOptions(screen.getByLabelText('Version'), 'default')
    expect(within(screen.getByRole('tabpanel')).getByRole('textbox', { name: 'Texte du résumé' })).toHaveValue('')
  })

  it('« Mise en page » : l’actuelle étape 3', async () => {
    await open()
    await openVersion('Globex')
    await userEvent.click(tabNamed('Mise en page'))
    expect(within(screen.getByRole('tabpanel')).getByLabelText('Modèle')).toBeInTheDocument()
  })

  it('« Précédent » et « Suivant » refont le chemin', async () => {
    await open()
    await openVersion('Globex')
    await userEvent.click(tabNamed('Contenu'))
    await travel(() => history.back())
    expect(address()).toBe('#/versions/globex/offre')
    expect(tabNamed('Offre')).toHaveAttribute('aria-selected', 'true')
    await travel(() => history.back())
    expect(address()).toBe('#/versions')
    await travel(() => history.forward())
    await travel(() => history.forward())
    expect(tabNamed('Contenu')).toHaveAttribute('aria-selected', 'true')
  })

  it('adresse d’une version inconnue → « Mes versions » ; sans CV → accueil', async () => {
    await open()
    await travel(() => (location.hash = '#/versions/xyz/offre'))
    expect(address()).toBe('#/versions')
    await openVersion('Globex')
    await travel(() => (location.hash = '#/versions/globex/apercu'))
    expect(address()).toBe('#/versions')
    expect(screen.getByRole('heading', { level: 1, name: 'Mes versions' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Mes versions' })).toBeInTheDocument()
    cleanup()
    history.replaceState(null, '', '#/versions/globex/offre')
    render(App)
    expect(address()).toBe('#/')
  })

  it('une version créée depuis « Offre » s’ouvre sur son onglet « Offre »', async () => {
    await open()
    await openVersion('Backend')
    await userEvent.click(screen.getByRole('button', { name: 'Créer une version pour cette offre' }))
    await userEvent.type(screen.getByLabelText('Nom de la version'), 'Airbus')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(address()).toBe('#/versions/airbus/offre')
    expect(screen.getByRole('heading', { level: 1, name: 'Airbus' })).toBeInTheDocument()
  })

  it('renommer la version, puis la rouvrir, donne la nouvelle adresse', async () => {
    await open()
    await userEvent.click(screen.getByRole('link', { name: 'Mes versions' }))
    const menu = document.querySelector('summary[aria-label="Actions pour Globex"]') as HTMLElement
    await userEvent.click(menu)
    await userEvent.click(within(menu.parentElement!).getByRole('button', { name: 'Renommer…' }))
    const field = within(screen.getByRole('dialog')).getByLabelText('Nom de la version')
    await userEvent.clear(field)
    await userEvent.type(field, 'Globex Lyon{Enter}')
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Globex Lyon' }))
    expect(address()).toBe('#/versions/globex-lyon/offre')
  })
})

describe('R1 en-tête à deux niveaux', () => {
  const banner = () => screen.getByRole('banner')
  const mainNav = () => within(banner()).getByRole('navigation', { name: 'Navigation principale' })
  const currentLink = () => within(mainNav()).getAllByRole('link').find((a) => a.getAttribute('aria-current') === 'page')?.textContent

  it('logo, nom et état, navigation, Fichier, PDF ; plus de liste « Version » ni d’étapes', async () => {
    await open()
    await userEvent.click(within(banner()).getByRole('link', { name: 'Mes informations' }))
    const order = [...banner().querySelectorAll('a, h1, summary, button.btn')].map((e) => e.textContent?.trim())
    expect(order.slice(0, 5)).toEqual(['cv-outil', 'Camille MARTIN', 'Mes informations', 'Mes versions', 'Fichier'])
    expect(order[5]).toMatch(/^Télécharger le PDF/)
    expect(order).toHaveLength(6)
    expect(within(mainNav()).getByRole('link', { name: 'Mes informations' })).toHaveAttribute('href', '#/informations/identite')
    expect(within(mainNav()).getByRole('link', { name: 'Mes versions' })).toHaveAttribute('href', '#/versions')
    expect(within(banner()).queryByLabelText('Version')).toBeNull()
    expect(screen.queryByRole('tablist', { name: 'Étapes' })).toBeNull()
    expect(screen.queryByRole('tab', { name: /^\d/ })).toBeNull()
  })

  it('le lien de la page courante est marqué ; dans une version, c’est « Mes versions »', async () => {
    await open()
    expect(currentLink()).toBe('Mes versions')
    await userEvent.click(within(mainNav()).getByRole('link', { name: 'Mes informations' }))
    expect(currentLink()).toBe('Mes informations')
    await openVersion('Globex')
    expect(currentLink()).toBe('Mes versions')
  })

  it('PDF : absent de « Mes versions » ; ailleurs, la version de l’aperçu', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:pdf')
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await open()
    expect(within(banner()).queryByRole('button', { name: /^Télécharger le PDF/ })).toBeNull()
    await openVersion('Globex')
    await userEvent.click(within(banner()).getByRole('button', { name: 'Télécharger le PDF de Globex' }))
    expect(exported).toHaveBeenLastCalledWith('globex', 'simple')
    await userEvent.click(within(mainNav()).getByRole('link', { name: 'Mes informations' }))
    await userEvent.click(within(banner()).getByRole('button', { name: 'Télécharger le PDF de Globex' }))
    expect(exported).toHaveBeenLastCalledWith('globex', 'simple')
    click.mockRestore()
  })
})

describe('R2 où l’on arrive', () => {
  it('ouvrir un fichier ou l’exemple → « Mes versions » ; créer un CV → « Mes informations »', async () => {
    await open()
    expect(address()).toBe('#/versions')
    cleanup()
    history.replaceState(null, '', '/')
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    expect(address()).toBe('#/versions')
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau CV' }))
    expect(address()).toBe('#/informations/identite')
    cleanup()
    history.replaceState(null, '', '/')
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    expect(address()).toBe('#/informations/identite')
  })

  it('« Recharger mon CV » garde la page ; la version ouverte disparue mène à « Mes versions »', async () => {
    await open()
    await openVersion('Globex')
    await userEvent.click(tabNamed('Contenu'))
    const reload = () => screen.getByLabelText('Recharger mon CV')
    await userEvent.upload(reload(), new File([JSON.stringify(PROFILE)], 'mon-cv.json', { type: 'application/json' }))
    expect(address()).toBe('#/versions/globex/contenu')
    const without = structuredClone(PROFILE) as Doc
    without['x-cv'].versions.pop()
    await userEvent.upload(reload(), new File([JSON.stringify(without)], 'mon-cv.json', { type: 'application/json' }))
    expect(address()).toBe('#/versions')
  })
})

describe('R3 « Mes informations », à part', () => {
  const toInformation = () => userEvent.click(screen.getByRole('link', { name: 'Mes informations' }))

  it('titre, phrase, rubriques sans « Résumé »', async () => {
    await open()
    await toInformation()
    expect(screen.getByRole('heading', { level: 1, name: 'Mes informations' })).toBeInTheDocument()
    expect(screen.getByText('Remplies une fois, elles servent à toutes vos versions.')).toBeInTheDocument()
    const rubrics = screen.getByRole('navigation', { name: 'Rubriques' })
    expect(within(rubrics).queryByRole('button', { name: 'Résumé' })).toBeNull()
    expect([...(screen.getByLabelText('Rubrique') as HTMLSelectElement).options].map((o) => o.text)).not.toContain('Résumé')
  })

  it('l’aperçu est celui de la dernière version ouverte', async () => {
    await open()
    await toInformation()
    expect(screen.getByRole('region', { name: 'Aperçu : Version générale' })).toBeInTheDocument()
    await openVersion('Globex')
    await toInformation()
    expect(screen.getByRole('region', { name: 'Aperçu : Globex' })).toBeInTheDocument()
    expect(previewed).toHaveBeenLastCalledWith(expect.any(String), 'globex')
  })

  it('sans nom, l’aperçu dit quoi faire', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    expect(screen.getByRole('region', { name: /^Aperçu/ })).toHaveTextContent(
      "L'aperçu s'affiche dès que votre nom est écrit.",
    )
  })
})

describe('R6 titres et aide', () => {
  const pageTitles = () =>
    within(screen.getByRole('main')).getAllByRole('heading', { level: 1 }).map((h) => h.textContent?.trim())

  it('un seul h1 par page, en plus du nom du CV dans l’en-tête', async () => {
    await open()
    expect(within(screen.getByRole('banner')).getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(pageTitles()).toEqual(['Mes versions'])
    await userEvent.click(screen.getByRole('link', { name: 'Mes informations' }))
    expect(pageTitles()).toEqual(['Mes informations'])
    await openVersion('Globex')
    expect(pageTitles()).toEqual(['Globex'])
  })

  it('l’aide décrit le parcours, sans étapes numérotées', async () => {
    await userEvent.click(screen.getByRole('link', { name: 'Comment ça marche ?' }))
    const help = screen.getByRole('region', { name: 'Comment ça marche ?' })
    const text = help.textContent!.replace(/\s+/g, ' ')
    expect(text).toContain('« Mes informations »')
    expect(text).toContain('« Mes versions »')
    expect(text).toContain('« Offre », « Contenu » et « Mise en page »')
    expect(text).not.toMatch(/« ?\d (Mes informations|Adapter|Mise en page)/)
    expect(text).not.toContain('Adapter à une offre')
    expect(text).not.toContain('liste « Version », en haut de la page')
  })
})

describe('finitions R4 choix du résumé collé à son texte', () => {
  it('bloc « Résumé » en tête : « Résumé utilisé » puis « Texte du résumé » ; plus de liste dans « Ce que montre »', async () => {
    await open()
    await openVersion('Backend')
    await userEvent.click(tabNamed('Contenu'))
    const block = screen.getByRole('group', { name: 'Résumé' })
    const fields = [...block.querySelectorAll('select, textarea')]
    expect(fields.map((f) => f.closest('label')?.firstChild?.textContent?.trim())).toEqual(['Résumé utilisé', 'Texte du résumé'])
    expect(within(block).getByLabelText('Résumé utilisé')).toHaveValue('dev')
    const shows = screen.getByRole('heading', { name: 'Ce que montre cette version' })
    expect(block.compareDocumentPosition(shows) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getAllByRole('combobox').filter((c) => /Résumé/.test(c.closest('label')?.textContent ?? ''))).toHaveLength(1)
  })
})

describe('finitions R3 PDF nommé et confirmé', () => {
  let click: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:pdf')
    URL.revokeObjectURL = vi.fn()
    click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  })
  afterEach(() => {
    click.mockRestore()
    vi.useRealTimers()
  })
  const done = (file: string) => screen.queryByText(`PDF « ${file} » téléchargé.`)

  it('le bouton de l’en-tête montre la version de l’aperçu', async () => {
    await open()
    await openVersion('Globex')
    const button = within(screen.getByRole('banner')).getByRole('button', { name: 'Télécharger le PDF de Globex' })
    expect(button.textContent?.trim()).toBe('Télécharger le PDF')
    expect(button).toHaveAttribute('title', 'Version : Globex')
  })

  it('message après le PDF de l’en-tête ou d’une carte, retiré après 5 s', async () => {
    await open()
    await openVersion('Globex')
    vi.useFakeTimers()
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Télécharger le PDF de Globex' }))
    await tick()
    expect(done('CV_globex.pdf')).toHaveAttribute('role', 'status')
    await vi.advanceTimersByTimeAsync(3000)
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Télécharger le PDF de Globex' }))
    await vi.advanceTimersByTimeAsync(3000)
    await tick()
    expect(done('CV_globex.pdf')).toBeInTheDocument()
    await vi.advanceTimersByTimeAsync(2000)
    await tick()
    expect(done('CV_globex.pdf')).toBeNull()
    vi.useRealTimers()
    await userEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: 'Mes versions' }))
    const menu = document.querySelector('summary[aria-label="Actions pour Backend"]') as HTMLElement
    await userEvent.click(menu)
    await userEvent.click(within(menu.parentElement!).getByRole('button', { name: 'Télécharger le PDF' }))
    expect(done('CV_backend.pdf')).toBeInTheDocument()
  })

  it('un échec juste après une réussite retire le message de réussite', async () => {
    await open()
    await openVersion('Globex')
    await userEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Télécharger le PDF de Globex' }))
    expect(done('CV_globex.pdf')).toBeInTheDocument()
    exported.mockImplementationOnce(() => {
      throw 'Export impossible'
    })
    await userEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Télécharger le PDF de Globex' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Export impossible')
    expect(done('CV_globex.pdf')).toBeNull()
  })

  it('sans nom : l’erreur, pas de message de réussite', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await userEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: /^Télécharger le PDF de / }))
    expect(screen.getByRole('alert')).toHaveTextContent('Écrivez votre nom')
    expect(screen.queryByText(/téléchargé\./)).toBeNull()
  })
})
