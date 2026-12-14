import type { PaletteName, ThemeName } from '../theme/palettes'
import { apiFetch } from './client'

export type Me = {
  id: number
  email: string
  display_name: string
  theme: ThemeName
  palette: PaletteName
}

export type MePatch = Partial<Pick<Me, 'display_name' | 'theme' | 'palette'>>

export const getMe = () => apiFetch<Me>('/api/me/')

export const updateMe = (patch: MePatch) => apiFetch<Me>('/api/me/', { method: 'PATCH', json: patch })
