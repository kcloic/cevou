import { fireEvent, render, screen, cleanup, waitFor, within } from '@testing-library/svelte'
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
    preview: (json: string, _version: string, template: string) => {
      previewed(json)
      const page = '<svg data-mark="' + (parse(json).basics?.name ?? '') + '" data-template="' + template + '"/>'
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
const { core } = await import('../lib/core')

const PROFILE = {
  basics: { name: 'Camille MARTIN' },
  'x-cv': { versions: [{ id: 'default' }, { id: 'acme', base: 'default' }] },
}

async function open(content: object = PROFILE) {
  const file = new File([JSON.stringify(content)], 'profile.json', { type: 'application/json' })
  await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file)
  await userEvent.click(await screen.findByRole('link', { name: 'Mes informations' }))
}

const goTo = (name: string) => userEvent.click(within(screen.getByRole('banner')).getByRole('link', { name }))

async function openVersion(id: string) {
  await goTo('Mes versions')
  await userEvent.click(screen.getByRole('button', { name: `Ouvrir ${id}` }))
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
const plain = (text?: string | null) => text?.replace(', remplie', '').replace('✓', '').trim()
const current = () =>
  screen.queryByRole('navigation', { name: 'Rubriques' })?.querySelector('[aria-current="page"]')?.textContent?.replace(', remplie', '').replace('✓', '') ??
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
    expect(primary).toHaveLength(1)
    expect(primary[0]).toHaveAccessibleName(/^Télécharger le PDF de /)
  })
})

describe('R2 rubriques et en-tête', () => {
  const nav = () => screen.getByRole('navigation', { name: 'Rubriques' })
  const group = (name: string) => within(nav()).getByRole('list', { name })
  const entries = (name: string) => within(group(name)).getAllByRole('button').map((b) => plain(b.textContent))

  it('la colonne n’existe que sur « Mes informations », avec les rubriques seules, sans « Résumé »', async () => {
    await open()
    const titles = within(nav()).getAllByRole('heading').map((h) => h.textContent)
    expect(titles).toEqual(['Rubriques'])
    expect(entries('Mes informations')).toEqual([
      'Identité',
      'Liens',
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
    await openVersion('acme')
    expect(screen.queryByRole('navigation', { name: 'Rubriques' })).toBeNull()
    await goTo('Mes versions')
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
    const work = within(nav()).getByRole('button', { name: /^Expériences(, remplie)?$/ })
    expect(work.closest('li')).toHaveTextContent(/^Expériences(, remplie✓)?$/)
    expect(work).toHaveAccessibleDescription('')
  })

  it('la rubrique ouverte est signalée, « Identité » par défaut ; « Mes informations » revient à la dernière rubrique', async () => {
    await open()
    const marked = () => within(nav()).getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page')
    expect(marked().map((b) => plain(b.textContent))).toEqual(['Identité'])
    await userEvent.click(within(nav()).getByRole('button', { name: /^Projets(, remplie)?$/ }))
    await openVersion('acme')
    await goTo('Mes informations')
    expect(location.hash).toBe('#/informations/projets')
    expect(marked().map((b) => plain(b.textContent))).toEqual(['Projets'])
  })



  it('l’alerte « N pages » est en tête de l’aperçu', async () => {
    await open({ ...PROFILE, basics: { name: 'Camille MARTIN', label: 'long' } })
    const preview = screen.getByRole('region', { name: /^Aperçu/ })
    const warning = within(preview).getByText(/Le CV fait 2 pages/)
    const firstPage = within(preview).getAllByRole('img')[0]
    expect(warning.compareDocumentPosition(firstPage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('photo choisie depuis « Identité »', async () => {
    await open({ ...PROFILE, basics: { name: 'Camille MARTIN', image: 'moi.jpg' } })
    const editor = await screen.findByRole('region', { name: 'Mes informations' })
    expect(within(editor).getByLabelText('Choisir la photo « moi.jpg »')).toBeInTheDocument()
    expect(editor).toHaveTextContent('Photo « moi.jpg » non choisie')
    await userEvent.click(within(nav()).getByRole('button', { name: /^Liens(, remplie)?$/ }))
    expect(screen.queryByLabelText('Choisir la photo « moi.jpg »')).toBeNull()
  })
})

describe('R1 page d’accueil', () => {
  const home = () => screen.getByRole('main')

  it('en-tête réduit au logo et à « Cévou », sans aucun bouton', () => {
    const banner = screen.getByRole('banner')
    expect(within(banner).getByRole('link', { name: 'Cévou' })).toHaveAttribute('href', '#/')
    expect(within(banner).getByRole('link', { name: 'Comment ça marche ?' })).toHaveAttribute('href', '#/aide')
    expect(within(banner).queryAllByRole('button')).toEqual([])
    expect(within(banner).queryAllByRole('combobox')).toEqual([])
    expect(within(home()).queryByText('Cévou')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Un CV clair, adapté à chaque candidature' })).toBeInTheDocument()
  })

  it('un seul bouton principal ; « Voir un exemple » en lien ; ligne du fichier ; rassurances', () => {
    expect([...home().querySelectorAll('.btn-primary')].map((b) => b.textContent?.trim())).toEqual(['Créer mon CV'])
    expect(screen.getByRole('button', { name: 'Voir un exemple' })).toHaveClass('btn-link')
    const line = within(home()).getByText(/Déjà un fichier CV/)
    expect(line.textContent?.replace(/\s+/g, ' ').trim()).toBe('Déjà un fichier CV ? Ouvrez-le')
    expect(within(line).getByLabelText('Ouvrir mon CV')).toHaveAttribute('type', 'file')
    expect(home().querySelector('.dropzone')).toBeNull()
    expect(home()).not.toHaveTextContent('Fichier .json créé par cv-outil')
    const facts = within(home()).getByRole('list', { name: 'En bref' })
    expect(within(facts).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Gratuit',
      'Sans compte',
      'Rien n\'est envoyé sur Internet',
    ])
    expect(home()).not.toHaveTextContent('Votre CV est gardé dans un fichier')
    const thumbnail = within(home()).getByRole('img', { name: 'Exemple de CV' })
    expect(decodeURIComponent(thumbnail.getAttribute('src')!)).toContain('data-mark="Exemple"')
    expect(decodeURIComponent(thumbnail.getAttribute('src')!)).toContain('data-template="doux"')
  })

  it('accès direct au fichier : « Ouvrez-le » est un bouton, au clavier aussi', async () => {
    cleanup()
    const picker = vi.fn(() => new Promise(() => {}))
    Object.assign(window, { showOpenFilePicker: picker })
    render(App)
    const button = within(home()).getByRole('button', { name: 'Ouvrir mon CV' })
    expect(button).toHaveTextContent('Ouvrez-le')
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(picker).toHaveBeenCalledOnce()
  })

  it('sélection de fichier : annulée sans message, refusée avec un message', async () => {
    for (const [name, alerts] of [['AbortError', 0], ['SecurityError', 1]] as const) {
      cleanup()
      Object.assign(window, { showOpenFilePicker: () => Promise.reject(new DOMException('refus', name)) })
      render(App)
      await userEvent.click(within(home()).getByRole('button', { name: 'Ouvrir mon CV' }))
      expect(screen.queryAllByRole('alert')).toHaveLength(alerts)
      expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
    }
  })

  it('ordre de lecture : titre, phrase, boutons, rassurances, fichier', () => {
    const text = home().textContent!
    const at = [
      'Un CV clair',
      'Vos informations une seule fois',
      'Créer mon CV',
      'Voir un exemple',
      'Gratuit',
      'Déjà un fichier CV',
    ].map((part) => text.indexOf(part))
    expect(at).not.toContain(-1)
    expect(at).toEqual([...at].sort((a, b) => a - b))
  })

  it('« chaque candidature » surligné, sans texte ajouté au titre', () => {
    const title = screen.getByRole('heading', { level: 1 })
    expect(title.querySelector('mark')).toHaveTextContent(/^chaque candidature$/)
    expect(title.textContent).toBe('Un CV clair, adapté à chaque candidature')
    expect(title.querySelector('.sr-only')).toBeNull()
  })

  it('trois étapes, chacune avec une phrase, sans image', () => {
    const steps = within(screen.getByRole('list', { name: 'Comment ça se passe' })).getAllByRole('listitem')
    expect(steps.map((li) => li.querySelector('h3')?.textContent)).toEqual([
      'Mes informations, une seule fois',
      'Mes versions : une par candidature',
      "L'offre, puis le PDF",
    ])
    for (const step of steps) expect(step.querySelector('p')?.textContent).toBeTruthy()
    expect(steps.flatMap((step) => [...step.querySelectorAll('img, figure')])).toEqual([])
  })

  it('tous les modèles défilent dans une bande, avec leur nom', async () => {
    const strip = await screen.findByRole('list', { name: 'Changez de modèle en un clic' })
    await waitFor(() =>
      expect(within(strip).getAllByRole('img').map((i) => i.getAttribute('alt'))).toEqual(['Modèle Simple', 'Modèle Créatif']),
    )
    expect(within(strip).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Simple', 'Créatif'])
  })

  it('l’extrait surligné est posé sur le CV d’exemple, une seule fois dans la page', () => {
    const excerpt = screen.getByRole('figure', { name: "Extrait d'une offre, surligné" })
    expect(excerpt.parentElement).toBe(screen.getByRole('img', { name: 'Exemple de CV' }).parentElement)
  })

  it('exemple impossible à rendre : pas d’image, toutes les entrées', () => {
    cleanup()
    const broken = vi.spyOn(core, 'preview').mockImplementation(() => {
      throw new Error('rendu')
    })
    render(App)
    expect(within(home()).queryAllByRole('img')).toEqual([])
    expect(within(home()).queryAllByRole('figure')).toEqual([])
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Voir un exemple' })).toBeInTheDocument()
    expect(screen.getByLabelText('Ouvrir mon CV')).toBeInTheDocument()
    broken.mockRestore()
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

  it('cite les sources des données et mène au code', async () => {
    await userEvent.click(screen.getByRole('link', { name: 'Comment ça marche ?' }))
    expect(help()).toHaveTextContent('This service uses the ESCO classification of the European Commission.')
    expect(help()).toHaveTextContent('Licence Ouverte 2.0')
    expect(within(help()).getByRole('link', { name: 'voir le code' })).toHaveAttribute(
      'href',
      'https://github.com/kcloic/cevou',
    )
    expect(within(help()).getByRole('link', { name: 'sa licence' })).toHaveAttribute('href', 'licences.txt')
  })

  it('huit rubriques dans l’ordre, sans jargon', async () => {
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
      'Code et sources',
    ])
    expect(help().textContent).not.toMatch(/WASM|ATS/)
    const explained = within(help()).getByRole('heading', { name: 'Votre fichier CV' }).nextElementSibling
    for (const p of help().querySelectorAll('p')) if (p !== explained) expect(p.textContent).not.toMatch(/JSON/)
    await travel(() => screen.getByRole('button', { name: 'Retour' }).click())
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
  })

  it('depuis le menu Fichier, « Retour » garde le profil, la version, la rubrique et l’offre', async () => {
    await open()
    await openVersion('acme')
    await userEvent.type(screen.getByLabelText('Collez l\'annonce'), 'Stage Java')
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    await userEvent.click(screen.getByRole('button', { name: 'Comment ça marche ?' }))
    expect(help()).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).toBeNull()
    await travel(() => screen.getByRole('button', { name: 'Retour' }).click())
    expect(screen.getByRole('banner')).toHaveTextContent('Camille MARTIN')
    expect(screen.getByLabelText('Version')).toHaveValue('acme')
    expect(location.hash).toBe('#/versions/acme/offre')
    expect(screen.getByRole('tab', { name: 'Offre' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Collez l\'annonce')).toHaveValue('Stage Java')
  })
})

describe('R5 téléphone', () => {
  it('bascule « Modifier / Aperçu », « Modifier » au départ', async () => {
    await open()
    const edit = screen.getByRole('button', { name: 'Modifier' })
    const preview = screen.getByRole('button', { name: 'Aperçu' })
    const workspace = () => screen.getByRole('region', { name: 'Mes informations' }).closest('.workspace')!
    expect(edit).toHaveAttribute('aria-pressed', 'true')
    expect(preview).toHaveAttribute('aria-pressed', 'false')
    expect(workspace()).toHaveAttribute('data-view', 'edit')
    await userEvent.click(preview)
    expect(preview).toHaveAttribute('aria-pressed', 'true')
    expect(workspace()).toHaveAttribute('data-view', 'preview')
  })

  it('menu « Rubrique » sur « Mes informations » seulement, en deux groupes', async () => {
    await open()
    expect(screen.queryByRole('tablist')).toBeNull()
    const select = screen.getByLabelText('Rubrique') as HTMLSelectElement
    const groups = [...select.querySelectorAll('optgroup')]
    expect(groups.map((g) => g.label)).toEqual(['Mes informations', 'Autres rubriques'])
    const options = (i: number) => [...groups[i].querySelectorAll('option')].map((o) => o.textContent)
    expect(options(0)).toHaveLength(7)
    expect(options(1)).toEqual(['Certifications', 'Bénévolat', 'Prix', 'Publications', "Centres d'intérêt"])
    expect(select.value).toBe('basics')
    await userEvent.selectOptions(select, 'projects')
    expect(screen.getByRole('button', { name: /^Projets(, remplie)?$/ })).toHaveAttribute('aria-current', 'page')
    await openVersion('acme')
    expect(screen.queryByLabelText('Rubrique')).toBeNull()
  })
})

describe('R8 adresses', () => {
  it('le retour du navigateur revient aux écrans visités, puis « Suivant » refait le chemin', async () => {
    expect(location.hash).toBe('')
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    expect(location.hash).toBe('#/versions')
    await goTo('Mes informations')
    expect(location.hash).toBe('#/informations/identite')
    await userEvent.click(screen.getByRole('button', { name: /^Expériences(, remplie)?$/ }))
    expect(location.hash).toBe('#/informations/experiences')
    await openVersion('backend')
    expect(location.hash).toBe('#/versions/backend/offre')
    await userEvent.type(screen.getByLabelText("Collez l'annonce"), 'Stage Java')
    await back()
    expect(location.hash).toBe('#/versions')
    await back()
    expect(current()).toBe('Expériences')
    await back()
    expect(current()).toBe('Identité')
    await back()
    await back()
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toBeInTheDocument()
    await forward()
    await forward()
    expect(current()).toBe('Identité')
    await forward()
    await forward()
    await forward()
    expect(current()).toBe('Offre')
    expect(screen.getByLabelText("Collez l'annonce")).toHaveValue('Stage Java')
  })

  it('un fichier illisible ouvert depuis l’éditeur ramène à l’accueil et à #/', async () => {
    await open()
    await userEvent.click(screen.getByRole('button', { name: /^Expériences(, remplie)?$/ }))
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
    await userEvent.click(screen.getByRole('button', { name: /^Projets(, remplie)?$/ }))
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
    await userEvent.click(screen.getByRole('button', { name: /^Projets(, remplie)?$/ }))
    await back()
    await back()
    await back()
    const resume = screen.getByRole('button', { name: 'Reprendre « Camille MARTIN »' })
    const entries = screen.getAllByRole('button').map((b) => b.textContent?.trim())
    expect(entries.indexOf('Reprendre « Camille MARTIN »')).toBeLessThan(entries.indexOf('Créer mon CV'))
    expect(resume).not.toHaveClass('btn-primary')
    expect(screen.getByRole('button', { name: 'Créer mon CV' })).toHaveClass('btn-primary')
    await userEvent.click(resume)
    expect(location.hash).toBe('#/versions')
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
    expect(marksAsked).toHaveBeenCalledWith(EXAMPLE, 'default', 'Stage développeur : Java, Docker et Kubernetes.')
  })

  it('le lien d’aide pointe vers #/aide', () => {
    expect(screen.getByRole('link', { name: 'Comment ça marche ?' })).toHaveAttribute('href', '#/aide')
  })
})
