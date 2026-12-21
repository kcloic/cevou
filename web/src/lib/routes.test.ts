import { describe, expect, it } from 'vitest'
import { hashOf, screenOf } from './routes'

describe('adresses', () => {
  it('rubriques, versions, version ouverte', () => {
    expect(screenOf('#/informations/experiences')).toEqual({ view: 'info', section: 'work' })
    expect(screenOf('#/versions')).toEqual({ view: 'versions' })
    expect(screenOf('#/versions/globex/offre')).toEqual({ view: 'version', version: 'globex', tab: 'offer' })
    expect(screenOf('#/versions/airbus-2/contenu')).toEqual({ view: 'version', version: 'airbus-2', tab: 'content' })
    expect(screenOf('#/versions/default/mise-en-page')).toEqual({ view: 'version', version: 'default', tab: 'settings' })
    expect(screenOf('#/aide')).toEqual({ view: 'help' })
    expect(screenOf('#/')).toEqual({ view: 'home' })
    expect(screenOf('')).toEqual({ view: 'home' })
  })

  it('adresse inconnue ou ancienne', () => {
    for (const hash of [
      '#/xyz',
      '#/informations/inconnu',
      '#/informations/',
      '#/informations/resume',
      '#/offre',
      '#/mise-en-page',
      '#/profil/identite',
    ])
      expect(screenOf(hash)).toBeNull()
  })

  it('adresse de version mal formée → « Mes versions »', () => {
    for (const hash of ['#/versions/globex', '#/versions/globex/autre', '#/versions//offre', '#/versions/%/offre'])
      expect(screenOf(hash)).toEqual({ view: 'versions' })
  })

  it('aller-retour pour chaque écran', () => {
    const names = [
      'identite', 'liens', 'experiences', 'formations', 'projets', 'competences', 'langues',
      'certifications', 'benevolat', 'prix', 'publications', 'interets',
    ]
    const hashes = [
      ...names.map((n) => `#/informations/${n}`),
      '#/versions',
      '#/versions/globex/offre',
      '#/versions/globex/contenu',
      '#/versions/globex/mise-en-page',
      '#/aide',
      '#/',
    ]
    for (const hash of hashes) expect(hashOf(screenOf(hash)!)).toBe(hash)
  })
})
