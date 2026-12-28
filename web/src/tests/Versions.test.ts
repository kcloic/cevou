import { fireEvent, render, screen, cleanup, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { tick } from 'svelte'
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

vi.mock('../lib/core', () => ({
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
    jobsOf: () => JSON.stringify({ jobs: [], origin: 'none' }),
    searchJobs: () => JSON.stringify({ found: [], total: 0 }),
    coverageOf: () => JSON.stringify({ percentage: null, present: [], missing: [], toCheck: [], jobMissing: [] }),
    offerMarks: () => '[]',
    toggleEntry: listed,
    moveShown: listed,
    toggleBullet: listed,
    resetContent: listed,
  },
}))

const { default: App } = await import('../App.svelte')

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
  await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file)
  await userEvent.click(screen.getAllByRole('button', { name: /^Ouvrir / })[0])
  await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
}

async function choose(version: string) {
  await userEvent.selectOptions(screen.getByLabelText('Version'), version)
}

beforeEach(async () => {
  previewed.mockClear()
  listed.mockClear()
  render(App)
  await open()
})

afterEach(() => cleanup())

describe('R5 base, résumé et notes', () => {
  it('« Partir de la version » propose les autres versions et « Aucune »', async () => {
    await choose('backend')
    const base = screen.getByLabelText('Partir de la version') as HTMLSelectElement
    expect([...base.options].map((o) => o.text)).toEqual(['Aucune (toutes vos informations)', 'Général'])
    expect(base.value).toBe('default')
    await userEvent.selectOptions(base, '')
    expect(last()['x-cv'].versions[1].base).toBeUndefined()
    await userEvent.selectOptions(screen.getByLabelText('Partir de la version'), 'Général')
    expect(last()['x-cv'].versions[1].base).toBe('default')
  })

  it('une erreur du résumé disparaît en changeant de version', async () => {
    const { core } = await import('../lib/core')
    vi.spyOn(core, 'newSummary').mockImplementationOnce(() => {
      throw 'Résumé impossible'
    })
    await choose('backend')
    await userEvent.selectOptions(screen.getByLabelText('Résumé utilisé'), 'Nouveau résumé')
    expect(screen.getByRole('alert')).toHaveTextContent('Résumé impossible')
    await choose('default')
    expect(screen.queryByText('Résumé impossible')).toBeNull()
  })

  it('résumé : celui de la base, un existant ou un nouveau', async () => {
    await choose('backend')
    const summary = screen.getByLabelText('Résumé utilisé') as HTMLSelectElement
    expect([...summary.options].map((o) => o.text)).toEqual(['Celui de la version de départ', 'G', 'Nouveau résumé'])
    await userEvent.selectOptions(summary, 'generale')
    expect(last()['x-cv'].versions[1].summary).toBe('generale')
    await userEvent.selectOptions(screen.getByLabelText('Résumé utilisé'), 'Nouveau résumé')
    expect(last()['x-cv'].versions[1].summary).toBe('backend')
    expect(screen.getByLabelText('Texte du résumé')).toHaveFocus()
  })

  it('un résumé porte le nom des versions qui l’ont choisi, puis le début de son texte', async () => {
    await open({
      ...PROFILE,
      'x-cv': {
        summaries: [
          { id: 'a', text: 'Partagé' },
          { id: 'b', text: ' ' },
          { id: 'c', text: '' },
          { id: 'd', text: `Développeuse Java,\n${'x'.repeat(60)}` },
        ],
        versions: [
          { id: 'default', name: 'Général', summary: 'a' },
          { id: 'backend', name: 'Backend', base: 'default' },
          { id: 'globex', name: 'Globex', summary: 'a' },
          { id: 'acme', name: 'Acme', summary: 'b' },
        ],
      },
    })
    await choose('backend')
    const summary = () => screen.getByLabelText('Résumé utilisé') as HTMLSelectElement
    expect([...summary().options].map((o) => o.text)).toEqual([
      'Celui de la version de départ',
      'Général + 1 : Partagé',
      'Acme : Résumé vide',
      'Résumé vide',
      'Développeuse Java…',
      'Nouveau résumé',
    ])
    await userEvent.selectOptions(summary(), 'Développeuse Java…')
    expect(last()['x-cv'].versions[1].summary).toBe('d')
    expect(summary().selectedOptions[0].text).toBe('Backend : Développeuse Java…')
  })

  it('la version default implicite montre le résumé tiré du profil', async () => {
    await open({ basics: { name: 'A', summary: 'Mon résumé' } })
    const summary = screen.getByLabelText('Résumé utilisé') as HTMLSelectElement
    expect([...summary.options].map((o) => o.text)).toEqual(['Celui de la version de départ', 'default : Mon résumé', 'Nouveau résumé'])
    expect(summary.value).toBe('summary')
  })

  it('notes non imprimées', async () => {
    await userEvent.type(screen.getByLabelText('Notes (non imprimées)'), 'Envoyé')
    expect(last()['x-cv'].versions[0].notes).toBe('Envoyé')
    await userEvent.clear(screen.getByLabelText('Notes (non imprimées)'))
    expect(last()['x-cv'].versions[0].notes).toBeUndefined()
  })

  it('les notes sont repliées, leur titre en montre le début', async () => {
    const field = () => screen.getByLabelText('Notes (non imprimées)')
    const block = () => field().closest('details')!
    const title = () => block().querySelector('summary')!
    expect(block().open).toBe(false)
    expect(title()).toHaveTextContent(/^Notes \(non imprimées\)$/)
    await userEvent.click(title())
    await userEvent.type(field(), 'Envoyé le 12')
    expect(block().open).toBe(true)
    expect(title()).toHaveTextContent(/^Notes \(non imprimées\) : Envoyé le 12$/)
    await userEvent.type(field(), '{Enter}par le site de Globex, sans réponse depuis deux semaines')
    expect(title()).toHaveTextContent(/: Envoyé le 12 par le site de Globex, sans réponse…$/)
    await choose('backend')
    expect(block().open).toBe(false)
    expect(title()).toHaveTextContent(/^Notes \(non imprimées\)$/)
    await choose('default')
    expect(block().open).toBe(false)
    expect(title()).toHaveTextContent(/: Envoyé le 12/)
  })
})

describe('R6 contenu de la version', () => {
  it('cases, flèches et puces appellent le cœur', async () => {
    const projects = screen.getByRole('group', { name: 'Projets' })
    expect(within(projects).getByLabelText('Météo')).toBeChecked()
    expect(within(projects).getByLabelText('Biblio')).not.toBeChecked()
    expect(within(projects).queryByLabelText(/^Afficher/)).toBeNull()
    await userEvent.click(within(projects).getByLabelText('Météo'))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'default', 'projects', 'meteo')
    await userEvent.click(within(projects).getByLabelText('Ligne 2 de Météo'))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'default', 'projects', 'meteo', 2)
    await userEvent.click(within(screen.getByRole('group', { name: 'Expériences' })).getByLabelText('Stagiaire'))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'default', 'work', 'stage')
  })

  it('une erreur du cœur s’affiche', async () => {
    listed.mockImplementationOnce(() => {
      throw 'nom manquant'
    })
    await userEvent.click(screen.getByLabelText('Biblio'))
    expect(within(screen.getByRole('tabpanel')).getByRole('alert')).toHaveTextContent(
      'nom manquant',
    )
  })

  it('« Tout afficher » ou « Reprendre la base » seulement avec une liste propre', async () => {
    expect(within(screen.getByRole('group', { name: 'Projets' })).getByRole('button', { name: 'Tout afficher' })).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Expériences' })).queryByRole('button', { name: /Tout afficher|Reprendre/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Tout afficher' }))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'default', 'projects')
    await choose('backend')
    await userEvent.click(within(screen.getByRole('group', { name: 'Projets' })).getByLabelText('Biblio'))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'backend', 'projects', 'biblio')
  })

  it('l’ordre se change par les flèches', async () => {
    await choose('backend')
    const projects = screen.getByRole('group', { name: 'Projets' })
    expect(within(projects).getByRole('button', { name: 'Monter Météo' })).toBeDisabled()
    await userEvent.click(within(projects).getByRole('button', { name: 'Descendre Météo' }))
    expect(listed).toHaveBeenLastCalledWith(expect.any(String), 'backend', 'projects', 'meteo', 1)
  })

  it('les flèches sont des boutons à icône, seulement sur les lignes cochées', async () => {
    const projects = screen.getByRole('group', { name: 'Projets' })
    for (const name of ['Monter Météo', 'Descendre Météo']) {
      const arrow = within(projects).getByRole('button', { name })
      expect(arrow).toBeDisabled()
      expect(arrow).toHaveClass('btn-icon')
      expect(arrow).toHaveAttribute('title', name)
      expect(arrow).toHaveTextContent('')
    }
    expect(within(projects).queryByRole('button', { name: /Biblio/ })).toBeNull()
    await choose('backend')
    expect(screen.getByRole('button', { name: 'Monter Biblio' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Descendre Biblio' })).toBeDisabled()
  })
})
