<template>
  <div class="cf-page models-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('models.title') }}</h1>
        <p class="cf-page-sub">{{ t('models.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfViewModeToggle v-model="viewMode" storage-key="cf-models-view" :aria-label="t('models.viewMode')" />
        <CfButton v-if="hasPermission(PERM.providerEdit)" tone="primary" icon="i-lucide-plus" @click="handleCreate">
          {{ t('models.add') }}
        </CfButton>
      </div>
    </div>

    <!-- 区域一：默认配置。只决定「没另选时用谁」，不是供应商清单 -->
    <section class="models-section" aria-labelledby="models-defaults-title">
      <div class="models-section-head">
        <div>
          <h2 id="models-defaults-title" class="models-section-title">{{ t('models.defaultsSection') }}</h2>
          <p class="models-section-desc">{{ t('models.defaultsSectionDesc') }}</p>
        </div>
      </div>
      <div class="default-pickers">
        <div class="default-groups">
          <div v-for="group in defaultGroups" :key="group.key" class="default-group">
            <div class="default-group-title">{{ group.title }}</div>
            <div class="default-group-body">
              <div v-for="slot in group.slots" :key="slot.purpose" class="default-picker">
                <div class="default-picker-head">
                  <span class="default-picker-label">{{ slot.label }}</span>
                  <UBadge size="sm" variant="subtle" color="warning">
                    {{ isAdmin ? t('models.stripSiteDefault') : t('models.stripMyDefault') }}
                  </UBadge>
                </div>
                <div class="default-picker-select-wrap" :title="slot.hoverTitle || undefined">
                  <CfSelect
                    class="default-picker-select"
                    :model-value="slot.selectedValue"
                    :items="slot.items || []"
                    :placeholder="(slot.items || []).length ? t('models.pickDefaultModel') : slot.emptyHint"
                    :disabled="!(slot.items || []).length || settingDefaultId.endsWith(':' + slot.purpose)"
                    :empty-text="slot.emptyHint"
                    :search-empty="t('models.searchDefaultEmpty')"
                    @update:model-value="(value: string | string[]) => onPickDefault(slot.purpose, String(value || ''))"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        <p class="default-picker-hint">{{ t('models.defaultPickerHint') }}</p>
      </div>
    </section>

    <div v-if="!providers.length && !loading" class="no-active-strip">
      {{ t('models.noActive') }}
      <CfButton v-if="hasPermission(PERM.providerEdit)" tone="primary" icon="i-lucide-plus" @click="handleCreate">{{ t('models.add') }}</CfButton>
    </div>

    <!-- 区域二：已保存的模型供应商 -->
    <section class="models-section" aria-labelledby="models-providers-title">
      <div class="models-section-head">
        <div>
          <h2 id="models-providers-title" class="models-section-title">
            {{ t('models.modelsSection') }}
            <span class="models-section-count">{{ t('models.count', { n: modelProviders.length }) }}</span>
          </h2>
          <p class="models-section-desc">{{ t('models.modelsSectionDesc') }}</p>
        </div>
        <span class="list-hint">{{ t('models.hint') }}</span>
      </div>

    <div v-if="loading" class="cf-panel">
      <CfLoadingState />
    </div>

    <div v-else-if="modelProviders.length === 0" class="cf-panel">
      <CfEmptyState icon="i-lucide-boxes" :message="t('models.empty')" />
    </div>

    <!-- Card view (default): compact 3–4+ columns -->
    <div v-else-if="viewMode === 'card'" class="provider-grid">
      <div
        v-for="p in modelProviders"
        :key="p.id"
        class="provider-card"
        :class="{
          'is-enabled': p.is_enabled,
          'is-default': p.is_default,
          'is-error': p.status === 'error',
        }"
        :title="t('models.hint')"
        @dblclick="handleView(p)"
      >
        <div class="provider-card-top">
          <div class="provider-cell">
            <span
              class="provider-icon"
              :style="{ background: getProviderMeta(p.provider)?.color + '18', color: getProviderMeta(p.provider)?.color }"
            >
              {{ getProviderMeta(p.provider)?.icon }}
            </span>
            <div class="provider-cell-text">
              <div class="provider-name-row">
                <span class="provider-name" :title="p.name">{{ p.name }}</span>
                <UBadge v-if="p.scope === 'public'" size="sm" variant="subtle" color="info">{{ t('models.scopePublic') }}</UBadge>
                <UBadge v-else size="sm" variant="subtle">{{ t('models.scopePrivate') }}</UBadge>
                <UBadge v-if="p.is_default" size="sm" variant="subtle" color="warning">{{ t('models.default') }}</UBadge>
                <UBadge v-if="p.is_preferred_chat" size="sm" variant="subtle" color="success">{{ t('models.myDefault') }}</UBadge>
              </div>
              <span v-if="showVendorSubtitle(p)" class="provider-type">{{ getProviderMeta(p.provider)?.label || p.provider }}</span>
            </div>
          </div>
        </div>

        <div class="provider-card-meta">
          <div class="cap-row">
            <UBadge v-if="hasCap(p, 'chat')" size="sm" variant="subtle">{{ t('models.capChat') }}</UBadge>
            <UBadge v-if="hasCap(p, 'embedding')" size="sm" variant="subtle">{{ t('models.capEmbed') }}</UBadge>
            <UBadge v-if="hasCap(p, 'rerank')" size="sm" variant="subtle" color="info">{{ t('models.capRerank') }}</UBadge>
            <UBadge v-if="hasCap(p, 'vision')" size="sm" variant="subtle" color="info">{{ t('models.capVision') }}</UBadge>
            <UBadge v-if="hasCap(p, 'asr')" size="sm" variant="subtle">{{ t('models.capAsr') }}</UBadge>
          </div>
          <code class="model-code" :title="chatModelsTitle(p)">{{ chatModelsLabel(p) }}</code>
          <span
            :class="['status-badge', connectionKind(p)]"
            :title="connectionTitle(p)"
          >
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
              v-if="hasCap(p, 'chat')"
              tone="icon"
              :icon="chatDefaultIcon"
              :class="{ 'default-affordance--on': isChatDefault(p) }"
              :tip="defaultChatTip(p)"
              :loading="settingDefaultId === p.id + ':chat'"
              @click="handleSetDefault(p.id, 'chat')"
            />
            <CfButton
              v-if="hasCap(p, 'embedding')"
              tone="icon"
              icon="i-lucide-database"
              :class="{ 'default-affordance--on': isEmbedDefault(p) }"
              :tip="defaultEmbedTip(p)"
              :loading="settingDefaultId === p.id + ':embedding'"
              @click="handleSetDefault(p.id, 'embedding')"
            />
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

    <!-- List view -->
    <div v-else class="cf-panel">
      <div class="cf-table-wrap">
        <table class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('models.provider') }}</th>
              <th>{{ t('common.model') }}</th>
              <th>{{ t('models.connection') }}</th>
              <th>Base URL</th>
              <th>{{ t('models.enable') }}</th>
              <th class="cf-col-actions actions-col">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in modelProviders"
              :key="p.id"
              class="list-row"
              :class="{
                'row-default': p.is_default,
                'row-error': p.status === 'error',
              }"
              :title="t('models.hint')"
              @dblclick="handleView(p)"
            >
              <td>
                <div class="provider-cell">
                  <span
                    class="provider-icon"
                    :style="{ background: getProviderMeta(p.provider)?.color + '18', color: getProviderMeta(p.provider)?.color }"
                  >
                    {{ getProviderMeta(p.provider)?.icon }}
                  </span>
                  <div class="provider-cell-text">
                    <div class="provider-name-row">
                      <span class="provider-name">{{ p.name }}</span>
                      <UBadge v-if="p.scope === 'public'" size="sm" variant="subtle" color="info">{{ t('models.scopePublic') }}</UBadge>
                      <UBadge v-else size="sm" variant="subtle">{{ t('models.scopePrivate') }}</UBadge>
                      <UBadge v-if="p.is_default" size="sm" variant="subtle" color="warning">{{ t('models.default') }}</UBadge>
                      <UBadge v-if="p.is_preferred_chat" size="sm" variant="subtle" color="success">{{ t('models.myDefault') }}</UBadge>
                    </div>
                    <span v-if="showVendorSubtitle(p)" class="provider-type">{{ getProviderMeta(p.provider)?.label || p.provider }}</span>
                  </div>
                </div>
              </td>
              <td>
                <code class="model-code" :title="chatModelsTitle(p)">{{ chatModelsLabel(p) }}</code>
              </td>
              <td>
                <span
                  :class="['status-badge', connectionKind(p)]"
                  :title="connectionTitle(p)"
                >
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
                    v-if="hasCap(p, 'chat')"
                    tone="icon"
                    :icon="chatDefaultIcon"
                    :class="{ 'default-affordance--on': isChatDefault(p) }"
                    :tip="defaultChatTip(p)"
                    :loading="settingDefaultId === p.id + ':chat'"
                    @click="handleSetDefault(p.id, 'chat')"
                  />
                  <CfButton
                    v-if="hasCap(p, 'embedding')"
                    tone="icon"
                    icon="i-lucide-database"
                    :class="{ 'default-affordance--on': isEmbedDefault(p) }"
                    :tip="defaultEmbedTip(p)"
                    :loading="settingDefaultId === p.id + ':embedding'"
                    @click="handleSetDefault(p.id, 'embedding')"
                  />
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
    </section>

    <!-- View details only -->
    <CfModal
      v-model:open="dialogVisible"
      :title="t('models.viewTitle')"
      :description="t('models.viewDesc')"
      :ui="{ content: 'sm:max-w-3xl' }"
    >
      <template #body>
        <!-- View: read-only detail sheet -->
        <div v-if="viewingProvider" class="detail-sheet">
          <div class="detail-hero">
            <span
              class="detail-hero-icon"
              :style="{
                background: getProviderMeta(viewingProvider.provider)?.color + '18',
                color: getProviderMeta(viewingProvider.provider)?.color,
              }"
            >
              {{ getProviderMeta(viewingProvider.provider)?.icon }}
            </span>
            <div class="detail-hero-text">
              <div class="detail-hero-name">{{ viewingProvider.name }}</div>
              <div class="detail-hero-sub">
                {{ getProviderMeta(viewingProvider.provider)?.label || viewingProvider.provider }}
                <span class="active-strip-sep">·</span>
                <span
                  :class="['status-badge', connectionKind(viewingProvider)]"
                  :title="connectionTitle(viewingProvider)"
                >
                  <span class="dot" />{{ connectionLabel(viewingProvider) }}
                </span>
              </div>
              <div class="detail-hero-badges">
                <UBadge v-if="viewingProvider.scope === 'public'" size="sm" variant="subtle" color="info">{{ t('models.scopePublic') }}</UBadge>
                <UBadge v-else size="sm" variant="subtle">{{ t('models.scopePrivate') }}</UBadge>
                <UBadge v-if="viewingProvider.is_default" size="sm" variant="subtle" color="warning">{{ t('models.default') }}</UBadge>
                <UBadge v-if="viewingProvider.is_preferred_chat" size="sm" variant="subtle" color="success">{{ t('models.myDefault') }}</UBadge>
                <UBadge
                  size="sm"
                  variant="subtle"
                  :color="viewingProvider.is_enabled ? 'success' : 'neutral'"
                >
                  {{ viewingProvider.is_enabled ? t('models.enabledOn') : t('models.enabledOff') }}
                </UBadge>
              </div>
            </div>
          </div>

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
              <dt>{{ t('models.scope') }}</dt>
              <dd>{{ viewingProvider.scope === 'public' ? t('models.scopePublic') : t('models.scopePrivate') }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.chatModels') }}</dt>
              <dd><code class="model-code">{{ chatModelsTitle(viewingProvider) }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.defaultModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.default_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.embeddingModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.embedding_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.rerankModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.rerank_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.visionModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.vision_model || viewingProvider.default_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.asrModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.asr_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.capabilities') }}</dt>
              <dd>{{ formatCapLabels(viewingProvider.capabilities) }}</dd>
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
            <div v-if="viewingProvider.extra_headers" class="detail-row detail-row--block">
              <dt>Extra Headers</dt>
              <dd>
                <pre class="detail-pre">{{ formatExtraHeaders(viewingProvider.extra_headers) }}</pre>
              </dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.lastTest') }}</dt>
              <dd>{{ d(viewingProvider.last_test_at) }}</dd>
            </div>
            <div v-if="viewingProvider.status === 'error' && viewingProvider.last_error" class="detail-row detail-row--block">
              <dt>{{ t('models.lastError') }}</dt>
              <dd class="detail-error">{{ viewingProvider.last_error }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('common.createdAt') }}</dt>
              <dd>{{ d(viewingProvider.created_at) }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('common.updatedAt') }}</dt>
              <dd>{{ d(viewingProvider.updated_at) }}</dd>
            </div>
          </dl>
        </div>

      </template>

      <template #footer>
        <div class="modal-actions modal-actions--view">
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
        </div>
      </template>
    </CfModal>

    <!-- 失败才弹出：成功只更新卡片 -->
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
  </div>
</template>

<script setup lang="ts">
import {
  useProviders,
  providerLabel,
  getProviderMetaMap,
  isFetchToolOnly,
  type AIProvider,
  type ProviderMeta,
  type UpdateProviderInput,
  type TestResult,
} from '@/composables/useProviders'
import type { ViewMode } from '@/components/CfViewModeToggle.vue'

definePageMeta({ layout: 'default' })

const toast = useToast()
const { t, d } = useLocale()
const { user } = useAuth()
const { hasPermission, PERM } = usePermission()
const { list, listPresets, update, remove, setDefault, test } = useProviders()

const loading = ref(false)
const providers = ref<AIProvider[]>([])
const isAdmin = computed(() => user.value?.role === 'admin')
/** 管理员全站对话默认用地球；普通用户「我的默认」仍用对话气泡 */
const chatDefaultIcon = computed(() =>
  isAdmin.value ? 'i-lucide-globe' : 'i-lucide-messages-square',
)

function hasCap(p: AIProvider, cap: string) {
  const caps = p.capabilities?.length ? p.capabilities : ['chat']
  return caps.includes(cap)
}

function capLabel(cap: string) {
  const map: Record<string, string> = {
    chat: t('models.capChat'),
    vision: t('models.capVision'),
    embedding: t('models.capEmbed'),
    rerank: t('models.capRerank'),
    asr: t('models.capAsr'),
    web_fetch: t('models.capWebFetch'),
  }
  return map[cap] || cap
}

function formatCapLabels(caps?: string[]) {
  const list = caps?.length ? caps : ['chat']
  return list.map(capLabel).join(' · ')
}

function canWrite(p: AIProvider) {
  return p.can_write === true
}

/** 卡片大字已经是厂商官方名时，不再重复第二行小字。 */
function showVendorSubtitle(p: AIProvider) {
  const vendor = (getProviderMeta(p.provider)?.label || p.provider || '').trim()
  return !!vendor && vendor !== (p.name || '').trim()
}

const modelProviders = computed(() => providers.value.filter(p => !isFetchToolOnly(p)))

function isChatDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default : !!p.is_preferred_chat
}

function isEmbedDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default_embedding : !!p.is_preferred_embedding
}

function isRerankDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default_rerank : !!p.is_preferred_rerank
}

function isVisionDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default_vision : !!p.is_preferred_vision
}

function isAsrDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default_asr : !!p.is_preferred_asr
}

function defaultChatTip(p: AIProvider) {
  if (isChatDefault(p)) return t('models.defaultChatOn')
  return isAdmin.value ? t('models.setDefaultChat') : t('models.setMyDefaultChat')
}

function defaultEmbedTip(p: AIProvider) {
  if (isEmbedDefault(p)) return t('models.defaultEmbedOn')
  return isAdmin.value ? t('models.setDefaultEmbed') : t('models.setMyDefaultEmbed')
}

type DefaultPurpose = 'chat' | 'embedding' | 'rerank' | 'vision' | 'asr'

/** 该能力实际会用到的模型名；没有单独字段时回退对话模型。 */
function purposeModel(p: AIProvider, purpose: DefaultPurpose) {
  if (purpose === 'embedding') return (p.embedding_model || p.default_model || '').trim() || '—'
  if (purpose === 'rerank') return (p.rerank_model || p.default_model || '').trim() || '—'
  if (purpose === 'vision') return (p.vision_model || p.default_model || '').trim() || '—'
  if (purpose === 'asr') return (p.asr_model || p.default_model || '').trim() || '—'
  return (p.default_model || '').trim() || '—'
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

function providerChatModels(p: AIProvider) {
  if (p.models?.length) {
    return uniqueModelIds(p.models.filter(row => row.enabled && row.capabilities.includes('chat')).map(row => row.model_id))
  }
  const stored = uniqueModelIds(p.chat_models || [])
  if (stored.length) return uniqueModelIds([p.default_model, ...stored])
  return uniqueModelIds([p.default_model])
}

function chatModelsTitle(p: AIProvider) {
  const ids = providerChatModels(p)
  return ids.length ? ids.join('、') : '—'
}

function chatModelsLabel(p: AIProvider) {
  const ids = providerChatModels(p)
  if (!ids.length) return '—'
  if (ids.length === 1) return ids[0]
  return t('models.chatModelsMore', { name: p.default_model || ids[0], n: ids.length })
}

function purposeModels(p: AIProvider, purpose: DefaultPurpose) {
  if (purpose === 'chat') return providerChatModels(p)
  const model = purposeModel(p, purpose)
  return model && model !== '—' ? [model] : []
}

function defaultProvidersOf(purpose: DefaultPurpose) {
  return modelProviders.value.filter(p => hasCap(p, purpose) && p.is_enabled)
}

function selectedDefaultProvider(purpose: DefaultPurpose) {
  const list = defaultProvidersOf(purpose)
  if (purpose === 'chat') return list.find(p => isChatDefault(p))
  if (purpose === 'embedding') return list.find(p => isEmbedDefault(p))
  if (purpose === 'rerank') return list.find(p => isRerankDefault(p))
  if (purpose === 'vision') return list.find(p => isVisionDefault(p))
  return list.find(p => isAsrDefault(p))
}

function selectedDefaultModel(purpose: DefaultPurpose, provider?: AIProvider) {
  if (!provider) return ''
  if (purpose === 'chat' && !isAdmin.value) {
    const preferred = (provider.preferred_chat_model || '').trim()
    if (preferred && purposeModels(provider, 'chat').includes(preferred)) return preferred
  }
  const fallback = purposeModel(provider, purpose)
  return fallback === '—' ? '' : fallback
}

function defaultOptionValue(providerId: string, model: string) {
  return `${providerId}:::${model}`
}

function parseDefaultOptionValue(value: string) {
  const idx = value.indexOf(':::')
  if (idx < 0) return { providerId: '', model: '' }
  return { providerId: value.slice(0, idx), model: value.slice(idx + 3) }
}

function defaultSlot(purpose: DefaultPurpose, label: string, emptyHint: string) {
  const providersOf = defaultProvidersOf(purpose)
  const selected = selectedDefaultProvider(purpose)
  const selectedId = selected?.id || ''
  const selectedModel = selectedDefaultModel(purpose, selected)
  const items = providersOf.map((p) => {
    const name = p.name || providerLabel(p.provider) || p.id
    return [
      { type: 'label' as const, label: name, value: `label:${p.id}` },
      ...purposeModels(p, purpose).map(model => ({
        label: `${name} / ${model}`,
        shortLabel: model,
        value: defaultOptionValue(p.id, model),
      })),
    ]
  }).filter(group => group.length > 1)
  return {
    purpose,
    label,
    emptyHint,
    items,
    selectedId,
    selectedModel,
    selectedValue: selectedId && selectedModel ? defaultOptionValue(selectedId, selectedModel) : '',
    hoverTitle: selected ? `${selected.name} / ${selectedModel}`.trim() : '',
  }
}

const defaultGroups = computed(() => [
  {
    key: 'chat',
    title: t('models.capGroupChat'),
    slots: [
      defaultSlot('chat', t('models.activeChat'), t('models.needEnableChat')),
      defaultSlot('vision', t('models.activeVision'), t('models.needEnableVision')),
    ],
  },
  {
    key: 'retrieve',
    title: t('models.capGroupRetrieve'),
    slots: [
      defaultSlot('embedding', t('models.activeEmbed'), t('models.needEnableEmbed')),
      defaultSlot('rerank', t('models.activeRerank'), t('models.needEnableRerank')),
    ],
  },
  {
    key: 'speech',
    title: t('models.capGroupSpeech'),
    slots: [
      defaultSlot('asr', t('models.activeAsr'), t('models.needEnableAsr')),
    ],
  },
])

async function onPickDefault(purpose: DefaultPurpose, value: string) {
  const current = defaultGroups.value.flatMap(g => g.slots).find(s => s.purpose === purpose)
  const picked = parseDefaultOptionValue(value)
  if (!picked.providerId || !picked.model) return
  if (picked.providerId === current?.selectedId && picked.model === current?.selectedModel) return
  await handleSetDefault(picked.providerId, purpose, picked.model)
}

const dialogVisible = ref(false)
const viewingProvider = ref<AIProvider | null>(null)
const viewMode = ref<ViewMode>('card')

const deleteVisible = ref(false)
const deletingLoading = ref(false)
const deleting = ref<AIProvider | null>(null)

const settingDefaultId = ref('')
const testModalVisible = ref(false)
const testLoading = ref(false)
const testResult = ref<TestResult | null>(null)
const testingProviderId = ref('')

function getProviderMeta(key: string): ProviderMeta | undefined {
  return getProviderMetaMap()[key]
}

type ConnKind = 'ok' | 'fail' | 'testing' | 'untested'

/** 连接检测展示：未测过写「未测试」；测过写「测试通过 / 测试失败」 */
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

function formatExtraHeaders(headers: Record<string, any> | null) {
  if (!headers) return '—'
  try {
    return JSON.stringify(headers, null, 2)
  } catch {
    return String(headers)
  }
}

const handleCreate = () => {
  void navigateTo('/models/new')
}

const handleView = (p: AIProvider) => {
  viewingProvider.value = p
  dialogVisible.value = true
}

const handleEdit = (p: AIProvider) => {
  if (!canWrite(p)) {
    handleView(p)
    return
  }
  void navigateTo(`/models/${p.id}`)
}

const enterEditFromView = () => {
  if (!viewingProvider.value || !canWrite(viewingProvider.value)) return
  const id = viewingProvider.value.id
  dialogVisible.value = false
  void navigateTo(`/models/${id}`)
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
  const input: UpdateProviderInput = { is_enabled: newEnabled }
  const res = await update(p.id, input)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: newEnabled ? t('models.enabledToast') : t('models.disabledToast'), color: 'success' })
  await fetchAll()
}

const handleSetDefault = async (id: string, purpose: DefaultPurpose = 'chat', model?: string) => {
  const row = providers.value.find(p => p.id === id)
  const already =
    !!row &&
    ((purpose === 'chat' && isChatDefault(row)) ||
      (purpose === 'embedding' && isEmbedDefault(row)) ||
      (purpose === 'rerank' && isRerankDefault(row)) ||
      (purpose === 'vision' && isVisionDefault(row)) ||
      (purpose === 'asr' && isAsrDefault(row)))
  const currentModel = row ? selectedDefaultModel(purpose, row) : ''
  if (already && (!model || model === currentModel)) {
    toast.add({ title: t('models.alreadyDefaultGeneric'), color: 'neutral' })
    return
  }
  settingDefaultId.value = id + ':' + purpose
  try {
    const personal = !isAdmin.value
    const res = await setDefault(id, purpose, { personal, model })
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    toast.add({ title: t(personal ? 'models.myDefaultGenericToast' : 'models.defaultGenericToast'), color: 'success' })
    await fetchAll()
  } finally {
    settingDefaultId.value = ''
  }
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
  providers.value = listRes.data || []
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
  if (testingProviderId.value) {
    await handleTest(testingProviderId.value)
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
    providers.value = listRes.data || []
    if (presetRes.error) {
      toast.add({ title: presetRes.error, color: 'warning' })
    }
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
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.list-count {
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
  letter-spacing: 0.01em;
}

.list-hint {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  opacity: 0.85;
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
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}

.provider-card:hover {
  border-color: color-mix(in oklab, var(--cf-accent) 35%, var(--cf-line));
  transform: translateY(-1px);
}

.provider-card:focus-visible {
  outline: 2px solid var(--cf-accent);
  outline-offset: 2px;
}

.list-row {
  cursor: pointer;
}

.detail-sheet {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.detail-hero {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--cf-line);
  background: color-mix(in oklab, var(--cf-accent) 6%, var(--cf-nav-surface, var(--cf-bg-elevated)));
}

.detail-hero-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  flex-shrink: 0;
}

.detail-hero-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-hero-name {
  font-family: var(--font-display);
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--cf-ink);
  line-height: 1.2;
}

.detail-hero-sub {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 0.85rem;
  color: var(--cf-ink-soft);
}

.detail-hero-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}

.detail-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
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
  align-items: start;
}

.detail-row:last-child {
  border-bottom: 0;
}

.detail-row dt {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--cf-ink-soft);
  padding-top: 2px;
}

.detail-row dd {
  margin: 0;
  font-size: 0.9rem;
  color: var(--cf-ink);
  min-width: 0;
  word-break: break-word;
}

.detail-row--block {
  grid-template-columns: 1fr;
  gap: 6px;
}

.detail-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.82rem;
}

.detail-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: color-mix(in oklab, var(--cf-ink) 4%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.78rem;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--cf-ink);
}

.detail-error {
  color: var(--cf-danger);
  font-size: 0.85rem;
  line-height: 1.45;
}

.provider-card.is-enabled {
  border-color: color-mix(in oklab, var(--cf-accent) 28%, var(--cf-line));
}

.provider-card.is-default {
  box-shadow: inset 3px 0 0 var(--cf-accent);
}

.provider-card.is-error {
  border-color: color-mix(in oklab, var(--cf-danger) 35%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-danger) 4%, var(--cf-nav-surface, var(--cf-bg-elevated)));
}

.provider-card-top {
  min-width: 0;
}

.provider-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.provider-card-meta .model-code {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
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

.cap-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.models-section {
  margin-bottom: 22px;
}

.models-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.models-section-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 650;
  color: var(--cf-ink, inherit);
  line-height: 1.3;
}

.models-section-count {
  margin-left: 8px;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--cf-ink-soft);
}

.models-section-desc {
  margin: 4px 0 0;
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
  line-height: 1.45;
}

.default-pickers {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 0;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid var(--cf-line);
  background: var(--cf-bg-muted, var(--cf-bg));
}

.default-groups {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  align-items: stretch;
}

.default-group {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid color-mix(in oklab, var(--cf-ink) 16%, transparent);
  border-radius: 10px;
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
  box-shadow: 0 1px 2px color-mix(in oklab, var(--cf-ink) 6%, transparent);
}

.default-group-title {
  padding: 8px 12px;
  border-bottom: 1px solid color-mix(in oklab, var(--cf-accent) 22%, var(--cf-line));
  background: var(--cf-accent-soft, color-mix(in oklab, var(--cf-accent) 14%, var(--cf-nav-surface, var(--cf-bg-elevated))));
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--cf-ink, inherit);
  white-space: nowrap;
}

.default-group-body {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  column-gap: 8px;
  row-gap: 6px;
  align-items: center;
  align-content: start;
  flex: 1;
  padding: 8px 10px 10px;
}

.default-picker {
  display: contents;
}

.default-picker-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.default-picker-label {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--cf-accent-ink, var(--cf-accent));
  white-space: nowrap;
}

.default-picker-select-wrap {
  display: block;
  width: 100%;
  min-width: 0;
}

.default-picker-select {
  width: 100%;
  min-width: 0;
}

.default-picker :deep(.default-picker-select),
.default-picker :deep(.cf-select) {
  width: 100%;
}

.default-picker-hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
}

:deep(.default-affordance--on) {
  color: #ca8a04;
  background: color-mix(in oklab, #ca8a04 14%, transparent);
}

@media (max-width: 1100px) {
  .default-groups {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .default-groups {
    grid-template-columns: 1fr;
  }
  .default-picker-select {
    min-width: 0;
  }
}

.no-active-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  margin-bottom: 14px;
  border-radius: 8px;
  border: 1px dashed var(--cf-line);
  color: var(--cf-ink-soft);
  font-size: 0.875rem;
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

.model-code {
  font-size: 0.8rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: var(--cf-ink);
  background: transparent;
}

.url-cell {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}

.actions-col {
  width: 168px;
}

.row-default td:first-child {
  box-shadow: inset 3px 0 0 var(--cf-accent);
}

.row-error td {
  background: color-mix(in oklab, var(--cf-danger) 4%, transparent);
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

.modal-actions__right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.modal-actions__left {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: auto;
}

.delete-text {
  margin: 0;
  color: var(--cf-ink-soft);
  line-height: 1.5;
}

.test-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 16px 0;
}

.test-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--cf-ink-soft);
}

.test-result-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.result-icon.success { color: #16a34a; }
.result-icon.error { color: #dc2626; }

.result-message {
  margin: 0;
  font-size: 14px;
  color: var(--cf-ink);
}

.result-latency {
  margin: 0;
  font-size: 13px;
  color: var(--cf-ink-soft);
}

@media (max-width: 640px) {
  .provider-grid {
    grid-template-columns: 1fr;
  }

  .url-cell {
    max-width: 120px;
  }
}

@media (min-width: 1100px) {
  .provider-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (min-width: 1400px) {
  .provider-grid {
    grid-template-columns: repeat(5, 1fr);
  }
}
</style>
