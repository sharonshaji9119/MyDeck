import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockFetch } from '../test/fetchMock'
import { WakeGate } from './WakeGate'

afterEach(() => vi.useRealTimers())

describe('WakeGate', () => {
  it('shows the app at once when the server is awake', async () => {
    mockFetch({ 'GET /api/health/': { body: { status: 'ok' } } })
    render(<WakeGate><p>app</p></WakeGate>)
    expect(await screen.findByText('app')).toBeInTheDocument()
  })

  it('retries until healthy and explains the wait', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false })
    mockFetch({ 'GET /api/health/': [{ status: 0 }, { status: 503 }, { body: { status: 'ok' } }] })
    render(<WakeGate retryMs={3000} messageAfterMs={2500}><p>app</p></WakeGate>)
    await act(async () => { await vi.advanceTimersByTimeAsync(2600) })
    expect(screen.getByRole('heading', { name: /waking up mydeck/i })).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(6000) })
    expect(screen.getByText('app')).toBeInTheDocument()
  })

  it('offers Try again after giving up', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false })
    const { fn } = mockFetch({ 'GET /api/health/': [{ status: 0 }, { status: 0 }, { status: 0 }, { body: { status: 'ok' } }] })
    render(<WakeGate retryMs={1000} giveUpMs={2500}><p>app</p></WakeGate>)
    await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
    const button = screen.getByRole('button', { name: /try again/i })
    vi.useRealTimers()
    await userEvent.click(button)
    expect(await screen.findByText('app')).toBeInTheDocument()
    expect(fn.mock.calls.length).toBeGreaterThanOrEqual(4)
  })
})

describe('WakeGate with no internet', () => {
  it('opens the saved copy straight away', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    render(
      <WakeGate>
        <p>the app</p>
      </WakeGate>,
    )
    expect(await screen.findByText('the app')).toBeInTheDocument()
    online.mockRestore()
  })
})
