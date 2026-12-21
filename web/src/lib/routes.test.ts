import { describe, expect, it } from 'vitest'
import { hashOf, screenOf } from './routes'

describe('adresses', () => {
  it('rubriques et étapes', () => {
    expect(screenOf('#/informations/experiences')).toEqual({ view: 'edit', section: 'work' })
    expect(screenOf('#/offre')).toEqual({ view: 'edit', section: 'offer' })
    expect(screenOf('#/mise-en-page')).toEqual({ view: 'edit', section: 'settings' })
    expect(screenOf('#/aide')).toEqual({ view: 'help' })
    expect(screenOf('#/versions')).toEqual({ view: 'versions' })
    expect(screenOf('#/')).toEqual({ view: 'home' })
    expect(screenOf('')).toEqual({ view: 'home' })
  })

  it('adresse inconnue ou ancienne', () => {
    for (const hash of ['#/xyz', '#/informations/inconnu', '#/informations/', '#/profil/identite', '#/version/offre'])
      expect(screenOf(hash)).toBeNull()
  })

  it('aller-retour pour chaque écran', () => {
    const names = [
      'identite', 'liens', 'resume', 'experiences', 'formations', 'projets', 'competences', 'langues',
      'certifications', 'benevolat', 'prix', 'publications', 'interets',
    ]
    for (const name of names) {
      const screen = screenOf(`#/informations/${name}`)!
      expect(hashOf(screen.view, screen.section!)).toBe(`#/informations/${name}`)
    }
    for (const hash of ['#/offre', '#/mise-en-page']) {
      const screen = screenOf(hash)!
      expect(hashOf(screen.view, screen.section!)).toBe(hash)
    }
    expect(hashOf('home', 'work')).toBe('#/')
    expect(hashOf('help', 'work')).toBe('#/aide')
    expect(hashOf('versions', 'work')).toBe('#/versions')
  })
})
