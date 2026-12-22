import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.svelte'
import { core } from '../lib/core'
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
const SAVED = { timeout: 3000 }

beforeEach(() => history.replaceState(null, '', '#/'))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('la page avec le vrai cœur', () => {
  it('le résumé écrit après avoir collé une annonce est sur le CV', async () => {
    const file = await open(NAMED)
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Version principale' }))
    await type("Collez l'annonce", 'Java')
    await userEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    await type('Texte du résumé', 'Mon')
    await type('Texte du résumé', 'Mon résumé')
    expect(screen.getByLabelText('Texte du résumé')).toHaveValue('Mon résumé')
    await waitFor(() => expect(file.saved()['x-cv'].summaries).toEqual([{ id: 'default', text: 'Mon résumé' }]), SAVED)
    expect(file.saved()['x-cv'].versions[0].summary).toBe('default')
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
