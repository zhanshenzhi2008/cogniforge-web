import { describe, expect, it } from 'vitest'
import { safeReturnPath, workflowEditorHref } from '../returnTo'

describe('safeReturnPath', () => {
  it('allows internal paths', () => {
    expect(safeReturnPath('/agents/multi')).toBe('/agents/multi')
    expect(safeReturnPath('/agents')).toBe('/agents')
  })

  it('rejects open redirects', () => {
    expect(safeReturnPath('//evil.com')).toBe('/workflows')
    expect(safeReturnPath('https://evil.com')).toBe('/workflows')
    expect(safeReturnPath(null)).toBe('/workflows')
  })
})

describe('workflowEditorHref', () => {
  it('appends from query', () => {
    expect(workflowEditorHref('abc', '/agents/multi')).toBe(
      '/workflows/abc?from=%2Fagents%2Fmulti',
    )
  })

  it('omits from when empty', () => {
    expect(workflowEditorHref('abc')).toBe('/workflows/abc')
  })
})
