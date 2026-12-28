import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { flushSync } from 'svelte'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.svelte'
import { core } from '../lib/core'
import { LEVELS } from '../lib/fields'
import { joinPhone } from '../lib/phone'
import { initSync } from '../wasm/cv_wasm'

type Doc = Record<string, any>

let memory: WebAssembly.Memory

beforeAll(async () => {
  const { readFileSync } = await vi.importActual<{ readFileSync: (path: string) => Uint8Array<ArrayBuffer> }>('node:fs')
  memory = initSync({ module: readFileSync('src/wasm/cv_wasm_bg.wasm') }).memory
})

const NAMED = { basics: { name: 'Camille MARTIN' }, 'x-cv': { format: 1 } }
const EMPLOYED = {
  basics: { name: 'Camille MARTIN' },
  work: [{ id: 'dev', name: 'Exemple', position: 'Développeuse', startDate: '2020', endDate: '2023' }],
}

function onDisk(content: object) {
  const file = { text: JSON.stringify(content), modified: 1 }
  const change = (text: string) => {
    file.text = text
    file.modified++
  }
  const handle = {
    getFile: async () => ({ lastModified: file.modified, text: async () => file.text }),
    createWritable: async () => ({ write: async (text: string) => change(text), close: async () => {} }),
  }
  vi.stubGlobal('showOpenFilePicker', async () => [handle])
  return { change, text: () => file.text, saved: (): Doc => JSON.parse(file.text) }
}

async function open(content: object) {
  const file = onDisk(content)
  render(App)
  await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
  await screen.findByRole('heading', { name: 'Mes versions' })
  return file
}

async function information(section: RegExp) {
  await userEvent.click(screen.getByRole('link', { name: 'Mes informations' }))
  await userEvent.click(within(screen.getByRole('list', { name: 'Mes informations' })).getByRole('button', { name: section }))
}

const type = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } })
const options = (label: string) => [...(screen.getByLabelText(label) as HTMLSelectElement).options].map((o) => o.text)
const SAVED = { timeout: 3000 }

beforeEach(() => history.replaceState(null, '', '#/'))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('la page avec le vrai cœur', () => {
  it('le résumé écrit après avoir collé une annonce est sur le CV', async () => {
    const file = await open(NAMED)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Version générale' }))
    await type("Collez l'annonce", 'Java')
    await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    await type('Texte du résumé', 'Mon')
    await type('Texte du résumé', 'Mon résumé')
    expect(screen.getByLabelText('Texte du résumé')).toHaveValue('Mon résumé')
    await waitFor(() => expect(file.saved()['x-cv'].summaries).toEqual([{ id: 'default', text: 'Mon résumé' }]), SAVED)
    expect(file.saved()['x-cv'].versions[0].summary).toBe('default')
  })

  it('modifier le résumé repris de la version générale ne change que la version ouverte', async () => {
    const file = await open({
      ...NAMED,
      'x-cv': {
        format: 1,
        summaries: [{ id: 'default', text: 'Texte général' }],
        versions: [{ id: 'default', summary: 'default' }, { id: 'acme', name: 'Acme', base: 'default' }],
      },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Acme' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    expect(screen.getByLabelText('Texte du résumé')).toHaveValue('Texte général')
    await type('Texte du résumé', 'Pour Acme')
    await type('Texte du résumé', 'Pour Acme !')
    await waitFor(
      () =>
        expect(file.saved()['x-cv'].summaries).toEqual([
          { id: 'default', text: 'Texte général' },
          { id: 'acme', text: 'Pour Acme !' },
        ]),
      SAVED,
    )
  })

  it('« Couleur du modèle » est désactivé quand la couleur vient d’une autre version', async () => {
    await open({
      ...NAMED,
      'x-cv': {
        format: 1,
        versions: [
          { id: 'default', settings: { accent: '#7a1f2b' } },
          { id: 'acme', name: 'Acme', base: 'default' },
        ],
      },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Acme' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Mise en page' }))
    const template = screen.getByRole('button', { name: 'Couleur du modèle' })
    expect(template).toBeDisabled()
    await userEvent.click(screen.getByLabelText('Pour toutes les versions'))
    expect(template).toBeEnabled()
  })

  it('une lettre tapée pendant l’enregistrement n’est pas annoncée comme enregistrée', async () => {
    const file = await open(NAMED)
    let finish: (() => void) | undefined
    const [handle] = await (window as unknown as { showOpenFilePicker: () => Promise<any[]> }).showOpenFilePicker()
    handle.createWritable = async () => ({
      write: (text: string) => new Promise<void>((done) => (finish = () => (file.change(text), done()))),
      close: async () => {},
    })
    await information(/^Identité/)
    await type('Titre', 'A')
    await waitFor(() => expect(finish).toBeDefined(), SAVED)
    await type('Titre', 'AB')
    finish!()
    await new Promise((done) => setTimeout(done, 50))
    expect(file.saved().basics.label).toBe('A')
    expect(screen.queryByText('Tout est enregistré')).toBeNull()
  })

  it('la version sans offre précise s’appelle « Version générale », sans l’écrire dans le fichier', async () => {
    const file = await open(NAMED)
    expect(screen.getByRole('heading', { name: 'Version générale' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Nouvelle version' }))
    expect(options('Partir de la version')).toEqual(['Version générale'])
    await type('Nom de la version', 'Thales')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(screen.getByText('Part de : Version générale')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Version générale' }))
    expect(options('Version')).toEqual(['Version générale', 'Thales'])
    expect(screen.getByRole('region', { name: 'Aperçu : Version générale' })).toBeInTheDocument()
    expect(location.hash).toBe('#/versions/default/offre')
    await waitFor(() => expect(file.saved()['x-cv'].versions).toHaveLength(2), SAVED)
    expect(file.saved()['x-cv'].versions[0]).not.toHaveProperty('name')
    expect(core.fileName(file.text(), 'default')).toBe('CV_Camille_MARTIN.pdf')
  })

  it('les versions citées portent leur nom, même pendant une saisie refusée', async () => {
    const only = [{ id: 'biblio' }]
    await open({
      basics: { name: 'Camille MARTIN' },
      projects: [{ id: 'biblio', name: 'Biblio' }, { id: 'meteo', name: 'Météo' }],
      languages: [{ language: 'Anglais' }, { language: 'Espagnol' }],
      'x-cv': {
        format: 1,
        versions: [
          { id: 'default', projects: only },
          { id: 'airbus', name: 'Airbus Défense', projects: only, settings: { template: 'elegant' } },
          { id: 'sobre', projects: only },
        ],
      },
    })
    await information(/^Langues/)
    await userEvent.click(screen.getByRole('button', { name: /^Espagnol/ }))
    await type('Langue', 'anglais')
    expect(screen.getByRole('alert')).toHaveTextContent('Langue en double')
    await information(/^Projets/)
    await userEvent.click(screen.getByRole('button', { name: /^Météo/ }))
    expect(screen.getByText('Absente des versions : Version générale, Airbus Défense, sobre')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: "Supprimer l'entrée 1" }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Cette entrée est utilisée par les versions : Version générale, Airbus Défense, sobre. La supprimer partout ?',
    )
  })

  it('le résumé tiré du profil est celui de la « Version générale »', async () => {
    await open({ ...NAMED, basics: { ...NAMED.basics, summary: 'Mon résumé' } })
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Version générale' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    expect(options('Résumé utilisé')).toEqual(['Celui de la version de départ', 'Version générale : Mon résumé', 'Nouveau résumé'])
  })

  it('« Réglé autrement dans » cite les versions par leur nom', async () => {
    await open({
      ...NAMED,
      'x-cv': { format: 1, versions: [{ id: 'default' }, { id: 'airbus', name: 'Airbus Défense', settings: { template: 'elegant' } }] },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Version générale' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Mise en page' }))
    await userEvent.click(screen.getByLabelText('Pour toutes les versions'))
    expect(screen.getByText('Réglé autrement dans : Airbus Défense')).toBeInTheDocument()
  })

  it('la seconde version de l’exemple s’appelle « Stage backend », son identifiant ne change pas', async () => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    const banner = await screen.findByRole('region', { name: 'Version générale' })
    expect(banner).not.toHaveTextContent("Pas d'annonce")
    const others = within(screen.getByRole('list', { name: 'Autres versions' }))
    expect(others.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Stage backend'])
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Stage backend' }))
    expect(options('Version')).toEqual(['Version générale', 'Stage backend'])
    expect(screen.getByRole('group', { name: 'Autres versions' })).toHaveTextContent('Stage backend')
    expect(screen.getByRole('region', { name: 'Aperçu : Stage backend' })).toBeInTheDocument()
    expect(location.hash).toBe('#/versions/backend/offre')
    await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    expect(options('Résumé utilisé')).toEqual([
      'Celui de la version de départ',
      'Version générale : Étudiante en deuxième année de Master…',
      "Stage backend : Étudiante en Master Informatique, à l'aise avec…",
      'Nouveau résumé',
    ])
    expect(screen.getByLabelText('Résumé utilisé')).toHaveValue('backend')
    await type('Texte du résumé', 'Bonjour')
    expect(options('Résumé utilisé')[2]).toBe('Stage backend : Bonjour')
    expect(screen.getByLabelText('Résumé utilisé')).toHaveValue('backend')
    await userEvent.click(screen.getByRole('link', { name: 'Mes versions', current: 'page' }))
    const actions = screen.getByRole('group', { name: 'Actions pour Stage backend' }).closest('details')!
    await userEvent.click(actions.querySelector('summary')!)
    await userEvent.click(within(actions).getByRole('button', { name: 'Renommer…' }))
    await type('Nom de la version', 'Thales')
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Renommer' })).getByRole('button', { name: 'Valider' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Thales' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    expect(options('Résumé utilisé')[2]).toBe('Thales : Bonjour')
    expect(core.fileName(core.example(), 'backend')).toBe('CV_Camille_MARTIN_backend.pdf')
  })

  it('l’exemple montre une offre : lien, annonce, compétences présentes et absentes', async () => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Ouvrir Stage backend' }))
    expect(screen.getByLabelText("Lien de l'offre")).toHaveValue('https://example.com/offres/stage-backend-java')
    const { offerText } = JSON.parse(core.example())['x-cv'].versions[1]
    const coverage = JSON.parse(core.coverageOf(core.example(), 'backend', offerText))
    expect(coverage.present.length).toBeGreaterThan(0)
    expect(coverage.missing.length).toBeGreaterThan(0)
    expect(screen.getByRole('tabpanel')).toHaveTextContent(`${coverage.percentage} %`)
  })

  it('la version générale renommée depuis son bandeau y reste', async () => {
    await open({ ...NAMED, 'x-cv': { format: 1, versions: [{ id: 'acme', name: 'Acme' }, { id: 'default' }] } })
    const banner = within(screen.getByRole('region', { name: 'Version générale' }))
    await userEvent.click(banner.getByRole('button', { name: 'Renommer…' }))
    await type('Nom de la version', 'Mon CV')
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Renommer' })).getByRole('button', { name: 'Valider' }))
    expect(screen.getByRole('region', { name: 'Mon CV' })).toHaveTextContent('Votre CV de départ')
    expect(within(screen.getByRole('list', { name: 'Autres versions' })).getAllByRole('heading').map((h) => h.textContent)).toEqual(['Acme'])
  })

  it('un nouveau CV a une « Version générale » ; un nom choisi est gardé', async () => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    expect(screen.getByRole('region', { name: 'Aperçu : Version générale' })).toBeInTheDocument()
    cleanup()
    history.replaceState(null, '', '#/')
    await open({ ...NAMED, 'x-cv': { versions: [{ id: 'default', name: 'Mon CV de base' }] } })
    expect(screen.getByRole('heading', { name: 'Mon CV de base' })).toBeInTheDocument()
    expect(screen.queryByText('Version générale')).toBeNull()
  })

  it('sans nom écrit, les 12 modèles se choisissent dans la galerie', async () => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await userEvent.click(screen.getByRole('link', { name: 'Mes versions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Version générale' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Mise en page' }))
    expect(screen.getAllByRole('radio')).toHaveLength(12)
    await waitFor(() => expect(screen.getAllByText('Aperçu indisponible')).toHaveLength(12))
    await userEvent.click(screen.getByRole('radio', { name: 'Créatif' }))
    expect(screen.getByRole('radio', { checked: true })).toHaveAttribute('aria-label', 'Créatif')
  })

  it('nom effacé, « Offre » cite encore la version de départ', async () => {
    await open({
      ...NAMED,
      'x-cv': { format: 1, versions: [{ id: 'default', jobs: ['M1805'] }, { id: 'acme', name: 'Acme', base: 'default' }] },
    })
    await userEvent.click(screen.getByRole('link', { name: 'Mes informations' }))
    await type('Prénom', '')
    await type('Nom (obligatoire)', '')
    await userEvent.click(screen.getByRole('link', { name: 'Mes versions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Acme' }))
    expect(screen.getByText('Comme dans la version « Version générale »')).toBeInTheDocument()
  })

  it('accueil : l’extrait d’offre surligné avec le vrai cœur', () => {
    render(App)
    const excerpt = screen.getByRole('figure', { name: "Extrait d'une offre, surligné" })
    expect([...excerpt.querySelectorAll('mark')].map((m) => [m.firstChild!.textContent, m.dataset.mark])).toEqual([
      ['Java', 'present'],
      ['Docker', 'present'],
      ['Kubernetes', 'missing'],
    ])
  })

  it('une seule couleur marquée : celle du modèle, puis la pastille choisie', async () => {
    await open({ ...NAMED, 'x-cv': { format: 1, settings: { template: 'simple' }, versions: [{ id: 'default' }] } })
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Version générale' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Mise en page' }))
    const block = () => screen.getByRole('group', { name: 'Couleur' })
    const marked = () => within(block()).getAllByRole('button', { pressed: true }).map((b) => b.textContent?.trim())
    expect(marked()).toEqual(['Couleur du modèle'])
    await userEvent.click(within(block()).getByRole('button', { name: 'Bleu roi' }))
    expect(marked()).toEqual(['Bleu roi'])
  })

  it('un fichier JSON Resume venu d’ailleurs s’ouvre depuis l’accueil', async () => {
    await open({ basics: { name: 'Ada LOVELACE' }, work: [{ name: 'Analytical', position: 'Autrice', startDate: '2020-01' }] })
    expect(screen.getByRole('banner')).toHaveTextContent('Ada LOVELACE')
  })

  it('sans nom écrit, « Contenu » s’ouvre et se modifie', async () => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await userEvent.click(screen.getByRole('button', { name: /^Projets/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    await userEvent.click(screen.getByRole('link', { name: 'Mes versions' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Version générale' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    expect(options('Partir de la version')).toEqual(['Aucune (toutes vos informations)'])
    await userEvent.click(within(screen.getByRole('group', { name: 'Projets' })).getByRole('checkbox'))
    expect(within(screen.getByRole('group', { name: 'Projets' })).getByRole('checkbox')).not.toBeChecked()
    await type('Notes (non imprimées)', 'À finir')
    expect(screen.getByLabelText('Notes (non imprimées)')).toHaveValue('À finir')
    expect(within(screen.getByRole('tabpanel')).queryByRole('alert')).toBeNull()
  })

  it('le modèle choisi à la création est celui de la version', async () => {
    const file = await open(NAMED)
    await userEvent.click(screen.getByRole('button', { name: 'Nouvelle version' }))
    await type('Nom de la version', 'Thales')
    await userEvent.selectOptions(screen.getByLabelText('Modèle'), 'creatif')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    await waitFor(() => expect(core.profile(file.text()).versions[1]).toMatchObject({ id: 'thales', template: 'creatif' }), SAVED)
  })

  it('un profil sans version « default » accepte une nouvelle version', async () => {
    await open({ ...NAMED, 'x-cv': { versions: [{ id: 'backend' }] } })
    await userEvent.click(screen.getByRole('button', { name: 'Nouvelle version' }))
    await type('Nom de la version', 'Thales')
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }))
    expect(screen.getByRole('button', { name: 'Ouvrir Thales' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Créer pour une offre' }))
    expect(screen.getByLabelText('Version')).toHaveValue('backend')
  })

  it('un lien tout juste ajouté ne casse pas l’aperçu', async () => {
    await open(NAMED)
    await information(/Liens/)
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('l’année de fin s’efface et se retape sans passer « En cours »', async () => {
    const file = await open(EMPLOYED)
    await information(/Expériences/)
    await userEvent.click(screen.getByRole('button', { name: /^Développeuse/ }))
    const year = within(screen.getByRole('group', { name: 'Fin' })).getByLabelText('Année')
    await userEvent.type(year, '{Backspace}{Backspace}{Backspace}{Backspace}')
    expect(year).toBeEnabled()
    expect(screen.getByLabelText('En cours')).not.toBeChecked()
    await userEvent.type(year, '2024')
    await waitFor(() => expect(file.saved().work[0].endDate).toBe('2024'), SAVED)
  })

  it('une modification externe illisible n’est pas écrasée', async () => {
    const file = await open(NAMED)
    await information(/Identité/)
    await new Promise((resolve) => setTimeout(resolve, 1100))
    file.change('{ "basics": ')
    await screen.findByText(/profil invalide/, {}, SAVED)
    await type('Ville', 'Lyon')
    expect(await screen.findByText('Le fichier a changé sur le disque.', {}, SAVED)).toBeInTheDocument()
    expect(file.text()).toBe('{ "basics": ')
  })

  it('un CV sans photo peut en recevoir une', async () => {
    const file = await open(NAMED)
    await information(/Identité/)
    const picture = new File([new Uint8Array([1])], 'moi.png', { type: 'image/png' })
    await userEvent.upload(screen.getByLabelText('Choisir une photo'), picture)
    expect(await screen.findByLabelText('Choisir la photo « moi.png »')).toBeInTheDocument()
    await waitFor(() => expect(file.saved().basics.image).toBe('moi.png'), SAVED)
  })

  it('les valeurs nulles d’un JSON Resume sont ignorées', async () => {
    await open({ basics: { name: 'Camille MARTIN', url: null }, work: [{ name: 'X', position: 'Dev', endDate: null }] })
    await information(/Expériences/)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('la mémoire reste stable au fil des aperçus', () => {
    const pages = (from: number) => {
      for (let i = from; i < from + 60; i++)
        core.preview(JSON.stringify({ ...EMPLOYED, basics: { name: `Camille ${i}` } }), 'default', 'simple', null)
    }
    pages(0)
    const before = memory.buffer.byteLength
    pages(60)
    expect(memory.buffer.byteLength - before).toBeLessThan(10 * 1024 * 1024)
  }, 20000)
})

it('le zéro initial reste dans les numéros ivoiriens et italiens', () => {
  expect(joinPhone('CI', '07 08 09 10 11')).toBe('+225 07 08 09 10 11')
  expect(joinPhone('IT', '06 1234 5678')).toBe('+39 06 1234 5678')
  expect(joinPhone('BE', '0470 12 34 56')).toBe('+32 470 12 34 56')
})

describe('import d’un PDF', () => {
  it('le vrai cœur remplit un profil valide, avec les niveaux de langue de la page', async () => {
    const { readFileSync } = await vi.importActual<{ readFileSync: (path: string) => Uint8Array<ArrayBuffer> }>('node:fs')
    const { profile, leftovers } = core.importPdf(readFileSync('../core/src/import/fixtures/one-column.pdf'))
    const read = JSON.parse(profile)
    expect(read.basics.name).toBe('Nadia Lefèvre')
    expect(read.work).toHaveLength(2)
    expect(core.profile(profile).versions).toHaveLength(1)
    expect(core.summaryOf(profile, 'default')).not.toBeNull()
    expect(leftovers).toContain('Sur demande')
    for (const { fluency } of read.languages) expect(LEVELS).toContain(fluency)
  })

  it('les niveaux du cœur et de la page sont les mêmes', async () => {
    const { readFileSync } = await vi.importActual<{ readFileSync: (path: string, encoding: string) => string }>('node:fs')
    const list = readFileSync('../core/src/import/entries.rs', 'utf8').match(/LEVELS: \[&str; 8\] = \[([^\]]*)\]/)![1]
    expect([...list.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual(LEVELS)
  })
})

describe('numéro collé avec son indicatif', () => {
  it.each([
    ['+33 6 12 34 56 78', 'FR', '06 12 34 56 78'],
    ['+33612345678', 'FR', '0612345678'],
    ['+33 (0)6 12 34 56 78', 'FR', '06 12 34 56 78'],
    ['+32 470 12 34 56', 'BE', '470 12 34 56'],
    ['+352 621 123 456', 'LU', '621 123 456'],
    ['+81 90 1234 5678', 'other', '+81 90 1234 5678'],
  ])('%s', async (pasted, country, number) => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await type('Numéro', pasted)
    await fireEvent.blur(screen.getByLabelText('Numéro'))
    expect(screen.getByLabelText('Pays')).toHaveValue(country)
    expect(screen.getByLabelText('Numéro')).toHaveValue(number)
    expect(screen.getByLabelText('Numéro')).not.toHaveAttribute('aria-invalid', 'true')
  })
})

describe('vraie frappe : la page se met à jour avant la fin de l’événement', () => {
  const press = async (field: string | HTMLInputElement, value: string) => {
    const input = typeof field === 'string' ? screen.getByLabelText<HTMLInputElement>(field) : field
    input.addEventListener('input', () => flushSync(), { once: true })
    await fireEvent.input(input, { target: { value } })
    expect(input).toHaveValue(value)
  }

  it('prénom, nom, téléphone et compétences gardent ce qui est tapé', async () => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await press('Prénom', 'Léa')
    await press('Nom (obligatoire)', 'Martin')
    await press('Numéro', '06')
    await information(/^Compétences/)
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    await press('Compétences (séparées par des virgules)', 'Java,')
    await information(/^Expériences/)
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    const year = within(screen.getByRole('group', { name: 'Début' })).getByLabelText<HTMLInputElement>('Année')
    await press(year, '2024')
  })
})

describe('majuscule au début d’un champ', () => {
  it('ajoutée en quittant le champ, jamais remise si on la retire, sans toucher à l’entreprise', async () => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    await information(/^Expériences/)
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une entrée' }))
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une ligne' }))
    await userEvent.type(screen.getByLabelText('Poste'), 'vendeuse')
    expect(screen.getByLabelText('Poste')).toHaveValue('vendeuse')
    await userEvent.type(screen.getByLabelText('Entreprise'), 'adidas')
    await userEvent.type(screen.getByLabelText('Ligne 1'), 'écoute des clients')
    await userEvent.tab()
    expect(screen.getByLabelText('Poste')).toHaveValue('Vendeuse')
    expect(screen.getByLabelText('Entreprise')).toHaveValue('adidas')
    expect(screen.getByLabelText('Ligne 1')).toHaveValue('Écoute des clients')
    const position = screen.getByLabelText<HTMLInputElement>('Poste')
    await userEvent.type(position, 'v', { initialSelectionStart: 0, initialSelectionEnd: 1 })
    await userEvent.tab()
    expect(position).toHaveValue('vendeuse')
  })
})

describe('ajouter des qualités', () => {
  const COMMON = [
    'Travail en équipe', 'Autonomie', 'Rigueur', "Sens de l'organisation", "Capacité d'adaptation", "Esprit d'initiative",
    'Écoute active', 'Sens du service', 'Résolution de problèmes', 'Gestion du stress', 'Ponctualité', 'Créativité',
  ]
  const DIVERS = { ...NAMED, skills: [{ name: 'Divers', keywords: ['Permis B', 'autonomie'] }] }
  const toggle = () => screen.getByRole('button', { name: 'Ajouter des qualités' })
  const search = () => screen.getByLabelText<HTMLInputElement>('Chercher ou écrire une qualité')
  const shown = () => within(screen.getByRole('group', { name: 'Qualités proposées' })).queryAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent!.replace('✓', '').trim())
  const quality = (name: string) => within(screen.getByRole('group', { name: 'Qualités proposées' })).getByRole('button', { name })
  const openPanel = async (content: object = DIVERS) => {
    const file = await open(content)
    await information(/^Compétences/)
    await userEvent.click(toggle())
    return file
  }

  it('R2 : le bouton est dans Compétences seulement, ouvre et referme le panneau sans changer le CV', async () => {
    const file = await open(DIVERS)
    const before = file.text()
    await information(/^Expériences/)
    expect(screen.queryByRole('button', { name: 'Ajouter des qualités' })).toBeNull()
    await information(/^Compétences/)
    expect(toggle()).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle())
    expect(toggle()).toHaveAttribute('aria-expanded', 'true')
    expect(shown()).toEqual(COMMON)
    expect(screen.getByText('3 à 5 suffisent, à illustrer dans vos expériences.')).toBeVisible()
    expect(screen.getByText('Tout est enregistré')).toBeInTheDocument()
    await userEvent.click(toggle())
    expect(screen.getByText('Tout est enregistré')).toBeInTheDocument()
    expect(screen.queryByLabelText('Chercher ou écrire une qualité')).toBeNull()
    await userEvent.click(toggle())
    await information(/^Expériences/)
    await information(/^Compétences/)
    expect(toggle()).toHaveAttribute('aria-expanded', 'false')
    expect(file.text()).toBe(before)
  })

  it('R3 et R4 : un clic ajoute, un second retire, le panneau reste ouvert', async () => {
    const file = await openPanel()
    expect(quality('Autonomie')).toHaveAttribute('aria-pressed', 'true')
    expect(quality('Rigueur')).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(quality('Rigueur'))
    expect(quality('Rigueur')).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(file.saved().skills[1]).toEqual({ name: 'Savoir-être', keywords: ['Rigueur'] }), SAVED)
    await userEvent.click(quality('Rigueur'))
    await userEvent.click(quality('Autonomie'))
    expect(quality('Autonomie')).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(file.saved().skills).toEqual([{ name: 'Divers', keywords: ['Permis B'] }]), SAVED)
  })

  it('R3 : un CV pas encore enregistré le signale après un ajout', async () => {
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
    expect(screen.getByText('Pas encore enregistré')).toBeInTheDocument()
    await information(/^Compétences/)
    await userEvent.click(toggle())
    await userEvent.click(quality('Rigueur'))
    expect(screen.queryByText('Pas encore enregistré')).toBeNull()
    expect(screen.getByText(/^Modifications non/)).toBeInTheDocument()
  })

  it('R5 : la recherche remplace les qualités courantes, le champ vidé les rend', async () => {
    await openPanel()
    await userEvent.type(search(), 'stress')
    expect(shown()).toHaveLength(18)
    await userEvent.clear(search())
    await userEvent.type(search(), 'e')
    expect(shown()).toHaveLength(20)
    const hidden = core.softSkills(JSON.stringify(DIVERS), 'e').total - 20
    expect(screen.getByText(`… et ${hidden} autres : précisez la recherche`)).toBeVisible()
    await userEvent.clear(search())
    expect(shown()).toEqual(COMMON)
  })

  it('R6 : sa propre qualité, au bouton ou avec Entrée, champ vidé ensuite', async () => {
    const file = await openPanel()
    await userEvent.type(search(), "sens de l'humour")
    await userEvent.click(screen.getByRole('button', { name: "Ajouter « Sens de l'humour »" }))
    expect(search()).toHaveValue('')
    await userEvent.type(search(), 'franchise{Enter}')
    expect(search()).toHaveValue('')
    await userEvent.type(search(), 'Curiosité, autonomie, humour{Enter}')
    await waitFor(
      () => expect(file.saved().skills[1].keywords).toEqual(["Sens de l'humour", 'Franchise', 'Curiosité', 'Humour']),
      SAVED,
    )
  })

  it('R6 : plusieurs qualités de la liste d’un coup ont aussi leur bouton', async () => {
    await openPanel(NAMED)
    await userEvent.type(search(), 'rigueur, autonomie')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter « Rigueur, Autonomie »' }))
    expect(quality('Rigueur')).toHaveAttribute('aria-pressed', 'true')
    expect(quality('Autonomie')).toHaveAttribute('aria-pressed', 'true')
  })

  it('R6 : une qualité connue n’a pas de bouton, Entrée l’ajoute et ne la retire jamais', async () => {
    const file = await openPanel()
    const own = () => screen.queryByRole('button', { name: /^Ajouter «/ })
    await userEvent.type(search(), 'rigueur')
    expect(own()).toBeNull()
    await userEvent.type(search(), '{Enter}')
    await userEvent.type(search(), 'rigueur{Enter}')
    await userEvent.clear(search())
    expect(quality('Rigueur')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.type(search(), ' , ,')
    expect(own()).toBeNull()
    await userEvent.type(search(), '{Enter}')
    await waitFor(() => expect(file.saved().skills[1].keywords).toEqual(['Rigueur']), SAVED)
  })
})
