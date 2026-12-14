import { describe, expect, it } from 'vitest'
import { ApiError } from './client'
import { firstErrorMessage } from './allauth'

describe('firstErrorMessage', () => {
  it('uses the first allauth error message', () => {
    const err = new ApiError(400, { errors: [{ message: 'Bad password.' }, { message: 'other' }] })
    expect(firstErrorMessage(err)).toBe('Bad password.')
  })
  it('explains a closed sign-up', () => {
    expect(firstErrorMessage(new ApiError(403, {}))).toMatch(/sign-up is closed/i)
  })
  it('explains a network failure', () => {
    expect(firstErrorMessage(new TypeError('Failed to fetch'))).toMatch(/can't reach mydeck/i)
  })
  it('falls back to a generic message', () => {
    expect(firstErrorMessage(new ApiError(500, 'oops'))).toMatch(/something went wrong/i)
  })
})
