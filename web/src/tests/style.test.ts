import { describe, expect, it } from 'vitest'
import css from '../app.css?raw'

const components = import.meta.glob(['../**/*.svelte', '!../wasm/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function styles(): [string, string][] {
  return Object.entries(components).map(([file, text]) => [file, text.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? ''])
}

function token(name: string): string {
  const found = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`))
  if (!found) throw new Error(`variable ${name} absente ou pas en #rrggbb`)
  return found[1]
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('R6 apparence', () => {
  it('olive, rouge pêche et gris de Sanzo Wada (303), vert d’eau pour les compétences présentes', () => {
    expect(token('--bg')).toBe('#ffffff')
    expect(token('--text')).toBe('#253122')
    expect(token('--primary')).toBe('#253122')
    expect(token('--on-primary')).toBe('#ffffff')
    expect(token('--subtle')).toBe('#f0f2f3')
    expect(token('--accent')).toBe('#f15a30')
    expect(token('--tint')).toBe('#84cdc7')
    expect(token('--mark-present')).toBe('#dff3f1')
    expect(token('--mark-missing')).toBe('#f9b5a2')
    expect(css).toMatch(/--radius:\s*0\.625rem/)
  })

  it('chaque couple texte / fond utilisé a un contraste d’au moins 4,5:1', () => {
    const pairs = [
      ['--text', '--bg'],
      ['--text', '--sidebar'],
      ['--text', '--subtle'],
      ['--muted', '--bg'],
      ['--muted', '--sidebar'],
      ['--muted', '--subtle'],
      ['--primary', '--subtle'],
      ['--primary', '--subtle-hover'],
      ['--on-primary', '--primary'],
      ['--on-primary', '--primary-hover'],
      ['--danger', '--danger-bg'],
      ['--danger', '--danger-bg-hover'],
      ['--error-text', '--error-bg'],
      ['--error-text', '--bg'],
      ['--warning-text', '--warning-bg'],
      ['--warning-text', '--bg'],
      ['--info-text', '--info-bg'],
      ['--text', '--mark-present'],
      ['--text', '--mark-missing'],
      ['--tab-inactive', '--subtle'],
      ['--warning-text', '--surface'],
      ['--danger', '--surface'],
      ['--text', '--warning-bg'],
      ['--text', '--danger-bg'],
      ['--muted', '--surface'],
    ]
    for (const [fg, bg] of pairs) {
      expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('contour de focus contrasté (3:1) sur tous les fonds', () => {
    for (const bg of ['--bg', '--sidebar', '--subtle']) expect(contrast(token('--focus'), token(bg))).toBeGreaterThanOrEqual(3)
  })

  it('onglet actif de l’en-tête souligné avec un contraste de 3:1', () => {
    expect(contrast(token('--accent'), token('--surface'))).toBeGreaterThanOrEqual(3)
  })

  it('bord des champs contrasté (3:1) et compétences présentes et absentes soulignées différemment, pas seulement colorées', () => {
    expect(contrast(token('--input'), token('--bg'))).toBeGreaterThanOrEqual(3)
    expect(css).toMatch(/mark\[data-mark='present'\]\s*\{[^}]*border-bottom:\s*2px solid/)
    expect(css).toMatch(/mark\[data-mark='missing'\]\s*\{[^}]*border-bottom:\s*2px dotted/)
  })

  it('chaque variable utilisée par un composant existe', () => {
    const defined = new Set([...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1]))
    for (const [file, style] of styles()) {
      for (const [, name] of style.matchAll(/var\((--[\w-]+)/g)) {
        if (name !== '--swatch') expect(defined.has(name), `${name} dans ${file}`).toBe(true)
      }
    }
  })

  it('aucune couleur en dur dans les composants', () => {
    expect(styles().length).toBeGreaterThan(8)
    for (const [file, style] of styles()) expect(style, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/)
  })

  it('aucune ressource chargée depuis Internet ; polices du dépôt', () => {
    for (const style of [css, ...styles().map(([, style]) => style)]) expect(style).not.toMatch(/https?:/)
    const fonts = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1])
    expect(fonts.join('\n')).toMatch(/font-family:\s*'Inter'/)
    expect(css).not.toMatch(/Source Serif/)
    for (const face of fonts) expect(face).toMatch(/url\('\.\.\/\.\.\/assets\/fonts\/[\w-]+\.ttf'\)/)
  })

  it('focus visible partout, contour de 2 px', () => {
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid/)
  })

  it('variantes de boutons inspirées de shadcn-svelte', () => {
    for (const variant of ['btn-primary', 'btn-secondary', 'btn-outline', 'btn-ghost', 'btn-danger'])
      expect(css).toContain(`.${variant}`)
  })

  it('boutons à icône d’au moins 32 × 32 px', () => {
    const rule = css.match(/\.btn-icon\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toMatch(/width:\s*2rem/)
    expect(rule).toMatch(/height:\s*2rem/)
  })
})
