import { render, screen, cleanup, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, any>

function parse(json: string): Doc {
  return JSON.parse(json)
}

const EXAMPLE = JSON.stringify({
  basics: { name: 'Camille MARTIN' },
  skills: [{ name: 'Langages', keywords: ['Java'] }],
  work: [{ id: 'stage', position: 'Stagiaire', startDate: '2025', endDate: '2025-06', highlights: ['a'] }],
  'x-cv': {
    jobs: ['M1805'],
    versions: [{ id: 'default' }, { id: 'acme', name: 'Acme', base: 'default', margins: { x: 1 }, offer: 'https://acme.fr/offre' }],
  },
})

vi.mock('../lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => EXAMPLE,
    emptyProfile: () => JSON.stringify({ basics: { name: '' } }),
    profile: (json: string) => ({
      versions: (parse(json)['x-cv']?.versions ?? [{ id: 'default' }]).map((v: Doc) => ({
        id: v.id,
        name: v.name ?? (v.id === 'default' ? 'Version générale' : v.id),
        template: 'simple',
      })),
      templates: [{ id: 'simple', name: 'Simple' }],
      photo: null,
    }),
    preview: () => ['<svg/>'],
    exportPdf: () => new Uint8Array(),
    fileName: () => 'CV.pdf',
    withIds: (json: string) => json,
    normalize: (json: string) => json,
    nameParts: () => ['Camille', 'MARTIN'],
    languageNames: () => [],
    canonicalLanguage: () => undefined,
    summaryOf: () => null,
    removeVersion: (json: string, id: string) => {
      const d = JSON.parse(json)
      d['x-cv'].versions = d['x-cv'].versions.filter((v: { id: string }) => v.id !== id)
      return JSON.stringify(d)
    },
    missingFrom: () => [],
    usedBy: () => [],
    baseChoices: () => ['default'],
    heirsOf: () => ['acme-lyon'],
    contentOf: () => JSON.stringify({ own: false, shown: [{ id: 'stage' }] }),
    setSetting: (json: string) => json,
    setVersionField: (json: string, version: string, key: string, value?: string) => {
      const d = JSON.parse(json)
      d['x-cv'] ??= {}
      d['x-cv'].versions ??= [{ id: 'default' }]
      const v = d['x-cv'].versions.find((x: { id: string }) => x.id === version)
      if (value) v[key] = value
      else delete v[key]
      return JSON.stringify(d)
    },
    palette: () => [],
    defaultTitles: () => ({}),
    settingsOf: () =>
      JSON.stringify({
        values: { template: 'simple', sections: ['work'], titles: {}, margins: { x: 1, y: 1 }, photo: true },
        origins: { 'margins.x': 'own', accent: 'profile', template: 'base:default' },
        elsewhere: {},
        templatePhoto: false,
      }),
    jobsOf: (_json: string, version: string) =>
      JSON.stringify({ jobs: [{ code: 'M1805', name: 'Développeur' }], origin: version === 'acme' ? 'own' : 'profile' }),
    searchJobs: () => JSON.stringify({ found: [], total: 0 }),
    coverageOf: () =>
      JSON.stringify({
        percentage: 50,
        present: [{ label: 'Java', group: 'Skills', weight: 1 }],
        missing: [{ label: 'Docker', group: 'Skills', weight: 1 }],
        toCheck: ['Scrum'],
        jobMissing: ['UML'],
      }),
    offerMarks: () => JSON.stringify([{ text: 'Java', mark: 'present' }]),
  },
}))

const { default: App } = await import('../App.svelte')

const JARGON = /profil|hérit|valeur|default/i

function jargon(): string[] {
  const found: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent!.trim()
    if (JARGON.test(text) || text === '—') found.push(text)
  }
  for (const el of document.body.querySelectorAll('[aria-label], [title], [alt], [placeholder]'))
    for (const name of ['aria-label', 'title', 'alt', 'placeholder']) {
      const value = el.getAttribute(name)
      if (value && JARGON.test(value)) found.push(`${name}="${value}"`)
    }
  return found
}

beforeEach(() => {
  history.replaceState(null, '', '/')
  render(App)
})

afterEach(cleanup)

async function openExample() {
  await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
}

const goTo = (name: string) => userEvent.click(within(screen.getByRole('banner')).getByRole('link', { name }))

async function openVersion(name: string, tab = 'Offre') {
  await goTo('Mes versions')
  await userEvent.click(screen.getByRole('button', { name: `Ouvrir ${name}` }))
  await userEvent.click(screen.getByRole('tab', { name: tab }))
}

describe('R13 vocabulaire d’utilisateur', () => {
  it('aucun écran ne parle de profil, d’héritage, de valeur ni de default', async () => {
    const seen: string[] = [...jargon()]
    await openExample()
    seen.push(...jargon())
    await goTo('Mes informations')
    const rubrics = screen.getByRole('navigation', { name: 'Rubriques' })
    for (const button of within(rubrics).getAllByRole('button')) {
      await userEvent.click(button)
      for (const trigger of document.querySelectorAll<HTMLButtonElement>('.entry-trigger')) await userEvent.click(trigger)
      seen.push(...jargon())
    }
    for (const version of ['Version générale', 'Acme']) {
      await openVersion(version)
      await userEvent.type(screen.getByRole('textbox', { name: /Collez l'annonce/ }), 'Java')
      for (const tab of screen.getAllByRole('tab')) {
        await userEvent.click(tab)
        seen.push(...jargon())
      }
    }
    await openVersion('Version générale')
    await userEvent.click(screen.getByRole('button', { name: "J'ai Docker" }))
    seen.push(...jargon())
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }))
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    seen.push(...jargon())
    await userEvent.click(screen.getByRole('button', { name: 'Comment ça marche ?' }))
    seen.push(...jargon())
    expect([...new Set(seen)]).toEqual([])
  })

  it('la page « Mes versions » et ses boîtes parlent sans jargon', async () => {
    await openExample()
    const seen: string[] = [...jargon()]
    await userEvent.click(screen.getByRole('button', { name: 'Nouvelle version' }))
    seen.push(...jargon())
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Annuler' }))
    for (const item of ['Renommer…', 'Supprimer la version…']) {
      await userEvent.click(document.querySelector('summary[aria-label="Actions pour Acme"]')!)
      seen.push(...jargon())
      await userEvent.click(within(screen.getByRole('button', { name: 'Ouvrir Acme' }).closest('li')!).getByRole('button', { name: item }))
      const dialog = screen.getByRole(item === 'Renommer…' ? 'dialog' : 'alertdialog')
      seen.push(...jargon())
      await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    }
    await userEvent.click(within(screen.getByRole('button', { name: 'Ouvrir Acme' }).closest('li')!).getByRole('button', { name: 'Supprimer la version…' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }))
    expect(screen.getByText(/^Aucune autre version pour l'instant/)).toBeInTheDocument()
    seen.push(...jargon())
    expect(screen.getByRole('heading', { level: 1, name: 'Mes versions' })).toBeInTheDocument()
    expect([...new Set(seen)]).toEqual([])
  })

  it('les origines d’un réglage se lisent sans jargon', async () => {
    await openExample()
    await openVersion('Acme', 'Mise en page')
    const origins = [...document.querySelectorAll('.origin')].map((p) => p.firstChild?.textContent?.trim())
    expect(origins).toEqual(
      expect.arrayContaining([
        'Choisi pour cette version',
        'Comme pour toutes les versions',
        'Comme dans la version « Version générale »',
        'Réglage du modèle',
      ]),
    )
    expect(screen.getAllByRole('button', { name: 'Annuler ce choix' }).length).toBeGreaterThan(0)
  })

  it('le score nomme ses listes simplement', async () => {
    await openExample()
    await openVersion('Version générale')
    await userEvent.type(screen.getByRole('textbox', { name: /Collez l'annonce/ }), 'Java')
    expect(screen.getByRole('heading', { name: 'À vérifier vous-même' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Souvent demandés pour ce métier, absents de votre CV' }),
    ).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Absentes de votre CV' })).getByText('Docker')).toBeInTheDocument()
  })

  it('le menu Fichier parle de mon CV', async () => {
    await openExample()
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    expect(screen.getByLabelText('Ouvrir mon CV')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nouveau CV' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^(Télécharger mon fichier CV|Enregistrer mon CV)$/ })).toBeInTheDocument()
  })

  it('une date sans mois : groupe Début, « Mois (facultatif) » vide affiché « Mois », champ Année', async () => {
    await openExample()
    await goTo('Mes informations')
    await userEvent.click(screen.getByRole('button', { name: /^Expériences(, remplie)?$/ }))
    await userEvent.click(document.querySelector<HTMLButtonElement>('.entry-trigger')!)
    const start = screen.getByRole('group', { name: 'Début' })
    const month = within(start).getByRole('combobox', { name: 'Mois (facultatif)' }) as HTMLSelectElement
    expect(month.value).toBe('')
    expect(month.selectedOptions[0].textContent).toBe('Mois')
    expect(within(start).getByRole('textbox', { name: 'Année' })).toHaveValue('2025')
    expect(within(screen.getByRole('group', { name: 'Fin' })).getByRole('combobox', { name: 'Mois (facultatif)' })).toHaveValue('06')
  })
})
