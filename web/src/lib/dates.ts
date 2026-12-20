export const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
]

export function splitDate(value: string | undefined): { month: string; year: string } {
  const [year = '', month = ''] = (value ?? '').split('-')
  return { month, year }
}

export function joinDate(month: string, year: string): string | null {
  if (year === '') return ''
  if (!/^\d{4}$/.test(year)) return null
  return month ? `${year}-${month}` : year
}
