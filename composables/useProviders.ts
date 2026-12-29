/**
 * AI Provider types and API composable
 */

import { useApi } from './useApi'

export interface ProviderModelRow {
  model_id: string
  enabled: boolean
  capabilities: string[]
}

export interface AIProvider {
  id: string
  name: string
  provider: string       // 厂商键，卡片第二行小字用它。openai | zhipu | deepseek | custom 等
  base_url: string
  default_model: string
  chat_models?: string[]
  models?: ProviderModelRow[]
  embedding_model: string
  rerank_model: string
  vision_model?: string
  asr_model?: string
  capabilities: string[]
  extra_headers: Record<string, any> | null
  owner_user_id?: string
  scope?: 'private' | 'public' | string
  can_write?: boolean
  is_preferred_chat?: boolean
  preferred_chat_model?: string
  is_preferred_embedding?: boolean
  is_preferred_rerank?: boolean
  is_preferred_vision?: boolean
  is_preferred_asr?: boolean
  is_enabled: boolean
  is_default: boolean
  is_default_embedding: boolean
  is_default_rerank?: boolean
  is_default_vision?: boolean
  is_default_asr?: boolean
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
  chat_models?: string[]
  models?: ProviderModelRow[]
  embedding_model?: string
  rerank_model?: string
  vision_model?: string
  asr_model?: string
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
  chat_models?: string[]
  models?: ProviderModelRow[]
  embedding_model?: string
  rerank_model?: string
  vision_model?: string
  asr_model?: string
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

export interface CatalogModelItem {
  id: string
  vendor: string
  capability: string
  model_id: string
  label: string
}

/** 厂商填表模版（来自 GET /api/v1/provider-presets；不等于已配置的 ai_providers） */
export interface ProviderPreset {
  id: string
  label: string
  icon: string
  color: string
  default_base_url: string
  doc_url: string
  local?: boolean
  host_includes?: string[]
  suggested_models?: Array<{ label: string; value: string }>
  suggested_embedding_models?: Array<{ label: string; value: string }>
  suggested_rerank_models?: Array<{ label: string; value: string }>
  suggested_asr_models?: Array<{ label: string; value: string }>
  default_capabilities?: string[]
  catalog_urls?: Record<string, string>
}

export type ProviderMeta = {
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
  suggestedASRModels?: Array<{ label: string; value: string }>
  catalogUrls?: Record<string, string>
}

/** API 失败时仅保留 custom，避免把模版当成系统已开通 */
export const FALLBACK_PROVIDER_META: Record<string, ProviderMeta> = {
  custom: {
    label: '自定义兼容',
    icon: '✏️',
    color: '#475569',
    defaultBaseURL: '',
    docURL: '',
  },
}

let providerMetaMap: Record<string, ProviderMeta> = { ...FALLBACK_PROVIDER_META }

/** 兼容旧引用：读当前已应用的模版 map（API 或 fallback） */
export const PROVIDER_META: Record<string, ProviderMeta> = new Proxy({} as Record<string, ProviderMeta>, {
  get(_t, prop: string | symbol) {
    if (typeof prop === 'symbol') return undefined
    return providerMetaMap[prop]
  },
  ownKeys() {
    return Object.keys(providerMetaMap)
  },
  getOwnPropertyDescriptor(_t, prop: string | symbol) {
    if (typeof prop !== 'string' || !(prop in providerMetaMap)) return undefined
    return { enumerable: true, configurable: true, value: providerMetaMap[prop] }
  },
  has(_t, prop: string | symbol) {
    return typeof prop === 'string' && prop in providerMetaMap
  },
})

export function getProviderMetaMap(): Record<string, ProviderMeta> {
  return providerMetaMap
}

export function presetToMeta(p: ProviderPreset): ProviderMeta {
  return {
    label: p.label,
    icon: p.icon,
    color: p.color,
    defaultBaseURL: p.default_base_url || '',
    docURL: p.doc_url || '',
    local: p.local,
    hostIncludes: p.host_includes || [],
    suggestedModels: p.suggested_models || [],
    suggestedEmbeddingModels: p.suggested_embedding_models || [],
    suggestedRerankModels: p.suggested_rerank_models || [],
    suggestedASRModels: p.suggested_asr_models || [],
    catalogUrls: p.catalog_urls || {},
  }
}

/** 用后端模版覆盖本地 map（列表卡片 / 弹窗预填共用） */
export function applyProviderPresets(presets: ProviderPreset[]) {
  const next: Record<string, ProviderMeta> = { ...FALLBACK_PROVIDER_META }
  for (const p of presets) {
    if (!p?.id) continue
    next[p.id] = presetToMeta(p)
  }
  providerMetaMap = next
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

/** 仅网页抓取、没有对话/向量等模型能力 → 抓取工具，不进模型主列表 */
export function isFetchToolOnly(p: Pick<AIProvider, 'capabilities'> | null | undefined) {
  const caps = p?.capabilities?.length ? p.capabilities : ['chat']
  const hasModel = caps.some(c => c === 'chat' || c === 'embedding' || c === 'rerank' || c === 'vision' || c === 'asr')
  return caps.includes('web_fetch') && !hasModel
}

export function hasCap(p: Pick<AIProvider, 'capabilities'> | null | undefined, cap: string) {
  return !!p?.capabilities?.includes(cap)
}

export function rerankModelLabel(p: AIProvider) {
  const model = (p.rerank_model || (!hasCap(p, 'chat') ? p.default_model : '') || '').trim()
  return model ? `${p.name} · ${model}` : p.name
}

export function providerOptionsFromMap(map: Record<string, ProviderMeta> = providerMetaMap) {
  return Object.entries(map).map(([value, meta]) => ({
    value,
    label: `${meta.icon} ${meta.label}`,
  }))
}

/** @deprecated 使用 providerOptionsFromMap；在 API 应用后才有完整列表 */
export const PROVIDER_OPTIONS = providerOptionsFromMap()

/** 卡片第二行小字：已知厂商用中文名，否则原样显示。 */
export function providerLabel(key: string): string {
  const k = (key || '').trim()
  if (!k) return ''
  return providerMetaMap[k]?.label || k
}

/** 从 Base URL 认出厂商键。认不出返回空字符串。更长 host 优先。 */
export function matchProviderByBaseURL(url: string): string {
  const hay = (url || '').trim().toLowerCase()
  if (!hay) return ''
  const hits: Array<{ key: string; host: string }> = []
  for (const [key, meta] of Object.entries(providerMetaMap)) {
    for (const h of meta.hostIncludes || []) {
      if (h && hay.includes(h.toLowerCase())) hits.push({ key, host: h })
    }
  }
  if (!hits.length) return ''
  hits.sort((a, b) => b.host.length - a.host.length)
  return hits[0].key
}

export const useProviders = () => {
  const api = useApi()

  const listPresets = async (): Promise<{ data?: ProviderPreset[]; error?: string }> => {
    try {
      const res = await api.get<ProviderPreset[]>('/api/v1/provider-presets')
      if (res.error) return { error: res.error }
      const data = res.data || []
      applyProviderPresets(data)
      return { data }
    } catch (err: any) {
      return { error: err.message || '获取厂商模版失败' }
    }
  }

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
    purpose: 'chat' | 'embedding' | 'rerank' | 'vision' | 'asr' = 'chat',
    opts?: { personal?: boolean; model?: string },
  ): Promise<{ error?: string }> => {
    try {
      const body: { purpose: string; personal?: boolean; model?: string } = { purpose }
      if (opts?.personal != null) body.personal = opts.personal
      if (opts?.model) body.model = opts.model
      const res = await api.post(`/api/v1/providers/${id}/default`, body)
      if (res.error) return { error: res.error }
      return {}
    } catch (err: any) {
      return { error: err.message || '设置默认供应商失败' }
    }
  }

  const listCatalog = async (vendor: string): Promise<{ data?: CatalogModelItem[]; error?: string }> => {
    try {
      const q = vendor ? `?vendor=${encodeURIComponent(vendor)}` : ''
      const res = await api.get<CatalogModelItem[]>(`/api/v1/provider-model-catalog${q}`)
      if (res.error) return { error: res.error }
      return { data: res.data || [] }
    } catch (err: any) {
      return { error: err.message || '获取模型名单失败' }
    }
  }

  const addCatalog = async (input: { vendor: string; capability: string; model_id: string; label?: string }): Promise<{ data?: CatalogModelItem; error?: string }> => {
    try {
      const res = await api.post<CatalogModelItem>('/api/v1/provider-model-catalog', input)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '添加模型名失败' }
    }
  }

  const deleteCatalog = async (id: string): Promise<{ error?: string }> => {
    try {
      const res = await api.del(`/api/v1/provider-model-catalog/${id}`)
      if (res.error) return { error: res.error }
      return {}
    } catch (err: any) {
      return { error: err.message || '删除模型名失败' }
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
    listPresets,
    get,
    getActive,
    create,
    update,
    remove,
    setDefault,
    test,
    listCatalog,
    addCatalog,
    deleteCatalog,
  }
}
