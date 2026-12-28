import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.svelte'
import { importPdf } from '../lib/import'
import { initSync } from '../wasm/cv_wasm'

vi.mock('../lib/import', () => ({ importPdf: vi.fn() }))

const NADIA = JSON.stringify({
  basics: { name: 'Nadia Lefèvre' },
  work: [{ id: 'work-1', name: 'Menuiserie', position: 'Assistante', highlights: [] }],
  'x-cv': { format: 1 },
})
const OTHER = JSON.stringify({ basics: { name: 'Autre PERSONNE' }, 'x-cv': { format: 1 } })
const pdf = (name = 'cv.pdf') => new File(['%PDF-1.7 contenu'], name)
const reply = (leftovers: string[] = [], profile = NADIA) =>
  vi.mocked(importPdf).mockResolvedValue({ profile, leftovers })

const chooser = () => screen.getByLabelText<HTMLInputElement>('Ouvrir mon CV')
const choose = (file: File, input = chooser()) => fireEvent.change(input, { target: { files: [file] } })
const notice = () => screen.findByRole('region', { name: 'CV importé' })
const discard = async () => userEvent.click(await screen.findByRole('button', { name: 'Continuer' }))
const imported = async (file = pdf()) => {
  await choose(file)
  return notice()
}

beforeAll(async () => {
  const { readFileSync } = await vi.importActual<{ readFileSync: (path: string) => Uint8Array<ArrayBuffer> }>('node:fs')
  initSync({ module: readFileSync('src/wasm/cv_wasm_bg.wasm') })
})
beforeEach(() => {
  history.replaceState(null, '', '#/')
  reply()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('R1 choisir un PDF', () => {
  it('l’accueil propose d’importer un PDF ou un fichier CV', () => {
    render(App)
    expect(screen.getByText(/Déjà un CV/).textContent?.replace(/\s+/g, ' ').trim()).toBe('Déjà un CV ? Importez-le')
    expect(chooser().accept).toContain('.pdf')
    expect(chooser().accept).toContain('.json')
  })

  it('choisir un PDF ouvre « Mes informations » rempli, non enregistré', async () => {
    render(App)
    await imported()
    expect(screen.getByRole('heading', { level: 1, name: 'Nadia Lefèvre' })).toBeInTheDocument()
    expect(screen.getByText(/^Modifications non/)).toBeInTheDocument()
    const leaving = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(leaving)
    expect(leaving.defaultPrevented).toBe(true)
    expect(screen.getByRole('list', { name: 'Mes informations' })).toBeInTheDocument()
    expect(await screen.findByAltText('Aperçu, page 1')).toBeInTheDocument()
  })

  it('déposer un PDF fait la même chose', async () => {
    render(App)
    await fireEvent.drop(window, { dataTransfer: { files: [pdf()] } })
    expect(await notice()).toBeInTheDocument()
  })

  it('« Ouvrir mon CV » du menu accepte un PDF, « Recharger mon CV » seulement le JSON', async () => {
    render(App)
    await choose(new File([OTHER], 'cv.json'))
    await screen.findByRole('heading', { name: 'Mes versions' })
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    const inputs = [...document.querySelectorAll<HTMLInputElement>('header input[type=file]')]
    expect(inputs.map((i) => i.accept.includes('.pdf'))).toEqual([true, false])
    await choose(pdf(), inputs[0])
    expect(await notice()).toBeInTheDocument()
  })

  it('un PDF nommé cv.json est importé, un JSON s’ouvre comme avant', async () => {
    render(App)
    await imported(pdf('cv.json'))
    expect(importPdf).toHaveBeenCalledOnce()
    cleanup()
    history.replaceState(null, '', '#/')
    render(App)
    await choose(new File([OTHER], 'cv.json'))
    expect(await screen.findByRole('heading', { name: 'Mes versions' })).toBeInTheDocument()
    expect(importPdf).toHaveBeenCalledOnce()
  })

  it('prévient avant de perdre des modifications', async () => {
    render(App)
    await imported()
    await fireEvent.input(screen.getByLabelText('Titre'), { target: { value: 'Comptable' } })
    reply([], OTHER)
    await fireEvent.drop(window, { dataTransfer: { files: [pdf()] } })
    const dialog = await screen.findByRole('alertdialog', { name: 'Modifications non enregistrées' })
    expect(screen.getByRole('heading', { level: 1, name: 'Nadia Lefèvre' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continuer' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Autre PERSONNE' })).toBeInTheDocument()
  })

  it('une saisie faite pendant la lecture n’est pas écrasée sans prévenir', async () => {
    render(App)
    await imported()
    let finish = (_: { profile: string; leftovers: string[] }) => {}
    vi.mocked(importPdf).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await fireEvent.drop(window, { dataTransfer: { files: [pdf()] } })
    await discard()
    await screen.findByText('Lecture du PDF…')
    await fireEvent.input(screen.getByLabelText('Titre'), { target: { value: 'Comptable' } })
    finish({ profile: OTHER, leftovers: [] })
    expect(await screen.findByRole('alertdialog', { name: 'Modifications non enregistrées' })).toBeInTheDocument()
    expect(screen.getByLabelText('Titre')).toHaveValue('Comptable')
  })

  it('accès direct : le PDF n’est jamais réécrit, l’enregistrement crée mon-cv.json', async () => {
    const permission = vi.fn()
    const rewrite = vi.fn()
    const source = { name: 'cv.pdf', getFile: async () => pdf(), requestPermission: permission, createWritable: rewrite }
    let saved = ''
    const target = {
      getFile: async () => ({ lastModified: 1, text: async () => saved }),
      createWritable: async () => ({ write: async (t: string) => void (saved = t), close: async () => {} }),
    }
    const pickNew = vi.fn(async (_options: object) => target)
    vi.stubGlobal('showOpenFilePicker', async () => [source])
    vi.stubGlobal('showSaveFilePicker', pickNew)
    reply(['Sur demande'])
    render(App)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
    await notice()
    await userEvent.click(screen.getByText('Fichier', { selector: 'summary' }))
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer mon CV' }))
    await waitFor(() => expect(saved).toContain('Nadia Lefèvre'))
    expect(await notice()).toHaveTextContent('Sur demande')
    expect(pickNew.mock.calls[0][0]).toMatchObject({ suggestedName: 'mon-cv.json' })
    expect(permission).not.toHaveBeenCalled()
    expect(rewrite).not.toHaveBeenCalled()
  })
})

describe('R6 relire', () => {
  it('sans texte non classé : « J’ai relu » ferme le bandeau', async () => {
    render(App)
    const band = await imported()
    expect(band).toHaveTextContent('CV importé : relisez chaque rubrique, des erreurs sont possibles.')
    expect(band).not.toHaveTextContent('Texte non classé')
    await userEvent.click(within(band).getByRole('button', { name: "J'ai relu" }))
    expect(screen.queryByRole('region', { name: 'CV importé' })).toBeNull()
  })

  it('avec du texte non classé : le montre, le garde en changeant de rubrique, demande avant de fermer', async () => {
    reply(['Références', 'Sur demande'])
    render(App)
    const band = await imported()
    expect(within(band).getByText('Texte non classé (2 lignes)')).toBeInTheDocument()
    expect(within(band).getByText(/Sur demande/)).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('list', { name: 'Mes informations' })).getByRole('button', { name: /^Expériences/ }))
    expect(await notice()).toBeInTheDocument()
    await userEvent.click(within(await notice()).getByRole('button', { name: "J'ai relu" }))
    const dialog = screen.getByRole('alertdialog', { name: 'Texte non classé' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))
    await userEvent.click(within(await notice()).getByRole('button', { name: "J'ai relu" }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByRole('region', { name: 'CV importé' })).toBeNull()
  })

  it('une seule ligne : au singulier', async () => {
    reply(['Lyon'])
    render(App)
    expect(within(await imported()).getByText('Texte non classé (1 ligne)')).toBeInTheDocument()
  })

  it('sans nom trouvé : les informations s’ouvrent, l’aperçu attend le nom', async () => {
    reply([], JSON.stringify({ basics: { name: '', email: 'a@exemple.fr' }, 'x-cv': { format: 1 } }))
    render(App)
    await imported()
    expect(screen.getByLabelText('E-mail')).toHaveValue('a@exemple.fr')
    expect(screen.getByText(/L'aperçu s'affiche dès que votre nom est écrit/)).toBeInTheDocument()
  })

  it('ouvrir un autre CV retire le bandeau', async () => {
    render(App)
    await imported()
    await fireEvent.drop(window, { dataTransfer: { files: [new File([OTHER], 'cv.json')] } })
    await discard()
    await screen.findByRole('heading', { name: 'Mes versions' })
    expect(screen.queryByRole('region', { name: 'CV importé' })).toBeNull()
  })
})

describe('R7 quand ça ne marche pas', () => {
  it('montre le message et garde le CV ouvert', async () => {
    render(App)
    await imported()
    vi.mocked(importPdf).mockRejectedValue("Ce PDF n'a pas pu être lu.")
    await fireEvent.drop(window, { dataTransfer: { files: [pdf()] } })
    await discard()
    expect(await screen.findByRole('alert')).toHaveTextContent("Ce PDF n'a pas pu être lu.")
    expect(screen.getByRole('heading', { level: 1, name: 'Nadia Lefèvre' })).toBeInTheDocument()
  })

  it('un fichier Word : dit quoi faire', async () => {
    render(App)
    await choose(new File(['PK\u0003\u0004'], 'cv.docx'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Choisissez un PDF ou un fichier CV (.json). Depuis Word : Fichier, Enregistrer sous, PDF.',
    )
  })
})

describe('lecture à part, dans un worker', () => {
  class FakeWorker {
    static last: FakeWorker
    onmessage: ((e: { data: unknown }) => void) | null = null
    onerror: ((e: { preventDefault: () => void }) => void) | null = null
    postMessage = vi.fn()
    terminate = vi.fn()
    constructor() {
      FakeWorker.last = this
    }
  }
  const real = async () => (await vi.importActual<typeof import('../lib/import')>('../lib/import')).importPdf
  const UNREADABLE = "Ce PDF n'a pas pu être lu."

  beforeEach(() => void vi.stubGlobal('Worker', FakeWorker))
  afterEach(() => void vi.useRealTimers())

  it('rend le résultat ou le message, puis arrête le worker', async () => {
    const run = (await real())(new ArrayBuffer(3))
    FakeWorker.last.onmessage!({ data: { ready: true } })
    expect(FakeWorker.last.postMessage).toHaveBeenCalledOnce()
    FakeWorker.last.onmessage!({ data: { result: { profile: '{}', leftovers: [] } } })
    expect(await run).toEqual({ profile: '{}', leftovers: [] })
    expect(FakeWorker.last.terminate).toHaveBeenCalledOnce()
    const failed = (await real())(new ArrayBuffer(3))
    FakeWorker.last.onmessage!({ data: { error: 'Trop gros' } })
    await expect(failed).rejects.toBe('Trop gros')
  })

  it('lecteur introuvable après une mise à jour du site : dit de recharger la page', async () => {
    const missing = (await real())(new ArrayBuffer(3))
    FakeWorker.last.onerror!({ preventDefault: () => {} })
    await expect(missing).rejects.toMatch(/n'a pas pu démarrer.*rechargez la page/)
    const engineMissing = (await real())(new ArrayBuffer(3))
    FakeWorker.last.onmessage!({ data: {} })
    await expect(engineMissing).rejects.toMatch(/rechargez la page/)
  })

  it('arrêt brutal ou plus de 10 secondes : PDF illisible', async () => {
    const crashed = (await real())(new ArrayBuffer(3))
    FakeWorker.last.onmessage!({ data: { ready: true } })
    FakeWorker.last.onerror!({ preventDefault: () => {} })
    await expect(crashed).rejects.toBe(UNREADABLE)
    vi.useFakeTimers()
    const slow = (await real())(new ArrayBuffer(3))
    const outcome = expect(slow).rejects.toBe(UNREADABLE)
    FakeWorker.last.onmessage!({ data: { ready: true } })
    vi.advanceTimersByTime(10_000)
    await outcome
    expect(FakeWorker.last.terminate).toHaveBeenCalledOnce()
  })
})

describe('R8 aide', () => {
  it('explique qu’on peut partir d’un PDF et qu’il faut relire', async () => {
    render(App)
    await userEvent.click(screen.getByRole('link', { name: 'Comment ça marche ?' }))
    const help = screen.getByRole('region', { name: 'Comment ça marche ?' })
    expect(help).toHaveTextContent(/déjà un CV en PDF.*[Rr]elisez.*n'est envoyé nulle part/)
  })
})
