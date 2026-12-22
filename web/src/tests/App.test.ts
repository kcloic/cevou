import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Photo } from '../lib/core'

const TEMPLATES = [
  { id: 'simple', name: 'Simple' },
  { id: 'moderne', name: 'Moderne' },
  { id: 'creatif', name: 'Créatif' },
  { id: 'professionnel', name: 'Professionnel' },
  { id: 'chronologique', name: 'Chronologique' },
  { id: 'elegant', name: 'Élégant' },
]
const VERSIONS = [
  { id: 'default', name: 'default', template: 'simple' },
  { id: 'backend', name: 'Back-end', template: 'creatif' },
]

type Fake = { versions?: typeof VERSIONS; photo?: string; error?: string; pages?: number; mark?: string }

function parse(json: string): Fake {
  try {
    return JSON.parse(json)
  } catch {
    throw 'fichier JSON invalide : ligne 1'
  }
}

const exported = vi.fn()

vi.mock('../lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => JSON.stringify({ mark: 'exemple' }),
    profile: (json: string) => {
      const d = parse(json)
      if (d.error) throw d.error
      return { versions: d.versions ?? VERSIONS, templates: TEMPLATES, photo: d.photo ?? null }
    },
    preview: (json: string, version: string, template: string, photo: Photo | null) => {
      const d = parse(json)
      if (photo?.extension === 'bmp') throw 'format de photo non pris en charge : « bmp » (formats acceptés : png, jpg, jpeg, gif, webp, svg)'
      const page = `<svg data-mark="${d.mark ?? ''}" data-v="${version}" data-t="${template}" data-photo="${ArrayBuffer.isView(photo?.bytes) ? 'oui' : 'non'}"/>`
      return Array(d.pages ?? 1).fill(page)
    },
    exportPdf: (json: string, version: string, template: string) => {
      exported(version, template)
      return new Uint8Array([37, 80, 68, 70])
    },
    fileName: (_json: string, version: string) => `CV_${version}.pdf`,
    withIds: (json: string) => json,
    nameParts: () => ['', 'MARTIN'],
    languageNames: () => [],
    canonicalLanguage: () => undefined,
    setSetting: (json: string, version: string, _key: string, value: string) => {
      const d = parse(json)
      d.versions = (d.versions ?? VERSIONS).map((v) => (v.id === version ? { ...v, template: JSON.parse(value) } : v))
      return JSON.stringify(d)
    },
    settingsOf: (json: string, version: string) => {
      const v = (parse(json).versions ?? VERSIONS).find((x) => x.id === version)
      return JSON.stringify({ values: { template: v?.template, sections: [] }, origins: {}, elsewhere: {}, templatePhoto: false })
    },
    palette: () => [],
    defaultTitles: () => ({}),
  },
}))

async function openVersion() {
  await userEvent.click(screen.getByRole('link', { name: 'Mes versions' }))
  await userEvent.click(screen.getAllByRole('button', { name: /^Ouvrir / })[0])
}

async function layoutStep() {
  if (!screen.queryByRole('tab', { name: 'Mise en page' })) await openVersion()
  await userEvent.click(screen.getByRole('tab', { name: 'Mise en page' }))
}

const { default: App } = await import('../App.svelte')

function file(content: object | string, name = 'profile.json', lastModified = 1): File {
  const text = typeof content === 'string' ? content : JSON.stringify(content)
  return new File([text], name, { type: 'application/json', lastModified })
}

function pages(): string[] {
  return screen.queryAllByRole('img', { name: /Aperçu/ }).map((i) => decodeURIComponent(i.getAttribute('src')!))
}

async function open(content: object | string) {
  await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file(content))
  if (typeof content === 'string' || 'error' in content) return
  await userEvent.click(await screen.findByRole('link', { name: 'Mes informations' }))
}

beforeEach(() => {
  render(App)
})

afterEach(() => {
  cleanup()
  delete (window as { showOpenFilePicker?: unknown }).showOpenFilePicker
  vi.useRealTimers()
})

describe('R2 ouvrir un profil', () => {
  it("l'exemple affiche une page d'aperçu", async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Voir un exemple' }))
    expect(pages()).toHaveLength(1)
    expect(pages()[0]).toContain('data-mark="exemple"')
  })

  it('le bouton et le glisser-déposer donnent le même résultat', async () => {
    await open({ mark: 'a' })
    const byButton = pages()
    fireEvent.drop(document.body, {
      dataTransfer: { files: [file({ mark: 'a' })], items: [] },
    })
    await waitFor(() => expect(pages()).toEqual(byButton))
    expect(byButton[0]).toContain('data-mark="a"')
  })

  it("un fichier invalide affiche le message, sans aperçu", async () => {
    await open('pas du json')
    expect(screen.getByRole('alert')).toHaveTextContent('fichier JSON invalide : ligne 1')
    expect(pages()).toHaveLength(0)
    await open({ error: 'couleur invalide « #12 » : attendu #RRGGBB, ex. #1a4fa0' })
    expect(screen.getByRole('alert')).toHaveTextContent('couleur invalide « #12 »')
    expect(pages()).toHaveLength(0)
  })

  it("un autre profil invalide remplace l'aperçu au lieu de le garder", async () => {
    await open({ mark: 'a' })
    expect(pages()).toHaveLength(1)
    await open('pas du json')
    expect(screen.getByRole('alert')).toHaveTextContent('fichier JSON invalide')
    expect(pages()).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /^Télécharger le PDF de / })).toBeNull()
  })

  it('chaque contrôle a un nom accessible', async () => {
    await open({})
    await openVersion()
    expect(screen.getByLabelText('Version')).toBeInTheDocument()
    await layoutStep()
    expect(screen.getByRole('group', { name: 'Modèle' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Moderne' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Télécharger le PDF de / })).toBeInTheDocument()
    expect(screen.getByLabelText('Ouvrir mon CV')).toBeInTheDocument()
  })
})

describe('R3 version et modèle', () => {
  it('les listes et le modèle de chaque version', async () => {
    await open({})
    await openVersion()
    const versions = screen.getByLabelText('Version') as HTMLSelectElement
    expect([...versions.options].map((o) => o.value)).toEqual(['default', 'backend'])
    expect([...versions.options].map((o) => o.text)).toEqual(['default', 'Back-end'])
    await layoutStep()
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(TEMPLATES.map((t) => t.name))
    await userEvent.selectOptions(versions, 'backend')
    expect(screen.getByRole('radio', { checked: true })).toHaveAttribute('aria-label', 'Créatif')
    expect(pages()[0]).toContain('data-v="backend"')
    await userEvent.click(screen.getByRole('radio', { name: 'Moderne' }))
    expect(pages()[0]).toContain('data-t="moderne"')
  })
})

describe('R4 photo', () => {
  it('demande la photo, la garde et la reprend', async () => {
    await open({ photo: 'photo.png', mark: 'p' })
    expect(await screen.findByText('Photo « photo.png » non choisie : cliquez sur « Choisir la photo »')).toBeInTheDocument()
    expect(pages()[0]).toContain('data-photo="non"')
    await userEvent.upload(await screen.findByLabelText('Choisir la photo « photo.png »'), new File([new Uint8Array([1])], 'moi.png', { type: 'image/png' }))
    await waitFor(() => expect(pages()[0]).toContain('data-photo="oui"'))
    await layoutStep()
    await userEvent.click(screen.getByRole('radio', { name: 'Moderne' }))
    expect(pages()[0]).toContain('data-t="moderne"')
    expect(pages()[0]).toContain('data-photo="oui"')
    const creatif = screen.getByRole('radio', { name: 'Créatif' }).closest('label')!
    await waitFor(() =>
      expect(decodeURIComponent(creatif.querySelector('img')?.src ?? '')).toContain('data-v="default" data-t="creatif" data-photo="oui"'),
    )
    cleanup()
    render(App)
    await open({ photo: 'photo.png', mark: 'p' })
    await waitFor(() => expect(pages()[0]).toContain('data-photo="oui"'))
  })

  it('format non pris en charge et image distante', async () => {
    await open({ photo: 'autre.png' })
    await userEvent.upload(await screen.findByLabelText('Choisir la photo « autre.png »'), new File([new Uint8Array([1])], 'moi.bmp', { type: 'image/bmp' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('format de photo non pris en charge'))
    cleanup()
    render(App)
    await open({ photo: 'autre.png' })
    expect(await screen.findByText('Photo « autre.png » non choisie : cliquez sur « Choisir la photo »')).toBeInTheDocument()
    await open({})
    expect(screen.queryByLabelText(/Choisir la photo/)).toBeNull()
  })
})

describe('R5 aperçu en direct', () => {
  it("relit le fichier quand il change, avec l'accès direct", async () => {
    cleanup()
    let current = file({ mark: 'v1' }, 'profile.json', 1)
    const handle = { getFile: async () => current, createWritable: vi.fn() }
    Object.assign(window, { showOpenFilePicker: async () => [handle] })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    render(App)
    expect(screen.queryByLabelText('Recharger mon CV')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir mon CV' }))
    await waitFor(() => expect(pages()[0]).toContain('data-mark="v1"'))
    current = file({ mark: 'v2' }, 'profile.json', 2)
    await vi.advanceTimersByTimeAsync(1100)
    await waitFor(() => expect(pages()[0]).toContain('data-mark="v2"'))
    expect(handle.createWritable).not.toHaveBeenCalled()
    handle.getFile = async () => {
      throw new DOMException('fichier introuvable', 'NotFoundError')
    }
    await vi.advanceTimersByTimeAsync(1100)
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent("Votre fichier CV n'est plus lisible (déplacé ou supprimé ?)"),
    )
    expect(pages()[0]).toContain('data-mark="v2"')
  })

  it('sans accès direct, seul « Recharger mon CV » relit', async () => {
    await open({ mark: 'v1' })
    await layoutStep()
    await userEvent.selectOptions(screen.getByLabelText('Version'), 'backend')
    const reload = screen.getByLabelText('Recharger mon CV') as HTMLInputElement
    await userEvent.upload(reload, file({ mark: 'v2' }))
    await waitFor(() => expect(reload.value).toBe(''))
    expect(pages()[0]).toContain('data-mark="v2"')
    expect(pages()[0]).toContain('data-v="backend"')
    expect(pages()[0]).toContain('data-t="creatif"')
    await userEvent.upload(reload, file({ mark: 'v3', error: 'rubrique inconnue « x »' }))
    expect(screen.getByRole('alert')).toHaveTextContent('rubrique inconnue « x »')
    expect(pages()[0]).toContain('data-mark="v2"')
    await userEvent.upload(reload, file({ mark: 'v4', versions: [{ id: 'autre', template: 'moderne' }] }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(pages()[0]).toContain('data-v="autre"')
    expect(pages()[0]).toContain('data-t="moderne"')
  })
})

describe('R6 export PDF', () => {
  it('télécharge le PDF sous le nom donné par le cœur', async () => {
    const names: string[] = []
    URL.createObjectURL = vi.fn(() => 'blob:pdf')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    await open({})
    await openVersion()
    await userEvent.selectOptions(screen.getByLabelText('Version'), 'backend')
    await userEvent.click(screen.getByRole('button', { name: /^Télécharger le PDF de / }))
    expect(exported).toHaveBeenLastCalledWith('backend', 'creatif')
    expect(names).toEqual(['CV_backend.pdf'])
  })

  it("alerte si plus d'une page, rien sinon", async () => {
    await open({ pages: 1 })
    expect(screen.queryByText(/pages : un recruteur en attend une/)).toBeNull()
    await open({ pages: 2 })
    expect(
      screen.getByText('Le CV fait 2 pages : un recruteur en attend une. Raccourcissez la version ou changez de modèle.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Télécharger le PDF de / })).toBeEnabled()
  })
})
