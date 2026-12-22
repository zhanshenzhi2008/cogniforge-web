import { describe, expect, it } from 'vitest'
import { catalogFuzzyFilter, catalogFuzzyMatch } from '../catalogFuzzy'

const models = [
  { label: 'deepseek-chat' },
  { label: 'deepseek-reasoner' },
  { label: 'glm-4.7-flash' },
]

describe('catalogFuzzyMatch', () => {
  it('matches a substring without caring about case', () => {
    expect(catalogFuzzyMatch('CHAT', 'deepseek-chat')).toBe(true)
    expect(catalogFuzzyMatch('chat', 'deepseek-chat')).toBe(true)
  })

  it('matches skipped letters and missing separators', () => {
    expect(catalogFuzzyMatch('dschat', 'deepseek-chat')).toBe(true)
    expect(catalogFuzzyMatch('deepseekchat', 'deepseek-chat')).toBe(true)
    expect(catalogFuzzyMatch('glm47', 'glm-4.7-flash')).toBe(true)
  })

  it('rejects unrelated queries', () => {
    expect(catalogFuzzyMatch('embedding', 'deepseek-chat')).toBe(false)
  })
})

describe('catalogFuzzyFilter', () => {
  it('keeps only matches and ranks closer hits first', () => {
    const hits = catalogFuzzyFilter(models, 'deep', item => item.label).map(item => item.label)
    expect(hits).toEqual(['deepseek-chat', 'deepseek-reasoner'])
  })

  it('returns the original list when the query is empty', () => {
    expect(catalogFuzzyFilter(models, '  ', item => item.label)).toEqual(models)
  })
})
