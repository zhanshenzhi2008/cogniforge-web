<template>
  <CfModal
    v-model:open="open"
    :title="t('tools.fetchConfigTitle')"
    :description="t('tools.fetchConfigDesc')"
    :ui="{ content: 'sm:max-w-lg' }"
  >
    <template #body>
      <form id="fetch-engine-form" class="form-grid cf-form-inline" @submit.prevent="handleSubmit">
        <section class="engine-block">
          <div class="engine-head">
            <h4>Firecrawl</h4>
            <div class="status-row">
              <USwitch v-model="firecrawl.enabled" :disabled="!canEdit" />
              <span>{{ firecrawl.enabled ? t('common.enabled') : t('common.disabled') }}</span>
            </div>
          </div>
          <div class="field">
            <label class="field__label">API Key</label>
            <UInput
              v-model="firecrawl.api_key"
              class="w-full"
              type="password"
              :disabled="!canEdit"
              :placeholder="firecrawl.id ? t('models.keyKeep') : t('models.keyPh')"
              autocomplete="off"
              @focus="onKeyFocus('firecrawl')"
              @blur="onKeyBlur('firecrawl')"
            />
          </div>
          <div class="field">
            <label class="field__label">Base URL</label>
            <UInput
              v-model="firecrawl.base_url"
              class="w-full"
              :disabled="!canEdit"
              :placeholder="t('models.baseDefault', { url: 'https://api.firecrawl.dev' })"
            />
            <p class="field-hint">{{ firecrawlEndpoint }}</p>
          </div>
          <CfButton
            v-if="firecrawl.id"
            tone="secondary"
            icon="i-lucide-plug-zap"
            :loading="testing === 'firecrawl'"
            :disabled="!canEdit"
            @click="handleTest('firecrawl')"
          >
            {{ t('models.test') }}
          </CfButton>
        </section>

        <section class="engine-block">
          <div class="engine-head">
            <h4>Jina Reader</h4>
            <div class="status-row">
              <USwitch v-model="jina.enabled" :disabled="!canEdit" />
              <span>{{ jina.enabled ? t('common.enabled') : t('common.disabled') }}</span>
            </div>
          </div>
          <div class="field">
            <label class="field__label">API Key</label>
            <UInput
              v-model="jina.api_key"
              class="w-full"
              type="password"
              :disabled="!canEdit"
              :placeholder="jina.id ? t('models.keyKeep') : t('models.keyPh')"
              autocomplete="off"
              @focus="onKeyFocus('jina')"
              @blur="onKeyBlur('jina')"
            />
          </div>
          <div class="field">
            <label class="field__label">Base URL</label>
            <UInput
              v-model="jina.base_url"
              class="w-full"
              :disabled="!canEdit"
              :placeholder="t('models.baseDefault', { url: 'https://r.jina.ai' })"
            />
            <p class="field-hint">{{ jinaEndpoint }}</p>
          </div>
          <CfButton
            v-if="jina.id"
            tone="secondary"
            icon="i-lucide-plug-zap"
            :loading="testing === 'jina'"
            :disabled="!canEdit"
            @click="handleTest('jina')"
          >
            {{ t('models.test') }}
          </CfButton>
        </section>
      </form>
    </template>
    <template #footer>
      <div class="modal-actions">
        <div class="modal-actions__right">
          <CfButton tone="secondary" icon="i-lucide-x" @click="open = false">
            {{ t('common.cancel') }}
          </CfButton>
          <CfButton
            v-if="canEdit"
            form="fetch-engine-form"
            type="submit"
            tone="primary"
            icon="i-lucide-check"
            :loading="submitting"
          >
            {{ t('common.save') }}
          </CfButton>
        </div>
      </div>
    </template>
  </CfModal>
</template>

<script setup lang="ts">
import {
  useProviders,
  isFetchToolOnly,
  type AIProvider,
  type CreateProviderInput,
  type UpdateProviderInput,
} from '@/composables/useProviders'
import { readerFetchURL } from '@/utils/openaiUrl'
import {
  clearMaskOnFocus,
  payloadApiKeyForUpdate,
  restoreMaskOnBlur,
  savedApiKeyMask as maskSavedApiKey,
} from '@/utils/apiKeyMask'

type EngineId = 'firecrawl' | 'jina'

type EngineForm = {
  id: string
  api_key: string
  savedMask: string
  base_url: string
  enabled: boolean
  can_write: boolean
}

const open = defineModel<boolean>('open', { default: false })
const toast = useToast()
const { t } = useLocale()
const { hasPermission, PERM } = usePermission()
const { list, create, update, test } = useProviders()

const canEdit = computed(() => hasPermission(PERM.providerEdit))
const submitting = ref(false)
const testing = ref<EngineId | ''>('')

const emptyEngine = (base: string): EngineForm => ({
  id: '',
  api_key: '',
  savedMask: '',
  base_url: base,
  enabled: true,
  can_write: true,
})

const firecrawl = reactive<EngineForm>(emptyEngine('https://api.firecrawl.dev'))
const jina = reactive<EngineForm>(emptyEngine('https://r.jina.ai'))

const firecrawlEndpoint = computed(() => {
  const root = (firecrawl.base_url || '').replace(/\/+$/, '') || 'https://api.firecrawl.dev'
  return `POST ${root}/v1/scrape`
})
const jinaEndpoint = computed(() => `GET ${readerFetchURL(jina.base_url)}`)

function engineOf(id: EngineId) {
  return id === 'firecrawl' ? firecrawl : jina
}

function fillEngine(target: EngineForm, row: AIProvider | undefined, fallbackBase: string) {
  if (!row) {
    Object.assign(target, emptyEngine(fallbackBase))
    return
  }
  target.id = row.id
  target.savedMask = maskSavedApiKey(row.api_key)
  target.api_key = target.savedMask
  target.base_url = row.base_url || fallbackBase
  target.enabled = row.is_enabled
  target.can_write = row.can_write !== false
}

function pickFetchRow(rows: AIProvider[], vendor: string) {
  return rows.find(p => p.provider === vendor && isFetchToolOnly(p))
}

async function loadEngines() {
  const res = await list()
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  const rows = Array.isArray(res.data) ? res.data : []
  fillEngine(firecrawl, pickFetchRow(rows, 'firecrawl'), 'https://api.firecrawl.dev')
  fillEngine(jina, pickFetchRow(rows, 'jina'), 'https://r.jina.ai')
}

function onKeyFocus(id: EngineId) {
  const form = engineOf(id)
  form.api_key = clearMaskOnFocus(form.api_key, form.savedMask)
}

function onKeyBlur(id: EngineId) {
  const form = engineOf(id)
  form.api_key = restoreMaskOnBlur(form.api_key, form.savedMask)
}

async function saveEngine(vendor: EngineId, form: EngineForm, name: string, fallbackBase: string) {
  const key = form.api_key.trim()
  const base = form.base_url.trim() || fallbackBase
  if (!form.id) {
    if (!key) return
    const input: CreateProviderInput = {
      provider: vendor,
      name,
      api_key: key,
      base_url: base,
      capabilities: ['web_fetch'],
      is_enabled: form.enabled,
    }
    const res = await create(input)
    if (res.error) throw new Error(res.error)
    return
  }
  if (!form.can_write) return
  const input: UpdateProviderInput = {
    name,
    provider: vendor,
    base_url: base,
    api_key: payloadApiKeyForUpdate(form.api_key, form.savedMask),
    capabilities: ['web_fetch'],
    is_enabled: form.enabled,
  }
  const res = await update(form.id, input)
  if (res.error) throw new Error(res.error)
}

const handleSubmit = async () => {
  if (!canEdit.value) return
  submitting.value = true
  try {
    await saveEngine('firecrawl', firecrawl, 'Firecrawl', 'https://api.firecrawl.dev')
    await saveEngine('jina', jina, 'Jina Reader', 'https://r.jina.ai')
    toast.add({ title: t('common.saveOk'), color: 'success' })
    open.value = false
  } catch (err: any) {
    toast.add({ title: err?.message || t('common.saveFail'), color: 'error' })
  } finally {
    submitting.value = false
  }
}

const handleTest = async (id: EngineId) => {
  const form = engineOf(id)
  if (!form.id) return
  testing.value = id
  const res = await test(form.id)
  testing.value = ''
  if (res.error || !res.data?.success) {
    toast.add({ title: res.error || res.data?.message || t('models.testFail'), color: 'error' })
    return
  }
  toast.add({
    title: res.data.latency_ms ? t('models.testOkMs', { ms: res.data.latency_ms }) : t('models.testOk'),
    color: 'success',
  })
}

watch(open, (v) => {
  if (v) loadEngines()
})
</script>

<style scoped>
.form-grid {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.engine-block {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.75rem 0.85rem;
  border: 1px solid color-mix(in oklab, var(--cf-line) 85%, transparent);
  border-radius: 0.6rem;
}

.engine-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.engine-head h4 {
  margin: 0;
  font-size: 0.92rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.field__label {
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
}

.field-hint,
.status-row {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.status-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  width: 100%;
}

.modal-actions__right {
  display: flex;
  gap: 0.5rem;
}
</style>
