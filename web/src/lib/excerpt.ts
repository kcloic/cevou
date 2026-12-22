const LENGTH = 50

export function excerpt(text: string): string {
  const line = text.trim().replace(/\s+/g, ' ')
  if (line.length <= LENGTH) return line
  const end = line.lastIndexOf(' ', LENGTH)
  return line.slice(0, end > 0 ? end : LENGTH).replace(/[\s,;:.!?…«(—–-]+$/, '') + '…'
}
