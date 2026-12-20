import { render, screen, cleanup, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, any>

const previewed = vi.fn()
const listed = vi.fn((json: string) => json)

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

vi.mock('./lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => '{}',
    profile: (json: string) => ({
      versions: all(parse(json)).map((v) => ({ id: v.id, name: v.name ?? v.id, template: 'simple' })),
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
    summaryOf: () => null,
    versionId: (_json: string, name: string) => slug(name),
    addVersion: (json: string, from: string, name: string) =>
      change(json, (d) => d['x-cv'].versions.push({ id: slug(name), name, base: from })),
    renameVersion: (json: string, id: string, name: string) =>
      change(json, (d) => {
        const v = all(d).find((v) => v.id === id)!
        v.id = slug(name)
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
    newSummary: (json: string, version: string) =>
      change(json, (d) => {
        d['x-cv'].summaries.push({ id: version, text: '' })
        all(d).find((v) => v.id === version)!.summary = version
      }),
    contentOf: (json: string, version: string, section: string) => {
      const d = parse(json)
      const own = all(d).find((v) => v.id === version)![section]
      const shown = own ?? (d[section] ?? []).map((e: Doc) => ({ id: e.id }))
      return JSON.stringify({ own: Array.isArray(own), shown })
    },
    toggleEntry: listed,
    moveShown: listed,
    toggleBullet: listed,
    resetContent: listed,
  },
}))

const { default: App } = await import('./App.svelte')

const PROFILE = {
  basics: { name: 'Camille MARTIN' },
  projects: [
    { id: 'meteo', name: 'Météo', highlights: ['a', 'b', 'c'] },
    { id: 'biblio', name: 'Biblio' },
  ],
  work: [{ id: 'stage', position: 'Stagiaire' }],
  'x-cv': {
    summaries: [{ id: 'generale', text: 'G' }],
    versions: [
      { id: 'default', name: 'Général', projects: [{ id: 'meteo' }] },
      { id: 'backend', base: 'default' },
    ],
  },
}

function last(): Doc {
  return parse(previewed.mock.calls.at(-1)![0])
}

function shownVersion(): string {
  return (screen.getByLabelText('Version') as HTMLSelectElement).value
}

async function open(content: object = PROFILE) {
  const file = new File([JSON.stringify(content)], 'profile.json', { type: 'application/json' })
  await userEvent.upload(screen.getByLabelText('Ouvrir mon profil'), file)
  await userEvent.click(screen.getByRole('button', { name: 'Version' }))
}

async function choose(version: string) {
  await userEvent.selectOptions(screen.getByLabelText('Version'), version)
}

async function name(button: string, text: string) {
  await userEvent.click(screen.getByRole('button', { name: button }))
  await userEvent.clear(screen.getByLabelText('Nom de la version'))
  await userEvent.type(screen.getByLabelText('Nom de la version'), text)
  await userEvent.click(screen.getByRole('button', { name: 'Valider' }))
}

beforeEach(async () => {
  previewed.mockClear()
  listed.mockClear()
  render(App)
  await open()
})

afterEach(() => cleanup())

describe('R1 onglet Version', () => {
  it('vient en premier, avec le nom et les actions de la version affichée', async () => {
    const tabs = within(screen.getByRole('navigation')).getAllByRole('button')
    expect(tabs[0]).toHaveTextContent('Version')
    expect(screen.getByRole('heading', { name: 'Général' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nouvelle version' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Renommer' })).toBeInTheDocument()
    const menu = screen.getByLabelText('Version') as HTMLSelectElement
    expect([...menu.options].map((o) => o.text)).toEqual(['Général', 'backend'])
  })
})

describe('R2 nouvelle version', () => {
  it('hérite de la version affichée et devient la version affichée', async () => {
    await choose('backend')
    await name('Nouvelle version', 'Airbus Défense')
    expect(last()['x-cv'].versions.at(-1)).toEqual({ id: 'airbus-defense', name: 'Airbus Défense', base: 'backend' })
    expect(shownVersion()).toBe('airbus-defense')
    expect(screen.getByRole('heading', { name: 'Airbus Défense' })).toBeInTheDocument()
  })

  it('refuse un nom sans lettre ni chiffre', async () => {
    await name('Nouvelle version', '!!!')
    expect(screen.getByRole('alert')).toHaveTextContent('Donnez un nom à la version (au moins une lettre ou un chiffre).')
    expect(last()['x-cv'].versions).toHaveLength(2)
  })
})

describe('R3 renommer', () => {
  it('change le nom et l’identifiant, et garde la version affichée', async () => {
    await choose('backend')
    await name('Renommer', 'Back end')
    expect(last()['x-cv'].versions[1]).toMatchObject({ id: 'back-end', name: 'Back end' })
    expect(shownVersion()).toBe('back-end')
  })
})

describe('R4 supprimer', () => {
  it('sans héritière : supprime et affiche la première version', async () => {
    await choose('backend')
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer la version' }))
    expect(last()['x-cv'].versions.map((v: Doc) => v.id)).toEqual(['default'])
    expect(shownVersion()).toBe('default')
  })

  it('avec héritière : demande confirmation', async () => {
    await choose('backend')
    await name('Nouvelle version', 'Airbus')
    await choose('backend')
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer la version' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Cette version sert de base à : airbus. La supprimer quand même ?')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    expect(last()['x-cv'].versions).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer la version' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }))
    expect(last()['x-cv'].versions.map((v: Doc) => v.id)).toEqual(['default', 'airbus'])
  })

  it('pas de suppression pour default ni pour la dernière version', async () => {
    expect(screen.queryByRole('button', { name: 'Supprimer la version' })).toBeNull()
    await open({ basics: { name: 'A' }, 'x-cv': { versions: [{ id: 'perso' }] } })
    expect(screen.getByRole('heading', { name: 'perso' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Supprimer la version' })).toBeNull()
  })

  it('changer de version ferme la confirmation et le formulaire de nom', async () => {
    await choose('backend')
    await name('Nouvelle version', 'Airbus')
    await choose('backend')
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer la version' }))
    await choose('default')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Renommer' }))
    await choose('backend')
    expect(screen.queryByLabelText('Nom de la version')).toBeNull()
  })
})

describe('R5 base, résumé et notes', () => {
  it('« Hérite de » propose les autres versions et « Aucune »', async () => {
    await choose('backend')
    const base = screen.getByLabelText('Hérite de') as HTMLSelectElement
    expect([...base.options].map((o) => o.text)).toEqual(['Aucune (tout le profil)', 'Général'])
    expect(base.value).toBe('default')
    await userEvent.selectOptions(base, '')
    expect(last()['x-cv'].versions[1].base).toBeUndefined()
    await userEvent.selectOptions(screen.getByLabelText('Hérite de'), 'Général')
    expect(last()['x-cv'].versions[1].base).toBe('default')
  })

  it('résumé : celui de la base, un existant ou un nouveau', async () => {
    await choose('backend')
    const summary = screen.getByLabelText('Résumé') as HTMLSelectElement
    expect([...summary.options].map((o) => o.text)).toEqual(['Celui de la base', 'generale', 'Nouveau résumé'])
    await userEvent.selectOptions(summary, 'generale')
    expect(last()['x-cv'].versions[1].summary).toBe('generale')
    await userEvent.selectOptions(screen.getByLabelText('Résumé'), 'Nouveau résumé')
    expect(last()['x-cv'].versions[1].summary).toBe('backend')
    expect(screen.getByRole('button', { name: 'Résumé' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('la version default implicite montre le résumé tiré du profil', async () => {
    await open({ basics: { name: 'A', summary: 'Mon résumé' } })
    const summary = screen.getByLabelText('Résumé') as HTMLSelectElement
    expect([...summary.options].map((o) => o.text)).toEqual(['Celui de la base', 'summary', 'Nouveau résumé'])
    expect(summary.value).toBe('summary')
  })

  it('notes non imprimées', async () => {
    await userEvent.type(screen.getByLabelText('Notes (non imprimées)'), 'Envoyé')
    expect(last()['x-cv'].versions[0].notes).toBe('Envoyé')
    await userEvent.clear(screen.getByLabelText('Notes (non imprimées)'))
    expect(last()['x-cv'].versions[0].notes).toBeUndefined()
  })
})

describe('R6 contenu de la version', () => {
  it('cases, flèches et puces appellent le cœur', async () => {
    const projects = screen.getByRole('group', { name: 'Projets' })
    expect(within(projects).getByLabelText('Afficher Météo')).toBeChecked()
    expect(within(projects).getByLabelText('Afficher Biblio')).not.toBeChecked()
    await userEvent.click(within(projects).getByLabelText('Afficher Météo'))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'default', 'projects', 'meteo')
    await userEvent.click(within(projects).getByLabelText('Puce 2 de Météo'))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'default', 'projects', 'meteo', 2)
    await userEvent.click(within(screen.getByRole('group', { name: 'Expériences' })).getByLabelText('Afficher Stagiaire'))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'default', 'work', 'stage')
  })

  it('une erreur du cœur s’affiche', async () => {
    listed.mockImplementationOnce(() => {
      throw 'nom manquant'
    })
    await userEvent.click(screen.getByLabelText('Afficher Biblio'))
    expect(within(screen.getByRole('region', { name: 'Modifier le profil' })).getByRole('alert')).toHaveTextContent(
      'nom manquant',
    )
  })

  it('« Tout afficher » ou « Reprendre la base » seulement avec une liste propre', async () => {
    expect(within(screen.getByRole('group', { name: 'Projets' })).getByRole('button', { name: 'Tout afficher' })).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Expériences' })).queryByRole('button', { name: /Tout afficher|Reprendre/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Tout afficher' }))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'default', 'projects')
    await choose('backend')
    await userEvent.click(within(screen.getByRole('group', { name: 'Projets' })).getByLabelText('Afficher Biblio'))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'backend', 'projects', 'biblio')
  })

  it('l’ordre se change par les flèches', async () => {
    await choose('backend')
    const projects = screen.getByRole('group', { name: 'Projets' })
    expect(within(projects).getByRole('button', { name: 'Monter Météo' })).toBeDisabled()
    await userEvent.click(within(projects).getByRole('button', { name: 'Descendre Météo' }))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'backend', 'projects', 'meteo', 1)
  })
})
