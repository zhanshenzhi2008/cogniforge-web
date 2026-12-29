import { describe, expect, it } from 'vitest'
import { APP_PRIMARY_NAV, isNavGroupActive, resolveActiveNavKey } from '../../constants/nav'

describe('tools nav route', () => {
  it('config menu uses tools instead of mcp', () => {
    const config = APP_PRIMARY_NAV.find(item => item.key === 'config')
    const keys = (config?.children || []).map(child => child.key)
    const tos = (config?.children || []).map(child => child.to)
    expect(keys).toContain('tools')
    expect(keys).not.toContain('mcp')
    expect(tos).toContain('/tools')
    expect(tos).not.toContain('/mcp')
    expect(keys).toContain('skills')
    expect(tos).toContain('/skills')
    expect(keys).toContain('datasources')
    expect(tos).toContain('/datasources')
  })

  it('primary nav includes ask-data', () => {
    const keys = APP_PRIMARY_NAV.map(item => item.key)
    expect(keys).toContain('nl2sql')
    expect(resolveActiveNavKey('/nl2sql')).toBe('nl2sql')
    expect(resolveActiveNavKey('/datasources')).toBe('datasources')
  })

  it('highlights tools for /tools and legacy /mcp', () => {
    expect(resolveActiveNavKey('/tools')).toBe('tools')
    expect(resolveActiveNavKey('/mcp')).toBe('tools')
    const config = APP_PRIMARY_NAV.find(item => item.key === 'config')!
    expect(isNavGroupActive(config, resolveActiveNavKey('/tools'))).toBe(true)
    expect(isNavGroupActive(config, resolveActiveNavKey('/mcp'))).toBe(true)
  })

  it('highlights skills for /skills', () => {
    expect(resolveActiveNavKey('/skills')).toBe('skills')
  })
})
