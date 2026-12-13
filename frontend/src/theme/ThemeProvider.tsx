import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { DEFAULT_LOOK, PALETTES, cssVar, isLook } from './palettes'
import type { Look, PaletteName, ThemeName, Tokens } from './palettes'

const STORAGE_KEY = 'mydeck.look'

type ThemeApi = Look & {
  setTheme: (theme: ThemeName) => void
  setPalette: (palette: PaletteName) => void
  toggleTheme: () => void
  /** Apply a look that came from the server (does not call onChange). */
  applyLook: (look: Look) => void
}

const ThemeContext = createContext<ThemeApi | null>(null)

function readCachedLook(): Look {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return isLook(parsed) ? parsed : DEFAULT_LOOK
  } catch {
    return DEFAULT_LOOK
  }
}

function paint(look: Look) {
  const root = document.documentElement
  const tokens = PALETTES[look.palette][look.theme]
  for (const key of Object.keys(tokens) as (keyof Tokens)[]) {
    root.style.setProperty(cssVar(key), tokens[key])
  }
  root.style.background = tokens.bg
  root.dataset.theme = look.theme
  root.dataset.palette = look.palette
  root.style.colorScheme = look.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tokens.bg)
}

export function ThemeProvider({ children, onChange }: { children: ReactNode; onChange?: (look: Look) => void }) {
  const [look, setLook] = useState<Look>(readCachedLook)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useLayoutEffect(() => {
    paint(look)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(look))
  }, [look])

  const userChange = useCallback(
    (next: Partial<Look>) => {
      const merged = { ...look, ...next }
      if (merged.theme === look.theme && merged.palette === look.palette) return
      setLook(merged)
      onChangeRef.current?.(merged)
    },
    [look],
  )

  const api = useMemo<ThemeApi>(
    () => ({
      ...look,
      setTheme: (theme) => userChange({ theme }),
      setPalette: (palette) => userChange({ palette }),
      toggleTheme: () => userChange({ theme: look.theme === 'dark' ? 'light' : 'dark' }),
      applyLook: (next) => {
        if (isLook(next)) setLook({ theme: next.theme, palette: next.palette })
      },
    }),
    [look, userChange],
  )

  return <ThemeContext.Provider value={api}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeApi {
  const api = useContext(ThemeContext)
  if (!api) throw new Error('useTheme must be used inside <ThemeProvider>')
  return api
}
