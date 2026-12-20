import { describe, expect, it } from 'vitest'
import { joinDate, splitDate } from './dates'
import { LEVELS, SECTIONS, checksSpelling, splitKeywords } from './fields'

describe('dates', () => {
  it('builds the profile value from month and year', () => {
    expect(joinDate('04', '2025')).toBe('2025-04')
    expect(joinDate('', '2025')).toBe('2025')
    expect(joinDate('04', '')).toBe('')
    expect(joinDate('', '25')).toBeNull()
    expect(joinDate('', '20a5')).toBeNull()
  })

  it('reads every format the profile accepts', () => {
    expect(splitDate('2025-04-15')).toEqual({ month: '04', year: '2025' })
    expect(splitDate('2025-04')).toEqual({ month: '04', year: '2025' })
    expect(splitDate('2025')).toEqual({ month: '', year: '2025' })
    expect(splitDate(undefined)).toEqual({ month: '', year: '' })
  })
})

describe('fields', () => {
  it('lists language levels from mother tongue to beginner', () => {
    expect(LEVELS).toEqual([
      'Langue maternelle',
      'Bilingue',
      'Courant (C2)',
      'Courant (C1)',
      'Intermédiaire (B2)',
      'Intermédiaire (B1)',
      'Notions (A2)',
      'Débutant (A1)',
    ])
  })

  it('splits keywords on commas and drops empty pieces', () => {
    expect(splitKeywords('Java, SQL ,  Git')).toEqual(['Java', 'SQL', 'Git'])
    expect(splitKeywords(' , ,')).toEqual([])
  })

  it('has a form for every section of the profile', () => {
    expect(SECTIONS.map((s) => s.label)).toEqual([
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
  })

  it('checks spelling only in prose', () => {
    const kinds = SECTIONS.flatMap((s) => s.fields).map((f) => [f.key, checksSpelling(f.kind)])
    const byKey = Object.fromEntries(kinds)
    expect(byKey).toMatchObject({
      position: true,
      description: true,
      summary: true,
      email: false,
      phone: false,
      url: false,
      date: false,
      releaseDate: false,
    })
    expect(checksSpelling('bullets')).toBe(true)
    expect(checksSpelling('date')).toBe(false)
  })
})
