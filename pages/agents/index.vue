<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('agents.title') }}</h1>
        <p class="cf-page-sub">{{ t('agents.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfViewModeToggle v-model="viewMode" storage-key="cf-agents-view" />
        <CfButton
          v-if="hasPermission(PERM.agentCreate)"
          tone="secondary"
          icon="i-lucide-upload"
          @click="openImport"
        >
          {{ t('agents.import') }}
        </CfButton>
        <CfButton v-if="hasPermission(PERM.agentCreate)" tone="primary" icon="i-lucide-plus" @click="goCreate">
          {{ t('agents.new') }}
        </CfButton>
      </div>
    </div>

    <AgentsSectionTabs />

    <div v-if="!loading && agents.length > 0" class="list-toolbar">
      <div class="list-toolbar__filters">
        <UInput
          v-model="searchQuery"
          class="search-input"
          icon="i-lucide-search"
          :placeholder="t('agents.searchPh')"
        />
        <USelect
          v-model="statusFilter"
          class="status-filter"
          :items="statusFilterOptions"
          value-key="value"
        />
      </div>
      <div class="list-toolbar__meta">
        <span class="list-hint">{{ t('agents.cardHint') }}</span>
        <span class="list-count">{{ agentsCountLabel }}</span>
      </div>
    </div>

    <div v-if="loading" class="cf-panel">
      <CfLoadingState />
    </div>

    <div v-else-if="agents.length === 0" class="cf-panel">
      <CfEmptyState :icon="CF_ICONS.agent" :message="t('agents.empty')">
        <template #action>
          <CfButton v-if="hasPermission(PERM.agentCreate)" tone="secondary" icon="i-lucide-upload" @click="openImport">
            {{ t('agents.import') }}
          </CfButton>
          <CfButton v-if="hasPermission(PERM.agentCreate)" tone="primary" icon="i-lucide-plus" @click="goCreate">
            {{ t('agents.new') }}
          </CfButton>
        </template>
      </CfEmptyState>
    </div>

    <div v-else-if="filteredAgents.length === 0" class="cf-panel">
      <CfEmptyState :icon="CF_ICONS.agent" :message="t('agents.filterEmpty')" />
    </div>

    <!-- Card view -->
    <div v-else-if="viewMode === 'card'" class="agent-grid">
      <CfResourceCard
        v-for="agent in filteredAgents"
        :key="agent.id"
        :icon="CF_ICONS.agent"
        :title="agent.name"
        :description="agent.description || t('common.noDesc')"
        :meta="d(agent.created_at)"
        @click="goEdit(agent)"
      >
        <template #badges>
          <UBadge
            size="sm"
            variant="subtle"
            :color="agent.status === 'active' ? 'success' : 'neutral'"
          >
            {{ agent.status === 'active' ? t('common.enabled') : t('common.disabled') }}
          </UBadge>
        </template>
        <template #sub>
          <UBadge size="sm" variant="subtle" color="primary">{{ agent.model }}</UBadge>
        </template>
        <template #actions>
          <CfButton
            tone="icon-accent"
            icon="i-lucide-pencil"
            :tip="t('common.edit')"
            @click="goEdit(agent)"
          />
          <CfButton
            tone="icon"
            icon="i-lucide-download"
            :tip="t('common.download')"
            :loading="downloadingId === agent.id"
            @click="downloadAgent(agent)"
          />
          <CfButton
            v-if="hasPermission(PERM.agentCreate)"
            tone="icon"
            icon="i-lucide-copy"
            :tip="t('agents.clone')"
            :loading="cloningId === agent.id"
            @click="handleClone(agent)"
          />
          <CfButton
            tone="icon"
            icon="i-lucide-message-square"
            :tip="t('agents.chat')"
            @click="handleChat(agent)"
          />
          <CfButton
            tone="icon-danger"
            icon="i-lucide-trash-2"
            :tip="t('common.delete')"
            @click="askDelete(agent)"
          />
        </template>
      </CfResourceCard>
    </div>

    <!-- List view -->
    <div v-else class="cf-panel">
      <div class="cf-table-wrap">
        <table class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('common.name') }}</th>
              <th>{{ t('common.description') }}</th>
              <th>{{ t('common.model') }}</th>
              <th>{{ t('common.createdAt') }}</th>
              <th class="cf-col-actions">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="agent in filteredAgents"
              :key="agent.id"
              class="list-row"
              @dblclick="goEdit(agent)"
            >
              <td>
                <div class="agent-name">
                  <span class="name">{{ agent.name }}</span>
                  <UBadge
                    size="sm"
                    variant="subtle"
                    :color="agent.status === 'active' ? 'success' : 'neutral'"
                  >
                    {{ agent.status === 'active' ? t('common.enabled') : t('common.disabled') }}
                  </UBadge>
                </div>
              </td>
              <td class="cf-muted">{{ agent.description || '—' }}</td>
              <td>
                <UBadge size="sm" variant="subtle" color="primary">{{ agent.model }}</UBadge>
              </td>
              <td class="cf-muted">{{ d(agent.created_at) }}</td>
              <td @dblclick.stop>
                <div class="action-btns">
                  <CfButton
                    tone="icon-accent"
                    icon="i-lucide-pencil"
                    :tip="t('common.edit')"
                    @click="goEdit(agent)"
                  />
                  <CfButton
                    tone="icon"
                    icon="i-lucide-download"
                    :tip="t('common.download')"
                    :loading="downloadingId === agent.id"
                    @click="downloadAgent(agent)"
                  />
                  <CfButton
                    v-if="hasPermission(PERM.agentCreate)"
                    tone="icon"
                    icon="i-lucide-copy"
                    :tip="t('agents.clone')"
                    :loading="cloningId === agent.id"
                    @click="handleClone(agent)"
                  />
                  <CfButton
                    tone="icon"
                    icon="i-lucide-message-square"
                    :tip="t('agents.chat')"
                    @click="handleChat(agent)"
                  />
                  <CfButton
                    tone="icon-danger"
                    icon="i-lucide-trash-2"
                    :tip="t('common.delete')"
                    @click="askDelete(agent)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <CfConfirmModal
      v-model:open="deleteVisible"
      :message="t('agents.deleteText', { name: deleting?.name ?? '' })"
      :loading="deletingLoading"
      @confirm="confirmDelete"
    />

    <CfModal v-model:open="importVisible" :title="t('agents.importTitle')" :description="t('agents.importDesc')">
      <template #body>
        <div class="modal-body">
          <input
            class="file-input"
            type="file"
            accept=".zip,.cfagent.zip"
            @change="onFileChange"
          >
          <p v-if="pickedName" class="cf-muted">{{ pickedName }}</p>
          <p v-if="importError" class="import-error">{{ importError }}</p>
          <div class="modal-actions">
            <CfButton tone="secondary" @click="importVisible = false">{{ t('common.cancel') }}</CfButton>
            <CfButton tone="primary" :loading="importing" @click="doImport">{{ t('agents.import') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>
  </div>
</template>

<script setup lang="ts">
import type { Agent } from '@/composables/useAgents'
import type { ViewMode } from '@/components/CfViewModeToggle.vue'
import { CF_ICONS } from '~/constants/icons'

definePageMeta({
  layout: 'default',
})

const router = useRouter()
const toast = useToast()
const { t, d } = useLocale()
const { hasPermission, PERM } = usePermission()
const { list, remove, download, importFile, duplicate } = useAgents()

const loading = ref(false)
const agents = ref<Agent[]>([])
const viewMode = ref<ViewMode>('card')
const searchQuery = ref('')
const statusFilter = ref<'all' | 'active' | 'disabled'>('all')
const deleteVisible = ref(false)
const deletingLoading = ref(false)
const deleting = ref<Agent | null>(null)
const downloadingId = ref('')
const cloningId = ref('')
const importVisible = ref(false)
const importing = ref(false)
const importError = ref('')
const picked = ref<File | null>(null)
const pickedName = computed(() => picked.value?.name || '')

const statusFilterOptions = computed(() => [
  { label: t('agents.filterAll'), value: 'all' },
  { label: t('agents.filterActive'), value: 'active' },
  { label: t('agents.filterInactive'), value: 'disabled' },
])

const filteredAgents = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return agents.value.filter((agent) => {
    if (statusFilter.value === 'active' && agent.status !== 'active') return false
    if (statusFilter.value === 'disabled' && agent.status === 'active') return false
    if (!q) return true
    const name = (agent.name || '').toLowerCase()
    const desc = (agent.description || '').toLowerCase()
    const model = (agent.model || '').toLowerCase()
    return name.includes(q) || desc.includes(q) || model.includes(q)
  })
})

const agentsCountLabel = computed(() => {
  const total = agents.value.length
  const shown = filteredAgents.value.length
  if (shown === total) return t('agents.count', { n: total })
  return t('agents.countFiltered', { shown, total })
})

function goCreate() {
  navigateTo('/agents/new')
}

function goEdit(agent: Agent) {
  navigateTo(`/agents/${encodeURIComponent(agent.id)}`)
}

function handleChat(agent: Agent) {
  router.push(`/playground?agent=${agent.id}`)
}

async function handleClone(agent: Agent) {
  if (cloningId.value) return
  cloningId.value = agent.id
  try {
    const res = await duplicate(agent.id)
    if (res.error || !res.data) {
      toast.add({ title: res.error || t('agents.cloneFail'), color: 'error' })
      return
    }
    toast.add({ title: t('agents.cloneOk', { name: res.data.name }), color: 'success' })
    await fetchAgents()
  } finally {
    cloningId.value = ''
  }
}

async function downloadAgent(agent: Agent) {
  if (downloadingId.value) return
  downloadingId.value = agent.id
  const res = await download(agent)
  downloadingId.value = ''
  if (res.error) {
    toast.add({ title: res.error || t('common.downloadFail'), color: 'error' })
    return
  }
  toast.add({ title: t('common.downloadOk'), color: 'success' })
}

function openImport() {
  picked.value = null
  importError.value = ''
  importVisible.value = true
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  picked.value = input.files?.[0] || null
  importError.value = ''
}

async function doImport() {
  if (!picked.value) {
    importError.value = t('agents.needFile')
    return
  }
  importing.value = true
  importError.value = ''
  const res = await importFile(picked.value)
  importing.value = false
  if (res.error || !res.data?.agent) {
    importError.value = res.error || t('agents.importFail')
    return
  }
  importVisible.value = false
  const warnings = res.data.warnings || []
  if (warnings.length) {
    sessionStorage.setItem('cf-agent-import-warnings', JSON.stringify(warnings))
    toast.add({ title: t('agents.importWarn'), color: 'warning' })
  } else {
    toast.add({ title: t('agents.importOk'), color: 'success' })
  }
  await navigateTo(`/agents/${encodeURIComponent(res.data.agent.id)}`)
}

function askDelete(agent: Agent) {
  deleting.value = agent
  deleteVisible.value = true
}

async function confirmDelete() {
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
    await fetchAgents()
  } finally {
    deletingLoading.value = false
  }
}

async function fetchAgents() {
  loading.value = true
  try {
    const res = await list()
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    agents.value = res.data || []
  } catch {
    toast.add({ title: t('agents.listFail'), color: 'error' })
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchAgents()
})
</script>

<style scoped>
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
:deep(.cf-empty__action) {
  display: flex;
  gap: 8px;
  justify-content: center;
}
.modal-body { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
.file-input { font: inherit; }
.import-error { margin: 0; color: var(--ui-error, #dc2626); font-size: 13px; }

.list-toolbar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  min-width: 0;
}

.list-toolbar__filters {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.list-toolbar__meta {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.list-count {
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  color: var(--cf-ink-soft);
  white-space: nowrap;
}

.search-input {
  width: 200px;
  max-width: 36vw;
  flex-shrink: 1;
}

.status-filter {
  width: 112px;
  flex-shrink: 0;
}

.list-hint {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  white-space: nowrap;
}

.agent-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 14px;
}

.list-row {
  cursor: pointer;
}

.agent-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.agent-name .name {
  font-weight: 600;
  color: var(--cf-ink);
}

.action-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}

.modal-actions__right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.delete-text {
  margin: 0;
  color: var(--cf-ink-soft);
  line-height: 1.5;
}
</style>
