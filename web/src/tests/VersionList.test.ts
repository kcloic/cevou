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
        name: v.name ?? (v.id === 'default' ? 'Version principale' : v.id),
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
    summaryOf: () => null,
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
    suggestVersion: () => '{}',
    setSetting: (json: string, version: string, key: string, value: string) =>
      change(json, (d) => {
        const v = all(d).find((v) => v.id === version)!
        v.settings = { ...v.settings, [key]: JSON.parse(value) }
      }),
    palette: () => [],
    defaultTitles: () => ({}),
    settingsOf: () =>
      JSON.stringify({ values: { template: 'simple', sections: [] }, origins: {}, elsewhere: {}, templatePhoto: false }),
  },
}))

const { default: App } = await import('../App.svelte')

const PROFILE = {
  basics: { name: 'Camille MARTIN' },
  'x-cv': {
    versions: [
      { id: 'default' },
      { id: 'backend', name: 'Backend', base: 'default', offerText: 'Stage Java' },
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
const lastOpened = () =>
  cards()
    .find((c) => within(c).queryByText('Dernière ouverte'))
    ?.querySelector('h2')?.textContent

async function versionsPage() {
  await userEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: 'Mes versions' }))
}

async function openThenBack(name: string) {
  await userEvent.click(screen.getByRole('button', { name: `Ouvrir ${name}` }))
  await versionsPage()
}

beforeEach(() => {
  previewed.mockClear()
  exported.mockClear()
  history.replaceState(null, '', '/')
  render(App)
})

afterEach(() => cleanup())

describe('R3 accès à la page', () => {
  it('la page a son adresse, son titre et sa phrase', async () => {
    await open()
    await versionsPage()
    expect(location.hash).toBe('#/versions')
    expect(screen.getByRole('heading', { level: 1, name: 'Mes versions' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent(
      'Une version par offre : chacune montre ce qui compte pour ce poste, à partir de vos informations.',
    )
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Retour à mon CV' })).toBeNull()
  })

  it('#/versions sans CV chargé mène à l’accueil', async () => {
    cleanup()
    history.replaceState(null, '', '#/versions')
    render(App)
    expect(location.hash).toBe('#/')
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
  })
})

const cards = () => within(screen.getByRole('list', { name: 'Mes versions' })).getAllByRole('listitem')
const card = (name: string) => cards().find((c) => within(c).queryByRole('heading', { level: 2, name }))!

describe('R4 une carte par version', () => {
  it('une carte par version, dans l’ordre du fichier ; la version affichée est marquée', async () => {
    await open()
    await versionsPage()
    expect(cards().map((c) => within(c).getByRole('heading', { level: 2 }).textContent)).toEqual([
      'Version principale',
      'Backend',
      'Globex',
    ])
    expect(lastOpened()).toBe('Version principale')
    expect(within(card('Backend')).queryByText('Dernière ouverte')).toBeNull()
    await openThenBack('Globex')
    expect(lastOpened()).toBe('Globex')
    expect(card('Backend')).toHaveTextContent('Part de : Version principale')
    expect(card('Globex')).toHaveTextContent('Part de : Backend')
    expect(card('Version principale')).not.toHaveTextContent('Part de')
  })

  it('le site de l’offre et le lien « Ouvrir l’offre », seulement avec un lien', async () => {
    await open()
    await versionsPage()
    expect(card('Globex')).toHaveTextContent('Offre : globex.fr')
    const link = within(card('Globex')).getByRole('link', { name: "Ouvrir l'offre de Globex" })
    expect(link).toHaveAttribute('href', 'https://www.globex.fr/offres/42')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(card('Backend')).toHaveTextContent("Aucun lien d'offre")
    expect(within(card('Backend')).queryByRole('link')).toBeNull()
  })

  it('le score de chaque version, ou ce qui l’empêche', async () => {
    const content = structuredClone(PROFILE) as Doc
    content['x-cv'].versions.push({ id: 'panne', name: 'Panne', offerText: 'PANNE' })
    await open(content)
    await versionsPage()
    expect(card('Backend')).toHaveTextContent("80 % des compétences de l'offre")
    expect(card('Globex')).toHaveTextContent("Aucune compétence connue dans l'annonce")
    expect(card('Version principale')).toHaveTextContent("Pas d'annonce")
    expect(card('Panne')).toHaveTextContent('Score indisponible')
  })

  it('les miniatures arrivent après la liste, dans le modèle de chaque version', async () => {
    const content = structuredClone(PROFILE) as Doc
    content['x-cv'].versions[2].template = 'creatif'
    content['x-cv'].versions.push({ id: 'casse', name: 'Cassée' })
    await open(content)
    await userEvent.click(screen.getByRole('link', { name: 'Mes informations' }))
    await versionsPage()
    expect(within(card('Globex')).queryByRole('img')).toBeNull()
    const thumbnail = await within(card('Globex')).findByRole('img', { name: 'Aperçu de la version Globex' })
    expect(decodeURIComponent(thumbnail.getAttribute('src')!)).toContain('data-v="globex" data-t="creatif"')
    expect(await within(card('Cassée')).findByText('Aperçu indisponible')).toBeInTheDocument()
  })
})

describe('R6 nouvelle version', () => {
  async function startNew() {
    await open()
    await versionsPage()
    await userEvent.click(screen.getByRole('button', { name: 'Nouvelle version' }))
    return screen.getByRole('dialog', { name: 'Nouvelle version' })
  }

  it('la boîte demande le nom, le point de départ et le modèle', async () => {
    const dialog = await startNew()
    expect(within(dialog).getByLabelText('Nom de la version')).toHaveFocus()
    const from = within(dialog).getByLabelText('Partir de la version') as HTMLSelectElement
    expect([...from.options].map((o) => o.text)).toEqual(['Version principale', 'Backend', 'Globex'])
    expect(from).toHaveValue('default')
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Créer' })).toBeInTheDocument()
  })

  it('« Airbus » parti de Backend est ajoutée en fin de liste et affichée ; le focus va sur « Ouvrir Airbus »', async () => {
    const dialog = await startNew()
    await userEvent.type(within(dialog).getByLabelText('Nom de la version'), 'Airbus')
    await userEvent.selectOptions(within(dialog).getByLabelText('Partir de la version'), 'backend')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }))
    expect(all(last()).at(-1)).toEqual({ id: 'airbus', name: 'Airbus', base: 'backend' })
    expect(lastOpened()).toBe('Airbus')
    expect(location.hash).toBe('#/versions')
    expect(screen.getByRole('button', { name: 'Ouvrir Airbus' })).toHaveFocus()
  })

  it('nom vide : message dans la boîte, rien n’est créé ; nom déjà pris : identifiant suffixé', async () => {
    let dialog = await startNew()
    const before = previewed.mock.calls.length
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Donnez un nom à la version (au moins une lettre ou un chiffre).',
    )
    expect(previewed.mock.calls.length).toBe(before)
    await userEvent.type(within(dialog).getByLabelText('Nom de la version'), 'Globex')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }))
    expect(all(last()).at(-1)!.id).toBe('globex-2')
    dialog = screen.queryByRole('dialog')!
    expect(dialog).toBeNull()
  })

  it('« Créer pour une offre » ouvre la version principale sur « Offre »', async () => {
    await open()
    await versionsPage()
    await openThenBack('Backend')
    await userEvent.click(screen.getByRole('button', { name: 'Créer pour une offre' }))
    expect(location.hash).toBe('#/versions/default/offre')
    expect(screen.getByLabelText('Version')).toHaveValue('default')
    expect(screen.getByLabelText("Collez l'annonce")).toBeInTheDocument()
  })

  it('« Modèle » : comme la version de départ par défaut, ou un modèle écrit dans la version', async () => {
    let dialog = await startNew()
    const model = within(dialog).getByLabelText('Modèle') as HTMLSelectElement
    expect([...model.options].map((o) => o.text)).toEqual(['Comme la version de départ', 'Simple', 'Créatif'])
    expect(model).toHaveValue('')
    await userEvent.type(within(dialog).getByLabelText('Nom de la version'), 'Airbus')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }))
    expect(all(last()).at(-1)).not.toHaveProperty('settings')
    await userEvent.click(screen.getByRole('button', { name: 'Nouvelle version' }))
    dialog = screen.getByRole('dialog', { name: 'Nouvelle version' })
    await userEvent.type(within(dialog).getByLabelText('Nom de la version'), 'Thales')
    await userEvent.selectOptions(within(dialog).getByLabelText('Modèle'), 'creatif')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Créer' }))
    expect(all(last()).at(-1)).toMatchObject({ id: 'thales', settings: { template: 'creatif' } })
  })

})

describe('R8 clavier', () => {
  it('Tab atteint les actions de la page, puis celles de chaque carte', async () => {
    await open()
    await versionsPage()
    within(screen.getByRole('banner')).getByRole('link', { name: 'Mes versions' }).focus()
    const reached: string[] = []
    while (reached.length < 10) {
      await userEvent.tab()
      const el = document.activeElement as HTMLElement
      if (!el.closest('.menu-item')) reached.push(el.getAttribute('aria-label') ?? el.textContent!.trim())
    }
    expect(reached).toEqual([
      'Fichier',
      'Nouvelle version',
      'Créer pour une offre',
      'Ouvrir Version principale',
      'Actions pour Version principale',
      'Ouvrir Backend',
      'Actions pour Backend',
      "Ouvrir l'offre de Globex",
      'Ouvrir Globex',
      'Actions pour Globex',
    ])
  })
})

describe('R7 renommer, supprimer, télécharger le PDF', () => {
  const menuOf = (name: string) =>
    within(card(name)).getByRole('group', { name: `Actions pour ${name}` }).closest('details') as HTMLDetailsElement
  const summaryOf = (name: string) => menuOf(name).querySelector('summary')!
  const itemsOf = (name: string) => within(menuOf(name)).queryAllByRole('button').map((b) => b.textContent?.trim())

  async function act(name: string, item: string) {
    await userEvent.click(summaryOf(name))
    await userEvent.click(within(menuOf(name)).getByRole('button', { name: item }))
  }

  it('menu « Actions pour Globex » : trois choix, au clavier comme « Fichier »', async () => {
    await open()
    await versionsPage()
    expect(summaryOf('Globex')).toHaveAccessibleName('Actions pour Globex')
    expect(itemsOf('Globex')).toEqual(['Renommer…', 'Télécharger le PDF', 'Supprimer la version…'])
    summaryOf('Globex').focus()
    await userEvent.keyboard('{Enter}')
    expect(menuOf('Globex').open).toBe(true)
    expect(within(menuOf('Globex')).getByRole('button', { name: 'Renommer…' })).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(within(menuOf('Globex')).getByRole('button', { name: 'Supprimer la version…' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(menuOf('Globex').open).toBe(false)
    expect(summaryOf('Globex')).toHaveFocus()
  })

  it('se ferme quand le focus le quitte ou au clic ailleurs, pas au clic sur un choix ; un groupe nommé', async () => {
    await open()
    await versionsPage()
    await userEvent.click(summaryOf('Globex'))
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.pointerDown(within(menuOf('Globex')).getByRole('button', { name: 'Renommer…' }))
    await tick()
    expect(menuOf('Globex').open).toBe(true)
    fireEvent.pointerDown(screen.getByRole('heading', { level: 1, name: 'Mes versions' }))
    await tick()
    expect(menuOf('Globex').open).toBe(false)
    await userEvent.click(summaryOf('Globex'))
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Backend' }).closest('li')!.querySelector('summary')!)
    expect(menuOf('Globex').open).toBe(false)
  })

  it('« Renommer… » : nom actuel, mêmes règles ; la carte montre le nouveau nom, la version affichée ne change pas', async () => {
    await open()
    await versionsPage()
    await act('Globex', 'Renommer…')
    const dialog = screen.getByRole('dialog', { name: 'Renommer' })
    const field = within(dialog).getByLabelText('Nom de la version')
    expect(field).toHaveValue('Globex')
    await userEvent.clear(field)
    await userEvent.type(field, '!!')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Valider' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Donnez un nom à la version')
    await userEvent.clear(field)
    await userEvent.type(field, 'Globex Lyon')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Valider' }))
    expect(card('Globex Lyon')).toBeDefined()
    expect(all(last()).map((v) => v.id)).toEqual(['default', 'backend', 'globex-lyon'])
    expect(lastOpened()).toBe('Version principale')
  })

  it('renommer la version affichée la garde affichée', async () => {
    await open()
    await versionsPage()
    await openThenBack('Globex')
    await act('Globex', 'Renommer…')
    const field = within(screen.getByRole('dialog')).getByLabelText('Nom de la version')
    await userEvent.clear(field)
    await userEvent.type(field, 'Globex Lyon')
    await userEvent.keyboard('{Enter}')
    expect(lastOpened()).toBe('Globex Lyon')
  })

  it('« Supprimer la version… » : absent pour la principale et la dernière version ; toujours confirmé', async () => {
    await open()
    await versionsPage()
    expect(itemsOf('Version principale')).not.toContain('Supprimer la version…')
    await act('Backend', 'Supprimer la version…')
    let dialog = screen.getByRole('alertdialog', { name: 'Supprimer la version' })
    expect(dialog.textContent!.replace(/\s+/g, ' ')).toContain(
      'Supprimer « Backend » ? Son annonce et ses choix seront perdus. Cette version sert de base à : Globex.',
    )
    expect(within(dialog).getByRole('button', { name: 'Annuler' })).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    expect(all(last())).toHaveLength(3)
    await act('Globex', 'Supprimer la version…')
    dialog = screen.getByRole('alertdialog', { name: 'Supprimer la version' })
    expect(dialog.textContent!.replace(/\s+/g, ' ')).toContain('Supprimer « Globex » ? Son annonce et ses choix seront perdus.')
    expect(dialog).not.toHaveTextContent('sert de base')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(all(last())).toHaveLength(3)
    await act('Globex', 'Supprimer la version…')
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }))
    expect(all(last()).map((v) => v.id)).toEqual(['default', 'backend'])
    cleanup()
    render(App)
    await open({ basics: { name: 'A' }, 'x-cv': { versions: [{ id: 'perso', name: 'Perso' }] } })
    await versionsPage()
    expect(itemsOf('Perso')).not.toContain('Supprimer la version…')
  })

  it('supprimer la version affichée affiche la version principale', async () => {
    await open()
    await versionsPage()
    await openThenBack('Globex')
    await act('Globex', 'Supprimer la version…')
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }))
    expect(lastOpened()).toBe('Version principale')
  })

  it('« Télécharger le PDF » : fichier de cette version, dans son modèle, sans changer la version affichée', async () => {
    const names: string[] = []
    URL.createObjectURL = vi.fn(() => 'blob:pdf')
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    const content = structuredClone(PROFILE) as Doc
    content['x-cv'].versions[2].template = 'creatif'
    await open(content)
    await versionsPage()
    await act('Globex', 'Télécharger le PDF')
    expect(exported).toHaveBeenLastCalledWith('globex', 'creatif')
    expect(names).toEqual(['CV_globex.pdf'])
    expect(lastOpened()).toBe('Version principale')
    click.mockRestore()
  })

  it('nouveau CV sans nom : la carte s’affiche, aperçu indisponible, « Télécharger le PDF » dit quoi faire', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await versionsPage()
    expect(await within(card('Version principale')).findByText('Aperçu indisponible')).toBeInTheDocument()
    await act('Version principale', 'Télécharger le PDF')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Écrivez votre nom dans « Mes informations » pour télécharger le PDF.',
    )
    expect(exported).not.toHaveBeenCalled()
  })
})
