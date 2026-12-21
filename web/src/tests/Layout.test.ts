import { fireEvent, render, screen, cleanup, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { tick } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, any>

const previewed = vi.fn()
const marksAsked = vi.fn()

function parse(json: string): Doc {
  return JSON.parse(json)
}

function versionOf(d: Doc, id: string): Doc {
  return (d['x-cv']?.versions ?? [{ id: 'default' }]).find((v: Doc) => v.id === id)
}

const EXAMPLE = JSON.stringify({
  basics: { name: 'Exemple' },
  'x-cv': { versions: [{ id: 'default' }, { id: 'backend', base: 'default' }] },
})

vi.mock('../lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => EXAMPLE,
    emptyProfile: () => JSON.stringify({ basics: { name: '' } }),
    profile: (json: string) => ({
      versions: (parse(json)['x-cv']?.versions ?? [{ id: 'default' }]).map((v: Doc) => ({
        id: v.id,
        name: v.name ?? v.id,
        template: 'simple',
      })),
      templates: [
        { id: 'simple', name: 'Simple' },
        { id: 'creatif', name: 'Créatif' },
      ],
      photo: parse(json).basics?.image ?? null,
    }),
    preview: (json: string) => {
      previewed(json)
      const page = '<svg data-mark="' + (parse(json).basics?.name ?? '') + '"/>'
      return parse(json).basics?.label === 'long' ? [page, page] : [page]
    },
    exportPdf: () => new Uint8Array(),
    fileName: () => 'CV.pdf',
    withIds: (json: string) => json,
    normalize: (json: string) => json,
    nameParts: (json: string) => ['', parse(json).basics?.name ?? ''],
    languageNames: () => [],
    canonicalLanguage: () => undefined,
    baseChoices: () => [],
    contentOf: () => JSON.stringify({ own: false, shown: [] }),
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
        values: { template: 'simple', sections: ['skills'], titles: {}, margins: { x: 1, y: 1 }, photo: true },
        origins: {},
        elsewhere: {},
        templatePhoto: false,
      }),
    jobsOf: () => JSON.stringify({ jobs: [], origin: 'none' }),
    searchJobs: () => JSON.stringify({ found: [], total: 0 }),
    coverageOf: () => JSON.stringify({ percentage: null, present: [], missing: [], toCheck: [], jobMissing: [] }),
    offerMarks: (json: string, version: string, offer: string) => {
      marksAsked(json, version, offer)
      return JSON.stringify([
        { text: 'Stage : ' },
        { text: 'Java', mark: 'present' },
        { text: ', ' },
        { text: 'Kubernetes', mark: 'missing' },
      ])
    },
    versionOf,
  },
}))

const { default: App } = await import('../App.svelte')

const PROFILE = {
  basics: { name: 'Camille MARTIN' },
  'x-cv': { versions: [{ id: 'default' }, { id: 'acme', base: 'default' }] },
}

async function open(content: object = PROFILE) {
  const file = new File([JSON.stringify(content)], 'profile.json', { type: 'application/json' })
  await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file)
}

function menu(): HTMLDetailsElement {
  return screen.getByText('Fichier', { selector: 'summary' }).closest('details') as HTMLDetailsElement
}

beforeEach(() => {
  previewed.mockClear()
  history.replaceState(null, '', '/')
  render(App)
})

async function travel(step: () => void) {
  const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }))
  step()
  await arrived
  await tick()
}
const back = () => travel(() => history.back())
const forward = () => travel(() => history.forward())
const tab = (name: string) => screen.getByRole('tab', { name })
const current = () =>
  screen.queryByRole('navigation', { name: 'Rubriques' })?.querySelector('[aria-current="page"]')?.textContent ??
  screen
    .getAllByRole('tab')
    .find((t) => t.getAttribute('aria-selected') === 'true')
    ?.textContent?.replace(/\s+/g, ' ')
    .trim()

afterEach(() => {
  cleanup()
  delete (window as { showOpenFilePicker?: unknown }).showOpenFilePicker
})

describe('R3 menu Fichier', () => {
  it('liste les actions de fichier, s’ouvre et se ferme', async () => {
    await open()
    const summary = within(menu()).getByText('Fichier')
    expect(menu().open).toBe(false)
    await userEvent.click(summary)
    expect(menu().open).toBe(true)
    const items = within(menu()).getAllByRole('button').map((b) => b.textContent?.trim())
    const files = [...menu().querySelectorAll('label')].map((l) => l.textContent?.trim())
    expect([...files, ...items]).toEqual([
      'Ouvrir mon CV',
      'Recharger mon CV',
      'Télécharger mon fichier CV',
      'Nouveau CV',
      'Voir un exemple',
      'Comment ça marche ?',
    ])
    await userEvent.keyboard('{Escape}')
    expect(menu().open).toBe(false)
    await userEvent.click(summary)
    await userEvent.click(within(menu()).getByRole('button', { name: 'Voir un exemple' }))
    expect(menu().open).toBe(false)
    expect(screen.getByRole('banner')).toHaveTextContent('Exemple')
  })

  it('au clavier : focus sur le premier choix, flèches en boucle, Échap rend le focus', async () => {
    await open()
    const summary = within(menu()).getByText('Fichier')
    const focused = () => document.activeElement?.closest('.menu-item')?.textContent?.trim()
    summary.focus()
    await userEvent.keyboard('{Enter}')
    expect(menu().open).toBe(true)
    expect(focused()).toBe('Ouvrir mon CV')
    await userEvent.keyboard('{ArrowDown}')
    expect(focused()).toBe('Recharger mon CV')
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    expect(focused()).toBe('Comment ça marche ?')
    await userEvent.keyboard('{ArrowDown}')
    expect(focused()).toBe('Ouvrir mon CV')
    await userEvent.keyboard('{Escape}')
    expect(menu().open).toBe(false)
    expect(document.activeElement).toBe(summary)
    await userEvent.keyboard(' ')
    expect(menu().open).toBe(true)
    expect(focused()).toBe('Ouvrir mon CV')
  })

  it('« Télécharger le PDF » est le seul bouton principal de l’en-tête', async () => {
    await open()
    const primary = screen.getByRole('banner').querySelectorAll('.btn-primary')
    expect([...primary].map((b) => b.textContent?.trim())).toEqual(['Télécharger le PDF'])
  })
})

describe('R2 trois étapes', () => {
  const nav = () => screen.getByRole('navigation', { name: 'Rubriques' })
  const group = (name: string) => within(nav()).getByRole('list', { name })
  const entries = (name: string) => within(group(name)).getAllByRole('button').map((b) => b.textContent?.trim())

  it('trois onglets numérotés, « 1 Mes informations » au départ', async () => {
    await open()
    const tabs = within(screen.getByRole('tablist', { name: 'Étapes' })).getAllByRole('tab')
    expect(tabs.map((t) => t.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '1 Mes informations',
      '2 Adapter à une offre',
      '3 Mise en page',
    ])
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false'])
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('1 Mes informations')
  })

  it('flèches gauche / droite passent d’un onglet à l’autre', async () => {
    await open()
    tab('1 Mes informations').focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(tab('2 Adapter à une offre')).toHaveFocus()
    expect(tab('2 Adapter à une offre')).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(tab('3 Mise en page')).toHaveFocus()
    expect(tab('3 Mise en page')).toHaveAttribute('aria-selected', 'true')
  })

  it('la colonne n’existe qu’à l’étape 1, avec les rubriques seules', async () => {
    await open()
    const titles = within(nav()).getAllByRole('heading').map((h) => h.textContent)
    expect(titles).toEqual(['Mes informations'])
    expect(entries('Mes informations')).toEqual([
      'Identité',
      'Liens',
      'Résumé',
      'Expériences',
      'Formations',
      'Projets',
      'Compétences',
      'Langues',
      'Certifications',
      'Bénévolat',
      'Prix',
      'Publications',
      "Centres d'intérêt",
    ])
    expect(entries('Autres rubriques')).toEqual(['Certifications', 'Bénévolat', 'Prix', 'Publications', "Centres d'intérêt"])
    await userEvent.click(tab('2 Adapter à une offre'))
    expect(screen.queryByRole('navigation', { name: 'Rubriques' })).toBeNull()
    await userEvent.click(tab('3 Mise en page'))
    expect(screen.queryByRole('navigation', { name: 'Rubriques' })).toBeNull()
  })

  it('« Autres rubriques » est replié, sauf si l’une est remplie ou ouverte', async () => {
    const more = () => within(nav()).getByText('Autres rubriques', { selector: 'summary' }).closest('details')!
    await open()
    expect(more().open).toBe(false)
    await userEvent.selectOptions(screen.getByLabelText('Rubrique'), 'awards')
    expect(more().open).toBe(true)
    cleanup()
    render(App)
    await open({ ...PROFILE, awards: [{ title: 'Prix' }] })
    expect(more().open).toBe(true)
  })

  it('aucun nombre d’entrées dans la colonne', async () => {
    await open({ ...PROFILE, work: [{ position: 'A' }, { position: 'B' }] })
    const work = within(nav()).getByRole('button', { name: 'Expériences' })
    expect(work.closest('li')).toHaveTextContent(/^Expériences$/)
    expect(work).toHaveAccessibleDescription('')
  })

  it('la rubrique ouverte est signalée, « Identité » par défaut ; l’étape 1 revient à la dernière rubrique', async () => {
    await open()
    const marked = () => within(nav()).getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page')
    expect(marked().map((b) => b.textContent?.trim())).toEqual(['Identité'])
    await userEvent.click(within(nav()).getByRole('button', { name: 'Projets' }))
    await userEvent.click(tab('2 Adapter à une offre'))
    await userEvent.click(tab('1 Mes informations'))
    expect(marked().map((b) => b.textContent?.trim())).toEqual(['Projets'])
  })

  it('étape 2 : l’offre puis « Ce que montre cette version » ; étape 3 : la mise en page', async () => {
    await open()
    await userEvent.click(tab('2 Adapter à une offre'))
    const panel = screen.getByRole('tabpanel')
    expect(panel).toHaveAccessibleName('2 Adapter à une offre')
    const offer = within(panel).getByLabelText(/Collez l'annonce/)
    const content = within(panel).getByRole('heading', { name: 'Ce que montre cette version' })
    expect(offer.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await userEvent.click(tab('3 Mise en page'))
    expect(within(screen.getByRole('tabpanel')).getByLabelText('Police du texte')).toBeInTheDocument()
  })

  it('en-tête : logo, nom du CV, puis Version, Mes versions, Fichier, PDF ; Modèle à l’étape 3', async () => {
    await open()
    const banner = screen.getByRole('banner')
    expect(within(banner).getByRole('link', { name: 'cv-outil' })).toHaveAttribute('href', '#/')
    expect(within(banner).getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(within(banner).queryByLabelText('Modèle')).toBeNull()
    expect(nav().querySelector('select')).toBeNull()
    const order = [...banner.querySelectorAll('select, summary, button.btn')].map((e) =>
      e.tagName === 'SELECT' ? e.closest('label')?.firstChild?.textContent?.trim() : e.textContent?.trim(),
    )
    expect(order).toEqual(['Version', 'Mes versions', 'Fichier', 'Télécharger le PDF'])
    await userEvent.click(tab('3 Mise en page'))
    expect(within(screen.getByRole('tabpanel')).getByLabelText('Modèle')).toBeInTheDocument()
  })

  it('l’alerte « N pages » est en tête de l’aperçu', async () => {
    await open({ ...PROFILE, basics: { name: 'Camille MARTIN', label: 'long' } })
    const preview = screen.getByRole('region', { name: 'Aperçu' })
    const warning = within(preview).getByText(/Le CV fait 2 pages/)
    const firstPage = within(preview).getAllByRole('img')[0]
    expect(warning.compareDocumentPosition(firstPage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('photo choisie depuis « Identité »', async () => {
    await open({ ...PROFILE, basics: { name: 'Camille MARTIN', image: 'moi.jpg' } })
    const editor = await screen.findByRole('region', { name: 'Modifier mes informations' })
    expect(within(editor).getByLabelText('Choisir la photo « moi.jpg »')).toBeInTheDocument()
    expect(editor).toHaveTextContent('Photo « moi.jpg » non choisie')
    await userEvent.click(within(nav()).getByRole('button', { name: 'Liens' }))
    expect(screen.queryByLabelText('Choisir la photo « moi.jpg »')).toBeNull()
  })
})

describe('R1 page d’accueil', () => {
  const home = () => screen.getByRole('main')

  it('en-tête réduit au logo et à « cv-outil », sans aucun bouton', () => {
    const banner = screen.getByRole('banner')
    expect(within(banner).getByRole('link', { name: 'cv-outil' })).toHaveAttribute('href', '#/')
    expect(within(banner).queryAllByRole('button')).toEqual([])
    expect(within(banner).queryAllByRole('combobox')).toEqual([])
    expect(within(home()).queryByText('cv-outil')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Un CV clair, adapté à chaque candidature' })).toBeInTheDocument()
  })

  it('un seul bouton principal ; « Voir un exemple » en lien ; zone de dépôt ; rassurances', () => {
    expect([...home().querySelectorAll('.btn-primary')].map((b) => b.textContent?.trim())).toEqual(['Créer mon CV'])
    expect(screen.getByRole('button', { name: 'Voir un exemple' })).toHaveClass('btn-link')
    const zone = within(home()).getByText(/Déposez votre fichier CV ici, ou/).closest('.dropzone')!
    expect(zone).toHaveTextContent('Déposez votre fichier CV ici, ou choisissez-le')
    expect(zone).toHaveTextContent('Fichier .json créé par cv-outil, ou un CV au format JSON Resume.')
    expect(within(zone as HTMLElement).getByLabelText('Ouvrir mon CV')).toBeInTheDocument()
    const facts = within(home()).getByRole('list', { name: 'En bref' })
    expect(within(facts).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Gratuit',
      'Sans compte',
      'Rien n\'est envoyé sur Internet',
    ])
    expect(home()).toHaveTextContent(
      'Votre CV est gardé dans un fichier sur votre ordinateur : gardez-le pour le rouvrir la prochaine fois.',
    )
    const thumbnail = within(home()).getByRole('img', { name: 'Exemple de CV' })
    expect(decodeURIComponent(thumbnail.getAttribute('src')!)).toContain('data-mark="Exemple"')
  })

  it('trois étapes, chacune avec une phrase et une image', () => {
    const steps = within(screen.getByRole('list', { name: 'Comment ça se passe' })).getAllByRole('listitem')
    expect(steps.map((li) => li.querySelector('h3')?.textContent)).toEqual([
      'Vos informations, une seule fois',
      'Une version par candidature',
      'Le score face à l\'offre, puis le PDF',
    ])
    for (const step of steps) expect(step.querySelector('p')?.textContent).toBeTruthy()
    expect(within(steps[0]).getByRole('img', { name: 'Vos informations en haut du CV d’exemple' })).toBeInTheDocument()
    expect(within(steps[1]).getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['Modèle Simple', 'Modèle Créatif'])
    expect(within(steps[2]).getByRole('figure', { name: "Extrait d'une offre, surligné" })).toBeInTheDocument()
  })

  it('trois entrées : créer, ouvrir, voir un exemple', async () => {
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toHaveClass('btn-primary')
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    expect(screen.getByRole('banner')).toHaveTextContent('Nouveau CV')
    cleanup()
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    expect(screen.getByRole('banner')).toHaveTextContent('Exemple')
    cleanup()
    render(App)
    await open()
    expect(screen.getByRole('banner')).toHaveTextContent('Camille MARTIN')
  })

  it('déposer un fichier n’importe où l’ouvre ; cadre visible seulement pendant le glisser', async () => {
    const files = [new File([JSON.stringify(PROFILE)], 'profile.json', { type: 'application/json' })]
    expect(screen.queryByText('Déposez votre fichier CV ici')).toBeNull()
    fireEvent.dragEnter(document.body, { dataTransfer: { files: [], items: [] } })
    expect(screen.getByText('Déposez votre fichier CV ici')).toBeInTheDocument()
    fireEvent.drop(document.body, { dataTransfer: { files, items: [] } })
    expect(screen.queryByText('Déposez votre fichier CV ici')).toBeNull()
    expect(await screen.findByRole('banner')).toHaveTextContent('Camille MARTIN')
  })

  it('déposer un fichier avec des modifications en cours demande confirmation', async () => {
    await open()
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    const other = [new File([JSON.stringify({ basics: { name: 'Autre' } })], 'p.json', { type: 'application/json' })]
    fireEvent.drop(document.body, { dataTransfer: { files: other, items: [] } })
    const dialog = await screen.findByRole('alertdialog', { name: 'Modifications non enregistrées' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continuer' }))
    expect(screen.getByRole('banner')).toHaveTextContent('Autre')
  })
})

describe('R7 aide', () => {
  const help = () => screen.getByRole('region', { name: 'Comment ça marche ?' })

  it('le fichier CV : format JSON, ouvrir un CV JSON Resume, le PDF ne se rouvre pas', async () => {
    await userEvent.click(screen.getByRole('link', { name: 'Comment ça marche ?' }))
    const title = within(help()).getByRole('heading', { level: 3, name: 'Votre fichier CV' })
    const text = title.nextElementSibling!.textContent!.replace(/\s+/g, ' ')
    expect(text).toContain('mon-cv.json')
    expect(text).toContain('JSON Resume')
    expect(text).toContain('le PDF ne peut pas être rouvert')
    expect(within(help()).getByRole('link', { name: 'JSON Resume' })).toHaveAttribute('href', 'https://jsonresume.org/schema')
  })

  it('sept rubriques dans l’ordre, sans jargon', async () => {
    await userEvent.click(screen.getByRole('link', { name: 'Comment ça marche ?' }))
    const titles = within(help()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(titles).toEqual([
      'Vos informations',
      'Les versions',
      'Le score face à une offre',
      'Enregistrer votre travail',
      'Votre fichier CV',
      'La photo',
      'Vos données',
    ])
    expect(help().textContent).not.toMatch(/WASM|ATS/)
    const explained = within(help()).getByRole('heading', { name: 'Votre fichier CV' }).nextElementSibling
    for (const p of help().querySelectorAll('p')) if (p !== explained) expect(p.textContent).not.toMatch(/JSON/)
    await travel(() => screen.getByRole('button', { name: 'Retour' }).click())
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
  })

  it('depuis le menu Fichier, « Retour » garde le profil, la version, la rubrique et l’offre', async () => {
    await open()
    await userEvent.selectOptions(screen.getByLabelText('Version'), 'acme')
    await userEvent.click(screen.getByRole('tab', { name: '2 Adapter à une offre' }))
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Stage Java')
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    await userEvent.click(screen.getByRole('button', { name: 'Comment ça marche ?' }))
    expect(help()).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Modifier mes informations' })).toBeNull()
    await travel(() => screen.getByRole('button', { name: 'Retour' }).click())
    expect(screen.getByRole('banner')).toHaveTextContent('Camille MARTIN')
    expect(screen.getByLabelText('Version')).toHaveValue('acme')
    expect(screen.getByRole('tab', { name: '2 Adapter à une offre' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Collez l\'annonce')).toHaveValue('Stage Java')
  })
})

describe('R5 téléphone', () => {
  it('bascule « Modifier / Aperçu », « Modifier » au départ', async () => {
    await open()
    const edit = screen.getByRole('button', { name: 'Modifier' })
    const preview = screen.getByRole('button', { name: 'Aperçu' })
    const workspace = () => screen.getByRole('region', { name: 'Modifier mes informations' }).closest('.workspace')!
    expect(edit).toHaveAttribute('aria-pressed', 'true')
    expect(preview).toHaveAttribute('aria-pressed', 'false')
    expect(workspace()).toHaveAttribute('data-view', 'edit')
    await userEvent.click(preview)
    expect(preview).toHaveAttribute('aria-pressed', 'true')
    expect(workspace()).toHaveAttribute('data-view', 'preview')
  })

  it('onglets en haut ; menu « Rubrique » à l’étape 1 seulement, en deux groupes', async () => {
    await open()
    expect(screen.getByRole('tablist', { name: 'Étapes' })).toBeInTheDocument()
    const select = screen.getByLabelText('Rubrique') as HTMLSelectElement
    const groups = [...select.querySelectorAll('optgroup')]
    expect(groups.map((g) => g.label)).toEqual(['Mes informations', 'Autres rubriques'])
    const options = (i: number) => [...groups[i].querySelectorAll('option')].map((o) => o.textContent)
    expect(options(0)).toHaveLength(8)
    expect(options(1)).toEqual(['Certifications', 'Bénévolat', 'Prix', 'Publications', "Centres d'intérêt"])
    expect(select.value).toBe('basics')
    await userEvent.selectOptions(select, 'projects')
    expect(screen.getByRole('button', { name: 'Projets' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(tab('2 Adapter à une offre'))
    expect(screen.queryByLabelText('Rubrique')).toBeNull()
  })
})

describe('R8 adresses', () => {
  it('le retour du navigateur revient aux écrans visités, puis « Suivant » refait le chemin', async () => {
    expect(location.hash).toBe('')
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    expect(location.hash).toBe('#/informations/identite')
    await userEvent.click(screen.getByRole('button', { name: 'Expériences' }))
    expect(location.hash).toBe('#/informations/experiences')
    await userEvent.click(tab('2 Adapter à une offre'))
    expect(location.hash).toBe('#/offre')
    await userEvent.type(screen.getByLabelText("Collez l'annonce"), 'Stage Java')
    await back()
    expect(current()).toBe('Expériences')
    await back()
    expect(current()).toBe('Identité')
    await back()
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
    await forward()
    expect(current()).toBe('Identité')
    await forward()
    await forward()
    expect(current()).toBe('2 Adapter à une offre')
    expect(screen.getByLabelText("Collez l'annonce")).toHaveValue('Stage Java')
  })

  it('un fichier illisible ouvert depuis l’éditeur ramène à l’accueil et à #/', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Expériences' }))
    const bad = new File(['{ pas du json'], 'p.json', { type: 'application/json' })
    await userEvent.upload(within(menu()).getByLabelText('Ouvrir mon CV'), bad)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
    expect(location.hash).toBe('#/')
  })

  it('le menu « Rubrique » ajoute aussi une étape', async () => {
    await open()
    await userEvent.selectOptions(screen.getByLabelText('Rubrique'), 'projects')
    expect(location.hash).toBe('#/informations/projets')
    await back()
    expect(current()).toBe('Identité')
  })

  it('une adresse de rubrique sans profil, ou inconnue, mène à l’accueil sans étape', async () => {
    for (const hash of ['#/informations/projets', '#/offre', '#/xyz', '#/informations/inconnu', '#/profil/identite']) {
      cleanup()
      history.replaceState(null, '', hash)
      const before = history.length
      render(App)
      expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
      expect(location.hash).toBe('#/')
      expect(history.length).toBe(before)
    }
  })

  it('« Comment ça marche ? » mène à #/aide, ouverte directement « Retour » mène à #/', async () => {
    await userEvent.click(screen.getByRole('link', { name: 'Comment ça marche ?' }))
    expect(location.hash).toBe('#/aide')
    await back()
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
    cleanup()
    history.replaceState(null, '', '#/aide')
    render(App)
    expect(screen.getByRole('region', { name: 'Comment ça marche ?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
    expect(location.hash).toBe('#/')
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
  })

  it('« Retour » de l’aide fait comme « Précédent »', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Projets' }))
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    await userEvent.click(screen.getByRole('button', { name: 'Comment ça marche ?' }))
    await travel(() => screen.getByRole('button', { name: 'Retour' }).click())
    expect(location.hash).toBe('#/informations/projets')
    expect(current()).toBe('Projets')
  })
})

describe('R1 reprendre', () => {
  it('l’accueil atteint par « Précédent » garde le profil et propose de le reprendre', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Projets' }))
    await back()
    await back()
    const resume = screen.getByRole('button', { name: 'Reprendre « Camille MARTIN »' })
    const entries = screen.getAllByRole('button').map((b) => b.textContent?.trim())
    expect(entries.indexOf('Reprendre « Camille MARTIN »')).toBeLessThan(entries.indexOf('Créer mon CV'))
    expect(resume).not.toHaveClass('btn-primary')
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toHaveClass('btn-primary')
    await userEvent.click(resume)
    expect(current()).toBe('Identité')
    expect(location.hash).toBe('#/informations/identite')
  })

  it('« Reprendre mon CV » sans nom, et les autres entrées demandent confirmation', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await userEvent.type(screen.getByLabelText('Titre'), 'Dev')
    await back()
    expect(screen.getByRole('button', { name: 'Reprendre mon CV' })).toBeInTheDocument()
    const home = screen.getByRole('region', { name: 'Un CV clair, adapté à chaque candidature' })
    await userEvent.click(within(home).getByRole('button', { name: 'Voir un exemple' }))
    expect(screen.getByRole('alertdialog', { name: 'Modifications non enregistrées' })).toBeInTheDocument()
  })
})

describe('R1 accueil centré sur la feuille', () => {
  it('étapes en liste simple, extrait d’offre surligné', () => {
    const steps = screen.getByRole('list', { name: 'Comment ça se passe' })
    expect(steps.querySelector('.card')).toBeNull()
    const excerpt = screen.getByRole('figure', { name: "Extrait d'une offre, surligné" })
    expect([...excerpt.querySelectorAll('mark[data-mark]')].map((m) => m.getAttribute('data-mark'))).toEqual([
      'present',
      'missing',
    ])
    expect(marksAsked).toHaveBeenCalledWith(EXAMPLE, 'default', expect.stringContaining('Java'))
  })

  it('le lien d’aide pointe vers #/aide', () => {
    expect(screen.getByRole('link', { name: 'Comment ça marche ?' })).toHaveAttribute('href', '#/aide')
  })
})
