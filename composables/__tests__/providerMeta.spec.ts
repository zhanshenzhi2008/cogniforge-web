import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('../useApi', () => ({
  useApi: () => ({}),
}))

import {
  applyProviderPresets,
  isFetchToolOnly,
  matchProviderByBaseURL,
  providerLabel,
  type ProviderPreset,
} from '../useProviders'

const fixtures: ProviderPreset[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    icon: '🤖',
    color: '#10a37f',
    default_base_url: 'https://api.openai.com/v1',
    doc_url: '',
    host_includes: ['api.openai.com'],
  },
  {
    id: 'zhipu',
    label: '智谱 BigModel',
    icon: '🧩',
    color: '#3859ff',
    default_base_url: 'https://open.bigmodel.cn/api/paas/v4',
    doc_url: '',
    host_includes: ['open.bigmodel.cn'],
  },
  {
    id: 'groq',
    label: 'Groq',
    icon: '⚡',
    color: '#f97316',
    default_base_url: 'https://api.groq.com/openai/v1',
    doc_url: '',
    host_includes: ['api.groq.com'],
  },
  {
    id: 'custom',
    label: '自定义兼容',
    icon: '✏️',
    color: '#475569',
    default_base_url: '',
    doc_url: '',
  },
]

describe('provider label and URL match', () => {
  beforeEach(() => {
    applyProviderPresets(fixtures)
  })

  it('maps the vendor key to the card subtitle', () => {
    expect(providerLabel('zhipu')).toBe('智谱 BigModel')
    expect(providerLabel('openai')).toBe('OpenAI')
    expect(providerLabel('custom')).toBe('自定义兼容')
    expect(providerLabel('')).toBe('')
  })

  it('recognizes a BigModel URL as zhipu, not openai', () => {
    expect(matchProviderByBaseURL('https://open.bigmodel.cn/api/paas/v4')).toBe('zhipu')
    expect(matchProviderByBaseURL('https://api.openai.com/v1')).toBe('openai')
    expect(matchProviderByBaseURL('https://api.groq.com/openai/v1')).toBe('groq')
    expect(matchProviderByBaseURL('https://my-proxy.example/v1')).toBe('')
  })

  it('treats web-fetch-only rows as fetch tools, not models', () => {
    expect(isFetchToolOnly({ capabilities: ['web_fetch'] })).toBe(true)
    expect(isFetchToolOnly({ capabilities: ['embedding', 'rerank'] })).toBe(false)
    expect(isFetchToolOnly({ capabilities: ['embedding', 'web_fetch'] })).toBe(false)
    expect(isFetchToolOnly({ capabilities: ['chat'] })).toBe(false)
  })
})
