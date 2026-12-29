import {
  useProviders,
  matchProviderByBaseURL,
  providerLabel,
  getProviderMetaMap,
  isWebFetchOnlyProvider,
  type AIProvider,
  type ProviderPreset,
  type ProviderMeta,
  type ProviderModelRow,
  type CreateProviderInput,
  type UpdateProviderInput,
  type CatalogModelItem,
} from '@/composables/useProviders'
import { openAIPath } from '@/utils/openaiUrl'
import {
  clearMaskOnFocus,
  payloadApiKeyForUpdate,
  restoreMaskOnBlur,
  savedApiKeyMask as maskSavedApiKey,
} from '@/utils/apiKeyMask'

export type ProviderEditorMode = 'create' | 'edit'

export const ROSTER_CAPS = ['chat', 'vision', 'embedding', 'rerank', 'asr'] as const
export type RosterCap = typeof ROSTER_CAPS[number]

function clampPriority(n: number) {
  const v = Number.isFinite(n) ? Math.round(n) : 0
  if (v < 0) return 0
  if (v > 10) return 10
  return v
}

function uniqueModelIds(ids: Array<string | undefined | null>) {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of ids) {
    const id = (raw || '').trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

function uniqueCaps(caps: Array<string | undefined | null>) {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of caps) {
    const cap = (raw || '').trim()
    if (!ROSTER_CAPS.includes(cap as RosterCap) || seen.has(cap)) continue
    seen.add(cap)
    out.push(cap)
  }
  return ROSTER_CAPS.filter(cap => out.includes(cap))
}

function cloneRoster(rows: ProviderModelRow[]) {
  return rows.map(row => ({
    model_id: row.model_id,
    enabled: row.enabled !== false,
    capabilities: uniqueCaps(row.capabilities || []),
  }))
}

function addCap(map: Map<string, ProviderModelRow>, id: string, cap: string) {
  const name = id.trim()
  if (!name) return
  const row = map.get(name) || { model_id: name, enabled: true, capabilities: [] }
  if (!row.capabilities.includes(cap)) row.capabilities = uniqueCaps([...row.capabilities, cap])
  map.set(name, row)
}

export function rosterFromProvider(p: AIProvider): ProviderModelRow[] {
  if (p.models?.length) return cloneRoster(p.models)
  const map = new Map<string, ProviderModelRow>()
  const chatIds = uniqueModelIds([p.default_model, ...(p.chat_models || [])])
  const caps = p.capabilities?.length ? p.capabilities : ['chat']
  if (caps.includes('chat') || chatIds.length) {
    for (const id of chatIds) addCap(map, id, 'chat')
  }
  addCap(map, p.embedding_model || '', 'embedding')
  addCap(map, p.rerank_model || '', 'rerank')
  if ((p.vision_model || '').trim()) addCap(map, p.vision_model || '', 'vision')
  else if (caps.includes('vision')) addCap(map, p.default_model || '', 'vision')
  addCap(map, p.asr_model || '', 'asr')
  if (caps.includes('embedding') && !(p.embedding_model || '').trim() && !caps.includes('chat')) {
    addCap(map, p.default_model || '', 'embedding')
  }
  if (caps.includes('rerank') && !(p.rerank_model || '').trim() && !caps.includes('chat')) {
    addCap(map, p.default_model || '', 'rerank')
  }
  if (caps.includes('asr') && !(p.asr_model || '').trim() && !caps.includes('chat')) {
    addCap(map, p.default_model || '', 'asr')
  }
  return [...map.values()]
}

export function useProviderEditor(mode: ProviderEditorMode, providerId = '') {
  const toast = useToast()
  const { t } = useLocale()
  const { user } = useAuth()
  const { hasPermission, PERM } = usePermission()
  const { list, get, listPresets, create, update, listCatalog, addCatalog } = useProviders()

  const loading = ref(false)
  const submitting = ref(false)
  const presetList = ref<ProviderPreset[]>([])
  const catalogRows = ref<CatalogModelItem[]>([])
  const editingId = ref(providerId)
  const savedApiKeyMask = ref('')
  const mergeLegacyChatCatalog = ref(false)
  const newModelId = ref('')

  const catalogDeleteVisible = ref(false)
  const catalogDeletingLoading = ref(false)
  const catalogDeleting = ref<{ id?: string; label?: string; value?: string } | null>(null)

  const isAdmin = computed(() => user.value?.role === 'admin')

  const form = reactive({
    provider: '',
    name: '',
    api_key: '',
    base_url: '',
    default_model: '',
    chat_models: [] as string[],
    models: [] as ProviderModelRow[],
    embedding_model: '',
    rerank_model: '',
    vision_model: '',
    asr_model: '',
    capabilities: [] as string[],
    extra_headers_raw: '',
    priority: 0,
    is_public: false,
  })

  const errors = reactive({
    provider: '',
    name: '',
    api_key: '',
  })

  const formPresetList = computed(() => {
    return presetList.value.filter(p => p.id !== 'firecrawl' || form.provider === 'firecrawl')
  })

  function getProviderMeta(key: string): ProviderMeta | undefined {
    return getProviderMetaMap()[key]
  }

  const cardVendorLabel = computed(() => providerLabel(form.provider))
  const previewDisplayName = computed(() => {
    if (form.provider === 'custom') return form.name.trim() || t('models.cardPreviewName')
    return cardVendorLabel.value || form.name.trim() || t('models.cardPreviewName')
  })
  const urlVendor = computed(() => matchProviderByBaseURL(form.base_url))
  const urlVendorLabel = computed(() => providerLabel(urlVendor.value))
  const vendorMismatch = computed(() => !!urlVendor.value && !!form.provider && urlVendor.value !== form.provider)

  const capabilitiesHintText = computed(() => {
    if (form.provider === 'jina') return t('models.capabilitiesJinaHint')
    return t('models.capabilitiesHint')
  })

  const vendorHelpText = computed(() => {
    if (form.provider === 'custom') return `${t('models.presetHint')} ${t('models.customHint')}`
    return t('models.presetHint')
  })

  const chatModelHelpText = computed(() => {
    if (form.provider === 'deepseek') return t('models.deepseekHint')
    if (form.provider === 'zhipu') return t('models.zhipuHint')
    return ''
  })

  const chatModelsHelpText = computed(() => {
    const extra = chatModelHelpText.value
    return extra ? `${t('models.rosterHint')} ${extra}` : t('models.rosterHint')
  })

  function enabledIds(cap: string) {
    return uniqueModelIds(form.models.filter(row => row.enabled && row.capabilities.includes(cap)).map(row => row.model_id))
  }

  function defaultField(cap: string) {
    if (cap === 'chat') return 'default_model' as const
    if (cap === 'embedding') return 'embedding_model' as const
    if (cap === 'rerank') return 'rerank_model' as const
    if (cap === 'vision') return 'vision_model' as const
    return 'asr_model' as const
  }

  function syncDerived() {
    form.chat_models = enabledIds('chat')
    const caps = uniqueCaps(form.models.filter(row => row.enabled).flatMap(row => row.capabilities))
    form.capabilities = caps
    for (const cap of ROSTER_CAPS) {
      const ids = enabledIds(cap)
      const field = defaultField(cap)
      if (!ids.length) {
        form[field] = ''
        continue
      }
      if (ids.length === 1) {
        form[field] = ids[0]
        continue
      }
      if (form[field] && ids.includes(form[field])) continue
      form[field] = ''
    }
  }

  const defaultChatSelectItems = computed(() =>
    enabledIds('chat').map(id => ({ label: id, value: id })),
  )

  const showDefaultModelPicker = computed(() => enabledIds('chat').length > 1)

  function defaultSelectItems(cap: string) {
    return enabledIds(cap).map(id => ({ label: id, value: id }))
  }

  function showDefaultPicker(cap: string) {
    return enabledIds(cap).length > 1
  }

  const rosterEndpoints = computed(() => {
    const caps = uniqueCaps(form.models.filter(row => row.enabled).flatMap(row => row.capabilities))
    return caps.map(cap => ({ cap, ...endpointFor(cap) }))
  })

  const catalogSuggestions = computed(() => {
    const have = new Set(form.models.map(row => row.model_id))
    const seen = new Set<string>()
    const out: string[] = []
    for (const row of catalogRows.value) {
      const id = (row.model_id || '').trim()
      if (!id || have.has(id) || seen.has(id)) continue
      seen.add(id)
      out.push(id)
    }
    return out
  })

  function catalogSelectItems(capability: string) {
    const items = catalogRows.value
      .filter(r => r.capability === capability)
      .map(r => ({ id: r.id, label: r.label || r.model_id, value: r.model_id }))
    return items
  }

  function catalogDocUrl(capability: string) {
    const meta = getProviderMeta(form.provider)
    return meta?.catalogUrls?.[capability] || meta?.docURL || ''
  }

  function vendorDocUrl() {
    const meta = getProviderMeta(form.provider)
    return meta?.docURL || catalogDocUrl('chat') || catalogDocUrl('embedding') || ''
  }

  function endpointFor(cap: string) {
    const base = form.base_url
    if (cap === 'chat' || cap === 'vision') {
      return { method: 'POST', url: openAIPath(base, 'chat/completions') }
    }
    if (cap === 'embedding') return { method: 'POST', url: openAIPath(base, 'embeddings') }
    if (cap === 'rerank') return { method: 'POST', url: openAIPath(base, 'rerank') }
    if (cap === 'asr') return { method: 'POST', url: openAIPath(base, 'audio/transcriptions') }
    return { method: '', url: '' }
  }

  async function refreshCatalog() {
    if (!form.provider) {
      catalogRows.value = []
      return
    }
    const res = await listCatalog(form.provider)
    catalogRows.value = res.data || []
    if (mergeLegacyChatCatalog.value) {
      for (const item of catalogSelectItems('chat')) {
        if (!form.models.some(row => row.model_id === item.value)) {
          form.models.push({ model_id: item.value, enabled: true, capabilities: ['chat'] })
        }
      }
      mergeLegacyChatCatalog.value = false
      syncDerived()
    }
  }

  function defaultCapForVendor() {
    if (form.provider === 'jina') return 'embedding'
    return 'chat'
  }

  async function addRosterModel(raw?: string) {
    const id = (raw ?? newModelId.value).trim()
    if (!form.provider || !id) return
    if (form.models.some(row => row.model_id === id)) {
      toast.add({ title: t('models.rosterDup'), color: 'error' })
      return
    }
    const cap = defaultCapForVendor()
    form.models.push({ model_id: id, enabled: true, capabilities: [cap] })
    newModelId.value = ''
    syncDerived()
    const res = await addCatalog({ vendor: form.provider, capability: cap, model_id: id })
    if (res.error) {
      toast.add({ title: res.error || t('models.catalogAddFail'), color: 'error' })
    } else {
      await refreshCatalog()
    }
  }

  function enabledCount() {
    return form.models.filter(row => row.enabled).length
  }

  function toggleRosterEnabled(modelId: string, on: boolean) {
    const row = form.models.find(item => item.model_id === modelId)
    if (!row) return
    if (!on && enabledCount() <= 1 && row.enabled) {
      toast.add({ title: t('models.needEnabledModel'), color: 'error' })
      return
    }
    row.enabled = on
    syncDerived()
  }

  function toggleRosterCap(modelId: string, cap: string, on: boolean) {
    const row = form.models.find(item => item.model_id === modelId)
    if (!row) return
    if (on) {
      if (!row.capabilities.includes(cap)) row.capabilities = uniqueCaps([...row.capabilities, cap])
      syncDerived()
      return
    }
    if (row.enabled && row.capabilities.length <= 1) {
      toast.add({ title: t('models.needModelCap'), color: 'error' })
      return
    }
    row.capabilities = row.capabilities.filter(item => item !== cap)
    syncDerived()
  }

  function askRemoveRosterModel(modelId: string) {
    catalogDeleting.value = { value: modelId, label: modelId }
    catalogDeleteVisible.value = true
  }

  async function confirmCatalogDelete() {
    const item = catalogDeleting.value
    const removed = item?.value || item?.label || ''
    if (!removed) return
    const row = form.models.find(model => model.model_id === removed)
    if (row?.enabled && enabledCount() <= 1) {
      toast.add({ title: t('models.needEnabledModel'), color: 'error' })
      catalogDeleteVisible.value = false
      return
    }
    form.models = form.models.filter(model => model.model_id !== removed)
    catalogDeleteVisible.value = false
    catalogDeleting.value = null
    syncDerived()
  }

  function fillSuggestionsIfEmpty(_key: string) {
    // 模型名单改由数据库维护，选厂商时不再预填模型名。
  }

  function applyCreateCapabilities(key: string) {
    if (isWebFetchOnlyProvider(key)) {
      form.capabilities = ['chat']
      return
    }
    if (key === 'jina') {
      form.capabilities = ['embedding', 'rerank']
      return
    }
    const caps = (presetList.value.find(p => p.id === key)?.default_capabilities || []).filter(c => c !== 'web_fetch')
    form.capabilities = caps.length ? [...caps] : ['chat']
  }

  function selectProvider(key: string) {
    if (mode === 'edit') return
    form.provider = key
    if (key !== 'custom') {
      form.name = providerLabel(key) || key
    } else if (mode === 'create') {
      form.name = ''
    }
    const meta = getProviderMeta(key)
    if (meta?.defaultBaseURL) {
      form.base_url = meta.defaultBaseURL
    }
    applyCreateCapabilities(key)
    form.models = []
    form.chat_models = []
    form.default_model = ''
    form.embedding_model = ''
    form.rerank_model = ''
    form.vision_model = ''
    form.asr_model = ''
    newModelId.value = ''
    mergeLegacyChatCatalog.value = false
    errors.provider = ''
    void refreshCatalog()
  }

  function onBaseUrlInput(value?: string) {
    if (mode === 'edit') return
    const matched = matchProviderByBaseURL(value ?? form.base_url)
    if (!matched || form.provider) return
    form.provider = matched
    if (matched !== 'custom') form.name = providerLabel(matched) || matched
    applyCreateCapabilities(matched)
    fillSuggestionsIfEmpty(matched)
    errors.provider = ''
  }

  function adoptUrlVendor() {
    if (mode === 'edit') return
    const key = matchProviderByBaseURL(form.base_url)
    if (!key) return
    form.provider = key
    if (key !== 'custom') form.name = providerLabel(key) || key
    applyCreateCapabilities(key)
    fillSuggestionsIfEmpty(key)
    errors.provider = ''
  }

  function toggleCapability(cap: string, on: boolean) {
    if (on) {
      if (!form.capabilities.includes(cap)) form.capabilities = [...form.capabilities, cap]
      return
    }
    if (form.capabilities.length <= 1) {
      toast.add({ title: t('models.needOneCap'), color: 'error' })
      return
    }
    form.capabilities = form.capabilities.filter(item => item !== cap)
  }

  function validate() {
    errors.provider = form.provider ? '' : t('models.needType')
    if (form.provider && form.provider !== 'custom') {
      form.name = providerLabel(form.provider) || form.provider
    }
    if (form.provider === 'custom' && !form.name.trim()) {
      errors.name = t('models.needName')
    } else if (form.provider === 'custom' && [...form.name.trim()].length > 100) {
      errors.name = t('models.nameTooLong')
    } else {
      errors.name = ''
    }
    if (mode === 'create') {
      errors.api_key = form.api_key.trim() ? '' : t('models.needKey')
    } else {
      errors.api_key = ''
    }
    syncDerived()
    if (!form.models.some(row => row.enabled)) {
      toast.add({ title: t('models.needEnabledModel'), color: 'error' })
      return false
    }
    if (form.models.some(row => row.enabled && !row.capabilities.length)) {
      toast.add({ title: t('models.needModelCap'), color: 'error' })
      return false
    }
    if (!form.capabilities.length) {
      toast.add({ title: t('models.needOneCap'), color: 'error' })
      return false
    }
    for (const cap of ROSTER_CAPS) {
      const ids = enabledIds(cap)
      const field = defaultField(cap)
      if (ids.length > 1 && !ids.includes(form[field])) {
        toast.add({ title: t('models.needDefaultModel'), color: 'error' })
        return false
      }
    }
    return !errors.provider && !errors.name && !errors.api_key
  }

  function onApiKeyFocus() {
    if (mode !== 'edit') return
    form.api_key = clearMaskOnFocus(form.api_key, savedApiKeyMask.value)
  }

  function onApiKeyBlur() {
    if (mode !== 'edit') return
    form.api_key = restoreMaskOnBlur(form.api_key, savedApiKeyMask.value)
  }

  function fillFormFromProvider(p: AIProvider) {
    form.provider = p.provider
    form.name = p.name
    savedApiKeyMask.value = maskSavedApiKey(p.api_key)
    form.api_key = savedApiKeyMask.value
    form.base_url = p.base_url || ''
    form.default_model = p.default_model || ''
    form.models = rosterFromProvider(p)
    mergeLegacyChatCatalog.value = !(p.models && p.models.length) && !(p.chat_models && p.chat_models.length)
    form.embedding_model = p.embedding_model || ''
    form.rerank_model = p.rerank_model || ''
    form.vision_model = p.vision_model || ''
    form.asr_model = p.asr_model || ''
    form.priority = clampPriority(p.priority)
    form.is_public = p.scope === 'public'
    if (p.extra_headers) {
      try {
        form.extra_headers_raw = JSON.stringify(p.extra_headers, null, 2)
      } catch {
        form.extra_headers_raw = ''
      }
    } else {
      form.extra_headers_raw = ''
    }
    errors.provider = ''
    errors.name = ''
    errors.api_key = ''
    syncDerived()
    void refreshCatalog()
  }

  function resetForm() {
    form.provider = ''
    form.name = ''
    form.api_key = ''
    savedApiKeyMask.value = ''
    form.base_url = ''
    form.default_model = ''
    form.chat_models = []
    form.models = []
    mergeLegacyChatCatalog.value = false
    form.embedding_model = ''
    form.rerank_model = ''
    form.vision_model = ''
    form.asr_model = ''
    form.capabilities = []
    form.extra_headers_raw = ''
    form.priority = 0
    form.is_public = false
    newModelId.value = ''
    errors.provider = ''
    errors.name = ''
    errors.api_key = ''
    catalogRows.value = []
  }

  async function loadPresets() {
    const presetRes = await listPresets()
    if (presetRes.error) {
      toast.add({ title: presetRes.error, color: 'warning' })
      presetList.value = [{
        id: 'custom',
        label: '自定义兼容',
        icon: '✏️',
        color: '#475569',
        default_base_url: '',
        doc_url: '',
      }]
      return
    }
    presetList.value = presetRes.data || []
  }

  async function loadCreate() {
    loading.value = true
    try {
      if (!hasPermission(PERM.providerEdit)) {
        await navigateTo('/models')
        return
      }
      resetForm()
      await loadPresets()
    } finally {
      loading.value = false
    }
  }

  async function loadEdit(id: string) {
    loading.value = true
    try {
      editingId.value = id
      const [listRes] = await Promise.all([list(), loadPresets()])
      if (listRes.error) {
        toast.add({ title: listRes.error, color: 'error' })
        await navigateTo('/models')
        return
      }
      let row = (listRes.data || []).find(p => p.id === id)
      if (!row) {
        const one = await get(id)
        row = one.data
      }
      if (!row || row.can_write !== true) {
        toast.add({ title: t('models.editDenied'), color: 'error' })
        await navigateTo('/models')
        return
      }
      fillFormFromProvider(row)
    } finally {
      loading.value = false
    }
  }

  function rosterPayload() {
    syncDerived()
    return {
      default_model: form.default_model,
      chat_models: enabledIds('chat'),
      models: cloneRoster(form.models),
      embedding_model: form.embedding_model,
      rerank_model: form.rerank_model,
      vision_model: form.vision_model,
      asr_model: form.asr_model,
      capabilities: form.capabilities.filter(c => c !== 'web_fetch'),
    }
  }

  async function handleSubmit() {
    if (!validate()) return
    form.priority = clampPriority(form.priority)
    submitting.value = true
    try {
      let extraHeaders: Record<string, any> | undefined
      if (form.extra_headers_raw.trim()) {
        try {
          extraHeaders = JSON.parse(form.extra_headers_raw)
        } catch {
          toast.add({ title: t('models.headersBad'), color: 'error' })
          return
        }
      }

      const scope = isAdmin.value && form.is_public ? 'public' as const : 'private' as const
      const roster = rosterPayload()

      if (mode === 'edit') {
        const input: UpdateProviderInput = {
          name: form.name,
          provider: form.provider,
          base_url: form.base_url,
          api_key: payloadApiKeyForUpdate(form.api_key, savedApiKeyMask.value),
          ...roster,
          extra_headers: extraHeaders,
          priority: form.priority,
        }
        if (isAdmin.value) input.scope = scope
        const res = await update(editingId.value, input)
        if (res.error) {
          toast.add({ title: res.error, color: 'error' })
          return
        }
        toast.add({ title: t('common.saveOk'), color: 'success' })
      } else {
        const input: CreateProviderInput = {
          provider: form.provider,
          name: form.name,
          api_key: form.api_key,
          base_url: form.base_url,
          ...roster,
          extra_headers: extraHeaders,
          priority: form.priority,
          scope,
        }
        const res = await create(input)
        if (res.error) {
          toast.add({ title: res.error, color: 'error' })
          return
        }
        toast.add({ title: t('models.addOk'), color: 'success' })
      }
      await navigateTo('/models')
    } catch {
      toast.add({ title: mode === 'edit' ? t('common.saveFail') : t('models.addFail'), color: 'error' })
    } finally {
      submitting.value = false
    }
  }

  function cancel() {
    void navigateTo('/models')
  }

  return reactive({
    mode,
    loading,
    submitting,
    form,
    errors,
    isAdmin,
    formPresetList,
    catalogDeleteVisible,
    catalogDeletingLoading,
    catalogDeleting,
    newModelId,
    cardVendorLabel,
    previewDisplayName,
    urlVendorLabel,
    vendorMismatch,
    capabilitiesHintText,
    vendorHelpText,
    chatModelsHelpText,
    defaultChatSelectItems,
    showDefaultModelPicker,
    rosterEndpoints,
    catalogSuggestions,
    getProviderMeta,
    catalogSelectItems,
    catalogDocUrl,
    vendorDocUrl,
    endpointFor,
    defaultSelectItems,
    showDefaultPicker,
    selectProvider,
    onBaseUrlInput,
    adoptUrlVendor,
    toggleCapability,
    toggleRosterEnabled,
    toggleRosterCap,
    addRosterModel,
    askRemoveRosterModel,
    onApiKeyFocus,
    onApiKeyBlur,
    confirmCatalogDelete,
    clampPriority,
    loadCreate,
    loadEdit,
    handleSubmit,
    cancel,
  })
}
