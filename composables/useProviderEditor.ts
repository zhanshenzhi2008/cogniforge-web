import {
  useProviders,
  matchProviderByBaseURL,
  providerLabel,
  getProviderMetaMap,
  isWebFetchOnlyProvider,
  type AIProvider,
  type ProviderPreset,
  type ProviderMeta,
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

export function useProviderEditor(mode: ProviderEditorMode, providerId = '') {
  const toast = useToast()
  const { t } = useLocale()
  const { user } = useAuth()
  const { hasPermission, PERM } = usePermission()
  const { list, get, listPresets, create, update, listCatalog, addCatalog, deleteCatalog } = useProviders()

  const loading = ref(false)
  const submitting = ref(false)
  const presetList = ref<ProviderPreset[]>([])
  const catalogRows = ref<CatalogModelItem[]>([])
  const editingId = ref(providerId)
  const savedApiKeyMask = ref('')
  const mergeLegacyChatCatalog = ref(false)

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
    embedding_model: '',
    rerank_model: '',
    vision_model: '',
    asr_model: '',
    capabilities: ['chat'] as string[],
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
    return extra ? `${t('models.chatModelsHint')} ${extra}` : t('models.chatModelsHint')
  })

  const defaultChatSelectItems = computed(() =>
    form.chat_models.map(id => ({ label: id, value: id })),
  )

  function catalogSelectItems(capability: string) {
    const items = catalogRows.value
      .filter(r => r.capability === capability)
      .map(r => ({ id: r.id, label: r.label || r.model_id, value: r.model_id }))
    if (capability === 'chat') {
      for (const id of form.chat_models) {
        if (!items.some(item => item.value === id)) {
          items.push({ id: '', label: id, value: id })
        }
      }
    }
    return items
  }

  function catalogDocUrl(capability: string) {
    const meta = getProviderMeta(form.provider)
    return meta?.catalogUrls?.[capability] || meta?.docURL || ''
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
      form.chat_models = uniqueModelIds([
        ...form.chat_models,
        ...catalogSelectItems('chat').map(item => item.value),
      ])
      mergeLegacyChatCatalog.value = false
    }
  }

  async function addCatalogModel(capability: string, modelId: string) {
    if (!form.provider || !modelId.trim()) return
    const res = await addCatalog({ vendor: form.provider, capability, model_id: modelId.trim() })
    if (res.error) {
      toast.add({ title: res.error || t('models.catalogAddFail'), color: 'error' })
      return
    }
    await refreshCatalog()
  }

  async function addChatCatalogModel(modelId: string) {
    const id = modelId.trim()
    if (!id) return
    await addCatalogModel('chat', id)
    form.chat_models = uniqueModelIds([...form.chat_models, id])
    if (!form.default_model.trim()) form.default_model = id
  }

  function askRemoveCatalogModel(item: { id?: string; label?: string; value?: string }) {
    if (!item.id) return
    catalogDeleting.value = item
    catalogDeleteVisible.value = true
  }

  async function confirmCatalogDelete() {
    const item = catalogDeleting.value
    if (!item?.id) return
    catalogDeletingLoading.value = true
    try {
      const res = await deleteCatalog(item.id)
      if (res.error) {
        toast.add({ title: res.error || t('models.catalogDeleteFail'), color: 'error' })
        return
      }
      catalogDeleteVisible.value = false
      const removed = item.value || item.label || ''
      catalogDeleting.value = null
      if (removed) {
        form.chat_models = form.chat_models.filter(id => id !== removed)
      }
      await refreshCatalog()
    } finally {
      catalogDeletingLoading.value = false
    }
  }

  function fillSuggestionsIfEmpty(_key: string) {
    // 模型名单改由数据库维护，选厂商时不再预填模型名。
  }

  function selectProvider(key: string) {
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
    if (isWebFetchOnlyProvider(key)) {
      form.capabilities = ['chat']
      form.default_model = ''
      form.embedding_model = ''
      form.rerank_model = ''
    } else if (key === 'jina' && mode === 'create') {
      form.capabilities = ['embedding', 'rerank']
      form.default_model = ''
      form.embedding_model = ''
      form.rerank_model = ''
    } else if (mode === 'create') {
      const caps = (presetList.value.find(p => p.id === key)?.default_capabilities || []).filter(c => c !== 'web_fetch')
      if (caps.length) {
        form.capabilities = [...caps]
      } else if (form.capabilities.includes('web_fetch') && form.capabilities.length === 1) {
        form.capabilities = ['chat']
      }
    }
    if (mode === 'create') {
      form.chat_models = []
      form.default_model = ''
      mergeLegacyChatCatalog.value = false
    }
    errors.provider = ''
    void refreshCatalog()
  }

  function onBaseUrlInput(value?: string) {
    const matched = matchProviderByBaseURL(value ?? form.base_url)
    if (!matched || form.provider) return
    form.provider = matched
    if (matched !== 'custom') form.name = providerLabel(matched) || matched
    fillSuggestionsIfEmpty(matched)
    errors.provider = ''
  }

  function adoptUrlVendor() {
    const key = matchProviderByBaseURL(form.base_url)
    if (!key) return
    form.provider = key
    if (key !== 'custom') form.name = providerLabel(key) || key
    fillSuggestionsIfEmpty(key)
    errors.provider = ''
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
    if (form.capabilities.includes('chat') && !form.chat_models.length) {
      toast.add({ title: t('models.needChatModels'), color: 'error' })
      return false
    }
    const missing =
      (form.capabilities.includes('chat') && !form.default_model.trim()) ||
      (form.capabilities.includes('embedding') && !form.embedding_model.trim()) ||
      (form.capabilities.includes('rerank') && !form.rerank_model.trim()) ||
      (form.capabilities.includes('asr') && !form.asr_model.trim())
    if (missing) {
      toast.add({ title: t('models.needModelName'), color: 'error' })
      return false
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
    form.chat_models = uniqueModelIds([p.default_model, ...(p.chat_models || [])])
    mergeLegacyChatCatalog.value = !(p.chat_models && p.chat_models.length)
    form.embedding_model = p.embedding_model || ''
    form.rerank_model = p.rerank_model || ''
    form.vision_model = p.vision_model || ''
    form.asr_model = p.asr_model || ''
    form.capabilities = p.capabilities?.length ? [...p.capabilities] : ['chat']
    form.capabilities = form.capabilities.filter(c => c !== 'web_fetch')
    if (!form.capabilities.length) form.capabilities = ['chat']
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
    mergeLegacyChatCatalog.value = false
    form.embedding_model = ''
    form.rerank_model = ''
    form.vision_model = ''
    form.asr_model = ''
    form.capabilities = ['chat']
    form.extra_headers_raw = ''
    form.priority = 0
    form.is_public = false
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

      if (mode === 'edit') {
        const input: UpdateProviderInput = {
          name: form.name,
          provider: form.provider,
          base_url: form.base_url,
          api_key: payloadApiKeyForUpdate(form.api_key, savedApiKeyMask.value),
          default_model: form.default_model,
          chat_models: form.capabilities.includes('chat') ? uniqueModelIds([form.default_model, ...form.chat_models]) : [],
          embedding_model: form.embedding_model,
          rerank_model: form.rerank_model,
          vision_model: form.vision_model,
          asr_model: form.asr_model,
          capabilities: form.capabilities.filter(c => c !== 'web_fetch'),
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
          default_model: form.default_model,
          chat_models: form.capabilities.includes('chat') ? uniqueModelIds([form.default_model, ...form.chat_models]) : [],
          embedding_model: form.embedding_model,
          rerank_model: form.rerank_model,
          vision_model: form.vision_model,
          asr_model: form.asr_model,
          capabilities: form.capabilities.filter(c => c !== 'web_fetch'),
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

  watch(() => form.chat_models.slice(), (ids) => {
    if (!form.capabilities.includes('chat')) return
    if (form.default_model && ids.includes(form.default_model)) return
    form.default_model = ids[0] || ''
  })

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
    cardVendorLabel,
    previewDisplayName,
    urlVendorLabel,
    vendorMismatch,
    capabilitiesHintText,
    vendorHelpText,
    chatModelsHelpText,
    defaultChatSelectItems,
    getProviderMeta,
    catalogSelectItems,
    catalogDocUrl,
    endpointFor,
    selectProvider,
    onBaseUrlInput,
    adoptUrlVendor,
    onApiKeyFocus,
    onApiKeyBlur,
    addCatalogModel,
    addChatCatalogModel,
    askRemoveCatalogModel,
    confirmCatalogDelete,
    clampPriority,
    loadCreate,
    loadEdit,
    handleSubmit,
    cancel,
  })
}
