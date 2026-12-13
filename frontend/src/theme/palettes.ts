// Colour tokens for every palette × theme, copied from the approved mockups.
// 60/30/10: background (bg/side), cards, accent.

export type ThemeName = 'dark' | 'light'
export type PaletteName = 'coral' | 'cherry' | 'violet'
export type Look = { theme: ThemeName; palette: PaletteName }

export type Tokens = {
  bg: string
  side: string
  card: string
  line: string
  text: string
  muted: string
  accent: string
  accentText: string
  onAccent: string
  soft: string
  hero: string
  onHero: string
  glow: string
}

export const DEFAULT_LOOK: Look = { theme: 'dark', palette: 'coral' }

export const PALETTE_INFO: Record<PaletteName, { label: string; swatch: [string, string, string] }> = {
  coral: { label: 'Navy + Pearl + Coral', swatch: ['#141B2D', '#F4F1EA', '#FF5A4E'] },
  cherry: { label: 'Jet Black + Smoke Grey + Cherry', swatch: ['#0B0B0C', '#8A8D93', '#C8102E'] },
  violet: { label: 'Midnight + Violet + Gold', swatch: ['#040205', '#4B43E9', '#E5A83C'] },
}

export const PALETTES: Record<PaletteName, Record<ThemeName, Tokens>> = {
  coral: {
    dark: { bg: '#141B2D', side: '#111727', card: '#1B2440', line: 'rgba(244,241,234,0.10)', text: '#F4F1EA', muted: '#A4A6AE', accent: '#FF5A4E', accentText: '#FF7A70', onAccent: '#141B2D', soft: 'rgba(255,90,78,0.16)', hero: '#FF5A4E', onHero: '#141B2D', glow: 'rgba(255,90,78,0.20)' },
    light: { bg: '#F4F1EA', side: '#EDE9DF', card: '#FFFDF8', line: 'rgba(20,27,45,0.10)', text: '#141B2D', muted: '#565B6B', accent: '#FF5A4E', accentText: '#A82E24', onAccent: '#141B2D', soft: 'rgba(255,90,78,0.14)', hero: '#141B2D', onHero: '#F4F1EA', glow: 'rgba(255,90,78,0.14)' },
  },
  cherry: {
    dark: { bg: '#0B0B0C', side: '#08080A', card: '#161618', line: 'rgba(242,242,243,0.10)', text: '#F2F2F3', muted: '#8A8D93', accent: '#C8102E', accentText: '#EE4A63', onAccent: '#FFFFFF', soft: 'rgba(200,16,46,0.20)', hero: '#C8102E', onHero: '#FFFFFF', glow: 'rgba(200,16,46,0.24)' },
    light: { bg: '#F2F2F3', side: '#E8E8EA', card: '#FFFFFF', line: 'rgba(11,11,12,0.10)', text: '#0B0B0C', muted: '#5B5E64', accent: '#C8102E', accentText: '#B00E28', onAccent: '#FFFFFF', soft: 'rgba(200,16,46,0.10)', hero: '#0B0B0C', onHero: '#F2F2F3', glow: 'rgba(200,16,46,0.12)' },
  },
  violet: {
    dark: { bg: '#040205', side: '#07050E', card: '#14112B', line: 'rgba(120,112,255,0.22)', text: '#F3F1FA', muted: '#A29EC0', accent: '#E5A83C', accentText: '#E5A83C', onAccent: '#040205', soft: 'rgba(229,168,60,0.16)', hero: '#4B43E9', onHero: '#FFFFFF', glow: 'rgba(75,67,233,0.34)' },
    light: { bg: '#F4F3FB', side: '#ECEAF7', card: '#FFFFFF', line: 'rgba(75,67,233,0.18)', text: '#0B0820', muted: '#57536F', accent: '#E5A83C', accentText: '#4B43E9', onAccent: '#0B0820', soft: 'rgba(75,67,233,0.10)', hero: '#4B43E9', onHero: '#FFFFFF', glow: 'rgba(75,67,233,0.14)' },
  },
}

export function isLook(value: unknown): value is Look {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (v.theme === 'dark' || v.theme === 'light') && typeof v.palette === 'string' && v.palette in PALETTES
}

/** CSS variable name for a token: accentText -> --c-accent-text */
export function cssVar(token: keyof Tokens): string {
  return `--c-${token.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}`
}
