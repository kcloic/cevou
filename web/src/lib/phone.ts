export const COUNTRIES = [
  { code: 'FR', name: 'France', dial: '+33' },
  { code: 'BE', name: 'Belgique', dial: '+32' },
  { code: 'CH', name: 'Suisse', dial: '+41' },
  { code: 'LU', name: 'Luxembourg', dial: '+352' },
  { code: 'MC', name: 'Monaco', dial: '+377' },
  { code: 'DE', name: 'Allemagne', dial: '+49' },
  { code: 'ES', name: 'Espagne', dial: '+34' },
  { code: 'IT', name: 'Italie', dial: '+39' },
  { code: 'PT', name: 'Portugal', dial: '+351' },
  { code: 'NL', name: 'Pays-Bas', dial: '+31' },
  { code: 'GB', name: 'Royaume-Uni', dial: '+44' },
  { code: 'IE', name: 'Irlande', dial: '+353' },
  { code: 'CA', name: 'Canada, États-Unis', dial: '+1' },
  { code: 'MA', name: 'Maroc', dial: '+212' },
  { code: 'DZ', name: 'Algérie', dial: '+213' },
  { code: 'TN', name: 'Tunisie', dial: '+216' },
  { code: 'SN', name: 'Sénégal', dial: '+221' },
  { code: 'CI', name: "Côte d'Ivoire", dial: '+225' },
  { code: 'CM', name: 'Cameroun', dial: '+237' },
  { code: 'other', name: 'Autre pays', dial: '' },
]

const KEEPS_LEADING_ZERO = ['CI', 'IT']

const digits = (number: string) => number.replace(/[\s.()-]/g, '')

export function splitPhone(phone: string | undefined): { country: string; number: string } {
  const text = (phone ?? '').trim()
  if (!text.startsWith('+')) return { country: 'FR', number: text }
  const country = COUNTRIES.filter((c) => c.dial && text.startsWith(c.dial + ' ')).sort((a, b) => b.dial.length - a.dial.length)[0]
  if (!country) return { country: 'other', number: text }
  const number = text.slice(country.dial.length).trim()
  return { country: country.code, number: country.code === 'FR' ? '0' + number : number }
}

export function joinPhone(country: string, number: string): string {
  const text = number.trim()
  const dial = COUNTRIES.find((c) => c.code === country)?.dial
  if (!text || country === 'FR' || !dial) return text
  return `${dial} ${KEEPS_LEADING_ZERO.includes(country) ? text : text.replace(/^0+/, '')}`
}

export function phoneProblem(country: string, number: string): string {
  const text = number.trim()
  if (!text) return ''
  if (country === 'other') {
    return /^\+\d{1,3}\d{5,12}$/.test(digits(text)) ? '' : "Écrivez l'indicatif du pays au début, par exemple +81 90 1234 5678."
  }
  if (!/^\d+$/.test(digits(text))) return 'Seulement des chiffres et des espaces, par exemple 06 12 34 56 78.'
  if (country === 'FR') {
    return /^0\d{9}$/.test(digits(text)) ? '' : 'Un numéro français a 10 chiffres et commence par 0, par exemple 06 12 34 56 78.'
  }
  const length = digits(text).replace(/^0+/, '').length
  return length >= 6 && length <= 12 ? '' : "Numéro trop court ou trop long : écrivez-le sans l'indicatif du pays."
}
