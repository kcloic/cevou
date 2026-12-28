import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import App from '../App.svelte'
import { initSync } from '../wasm/cv_wasm'

const SAVE = { name: 'Enregistrer mon CV' }
const inHeader = () => within(screen.getByRole('banner')).queryByRole('button', SAVE)
const type = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } })
const downloadPdf = () => userEvent.click(screen.getByRole('button', { name: 'Télécharger le PDF de Version générale' }))
const reminder = () => screen.queryByText('Enregistrez aussi votre CV pour pouvoir le modifier plus tard.')

beforeAll(async () => {
  const { readFileSync } = await vi.importActual<{ readFileSync: (path: string) => Uint8Array<ArrayBuffer> }>('node:fs')
  initSync({ module: readFileSync('src/wasm/cv_wasm_bg.wasm') })
})
beforeEach(() => {
  history.replaceState(null, '', '#/')
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  URL.createObjectURL = vi.fn(() => 'blob:cv')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('sans accès direct : le bouton suit les modifications et le PDF rappelle d’enregistrer', async () => {
  render(App)
  await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
  expect(inHeader()).toBeNull()
  await type('Nom (obligatoire)', 'Martin')
  expect(inHeader()).toBeInTheDocument()
  await downloadPdf()
  const message = reminder()!.closest<HTMLElement>('[role=status]')!
  await userEvent.click(within(message).getByRole('button', SAVE))
  expect(reminder()).toBeNull()
  expect(inHeader()).toBeNull()
  await downloadPdf()
  expect(reminder()).toBeNull()
  await type('Titre', 'Comptable')
  expect(inHeader()).toBeInTheDocument()
})

it('accès direct : un clic crée le fichier, puis le bouton ne revient plus', async () => {
  let saved = ''
  const target = {
    getFile: async () => ({ lastModified: 1, text: async () => saved }),
    createWritable: async () => ({ write: async (t: string) => void (saved = t), close: async () => {} }),
  }
  vi.stubGlobal('showOpenFilePicker', vi.fn())
  vi.stubGlobal('showSaveFilePicker', async () => target)
  render(App)
  await userEvent.click(screen.getByRole('button', { name: 'Créer mon CV' }))
  await type('Nom (obligatoire)', 'Martin')
  await userEvent.click(inHeader()!)
  await waitFor(() => expect(JSON.parse(saved).basics.name).toBe('Martin'))
  await type('Titre', 'Comptable')
  expect(inHeader()).toBeNull()
})

it('l’exemple non modifié ne demande rien', async () => {
  render(App)
  await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
  await screen.findByRole('heading', { name: 'Mes versions' })
  expect(inHeader()).toBeNull()
})
