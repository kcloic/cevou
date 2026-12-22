import { fireEvent, render, screen, cleanup, waitFor, within } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, any>

const previewed = vi.fn()

function parse(json: string): Doc {
  return JSON.parse(json)
}

const DEFAULTS: Doc = {
  accent: '#1a4fa0',
  font: 'Lato',
  size: 10,
  margins: { x: 1.1, y: 1 },
  sections: ['education', 'projects', 'experience', 'skills'],
  titles: {},
}

function at(o: Doc | undefined, key: string): unknown {
  return key.split('.').reduce<any>((v, k) => v?.[k], o)
}

function versionOf(d: Doc, id: string): Doc {
  return (d['x-cv']?.versions ?? [{ id: 'default' }]).find((v: Doc) => v.id === id)
}

function chainOf(d: Doc, id: string): Doc[] {
  const out: Doc[] = []
  for (let v: Doc | undefined = versionOf(d, id); v; v = v.base ? versionOf(d, v.base) : undefined) out.push(v)
  return out
}

function setAt(o: Doc, key: string, value: unknown) {
  const parts = key.split('.')
  const leaf = parts.pop()!
  const target = parts.reduce((v, k) => (v[k] ??= {}), o)
  if (value === null) delete target[leaf]
  else target[leaf] = value
}

const KEYS = ['template', 'accent', 'font', 'size', 'margins.x', 'margins.y', 'sections', 'photo']

vi.mock('../lib/core', () => ({
  ready: async () => {},
  core: {
    example: () => '{}',
    profile: (json: string) => {
      const d = parse(json)
      return {
        versions: (d['x-cv']?.versions ?? [{ id: 'default' }]).map((v: Doc) => ({
          id: v.id,
          name: v.name ?? v.id,
          template:
            chainOf(d, v.id).find((w) => w.settings?.template)?.settings.template ??
            d['x-cv']?.settings?.template ??
            'simple',
        })),
        templates: [
          { id: 'simple', name: 'Simple' },
          { id: 'creatif', name: 'Créatif' },
        ],
        photo: null,
      }
    },
    preview: (json: string, version: string, template: string) => {
      previewed(json, version, template)
      if (parse(json).basics.label === 'sans créatif' && template === 'creatif') throw 'Aperçu impossible'
      return [`<svg data-v="${version}" data-t="${template}" data-accent="${versionOf(parse(json), version).settings?.accent}"/>`]
    },
    exportPdf: () => new Uint8Array(),
    fileName: () => 'CV.pdf',
    withIds: (json: string) => json,
    nameParts: () => ['Camille', 'MARTIN'],
    languageNames: () => [],
    canonicalLanguage: () => undefined,
    normalize: (json: string) => json,
    baseChoices: () => [],
    summaryOf: () => null,
    setVersionField: (json: string) => json,
    jobsOf: () => JSON.stringify({ jobs: [], origin: 'none' }),
    searchJobs: () => JSON.stringify({ found: [], total: 0 }),
    coverageOf: () => JSON.stringify({ percentage: null, present: [], missing: [], toCheck: [], jobMissing: [] }),
    offerMarks: () => '[]',
    contentOf: () => JSON.stringify({ own: false, shown: [] }),
    palette: () => [
      ['Bleu marine', '#1f3a5f'],
      ['Bleu roi', '#1a4fa0'],
    ],
    defaultTitles: () => ({ education: 'Formation', projects: 'Projets', experience: 'Expérience professionnelle', skills: 'Compétences', languages: 'Langues', certificates: 'Certifications', volunteer: 'Bénévolat', awards: 'Prix', publications: 'Publications', interests: "Centres d'intérêt" }),
    settingsOf: (json: string, version: string) => {
      const d = parse(json)
      if (d.basics?.label === 'cassé') throw 'date invalide'
      const chain = chainOf(d, version)
      const values: Doc = structuredClone(DEFAULTS)
      const origins: Doc = {}
      const elsewhere: Doc = {}
      for (const key of KEYS) {
        const ownAt = (v: Doc) => (key === 'photo' ? v.photo : at(v.settings, key))
        const i = chain.findIndex((v) => ownAt(v) !== undefined)
        const fromProfile = key === 'photo' ? undefined : at(d['x-cv']?.settings, key)
        const found = i >= 0 ? ownAt(chain[i]) : fromProfile
        if (found !== undefined) setAt(values, key, found)
        origins[key] = i === 0 ? 'own' : i > 0 ? `base:${chain[i].id}` : fromProfile !== undefined ? 'profile' : 'template'
        elsewhere[key] = (d['x-cv']?.versions ?? [])
          .filter((v: Doc) => v.id !== version && ownAt(v) !== undefined)
          .map((v: Doc) => v.id)
      }
      values.template ??= 'simple'
      values.photo ??= true
      values.titles = { ...values.titles, ...chain.map((v) => v.settings?.titles).find(Boolean) }
      return JSON.stringify({ values, origins, elsewhere, templatePhoto: values.template === 'creatif' })
    },
    setSetting: (json: string, version: string, key: string, value: string | null, everywhere: boolean) => {
      if (key === 'size' && value && (Number(value) < 8 || Number(value) > 12))
        throw `taille du texte ${value} hors limites : entre 8 et 12 pt`
      if (key === 'accent' && value === '"#f0c040"')
        throw 'Couleur trop claire : le texte serait difficile à lire (contraste 1,7:1, il faut au moins 4,5:1).'
      const d = parse(json)
      const v = versionOf(d, version)
      const parsed = value === null ? null : JSON.parse(value)
      if (key === 'photo') setAt(v, 'photo', parsed)
      else if (everywhere) {
        setAt((d['x-cv'].settings ??= {}), key, parsed)
        if (v.settings) setAt(v.settings, key, null)
      } else setAt((v.settings ??= {}), key, parsed)
      if (v.settings && !Object.keys(v.settings).length) delete v.settings
      return JSON.stringify(d)
    },
  },
}))

const { default: App } = await import('../App.svelte')

const PROFILE = {
  basics: { name: 'Camille MARTIN' },
  'x-cv': {
    versions: [
      { id: 'default', settings: { accent: '#7a1f2b' } },
      { id: 'backend', base: 'default' },
      { id: 'airbus', name: 'Airbus Défense', settings: { template: 'simple' } },
      { id: 'sobre', settings: { template: 'simple' } },
    ],
  },
}

function last(): Doc {
  return parse(previewed.mock.calls.at(-1)![0])
}

function versionIn(d: Doc, id: string): Doc {
  return d['x-cv'].versions.find((v: Doc) => v.id === id)
}

async function open(content: object = PROFILE) {
  const file = new File([JSON.stringify(content)], 'profile.json', { type: 'application/json' })
  await userEvent.upload(screen.getByLabelText('Ouvrir mon CV'), file)
  await userEvent.click(screen.getAllByRole('button', { name: /^Ouvrir / })[0])
  await userEvent.click(screen.getByRole('tab', { name: 'Mise en page' }))
}

async function choose(version: string) {
  await userEvent.selectOptions(screen.getByLabelText('Version'), version)
}

function block(name: string): HTMLElement {
  return screen.getByRole('group', { name })
}

beforeEach(async () => {
  previewed.mockClear()
  render(App)
  await open()
})

afterEach(() => cleanup())

const model = (name: string) => within(block('Modèle')).getByRole('radio', { name })
const chosenModels = () =>
  within(block('Modèle')).getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked).map((r) => r.getAttribute('aria-label'))

describe('la galerie de modèles', () => {
  it('un choix par modèle, dans l’ordre, un seul coché ; plus de liste', async () => {
    expect(within(block('Modèle')).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['Simple', 'Créatif'])
    expect(within(block('Modèle')).queryByRole('combobox')).toBeNull()
    expect(chosenModels()).toEqual(['Simple'])
    await choose('airbus')
    await userEvent.click(model('Créatif'))
    expect(chosenModels()).toEqual(['Créatif'])
    const expected = structuredClone(PROFILE) as Doc
    versionIn(expected, 'airbus').settings.template = 'creatif'
    expect(last()).toEqual(expected)
  })

  it('au clavier : Tab atteint le modèle coché, la flèche applique le suivant', async () => {
    screen.getByLabelText('Pour toutes les versions').focus()
    await userEvent.tab()
    expect(model('Simple')).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    expect(model('Créatif')).toHaveFocus()
    expect(versionIn(last(), 'default').settings.template).toBe('creatif')
    expect(chosenModels()).toEqual(['Créatif'])
  })

  it('« Annuler ce choix » recoche le modèle repris', async () => {
    await choose('backend')
    await userEvent.click(model('Créatif'))
    expect(block('Modèle')).toHaveTextContent('Choisi pour cette version')
    await userEvent.click(within(block('Modèle')).getByRole('button', { name: 'Annuler ce choix' }))
    expect(chosenModels()).toEqual(['Simple'])
    expect(block('Modèle')).toHaveTextContent('Réglage du modèle')
  })

  it('cliquer sur le modèle coché n’écrit rien', async () => {
    const { core } = await import('../lib/core')
    const written = vi.spyOn(core, 'setSetting')
    await userEvent.click(model('Simple'))
    expect(written).not.toHaveBeenCalled()
    written.mockRestore()
  })

  it('une erreur du cœur s’affiche et le modèle de la version reste coché', async () => {
    const { core } = await import('../lib/core')
    vi.spyOn(core, 'setSetting').mockImplementationOnce(() => {
      throw 'modèle refusé'
    })
    await userEvent.click(model('Créatif'))
    expect(within(screen.getByRole('tabpanel')).getByRole('alert')).toHaveTextContent('modèle refusé')
    expect(chosenModels()).toEqual(['Simple'])
  })

  it('« Pour toutes les versions » : le modèle coché reste celui de la version si sa base a le sien', async () => {
    await userEvent.click(model('Créatif'))
    await choose('backend')
    expect(chosenModels()).toEqual(['Créatif'])
    await userEvent.click(screen.getByLabelText('Pour toutes les versions'))
    await userEvent.click(model('Simple'))
    expect(last()['x-cv'].settings).toEqual({ template: 'simple' })
    expect(chosenModels()).toEqual(['Créatif'])
  })
})

describe('les miniatures de la galerie', () => {
  const frame = (name: string) => model(name).closest('label')!
  const picture = (name: string) => decodeURIComponent(frame(name).querySelector('img')?.getAttribute('src') ?? '')
  const drawn = () => previewed.mock.calls.filter((c) => c[2] === 'creatif').length

  it('chaque modèle montre la version ouverte ; un réglage ou un changement de version les met à jour', async () => {
    await waitFor(() => expect(picture('Créatif')).toContain('data-v="default" data-t="creatif" data-accent="#7a1f2b"'))
    expect(picture('Simple')).toContain('data-v="default" data-t="simple"')
    expect(frame('Simple').querySelector('img')).toHaveAttribute('alt', '')
    await userEvent.click(within(block('Couleur')).getByRole('button', { name: 'Bleu marine' }))
    await waitFor(() => expect(picture('Créatif')).toContain('data-accent="#1f3a5f"'))
    await waitFor(() => expect(picture('Simple')).toContain('data-accent="#1f3a5f"'))
    await choose('airbus')
    await waitFor(() => expect(picture('Créatif')).toContain('data-v="airbus"'))
  })

  it('un modèle qui échoue le dit, reste sélectionnable et n’arrête pas les autres', async () => {
    cleanup()
    render(App)
    await open({ ...PROFILE, basics: { name: 'A', label: 'sans créatif' } })
    await waitFor(() => expect(frame('Créatif')).toHaveTextContent('Aperçu indisponible'))
    expect(picture('Simple')).toContain('data-t="simple"')
    await userEvent.click(model('Créatif'))
    expect(chosenModels()).toEqual(['Créatif'])
  })

  it('cadres vides d’abord ; pendant une mise à jour, l’ancienne image reste', async () => {
    await userEvent.click(screen.getByRole('tab', { name: 'Offre' }))
    await fireEvent.click(screen.getByRole('tab', { name: 'Mise en page' }))
    expect(picture('Créatif')).toBe('')
    expect(frame('Créatif')).not.toHaveTextContent('Aperçu indisponible')
    await waitFor(() => expect(picture('Créatif')).toContain('#7a1f2b'))
    await fireEvent.click(within(block('Couleur')).getByRole('button', { name: 'Bleu marine' }))
    expect(picture('Créatif')).toContain('#7a1f2b')
    await waitFor(() => expect(picture('Créatif')).toContain('#1f3a5f'))
  })

  it('rien n’est calculé hors de « Mise en page », et la quitter arrête le calcul', async () => {
    await waitFor(() => expect(picture('Créatif')).not.toBe(''))
    await fireEvent.click(within(block('Couleur')).getByRole('button', { name: 'Bleu marine' }))
    await fireEvent.click(screen.getByRole('tab', { name: 'Contenu' }))
    const before = drawn()
    await userEvent.type(screen.getByLabelText('Notes (non imprimées)'), 'ab')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(drawn()).toBe(before)
    await userEvent.click(screen.getByRole('tab', { name: 'Offre' }))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(drawn()).toBe(before)
  })
})

describe('R1 origine des valeurs', () => {
  it('l’onglet vient après « Version » et dit d’où vient chaque valeur', async () => {
    expect(within(screen.getByRole('tablist', { name: 'Onglets de la version' })).getAllByRole('tab').map((t) => t.textContent?.trim())).toEqual(['Offre', 'Contenu', 'Mise en page'])
    await choose('backend')
    expect(block('Couleur')).toHaveTextContent('Comme dans la version « default »')
    expect(block('Police')).toHaveTextContent('Réglage du modèle')
    expect(within(block('Police')).queryByRole('button', { name: 'Annuler ce choix' })).toBeNull()
  })

  it('« Annuler ce choix » retire la valeur propre', async () => {
    expect(block('Couleur')).toHaveTextContent('Choisi pour cette version')
    await userEvent.click(within(block('Couleur')).getByRole('button', { name: 'Annuler ce choix' }))
    expect(versionIn(last(), 'default').settings).toBeUndefined()
    expect(block('Couleur')).toHaveTextContent('Réglage du modèle')
  })
})

describe('R2 version ou toutes les versions', () => {
  it('le menu Modèle du haut écrit dans la version affichée', async () => {
    await choose('backend')
    await userEvent.click(model('Créatif'))
    expect(versionIn(last(), 'backend').settings).toEqual({ template: 'creatif' })
    expect(model('Créatif')).toBeChecked()
  })

  it('« Pour toutes les versions » écrit dans le profil et signale les autres valeurs', async () => {
    await choose('backend')
    await userEvent.click(screen.getByLabelText('Pour toutes les versions'))
    await userEvent.click(model('Créatif'))
    expect(last()['x-cv'].settings).toEqual({ template: 'creatif' })
    expect(versionIn(last(), 'backend').settings).toBeUndefined()
    expect(block('Modèle')).toHaveTextContent('Réglé autrement dans : Airbus Défense, sobre')
  })

  it('la photo reste propre à la version', async () => {
    await userEvent.click(model('Créatif'))
    await userEvent.click(screen.getByLabelText('Pour toutes les versions'))
    await userEvent.click(screen.getByLabelText('Afficher la photo'))
    expect(versionIn(last(), 'default').photo).toBe(false)
    expect(last()['x-cv'].settings?.photo).toBeUndefined()
  })
})

describe('R3 couleur', () => {
  it('pastilles dans l’ordre, « Couleur du modèle » retire l’accent', async () => {
    const buttons = within(block('Couleur')).getAllByRole('button').map((b) => b.textContent?.trim())
    expect(buttons.slice(0, 3)).toEqual(['Couleur du modèle', 'Bleu marine', 'Bleu roi'])
    await choose('backend')
    await userEvent.click(within(block('Couleur')).getByRole('button', { name: 'Bleu marine' }))
    expect(versionIn(last(), 'backend').settings).toEqual({ accent: '#1f3a5f' })
    expect(within(block('Couleur')).getByRole('button', { name: 'Bleu marine' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(block('Couleur')).getByRole('button', { name: 'Couleur du modèle' }))
    expect(versionIn(last(), 'backend').settings).toBeUndefined()
  })

  it('une couleur trop claire est refusée, l’ancienne reste', async () => {
    const picker = screen.getByLabelText('Couleur personnalisée') as HTMLInputElement
    picker.value = '#f0c040'
    picker.dispatchEvent(new Event('change', { bubbles: true }))
    expect(await screen.findByText(/Couleur trop claire/)).toHaveTextContent(
      'Couleur trop claire : le texte serait difficile à lire (contraste 1,7:1, il faut au moins 4,5:1).',
    )
    expect(versionIn(last(), 'default').settings).toEqual({ accent: '#7a1f2b' })
    expect(picker.value).toBe('#7a1f2b')
  })
})

describe('R4 rubriques', () => {
  it('les affichées d’abord, puis les autres ; décocher écrit la liste complète', async () => {
    const boxes = within(block('Rubriques')).getAllByRole('checkbox') as HTMLInputElement[]
    expect(boxes).toHaveLength(10)
    expect(boxes.slice(0, 4).every((b) => b.checked)).toBe(true)
    expect(boxes.slice(4).some((b) => b.checked)).toBe(false)
    await userEvent.click(within(block('Rubriques')).getByLabelText('Compétences'))
    expect(versionIn(last(), 'default').settings.sections).toEqual(['education', 'projects', 'experience'])
    await userEvent.click(within(block('Rubriques')).getByRole('button', { name: 'Descendre Formation' }))
    expect(versionIn(last(), 'default').settings.sections).toEqual(['projects', 'education', 'experience'])
  })

  it('l’ordre se change par des boutons à icône, seulement sur les rubriques cochées', async () => {
    const list = within(block('Rubriques'))
    const down = list.getByRole('button', { name: 'Descendre Formation' })
    expect(down).toHaveClass('btn-icon')
    expect(down).toHaveAttribute('title', 'Descendre Formation')
    expect(down).toHaveTextContent('')
    expect(list.getByRole('button', { name: 'Monter Formation' })).toBeDisabled()
    expect(list.getByRole('button', { name: 'Descendre Compétences' })).toBeDisabled()
    expect(list.queryByRole('button', { name: /Langues/ })).toBeNull()
    expect(list.getByLabelText('Titre de « Formation »')).toBeInTheDocument()
  })

  it('la dernière rubrique ne se décoche pas', async () => {
    for (const label of ['Formation', 'Projets', 'Compétences']) {
      await userEvent.click(within(block('Rubriques')).getByLabelText(label))
    }
    expect(within(block('Rubriques')).getByLabelText('Expérience professionnelle')).toBeDisabled()
    for (const name of ['Monter Expérience professionnelle', 'Descendre Expérience professionnelle']) {
      expect(within(block('Rubriques')).getByRole('button', { name })).toBeDisabled()
    }
  })

  it('titre propre, puis effacé', async () => {
    const title = within(block('Rubriques')).getByLabelText('Titre de « Projets »')
    await userEvent.type(title, 'Réalisations')
    await userEvent.tab()
    expect(versionIn(last(), 'default').settings.titles).toEqual({ projects: 'Réalisations' })
    await userEvent.clear(within(block('Rubriques')).getByLabelText('Titre de « Projets »'))
    await userEvent.tab()
    expect(versionIn(last(), 'default').settings.titles).toEqual({})
  })
})

describe('R5 police, taille, marges, photo', () => {
  it('police dans la liste, bornes des champs', async () => {
    const font = screen.getByLabelText('Police du texte') as HTMLSelectElement
    expect([...font.options].map((o) => o.text)).toEqual(['Lato', 'Inter', 'Source Serif 4'])
    await userEvent.selectOptions(font, 'Inter')
    expect(versionIn(last(), 'default').settings.font).toBe('Inter')
    const size = screen.getByLabelText('Taille (pt)')
    expect(size).toHaveAttribute('min', '8')
    expect(size).toHaveAttribute('max', '12')
    expect(size).toHaveAttribute('step', '0.5')
    const margin = screen.getByLabelText('Marge gauche et droite (cm)')
    expect(margin).toHaveAttribute('min', '0.5')
    expect(margin).toHaveAttribute('max', '3')
    expect(margin).toHaveAttribute('step', '0.1')
  })

  it('valeur hors bornes refusée avec le message du cœur', async () => {
    const size = screen.getByLabelText('Taille (pt)')
    await userEvent.clear(size)
    await userEvent.type(size, '14')
    await userEvent.tab()
    expect(block('Couleur').closest('.settings')).toHaveTextContent('taille du texte 14 hors limites : entre 8 et 12 pt')
    expect(versionIn(last(), 'default').settings.size).toBeUndefined()
  })

  it('un champ vidé retire la valeur propre', async () => {
    const size = screen.getByLabelText('Taille (pt)')
    await userEvent.clear(size)
    await userEvent.type(size, '11')
    await userEvent.tab()
    expect(versionIn(last(), 'default').settings.size).toBe(11)
    await userEvent.clear(screen.getByLabelText('Taille (pt)'))
    await userEvent.tab()
    expect(versionIn(last(), 'default').settings).toEqual({ accent: '#7a1f2b' })
  })

  it('une seule marge écrite', async () => {
    const margin = screen.getByLabelText('Marge haut et bas (cm)')
    await userEvent.clear(margin)
    await userEvent.type(margin, '2')
    await userEvent.tab()
    expect(versionIn(last(), 'default').settings.margins).toEqual({ y: 2 })
  })

  it('photo seulement pour un modèle qui en a une, et reprise', async () => {
    expect(screen.queryByLabelText('Afficher la photo')).toBeNull()
    await userEvent.click(model('Créatif'))
    await userEvent.click(screen.getByLabelText('Afficher la photo'))
    expect(versionIn(last(), 'default').photo).toBe(false)
    await userEvent.click(within(block('Photo')).getByRole('button', { name: 'Annuler ce choix' }))
    expect(versionIn(last(), 'default').photo).toBeUndefined()
  })
})

describe('profil illisible', () => {
  it('l’onglet affiche l’erreur au lieu de planter', async () => {
    await open({ ...PROFILE, basics: { name: 'A', label: 'cassé' } })
    expect(screen.getByText('Réglages indisponibles : date invalide')).toBeInTheDocument()
  })
})
