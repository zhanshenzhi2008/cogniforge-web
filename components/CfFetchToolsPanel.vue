<template>
  <section class="fetch-section" aria-labelledby="tools-fetch-title">
    <div class="fetch-section-head">
      <div>
        <h2 id="tools-fetch-title" class="fetch-section-title">
          {{ t('tools.fetchSection') }}
          <span class="fetch-section-count">{{ t('tools.fetchCount', { n: toolProviders.length }) }}</span>
        </h2>
        <p class="fetch-section-desc">{{ t('tools.fetchSectionHint') }}</p>
      </div>
      <CfButton tone="secondary" icon="i-lucide-plus" @click="handleCreate">
        {{ t('tools.addFetch') }}
      </CfButton>
    </div>

    <div v-if="loading" class="cf-panel">
      <CfLoadingState />
    </div>
    <div v-else-if="toolProviders.length === 0" class="cf-panel">
      <CfEmptyState icon="i-lucide-wrench" :message="t('tools.fetchEmpty')" />
    </div>
    <div v-else-if="viewMode === 'card'" class="provider-grid">
      <div
        v-for="p in toolProviders"
        :key="p.id"
        class="provider-card"
        :class="{ 'is-enabled': p.is_enabled, 'is-error': p.status === 'error' }"
        :title="t('models.hint')"
        @dblclick="handleView(p)"
      >
        <div class="provider-card-top">
          <div class="provider-cell">
            <span
              class="provider-icon"
              :style="{ background: (getProviderMeta(p.provider)?.color || '#64748b') + '18', color: getProviderMeta(p.provider)?.color }"
            >
              {{ getProviderMeta(p.provider)?.icon }}
            </span>
            <div class="provider-cell-text">
              <div class="provider-name-row">
                <span class="provider-name" :title="p.name">{{ p.name }}</span>
                <UBadge v-if="p.scope === 'public'" size="sm" variant="subtle" color="info">{{ t('models.scopePublic') }}</UBadge>
                <UBadge v-else size="sm" variant="subtle">{{ t('models.scopePrivate') }}</UBadge>
              </div>
              <span v-if="showVendorSubtitle(p)" class="provider-type">{{ getProviderMeta(p.provider)?.label || p.provider }}</span>
            </div>
          </div>
        </div>
        <div class="provider-card-meta">
          <UBadge size="sm" variant="subtle" color="warning">{{ t('models.capWebFetch') }}</UBadge>
          <span :class="['status-badge', connectionKind(p)]" :title="connectionTitle(p)">
            <span class="dot" />{{ connectionLabel(p) }}
          </span>
        </div>
        <div class="provider-card-url cf-muted" :title="p.base_url || ''">{{ p.base_url || '—' }}</div>
        <div class="provider-card-footer" @dblclick.stop>
          <USwitch
            :model-value="p.is_enabled"
            size="sm"
            :disabled="!canWrite(p)"
            @update:model-value="handleToggleEnable(p)"
          />
          <div class="action-btns">
            <CfButton
              tone="icon"
              icon="i-lucide-plug-zap"
              :tip="t('models.test')"
              :loading="testLoading && testingProviderId === p.id"
              @click="handleTest(p.id)"
            />
            <CfButton
              v-if="canWrite(p)"
              tone="icon-accent"
              icon="i-lucide-pencil"
              :tip="t('common.edit')"
              @click="handleEdit(p)"
            />
            <CfButton
              v-if="canWrite(p)"
              tone="icon-danger"
              icon="i-lucide-trash-2"
              :tip="t('common.delete')"
              @click="askDelete(p)"
            />
          </div>
        </div>
      </div>
    </div>
    <div v-else class="cf-panel">
      <div class="cf-table-wrap">
        <table class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('models.provider') }}</th>
              <th>{{ t('models.connection') }}</th>
              <th>Base URL</th>
              <th>{{ t('models.enable') }}</th>
              <th class="cf-col-actions">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in toolProviders"
              :key="'fetch-row-' + p.id"
              class="list-row"
              @dblclick="handleView(p)"
            >
              <td>
                <div class="provider-cell">
                  <span
                    class="provider-icon"
                    :style="{ background: (getProviderMeta(p.provider)?.color || '#64748b') + '18', color: getProviderMeta(p.provider)?.color }"
                  >
                    {{ getProviderMeta(p.provider)?.icon }}
                  </span>
                  <div class="provider-cell-text">
                    <span class="provider-name">{{ p.name }}</span>
                    <span class="provider-type">{{ t('models.capWebFetch') }}</span>
                  </div>
                </div>
              </td>
              <td>
                <span :class="['status-badge', connectionKind(p)]" :title="connectionTitle(p)">
                  <span class="dot" />{{ connectionLabel(p) }}
                </span>
              </td>
              <td class="cf-muted url-cell" :title="p.base_url || ''">{{ p.base_url || '—' }}</td>
              <td @dblclick.stop>
                <USwitch
                  :model-value="p.is_enabled"
                  size="sm"
                  :disabled="!canWrite(p)"
                  @update:model-value="handleToggleEnable(p)"
                />
              </td>
              <td @dblclick.stop>
                <div class="action-btns">
                  <CfButton
                    tone="icon"
                    icon="i-lucide-plug-zap"
                    :tip="t('models.test')"
                    :loading="testLoading && testingProviderId === p.id"
                    @click="handleTest(p.id)"
                  />
                  <CfButton
                    v-if="canWrite(p)"
                    tone="icon-accent"
                    icon="i-lucide-pencil"
                    :tip="t('common.edit')"
                    @click="handleEdit(p)"
                  />
                  <CfButton
                    v-if="canWrite(p)"
                    tone="icon-danger"
                    icon="i-lucide-trash-2"
                    :tip="t('common.delete')"
                    @click="askDelete(p)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <CfModal
      v-model:open="dialogVisible"
      :title="dialogTitle"
      :description="dialogDescription"
      :ui="{ content: 'sm:max-w-3xl' }"
    >
      <template #body>
        <div v-if="dialogMode === 'view' && viewingProvider" class="detail-sheet">
          <dl class="detail-list">
            <div class="detail-row">
              <dt>{{ t('models.providerName') }}</dt>
              <dd>{{ viewingProvider.name }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.vendor') }}</dt>
              <dd>{{ providerLabel(viewingProvider.provider) }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.capabilities') }}</dt>
              <dd>{{ t('models.capWebFetch') }}</dd>
            </div>
            <div class="detail-row">
              <dt>Base URL</dt>
              <dd class="detail-mono">{{ viewingProvider.base_url || '—' }}</dd>
            </div>
            <div class="detail-row">
              <dt>API Key</dt>
              <dd class="detail-mono">{{ maskApiKey(viewingProvider.api_key) }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.priority') }}</dt>
              <dd>{{ viewingProvider.priority }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.lastTest') }}</dt>
              <dd>{{ d(viewingProvider.last_test_at) }}</dd>
            </div>
            <div v-if="viewingProvider.status === 'error' && viewingProvider.last_error" class="detail-row detail-row--block">
              <dt>{{ t('models.lastError') }}</dt>
              <dd class="detail-error">{{ viewingProvider.last_error }}</dd>
            </div>
          </dl>
        </div>

        <form v-else id="fetch-tool-form" class="form-grid cf-form-inline" @submit.prevent="handleSubmit">
          <div class="field">
            <label class="field__label">{{ t('models.vendor') }} <span class="field__req" aria-hidden="true">*</span></label>
            <div class="provider-type-grid">
              <div
                v-for="preset in formPresetList"
                :key="preset.id"
                class="provider-type-option"
                :class="{ active: form.provider === preset.id }"
                @click="selectProvider(preset.id)"
              >
                <span class="option-icon">{{ preset.icon }}</span>
                <span class="option-label">{{ preset.label }}</span>
              </div>
            </div>
            <p v-if="errors.provider" class="field__error">{{ errors.provider }}</p>
          </div>

          <div class="field">
            <label class="field__label">API Key <span class="field__req" :class="{ 'field__req--pad': dialogMode !== 'create' }" aria-hidden="true">*</span></label>
            <UInput
              v-model="form.api_key"
              class="w-full"
              type="password"
              :placeholder="dialogMode === 'edit' ? t('models.keyKeep') : t('models.keyPh')"
              :color="errors.api_key ? 'error' : undefined"
              autocomplete="off"
              @update:model-value="errors.api_key = ''"
              @focus="onApiKeyFocus"
              @blur="onApiKeyBlur"
            />
            <p v-if="errors.api_key" class="field__error">{{ errors.api_key }}</p>
          </div>

          <div class="field">
            <label class="field__label">Base URL <span class="field__req field__req--pad" aria-hidden="true">*</span></label>
            <UInput
              v-model="form.base_url"
              class="w-full"
              :placeholder="t('models.baseDefault', { url: form.provider ? getProviderMeta(form.provider)?.defaultBaseURL : '' })"
            />
            <p class="field__hint">{{ t('tools.fetchBaseHint') }}</p>
          </div>

          <div v-if="endpointRows.length" class="field">
            <label class="field__label">{{ t('models.endpointsTitle') }} <span class="field__req field__req--pad" aria-hidden="true">*</span></label>
            <ul class="endpoint-list">
              <li v-for="row in endpointRows" :key="row.key">
                <span class="endpoint-cap">{{ row.label }}</span>
                <code>{{ row.method }} {{ row.url }}</code>
              </li>
            </ul>
          </div>

          <div class="field field--priority">
            <label class="field__label">{{ t('models.priority') }} <span class="field__req field__req--pad" aria-hidden="true">*</span></label>
            <UInput
              v-model.number="form.priority"
              class="priority-input"
              type="number"
              :min="0"
              :max="10"
              @blur="form.priority = clampPriority(form.priority)"
            />
            <p class="field__hint">{{ t('models.priorityHint') }}</p>
          </div>

          <div v-if="isAdmin" class="field">
            <label class="field__label">{{ t('models.scopePublic') }} <span class="field__req field__req--pad" aria-hidden="true">*</span></label>
            <div class="scope-toggle">
              <USwitch v-model="form.is_public" />
              <span class="field__hint">{{ t('models.scopePublicHint') }}</span>
            </div>
          </div>
        </form>
      </template>

      <template #footer>
        <div class="modal-actions">
          <template v-if="dialogMode === 'view'">
            <div class="modal-actions__right">
              <CfButton
                tone="secondary"
                icon="i-lucide-plug-zap"
                :loading="!!viewingProvider && testLoading && testingProviderId === viewingProvider.id"
                @click="viewingProvider && handleTest(viewingProvider.id)"
              >
                {{ t('models.test') }}
              </CfButton>
              <CfButton
                v-if="viewingProvider && canWrite(viewingProvider)"
                tone="primary"
                icon="i-lucide-pencil"
                @click="enterEditFromView"
              >
                {{ t('common.edit') }}
              </CfButton>
            </div>
          </template>
          <template v-else>
            <div class="modal-actions__right">
              <CfButton tone="secondary" icon="i-lucide-x" @click="dialogVisible = false">{{ t('common.cancel') }}</CfButton>
              <CfButton
                form="fetch-tool-form"
                type="submit"
                tone="primary"
                :icon="dialogMode === 'edit' ? 'i-lucide-check' : 'i-lucide-plus'"
                :loading="submitting"
              >
                {{ dialogMode === 'edit' ? t('common.save') : t('common.add') }}
              </CfButton>
            </div>
          </template>
        </div>
      </template>
    </CfModal>

    <CfModal v-model:open="testModalVisible" :title="t('models.testTitle')" :ui="{ content: 'sm:max-w-md' }">
      <template #body>
        <div class="test-result">
          <div v-if="testLoading" class="test-loading">
            <UIcon name="i-lucide-loader-circle" class="size-10 animate-spin" />
            <span>{{ t('models.testing') }}</span>
          </div>
          <div v-else-if="testResult" class="test-result-body">
            <div class="result-icon" :class="testResult.success ? 'success' : 'error'">
              <UIcon
                :name="testResult.success ? 'i-lucide-check-circle' : 'i-lucide-alert-circle'"
                class="size-12"
              />
            </div>
            <p class="result-message">{{ testResult.message }}</p>
            <p v-if="testResult.latency_ms" class="result-latency">
              {{ t('models.latency', { ms: testResult.latency_ms }) }}
            </p>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="primary" icon="i-lucide-plug-zap" @click="reTest">{{ t('models.retest') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="deleteVisible"
      :message="t('models.deleteText', { name: deleting?.name ?? '' })"
      :loading="deletingLoading"
      @confirm="confirmDelete"
    />
  </section>
</template>

<script setup lang="ts">
import {
  useProviders,
  getProviderMetaMap,
  isFetchToolOnly,
  providerLabel,
  type AIProvider,
  type ProviderPreset,
  type ProviderMeta,
  type CreateProviderInput,
  type UpdateProviderInput,
  type TestResult,
} from '@/composables/useProviders'
import { readerFetchURL } from '@/utils/openaiUrl'
import {
  clearMaskOnFocus,
  payloadApiKeyForUpdate,
  restoreMaskOnBlur,
  savedApiKeyMask as maskSavedApiKey,
} from '@/utils/apiKeyMask'
import type { ViewMode } from '@/components/CfViewModeToggle.vue'

const props = withDefaults(defineProps<{ viewMode?: ViewMode }>(), { viewMode: 'card' })
const viewMode = computed(() => props.viewMode)

const toast = useToast()
const { t, d } = useLocale()
const { user } = useAuth()
const { list, listPresets, create, update, remove, test } = useProviders()

const isAdmin = computed(() => user.value?.role === 'admin')
const loading = ref(false)
const submitting = ref(false)
const providers = ref<AIProvider[]>([])
const presetList = ref<ProviderPreset[]>([])
const dialogVisible = ref(false)
const dialogMode = ref<'create' | 'view' | 'edit'>('create')
const editingId = ref('')
const viewingProvider = ref<AIProvider | null>(null)
const deleteVisible = ref(false)
const deletingLoading = ref(false)
const deleting = ref<AIProvider | null>(null)
const testModalVisible = ref(false)
const testLoading = ref(false)
const testResult = ref<TestResult | null>(null)
const testingProviderId = ref('')

const form = reactive({
  provider: '',
  name: '',
  api_key: '',
  base_url: '',
  priority: 0,
  is_public: false,
})
const savedApiKeyMask = ref('')
const errors = reactive({ provider: '', api_key: '' })

const toolProviders = computed(() => providers.value.filter(p => isFetchToolOnly(p)))

const formPresetList = computed(() => {
  const allowed = presetList.value.filter(p => p.id === 'firecrawl' || p.id === 'jina' || p.id === form.provider)
  if (allowed.length) return allowed
  return [
    { id: 'jina', label: 'Jina', icon: '📖', color: '#0d9488', default_base_url: 'https://api.jina.ai/v1', doc_url: '' },
    { id: 'firecrawl', label: 'Firecrawl', icon: '🔥', color: '#ea580c', default_base_url: 'https://api.firecrawl.dev', doc_url: '' },
  ]
})

const dialogTitle = computed(() => {
  if (dialogMode.value === 'create') return t('tools.addFetch')
  if (dialogMode.value === 'view') return t('tools.fetchViewTitle')
  return t('tools.fetchEditTitle')
})
const dialogDescription = computed(() => {
  if (dialogMode.value === 'create') return t('tools.fetchCreateDesc')
  if (dialogMode.value === 'view') return t('models.viewDesc')
  return t('tools.fetchEditDesc')
})

const endpointRows = computed(() => {
  if (!form.provider) return []
  if (form.provider === 'jina') {
    return [{ key: 'web_fetch', label: t('models.capWebFetch'), method: 'GET', url: readerFetchURL(form.base_url) }]
  }
  const root = (form.base_url || '').replace(/\/+$/, '') || 'https://api.firecrawl.dev'
  return [{ key: 'web_fetch', label: t('models.capWebFetch'), method: 'POST', url: `${root}/v1/scrape` }]
})

function getProviderMeta(key: string): ProviderMeta | undefined {
  return getProviderMetaMap()[key]
}

function canWrite(p: AIProvider) {
  return p.can_write === true
}

function clampPriority(n: number) {
  const v = Number.isFinite(n) ? Math.round(n) : 0
  if (v < 0) return 0
  if (v > 10) return 10
  return v
}

function showVendorSubtitle(p: AIProvider) {
  const vendor = (getProviderMeta(p.provider)?.label || p.provider || '').trim()
  return !!vendor && vendor !== (p.name || '').trim()
}

type ConnKind = 'ok' | 'fail' | 'testing' | 'untested'

function connectionKind(p: AIProvider): ConnKind {
  if (p.status === 'testing') return 'testing'
  if (p.status === 'error') return 'fail'
  if (p.last_test_at) return 'ok'
  return 'untested'
}

function connectionLabel(p: AIProvider): string {
  const kind = connectionKind(p)
  if (kind === 'ok') return t('models.connOk')
  if (kind === 'fail') return t('models.connFail')
  if (kind === 'testing') return t('models.connTesting')
  return t('models.connUntested')
}

function connectionTitle(p: AIProvider): string | undefined {
  if (p.status === 'error' && p.last_error) return p.last_error
  if (!p.last_test_at) return t('models.connUntestedHint')
  return undefined
}

function maskApiKey(key?: string) {
  if (!key) return '—'
  if (/[*•]/.test(key)) return key
  if (key.length <= 8) return '••••••••'
  return `${key.slice(0, 3)}••••${key.slice(-4)}`
}

function resetForm() {
  form.provider = ''
  form.name = ''
  form.api_key = ''
  savedApiKeyMask.value = ''
  form.base_url = ''
  form.priority = 0
  form.is_public = false
  errors.provider = ''
  errors.api_key = ''
}

function onApiKeyFocus() {
  if (dialogMode.value !== 'edit') return
  form.api_key = clearMaskOnFocus(form.api_key, savedApiKeyMask.value)
}

function onApiKeyBlur() {
  if (dialogMode.value !== 'edit') return
  form.api_key = restoreMaskOnBlur(form.api_key, savedApiKeyMask.value)
}

function selectProvider(key: string) {
  form.provider = key
  form.name = providerLabel(key) || key
  const meta = getProviderMeta(key)
  if (key === 'jina') {
    form.base_url = 'https://r.jina.ai'
  } else if (meta?.defaultBaseURL) {
    form.base_url = meta.defaultBaseURL
  }
  errors.provider = ''
}

function fillFormFromProvider(p: AIProvider) {
  form.provider = p.provider
  form.name = p.name
  savedApiKeyMask.value = maskSavedApiKey(p.api_key)
  form.api_key = savedApiKeyMask.value
  form.base_url = p.base_url || ''
  form.priority = clampPriority(p.priority)
  form.is_public = p.scope === 'public'
  errors.provider = ''
  errors.api_key = ''
}

function validate() {
  errors.provider = form.provider ? '' : t('models.needType')
  if (form.provider) form.name = providerLabel(form.provider) || form.provider
  if (dialogMode.value === 'create') {
    errors.api_key = form.api_key.trim() ? '' : t('models.needKey')
  } else {
    errors.api_key = ''
  }
  return !errors.provider && !errors.api_key
}

const handleCreate = () => {
  dialogMode.value = 'create'
  editingId.value = ''
  viewingProvider.value = null
  resetForm()
  dialogVisible.value = true
}

const handleView = (p: AIProvider) => {
  dialogMode.value = 'view'
  viewingProvider.value = p
  editingId.value = p.id
  fillFormFromProvider(p)
  dialogVisible.value = true
}

const handleEdit = (p: AIProvider) => {
  if (!canWrite(p)) {
    handleView(p)
    return
  }
  dialogMode.value = 'edit'
  viewingProvider.value = p
  editingId.value = p.id
  fillFormFromProvider(p)
  dialogVisible.value = true
}

const enterEditFromView = () => {
  if (!viewingProvider.value || !canWrite(viewingProvider.value)) return
  dialogMode.value = 'edit'
  fillFormFromProvider(viewingProvider.value)
}

const askDelete = (p: AIProvider) => {
  deleting.value = p
  deleteVisible.value = true
}

const confirmDelete = async () => {
  if (!deleting.value) return
  deletingLoading.value = true
  try {
    const res = await remove(deleting.value.id)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    toast.add({ title: t('common.deleteOk'), color: 'success' })
    deleteVisible.value = false
    await fetchAll()
  } finally {
    deletingLoading.value = false
  }
}

const handleToggleEnable = async (p: AIProvider) => {
  if (!canWrite(p)) return
  const newEnabled = !p.is_enabled
  const res = await update(p.id, { is_enabled: newEnabled })
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: newEnabled ? t('models.enabledToast') : t('models.disabledToast'), color: 'success' })
  await fetchAll()
}

function patchProviderTestState(id: string, patch: Partial<AIProvider>) {
  const idx = providers.value.findIndex(p => p.id === id)
  if (idx >= 0) providers.value[idx] = { ...providers.value[idx], ...patch }
  if (viewingProvider.value?.id === id) {
    viewingProvider.value = { ...viewingProvider.value, ...patch }
  }
}

async function refreshProvidersQuiet() {
  const listRes = await list()
  if (listRes.error) return
  providers.value = Array.isArray(listRes.data) ? listRes.data : []
  if (viewingProvider.value) {
    viewingProvider.value = providers.value.find(p => p.id === viewingProvider.value!.id) || viewingProvider.value
  }
}

const handleTest = async (id: string) => {
  testingProviderId.value = id
  testLoading.value = true
  patchProviderTestState(id, { status: 'testing' })
  if (!testModalVisible.value) testResult.value = null
  const res = await test(id)
  testLoading.value = false
  const result: TestResult = res.error
    ? { success: false, message: res.error, latency_ms: 0 }
    : (res.data || { success: false, message: t('models.testFail'), latency_ms: 0 })
  testResult.value = result
  const tested: Partial<AIProvider> = {
    status: result.success ? 'active' : 'error',
    last_test_at: new Date().toISOString(),
    last_error: result.success ? '' : result.message,
  }
  patchProviderTestState(id, tested)
  await refreshProvidersQuiet()
  const latest = providers.value.find(p => p.id === id)
  const expected = result.success ? 'ok' : 'fail'
  if (!latest || connectionKind(latest) !== expected) {
    patchProviderTestState(id, tested)
  }
  if (result.success) {
    testModalVisible.value = false
    toast.add({
      title: result.latency_ms ? t('models.testOkMs', { ms: result.latency_ms }) : t('models.testOk'),
      color: 'success',
    })
    return
  }
  testModalVisible.value = true
}

const reTest = async () => {
  if (testingProviderId.value) await handleTest(testingProviderId.value)
}

const handleSubmit = async () => {
  if (!validate()) return
  form.priority = clampPriority(form.priority)
  submitting.value = true
  try {
    const scope = isAdmin.value && form.is_public ? 'public' as const : 'private' as const
    if (dialogMode.value === 'edit') {
      const input: UpdateProviderInput = {
        name: form.name,
        provider: form.provider,
        base_url: form.base_url,
        api_key: payloadApiKeyForUpdate(form.api_key, savedApiKeyMask.value),
        capabilities: ['web_fetch'],
        default_model: '',
        embedding_model: '',
        rerank_model: '',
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
        capabilities: ['web_fetch'],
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
    dialogVisible.value = false
    await fetchAll()
  } catch {
    toast.add({ title: dialogMode.value === 'edit' ? t('common.saveFail') : t('models.addFail'), color: 'error' })
  } finally {
    submitting.value = false
  }
}

const fetchAll = async () => {
  loading.value = true
  try {
    const [listRes, presetRes] = await Promise.all([list(), listPresets()])
    if (listRes.error) {
      toast.add({ title: listRes.error, color: 'error' })
      return
    }
    providers.value = Array.isArray(listRes.data) ? listRes.data : []
    if (!presetRes.error) presetList.value = presetRes.data || []
  } catch {
    toast.add({ title: t('models.listFail'), color: 'error' })
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchAll()
})
</script>

<style scoped>
.fetch-section {
  margin-top: 28px;
}

.fetch-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.fetch-section-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 650;
  color: var(--cf-ink, inherit);
  line-height: 1.3;
}

.fetch-section-count {
  margin-left: 8px;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--cf-ink-soft);
}

.fetch-section-desc {
  margin: 4px 0 0;
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
  line-height: 1.45;
}

.provider-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}

.provider-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid var(--cf-line);
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
  min-width: 0;
  cursor: pointer;
}

.provider-card.is-enabled {
  border-color: color-mix(in oklab, var(--cf-accent) 28%, var(--cf-line));
}

.provider-card.is-error {
  border-color: color-mix(in oklab, var(--cf-danger) 35%, var(--cf-line));
}

.provider-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.provider-card-url {
  font-size: 0.72rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.provider-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--cf-line);
}

.provider-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.provider-icon {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  flex-shrink: 0;
}

.provider-cell-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.provider-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.provider-name {
  font-weight: 600;
  color: var(--cf-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.provider-type {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.8rem;
  white-space: nowrap;
}

.status-badge .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.status-badge.ok { color: #16a34a; }
.status-badge.ok .dot { background: #16a34a; }
.status-badge.fail { color: #dc2626; }
.status-badge.fail .dot { background: #dc2626; }
.status-badge.testing { color: #ca8a04; }
.status-badge.testing .dot { background: #ca8a04; }
.status-badge.untested { color: var(--cf-ink-soft); }
.status-badge.untested .dot { background: var(--cf-ink-soft); opacity: 0.55; }

.action-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}

.list-row { cursor: pointer; }

.url-cell {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  overflow: hidden;
}

.detail-row {
  display: grid;
  grid-template-columns: 110px 1fr;
  gap: 12px;
  padding: 11px 14px;
  border-bottom: 1px solid var(--cf-line);
}

.detail-row:last-child { border-bottom: 0; }

.detail-row dt {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--cf-ink-soft);
}

.detail-row dd {
  margin: 0;
  font-size: 0.9rem;
  color: var(--cf-ink);
}

.detail-row--block { grid-template-columns: 1fr; }

.detail-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.82rem;
}

.detail-error {
  color: var(--cf-danger);
  font-size: 0.85rem;
}

.provider-type-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  width: 100%;
}

.provider-type-option {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border: 1.5px solid var(--cf-line);
  border-radius: 8px;
  cursor: pointer;
  background: var(--cf-surface, #fff);
}

.provider-type-option.active {
  border-color: var(--cf-accent);
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
}

.option-icon { font-size: 16px; }
.option-label { font-size: 12px; color: var(--cf-ink); }

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field {
  display: grid;
  grid-template-columns: 6.25rem minmax(0, 1fr);
  column-gap: 6px;
  row-gap: 3px;
  align-items: start;
}

.field > :not(.field__label) { grid-column: 2; min-width: 0; }

.field__label {
  grid-column: 1;
  grid-row: 1;
  padding-top: 7px;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--cf-ink);
  text-align: right;
}

.field.field--priority {
  grid-template-columns: 6.25rem 4.75rem minmax(0, 1fr);
  align-items: center;
}

.field.field--priority > .field__hint {
  grid-column: 3;
  margin: 0;
}

.priority-input { width: 4.75rem; }

.field__req { color: var(--cf-danger); font-weight: 600; }
.field__req--pad { visibility: hidden; }
.field__error { margin: 0; font-size: 0.75rem; color: var(--cf-danger); }
.field__hint { margin: 0; font-size: 12px; color: var(--cf-ink-soft); }

.scope-toggle {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding-top: 4px;
}

.endpoint-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.endpoint-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
}

.endpoint-cap {
  min-width: 4.5em;
  color: var(--cf-ink-soft);
  font-size: 12px;
}

.endpoint-list code { font-size: 12px; word-break: break-all; }

.modal-actions__right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.test-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 16px 0;
}

.test-loading, .test-result-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.result-icon.success { color: #16a34a; }
.result-icon.error { color: #dc2626; }
.result-message { margin: 0; font-size: 14px; color: var(--cf-ink); }
.result-latency { margin: 0; font-size: 13px; color: var(--cf-ink-soft); }

@media (max-width: 640px) {
  .field,
  .field.field--priority {
    grid-template-columns: 1fr;
  }

  .field > :not(.field__label),
  .field__label,
  .field.field--priority > .field__hint {
    grid-column: 1;
    text-align: left;
    padding-top: 0;
  }
}
</style>
