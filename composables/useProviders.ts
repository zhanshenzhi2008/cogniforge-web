/**
 * AI Provider types and API composable
 */

import { useApi } from './useApi'

export interface AIProvider {
  id: string
  name: string
  provider: string       // 厂商键，卡片第二行小字用它。openai | zhipu | deepseek | custom 等
  base_url: string
  default_model: string
  embedding_model: string
  rerank_model: string
  capabilities: string[]
  extra_headers: Record<string, any> | null
  owner_user_id?: string
  scope?: 'private' | 'public' | string
  can_write?: boolean
  is_preferred_chat?: boolean
  is_preferred_embedding?: boolean
  is_enabled: boolean
  is_default: boolean
  is_default_embedding: boolean
  priority: number
  status: 'active' | 'error' | 'testing'
  last_test_at: string | null
  last_error: string
  api_key?: string      // 仅在详情接口返回，列表接口返回 mask 后的值
  created_at: string
  updated_at: string
}

export interface CreateProviderInput {
  id?: string
  name: string
  provider: string
  base_url?: string
  api_key: string
  default_model?: string
  embedding_model?: string
  rerank_model?: string
  capabilities?: string[]
  extra_headers?: Record<string, any>
  is_enabled?: boolean
  priority?: number
  scope?: 'private' | 'public'
}

export interface UpdateProviderInput {
  name?: string
  provider?: string
  base_url?: string
  api_key?: string
  default_model?: string
  embedding_model?: string
  rerank_model?: string
  capabilities?: string[]
  extra_headers?: Record<string, any>
  is_enabled?: boolean
  priority?: number
  scope?: 'private' | 'public'
}

export interface TestResult {
  success: boolean
  message: string
  latency_ms: number
}

// 供应商元信息（用于表单展示）。hostIncludes 用来从 Base URL 认出厂商，须与 Go VendorURLHints 一致。
export const PROVIDER_META: Record<string, {
  label: string
  icon: string
  color: string
  defaultBaseURL: string
  docURL: string
  local?: boolean
  hostIncludes?: string[]
  suggestedModels?: Array<{ label: string; value: string }>
  suggestedEmbeddingModels?: Array<{ label: string; value: string }>
  suggestedRerankModels?: Array<{ label: string; value: string }>
}> = {
  openai: {
    label: 'OpenAI',
    icon: '🤖',
    color: '#10a37f',
    defaultBaseURL: 'https://api.openai.com/v1',
    docURL: 'https://platform.openai.com/docs/api-reference',
    hostIncludes: ['api.openai.com'],
    suggestedEmbeddingModels: [
      { label: 'text-embedding-3-small', value: 'text-embedding-3-small' },
      { label: 'text-embedding-3-large', value: 'text-embedding-3-large' },
    ],
  },
  anthropic: {
    label: 'Anthropic Claude',
    icon: '🧠',
    color: '#d4a574',
    defaultBaseURL: 'https://api.anthropic.com',
    docURL: 'https://docs.anthropic.com/en/api/reference',
    hostIncludes: ['api.anthropic.com'],
  },
  openrouter: {
    label: 'OpenRouter',
    icon: '🛤️',
    color: '#7c3aed',
    defaultBaseURL: 'https://openrouter.ai/api/v1',
    docURL: 'https://openrouter.ai/docs',
    hostIncludes: ['openrouter.ai'],
    suggestedEmbeddingModels: [
      { label: 'openai/text-embedding-3-small', value: 'openai/text-embedding-3-small' },
    ],
  },
  siliconeglow: {
    label: '硅基流动 SiliconGlow',
    icon: '🌊',
    color: '#0ea5e9',
    defaultBaseURL: 'https://api.siliconflow.cn/v1',
    docURL: 'https://docs.siliconflow.cn',
    hostIncludes: ['api.siliconflow.cn'],
    suggestedEmbeddingModels: [
      { label: 'BAAI/bge-m3', value: 'BAAI/bge-m3' },
    ],
    suggestedRerankModels: [
      { label: 'BAAI/bge-reranker-v2-m3', value: 'BAAI/bge-reranker-v2-m3' },
      { label: 'netease-youdao/bce-reranker-base_v1', value: 'netease-youdao/bce-reranker-base_v1' },
    ],
  },
  deepseek: {
    label: 'DeepSeek',
    icon: '🔮',
    color: '#6366f1',
    defaultBaseURL: 'https://api.deepseek.com/v1',
    docURL: 'https://api-docs.deepseek.com',
    hostIncludes: ['api.deepseek.com'],
    suggestedModels: [
      { label: 'deepseek-chat', value: 'deepseek-chat' },
      { label: 'deepseek-reasoner', value: 'deepseek-reasoner' },
      { label: 'deepseek-v4-flash', value: 'deepseek-v4-flash' },
      { label: 'deepseek-v4-pro', value: 'deepseek-v4-pro' },
    ],
  },
  zhipu: {
    label: '智谱 BigModel',
    icon: '🧩',
    color: '#3859ff',
    defaultBaseURL: 'https://open.bigmodel.cn/api/paas/v4',
    docURL: 'https://docs.bigmodel.cn',
    hostIncludes: ['open.bigmodel.cn'],
    suggestedModels: [
      { label: 'glm-4.7-flash（免费）', value: 'glm-4.7-flash' },
      { label: 'glm-4.5-flash（免费）', value: 'glm-4.5-flash' },
      { label: 'glm-4-flash-250414（免费）', value: 'glm-4-flash-250414' },
      { label: 'glm-4.6v-flash（免费·识图）', value: 'glm-4.6v-flash' },
      { label: 'glm-4.5-air（资源包常用）', value: 'glm-4.5-air' },
      { label: 'glm-4.6', value: 'glm-4.6' },
      { label: 'glm-4.7', value: 'glm-4.7' },
      { label: 'glm-5.3-flash', value: 'glm-5.3-flash' },
    ],
    suggestedEmbeddingModels: [
      { label: 'embedding-3', value: 'embedding-3' },
      { label: 'embedding-2', value: 'embedding-2' },
    ],
  },
  aicore: {
    label: 'AI Core',
    icon: '⚡',
    color: '#f59e0b',
    defaultBaseURL: 'https://api.xty.app/v1',
    docURL: '',
    hostIncludes: ['api.xty.app'],
    suggestedEmbeddingModels: [
      { label: 'text-embedding-3-small', value: 'text-embedding-3-small' },
    ],
  },
  azure: {
    label: 'Azure OpenAI',
    icon: '☁️',
    color: '#0078d4',
    defaultBaseURL: '',
    docURL: 'https://learn.microsoft.com/en-us/azure/ai-services/openai/reference',
    hostIncludes: ['openai.azure.com'],
  },
  gemini: {
    label: 'Google Gemini',
    icon: '💎',
    color: '#4285f4',
    defaultBaseURL: 'https://generativelanguage.googleapis.com/v1beta',
    docURL: 'https://ai.google.dev/api/rest',
    hostIncludes: ['generativelanguage.googleapis.com'],
  },
  groq: {
    label: 'Groq',
    icon: '⚡',
    color: '#f97316',
    defaultBaseURL: 'https://api.groq.com/openai/v1',
    docURL: 'https://console.groq.com/docs',
    hostIncludes: ['api.groq.com'],
  },
  ollama: {
    label: 'Ollama 本地',
    icon: '🖥️',
    color: '#64748b',
    defaultBaseURL: 'http://localhost:11434/v1',
    docURL: 'https://github.com/ollama/ollama',
    local: true,
    hostIncludes: ['localhost:11434', '127.0.0.1:11434'],
  },
  jina: {
    label: 'Jina',
    icon: '📖',
    color: '#0d9488',
    // 向量 / Rerank 走 api.jina.ai；网页抓取才用 r.jina.ai
    defaultBaseURL: 'https://api.jina.ai/v1',
    docURL: 'https://jina.ai',
    hostIncludes: ['r.jina.ai', 'api.jina.ai'],
    suggestedEmbeddingModels: [
      { label: 'jina-embeddings-v3', value: 'jina-embeddings-v3' },
      { label: 'jina-embeddings-v2-base-zh', value: 'jina-embeddings-v2-base-zh' },
      { label: 'jina-clip-v2', value: 'jina-clip-v2' },
    ],
    suggestedRerankModels: [
      { label: 'jina-reranker-v2-base-multilingual', value: 'jina-reranker-v2-base-multilingual' },
      { label: 'jina-reranker-v3', value: 'jina-reranker-v3' },
      { label: 'jina-reranker-v2-base-en', value: 'jina-reranker-v2-base-en' },
    ],
  },
  firecrawl: {
    label: 'Firecrawl',
    icon: '🔥',
    color: '#ea580c',
    defaultBaseURL: 'https://api.firecrawl.dev',
    docURL: 'https://docs.firecrawl.dev',
    hostIncludes: ['api.firecrawl.dev'],
  },
  custom: {
    label: '自定义兼容',
    icon: '✏️',
    color: '#475569',
    defaultBaseURL: '',
    docURL: '',
  },
}

/** 网页抓取类厂商（Firecrawl 仅抓取；Jina 可抓取或 Rerank） */
export const WEB_FETCH_PROVIDERS = new Set(['jina', 'firecrawl'])
/** 强制仅网页抓取、不可勾对话/向量的厂商 */
export const WEB_FETCH_ONLY_PROVIDERS = new Set(['firecrawl'])

export function isWebFetchProvider(key: string) {
  return WEB_FETCH_PROVIDERS.has((key || '').trim())
}

export function isWebFetchOnlyProvider(key: string) {
  return WEB_FETCH_ONLY_PROVIDERS.has((key || '').trim())
}

export function hasCap(p: Pick<AIProvider, 'capabilities'> | null | undefined, cap: string) {
  return !!p?.capabilities?.includes(cap)
}

export function rerankModelLabel(p: AIProvider) {
  const model = (p.rerank_model || (!hasCap(p, 'chat') ? p.default_model : '') || '').trim()
  return model ? `${p.name} · ${model}` : p.name
}

export const PROVIDER_OPTIONS = Object.entries(PROVIDER_META).map(([value, meta]) => ({
  value,
  label: `${meta.icon} ${meta.label}`,
}))

/** 卡片第二行小字：已知厂商用中文名，否则原样显示。 */
export function providerLabel(key: string): string {
  const k = (key || '').trim()
  if (!k) return ''
  return PROVIDER_META[k]?.label || k
}

/** 从 Base URL 认出厂商键。认不出返回空字符串。 */
export function matchProviderByBaseURL(url: string): string {
  const hay = (url || '').trim().toLowerCase()
  if (!hay) return ''
  for (const [key, meta] of Object.entries(PROVIDER_META)) {
    const hosts = meta.hostIncludes || []
    if (hosts.some(h => hay.includes(h))) return key
  }
  return ''
}

export const useProviders = () => {
  const api = useApi()

  const list = async (): Promise<{ data?: AIProvider[]; error?: string }> => {
    try {
      const res = await api.get<AIProvider[]>('/api/v1/providers')
      if (res.error) return { error: res.error }
      return { data: res.data || [] }
    } catch (err: any) {
      return { error: err.message || '获取供应商列表失败' }
    }
  }

  const get = async (id: string): Promise<{ data?: AIProvider; error?: string }> => {
    try {
      const res = await api.get<AIProvider>(`/api/v1/providers/${id}`)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '获取供应商详情失败' }
    }
  }

  const getActive = async (): Promise<{ data?: AIProvider; error?: string }> => {
    try {
      const res = await api.get<AIProvider>('/api/v1/providers/active')
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '获取当前配置失败' }
    }
  }

  const create = async (input: CreateProviderInput): Promise<{ data?: AIProvider; error?: string }> => {
    try {
      const res = await api.post<AIProvider>('/api/v1/providers', input)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '创建供应商失败' }
    }
  }

  const update = async (id: string, input: UpdateProviderInput): Promise<{ data?: AIProvider; error?: string }> => {
    try {
      const res = await api.put<AIProvider>(`/api/v1/providers/${id}`, input)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '更新供应商失败' }
    }
  }

  const remove = async (id: string): Promise<{ error?: string }> => {
    try {
      const res = await api.del(`/api/v1/providers/${id}`)
      if (res.error) return { error: res.error }
      return {}
    } catch (err: any) {
      return { error: err.message || '删除供应商失败' }
    }
  }

  const setDefault = async (
    id: string,
    purpose: 'chat' | 'embedding' = 'chat',
    opts?: { personal?: boolean },
  ): Promise<{ error?: string }> => {
    try {
      const body: { purpose: string; personal?: boolean } = { purpose }
      if (opts?.personal != null) body.personal = opts.personal
      const res = await api.post(`/api/v1/providers/${id}/default`, body)
      if (res.error) return { error: res.error }
      return {}
    } catch (err: any) {
      return { error: err.message || '设置默认供应商失败' }
    }
  }

  const test = async (id: string): Promise<{ data?: TestResult; error?: string }> => {
    try {
      const res = await api.post<TestResult>(`/api/v1/providers/${id}/test`)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '测试连接失败' }
    }
  }

  return {
    list,
    get,
    getActive,
    create,
    update,
    remove,
    setDefault,
    test,
  }
}
