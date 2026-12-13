import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PALETTES } from './palettes'
import { ThemeProvider, useTheme } from './ThemeProvider'

const bg = () => document.documentElement.style.getPropertyValue('--c-bg')

function Probe() {
  const { theme, palette, toggleTheme, setPalette } = useTheme()
  return (
    <div>
      <span data-testid="look">{`${theme}/${palette}`}</span>
      <button onClick={toggleTheme}>toggle</button>
      <button onClick={() => setPalette('violet')}>violet</button>
    </div>
  )
}

describe('ThemeProvider', () => {
  it('defaults to dark coral', () => {
    render(<ThemeProvider><Probe /></ThemeProvider>)
    expect(screen.getByTestId('look')).toHaveTextContent('dark/coral')
    expect(bg()).toBe('#141B2D')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('toggleTheme switches to light and caches it', async () => {
    render(<ThemeProvider><Probe /></ThemeProvider>)
    await userEvent.click(screen.getByText('toggle'))
    expect(bg()).toBe('#F4F1EA')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(JSON.parse(localStorage.getItem('mydeck.look')!)).toEqual({ theme: 'light', palette: 'coral' })
  })

  it('restores cached theme', () => {
    localStorage.setItem('mydeck.look', JSON.stringify({ theme: 'light', palette: 'violet' }))
    render(<ThemeProvider><Probe /></ThemeProvider>)
    expect(bg()).toBe('#F4F3FB')
  })

  it('bad cached value falls back to default', () => {
    localStorage.setItem('mydeck.look', 'garbage')
    render(<ThemeProvider><Probe /></ThemeProvider>)
    expect(screen.getByTestId('look')).toHaveTextContent('dark/coral')
  })

  it('reports user changes through onChange', async () => {
    const onChange = vi.fn()
    render(<ThemeProvider onChange={onChange}><Probe /></ThemeProvider>)
    await userEvent.click(screen.getByText('violet'))
    expect(onChange).toHaveBeenCalledWith({ theme: 'dark', palette: 'violet' })
  })

  it('applyLook from outside does not call onChange', () => {
    const onChange = vi.fn()
    let api: ReturnType<typeof useTheme> | null = null
    function Grab() {
      api = useTheme()
      return null
    }
    render(<ThemeProvider onChange={onChange}><Grab /></ThemeProvider>)
    act(() => api!.applyLook({ theme: 'light', palette: 'cherry' }))
    expect(bg()).toBe(PALETTES.cherry.light.bg)
    expect(onChange).not.toHaveBeenCalled()
  })
})
