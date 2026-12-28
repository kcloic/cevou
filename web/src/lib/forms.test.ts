import { describe, expect, it } from 'vitest'
import { joinDate, splitDate } from './dates'
import { excerpt } from './excerpt'
import { capitalized, LEVELS, SECTIONS, checksSpelling, entrySummary, fieldProblem, splitKeywords } from './fields'
import { COUNTRIES, joinPhone, phoneProblem, splitPhone } from './phone'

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

describe('résumé d’une entrée repliée', () => {
  const section = (key: string) => SECTIONS.find((s) => s.key === key)!

  it('titre et dates', () => {
    const work = section('work')
    expect(
      entrySummary(work, {
        position: 'Stagiaire développeuse - outil interne de suivi de tickets',
        startDate: '2025-04',
        endDate: '2025-06',
      }),
    ).toBe('Stagiaire développeuse - outil interne de suivi de tickets, 04/2025 – 06/2025')
    expect(entrySummary(work, { position: 'Employée', startDate: '2023' })).toBe("Employée, 2023 – aujourd'hui")
    expect(entrySummary(work, { position: 'Bénévole' })).toBe('Bénévole')
    expect(entrySummary(section('certificates'), { name: 'TOEIC', date: '2024-05-02' })).toBe('TOEIC, 05/2024')
  })

  it('entrée sans titre', () => {
    expect(entrySummary(section('work'), { startDate: '2025' })).toBe("Entrée sans titre, 2025 – aujourd'hui")
    expect(entrySummary(section('projects'), { name: '  ' })).toBe('Entrée sans titre')
  })
})

describe('téléphone', () => {
  it('lit le pays depuis l’indicatif, la France sans indicatif', () => {
    expect(splitPhone('06 12 34 56 78')).toEqual({ country: 'FR', number: '06 12 34 56 78' })
    expect(splitPhone('+33 6 12 34 56 78')).toEqual({ country: 'FR', number: '06 12 34 56 78' })
    expect(splitPhone('+32 470 12 34 56')).toEqual({ country: 'BE', number: '470 12 34 56' })
    expect(splitPhone('+352 621 123 456')).toEqual({ country: 'LU', number: '621 123 456' })
    expect(splitPhone('+81 90 1234 5678')).toEqual({ country: 'other', number: '+81 90 1234 5678' })
    expect(splitPhone(undefined)).toEqual({ country: 'FR', number: '' })
  })

  it('écrit l’indicatif hors de France, sans le 0 initial', () => {
    expect(joinPhone('FR', ' 06 12 34 56 78 ')).toBe('06 12 34 56 78')
    expect(joinPhone('BE', '0470 12 34 56')).toBe('+32 470 12 34 56')
    expect(joinPhone('other', '+81 90 1234 5678')).toBe('+81 90 1234 5678')
    expect(joinPhone('BE', '')).toBe('')
    for (const c of COUNTRIES.filter((c) => c.code !== 'other')) expect(splitPhone(joinPhone(c.code, '612 345 678')).country).toBe(c.code)
  })

  it('dit ce qui ne va pas dans le numéro', () => {
    expect(phoneProblem('FR', '')).toBe('')
    expect(phoneProblem('FR', '06 12 34 56 78')).toBe('')
    expect(phoneProblem('FR', '06.12.34.56.78')).toBe('')
    expect(phoneProblem('FR', '06 12 34 56')).toMatch(/10 chiffres/)
    expect(phoneProblem('FR', '06 12 AB 56 78')).toMatch(/chiffres/)
    expect(phoneProblem('BE', '470 12 34 56')).toBe('')
    expect(phoneProblem('BE', '47')).toMatch(/trop court/)
    expect(phoneProblem('other', '+81 90 1234 5678')).toBe('')
    expect(phoneProblem('other', '90 1234 5678')).toMatch(/indicatif/)
  })
})

describe('contrôle des champs', () => {
  it('e-mail et adresse web incomplets', () => {
    expect(fieldProblem('email', '')).toBe('')
    expect(fieldProblem('email', 'camille.martin@exemple.fr')).toBe('')
    expect(fieldProblem('email', 'camille.martin@')).toMatch(/camille.martin@exemple.fr/)
    expect(fieldProblem('email', 'camille martin@exemple.fr')).not.toBe('')
    expect(fieldProblem('url', 'https://github.com/camille')).toBe('')
    expect(fieldProblem('url', 'github.com/camille')).toMatch(/https:\/\//)
    expect(fieldProblem('text', 'n’importe quoi')).toBe('')
  })

  it('chaque champ à remplir montre un exemple', () => {
    const typed = SECTIONS.flatMap((s) => s.fields).filter((f) => f.kind !== 'level' && f.kind !== 'date')
    expect(typed.filter((f) => !f.example).map((f) => f.label)).toEqual([])
  })
})

describe('début d’un texte', () => {
  it('entier jusqu’à 50 caractères, coupé ensuite à la fin d’un mot', () => {
    expect(excerpt('')).toBe('')
    expect(excerpt('  Envoyé\n\n le  12 ')).toBe('Envoyé le 12')
    expect(excerpt('a'.repeat(50))).toBe('a'.repeat(50))
    expect(excerpt(`${'a'.repeat(47)} bc`)).toBe(`${'a'.repeat(47)} bc`)
    expect(excerpt(`${'a'.repeat(47)} bc de`)).toBe(`${'a'.repeat(47)} bc…`)
    expect(excerpt(`${'a'.repeat(47)} bcd`)).toBe(`${'a'.repeat(47)}…`)
    expect(excerpt(`${'a'.repeat(40)}, bcdefghijklm`)).toBe(`${'a'.repeat(40)}…`)
    expect(excerpt(`${'a'.repeat(40)} — bcdefghijklm`)).toBe(`${'a'.repeat(40)}…`)
    expect(excerpt(`${'a'.repeat(40)}… bcdefghijklm`)).toBe(`${'a'.repeat(40)}…`)
    expect(excerpt(`${'a'.repeat(40)} (C#) bcdefghijklm`)).toBe(`${'a'.repeat(40)} (C#)…`)
    expect(excerpt('a'.repeat(51))).toBe(`${'a'.repeat(50)}…`)
  })
})

it.each([
  ['vendeuse polyvalente', 'Vendeuse polyvalente'],
  ['écriture de tests', 'Écriture de tests'],
  ["l'accueil des clients", "L'accueil des clients"],
  ['projet.', 'Projet.'],
  ['iOS et Android', 'iOS et Android'],
  ['node.js en production', 'node.js en production'],
  ['github.com/moi', 'github.com/moi'],
  ['3 mois de stage', '3 mois de stage'],
  ['', ''],
])('majuscule au début : « %s » → « %s »', (typed, expected) => {
  expect(capitalized(typed)).toBe(expected)
})
