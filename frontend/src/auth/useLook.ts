import { useCallback } from 'react'
import { updateMe } from '../api/me'
import type { Look, PaletteName, ThemeName } from '../theme/palettes'
import { useTheme } from '../theme/ThemeProvider'
import { useAuth } from './AuthProvider'

/**
 * Theme + palette controls that also remember the choice on your account,
 * so it follows you to other devices. Saving quietly retries next time if
 * the network drops; the look still changes right away.
 */
export function useLook() {
  const theme = useTheme()
  const { status } = useAuth()

  const save = useCallback(
    (look: Look) => {
      if (status === 'authenticated') void updateMe(look).catch(() => {})
    },
    [status],
  )

  const setTheme = useCallback(
    (next: ThemeName) => {
      if (next === theme.theme) return
      theme.setTheme(next)
      save({ theme: next, palette: theme.palette })
    },
    [theme, save],
  )

  const setPalette = useCallback(
    (next: PaletteName) => {
      if (next === theme.palette) return
      theme.setPalette(next)
      save({ theme: theme.theme, palette: next })
    },
    [theme, save],
  )

  const toggleTheme = useCallback(() => setTheme(theme.theme === 'dark' ? 'light' : 'dark'), [theme.theme, setTheme])

  return { theme: theme.theme, palette: theme.palette, setTheme, setPalette, toggleTheme }
}
