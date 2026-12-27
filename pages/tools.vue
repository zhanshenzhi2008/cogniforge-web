<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('tools.title') }}</h1>
        <p class="cf-page-sub">{{ t('tools.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfViewModeToggle v-model="viewMode" storage-key="cf-tools-view" />
        <CfButton v-if="hasPermission(PERM.toolEdit)" tone="primary" icon="i-lucide-plus" @click="handleCreate">
          {{ t('tools.new') }}
        </CfButton>
      </div>
    </div>

    <div class="list-toolbar">
      <div class="filter-row">
        <button
          v-for="tab in filterTabs"
          :key="tab.id"
          type="button"
          class="filter-chip"
          :class="{ 'filter-chip--on': filter === tab.id }"
          @click="filter = tab.id"
        >
          {{ tab.label }}
          <span class="filter-n">{{ tab.count }}</span>
        </button>
      </div>
      <UInput
        v-model="query"
        class="search-input"
        icon="i-lucide-search"
        :placeholder="t('tools.searchPh')"
      />
    </div>

    <div v-if="loading" class="cf-panel">
      <CfLoadingState />
    </div>

    <div v-else-if="filteredServers.length === 0" class="cf-panel">
      <CfEmptyState
        icon="i-lucide-plug"
        :message="servers.length === 0 ? t('tools.empty') : t('tools.filterEmpty')"
      />
    </div>

    <div v-else-if="viewMode === 'card'" class="mcp-grid">
      <CfResourceCard
        v-for="srv in filteredServers"
        :key="srv.id"
        :icon="srv.type === 'built-in' ? 'i-lucide-cpu' : 'i-lucide-globe'"
        :title="srv.name"
        :description="srvDesc(srv) || t('tools.noDesc')"
        :class="{ 'mcp-card--off': !srv.enabled }"
        @click="openDetail(srv)"
      >
        <template #badges>
          <UBadge
            size="sm"
            variant="subtle"
            :color="srv.type === 'built-in' ? 'primary' : 'neutral'"
          >
            {{ srv.type === 'built-in' ? t('tools.typeBuiltin') : t('tools.typeHttp') }}
          </UBadge>
          <span class="tool-pill" @click.stop="openDetail(srv)">
            {{ t('tools.toolsEnabled', { n: srv.tool_count ?? 0 }) }}
          </span>
        </template>
        <template #actions>
          <USwitch
            v-if="srv.type !== 'built-in'"
            :model-value="srv.enabled"
            :disabled="togglingId === srv.id"
            @update:model-value="(v: boolean) => toggleEnabled(srv, v)"
          />
          <UBadge v-else size="sm" variant="subtle" color="success">
            {{ t('common.enabled') }}
          </UBadge>
          <CfButton
            tone="icon-accent"
            icon="i-lucide-eye"
            :tip="t('tools.viewDetail')"
            @click="openDetail(srv)"
          />
          <CfButton
            v-if="srv.type !== 'built-in'"
            tone="icon-accent"
            icon="i-lucide-pencil"
            :tip="t('common.edit')"
            @click="handleEdit(srv)"
          />
          <CfButton
            v-if="srv.type !== 'built-in'"
            tone="icon-danger"
            icon="i-lucide-trash-2"
            :tip="t('common.delete')"
            @click="askDelete(srv)"
          />
        </template>
        <template #meta>
          <span class="cf-muted mono url-snip" :title="srv.url || ''">
            {{ srv.type === 'built-in' ? t('tools.builtinShort') : (srv.url || '—') }}
          </span>
        </template>
      </CfResourceCard>
    </div>

    <div v-else class="cf-panel">
      <div class="cf-table-wrap">
        <table class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('common.name') }}</th>
              <th>{{ t('tools.typeCol') }}</th>
              <th>{{ t('tools.tools') }}</th>
              <th>{{ t('common.status') }}</th>
              <th>{{ t('tools.endpoint') }}</th>
              <th class="cf-col-actions">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="srv in filteredServers"
              :key="srv.id"
              class="list-row"
              :class="{ 'list-row--off': !srv.enabled }"
              @dblclick="openDetail(srv)"
            >
              <td>
                <span class="mcp-list-name">{{ srv.name }}</span>
              </td>
              <td>
                <UBadge
                  size="sm"
                  variant="subtle"
                  :color="srv.type === 'built-in' ? 'primary' : 'neutral'"
                >
                  {{ srv.type === 'built-in' ? t('tools.typeBuiltin') : t('tools.typeHttp') }}
                </UBadge>
              </td>
              <td class="cf-muted">{{ srv.tool_count ?? 0 }}</td>
              <td @dblclick.stop>
                <USwitch
                  v-if="srv.type !== 'built-in'"
                  :model-value="srv.enabled"
                  :disabled="togglingId === srv.id"
                  @update:model-value="(v: boolean) => toggleEnabled(srv, v)"
                />
                <UBadge v-else size="sm" variant="subtle" color="success">
                  {{ t('common.enabled') }}
                </UBadge>
              </td>
              <td class="cf-muted mono url-snip" :title="srv.url || ''">
                {{ srv.type === 'built-in' ? t('tools.builtinShort') : (srv.url || '—') }}
              </td>
              <td @dblclick.stop>
                <div class="action-btns">
                  <CfButton
                    tone="icon-accent"
                    icon="i-lucide-eye"
                    :tip="t('tools.viewDetail')"
                    @click="openDetail(srv)"
                  />
                  <CfButton
                    v-if="srv.type !== 'built-in'"
                    tone="icon-accent"
                    icon="i-lucide-pencil"
                    :tip="t('common.edit')"
                    @click="handleEdit(srv)"
                  />
                  <CfButton
                    v-if="srv.type !== 'built-in'"
                    tone="icon-danger"
                    icon="i-lucide-trash-2"
                    :tip="t('common.delete')"
                    @click="askDelete(srv)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Detail: tools + config -->
    <USlideover
      v-model:open="detailOpen"
      :title="detail?.name || t('tools.detailTitle')"
      :ui="{ content: 'max-w-md w-full sm:max-w-lg' }"
    >
      <template #body>
        <div v-if="detail" class="detail">
          <div class="detail-meta">
            <UBadge size="sm" variant="subtle" :color="detail.type === 'built-in' ? 'primary' : 'neutral'">
              {{ detail.type === 'built-in' ? t('tools.typeBuiltin') : t('tools.typeHttp') }}
            </UBadge>
            <UBadge size="sm" variant="subtle" :color="detail.enabled ? 'success' : 'neutral'">
              {{ detail.enabled ? t('common.enabled') : t('common.disabled') }}
            </UBadge>
          </div>
          <p class="detail-desc">{{ srvDesc(detail) || t('tools.noDesc') }}</p>

          <div v-if="detail.type === 'http'" class="detail-block">
            <h4>{{ t('tools.config') }}</h4>
            <dl class="kv">
              <dt>URL</dt>
              <dd class="mono">{{ detail.url || '—' }}</dd>
              <dt>{{ t('tools.authHeader') }}</dt>
              <dd class="mono">{{ detail.auth_header ? t('tools.authSet') : t('tools.authEmpty') }}</dd>
            </dl>
            <p class="hint">{{ t('tools.httpLimitHint') }}</p>
          </div>
          <div v-else class="detail-block">
            <p class="hint">{{ t('tools.builtinHint') }}</p>
          </div>

          <div class="detail-block">
            <div class="detail-block-head">
              <h4>{{ t('tools.tools') }}</h4>
              <div class="detail-tools-actions">
                <span class="cf-muted">{{ t('tools.toolsCount', { n: detailTools.length }) }}</span>
                <CfButton
                  v-if="detail.type === 'http'"
                  tone="secondary"
                  icon="i-lucide-refresh-cw"
                  :loading="toolsRefreshing"
                  :tip="t('tools.refreshTools')"
                  @click="refreshDetailTools"
                >
                  {{ t('tools.refreshTools') }}
                </CfButton>
              </div>
            </div>
            <div v-if="toolsLoading" class="cf-muted">{{ t('common.loading') }}</div>
            <div v-else-if="!detailTools.length" class="cf-muted">{{ t('tools.toolsEmpty') }}</div>
            <ul v-else class="tool-list">
              <li v-for="tool in detailTools" :key="tool.name" class="tool-card">
                <div class="tool-name mono">{{ tool.name }}</div>
                <p class="tool-desc">{{ tool.description || '—' }}</p>
                <div v-if="toolParams(tool).length" class="tool-params">
                  <span v-for="p in toolParams(tool)" :key="p" class="param-chip">{{ p }}</span>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </template>
    </USlideover>

    <!-- Create / Edit Modal -->
    <CfModal
      v-model:open="dialogVisible"
      :title="dialogMode === 'create' ? t('tools.createTitle') : t('tools.editTitle')"
      :description="dialogMode === 'create' ? t('tools.createDesc') : t('tools.editDesc')"
      :ui="{ content: 'sm:max-w-lg' }"
    >
      <template #body>
        <form id="tools-form" class="form-grid cf-form-inline" @submit.prevent="handleSubmit">
          <p class="form-hint">{{ t('tools.feishuHint') }}</p>

          <div class="field">
            <label class="field__label">{{ t('common.name') }} *</label>
            <UInput v-model="form.name" class="w-full" :placeholder="t('tools.namePh')" />
            <p v-if="errors.name" class="field__error">{{ errors.name }}</p>
          </div>

          <div class="field">
            <label class="field__label">{{ t('tools.description') }}</label>
            <UInput v-model="form.description" class="w-full" :placeholder="t('tools.descPh')" />
          </div>

          <div class="field">
            <label class="field__label">{{ t('tools.url') }} *</label>
            <UInput
              v-model="form.url"
              class="w-full"
              :placeholder="t('tools.urlPh')"
            />
            <p v-if="errors.url" class="field__error">{{ errors.url }}</p>
          </div>

          <div class="field">
            <label class="field__label">{{ t('tools.authHeader') }}</label>
            <UInput
              v-model="form.auth_header"
              class="w-full"
              :placeholder="t('tools.authHeaderPh')"
            />
            <p class="field-hint">{{ t('tools.authHint') }}</p>
          </div>

          <div class="field field--row">
            <label class="field__label">{{ t('common.status') }}</label>
            <div class="status-row">
              <USwitch v-model="form.enabled" />
              <span>{{ form.enabled ? t('common.enabled') : t('common.disabled') }}</span>
            </div>
          </div>
        </form>
      </template>

      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="secondary" icon="i-lucide-x" @click="dialogVisible = false">
              {{ t('common.cancel') }}
            </CfButton>
            <CfButton
              form="tools-form"
              type="submit"
              tone="primary"
              :icon="dialogMode === 'edit' ? 'i-lucide-check' : 'i-lucide-plus'"
              :loading="submitting"
            >
              {{ dialogMode === 'edit' ? t('common.save') : t('common.create') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="deleteVisible"
      :message="t('tools.deleteText', { name: deleting?.name ?? '' })"
      :loading="deletingLoading"
      @confirm="confirmDelete"
    />

    <CfFetchToolsPanel :view-mode="viewMode" />
  </div>
</template>

<script setup lang="ts">
import type { McpServer, McpTool } from '@/composables/useMcpServers'
import type { ViewMode } from '@/components/CfViewModeToggle.vue'

definePageMeta({ layout: 'default' })

const toast = useToast()
const { t } = useLocale()
const { hasPermission, PERM } = usePermission()
const { list, listTools, refreshTools, create, update, remove } = useMcpServers()

type FilterId = 'all' | 'built-in' | 'http'

const loading = ref(false)
const submitting = ref(false)
const servers = ref<McpServer[]>([])
const filter = ref<FilterId>('all')
const query = ref('')
const viewMode = ref<ViewMode>('card')
const togglingId = ref('')
const dialogVisible = ref(false)
const dialogMode = ref<'create' | 'edit'>('create')
const editingId = ref('')
const deleteVisible = ref(false)
const deletingLoading = ref(false)
const deleting = ref<McpServer | null>(null)

const detailOpen = ref(false)
const detail = ref<McpServer | null>(null)
const detailTools = ref<McpTool[]>([])
const toolsLoading = ref(false)
const toolsRefreshing = ref(false)

const form = reactive({
  name: '',
  description: '',
  url: '',
  auth_header: '',
  enabled: true,
})
const errors = reactive({ name: '', url: '' })

const builtinCount = computed(() => servers.value.filter(s => s.type === 'built-in').length)
const httpCount = computed(() => servers.value.filter(s => s.type === 'http').length)

const filterTabs = computed(() => [
  { id: 'all' as FilterId, label: t('tools.filterAll'), count: servers.value.length },
  { id: 'built-in' as FilterId, label: t('tools.filterBuiltin'), count: builtinCount.value },
  { id: 'http' as FilterId, label: t('tools.filterHttp'), count: httpCount.value },
])

const filteredServers = computed(() => {
  const q = query.value.trim().toLowerCase()
  return servers.value.filter((s) => {
    if (filter.value !== 'all' && s.type !== filter.value) return false
    if (!q) return true
    const hay = `${s.name} ${srvDesc(s)} ${s.url || ''}`.toLowerCase()
    return hay.includes(q)
  })
})

const srvDesc = (srv: McpServer) => {
  const d0 = srv.metadata?.description
  return typeof d0 === 'string' ? d0 : ''
}

const toolParams = (tool: McpTool): string[] => {
  const props = tool.input_schema?.properties
  if (!props || typeof props !== 'object') return []
  return Object.keys(props)
}

const validate = () => {
  errors.name = form.name.trim() ? '' : t('common.nameRequired')
  errors.url = form.url.trim() ? '' : t('tools.urlRequired')
  return !errors.name && !errors.url
}

const fetchServers = async () => {
  loading.value = true
  try {
    const res = await list()
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    servers.value = res.data || []
  } catch {
    toast.add({ title: t('tools.listFail'), color: 'error' })
  } finally {
    loading.value = false
  }
}

const openDetail = async (srv: McpServer) => {
  detail.value = srv
  detailOpen.value = true
  detailTools.value = []
  toolsLoading.value = true
  const res = await listTools(srv.id)
  toolsLoading.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  detailTools.value = res.data || []
  // 同步卡片上的工具数
  const idx = servers.value.findIndex(s => s.id === srv.id)
  if (idx >= 0) {
    servers.value[idx] = { ...servers.value[idx]!, tool_count: detailTools.value.length }
  }
}

const refreshDetailTools = async () => {
  if (!detail.value || detail.value.type !== 'http') return
  toolsRefreshing.value = true
  try {
    const res = await refreshTools(detail.value.id)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    detailTools.value = res.data || []
    const idx = servers.value.findIndex(s => s.id === detail.value!.id)
    if (idx >= 0) {
      servers.value[idx] = { ...servers.value[idx]!, tool_count: detailTools.value.length }
    }
    toast.add({ title: t('tools.refreshOk', { n: detailTools.value.length }), color: 'success' })
  } finally {
    toolsRefreshing.value = false
  }
}

const toggleEnabled = async (srv: McpServer, enabled: boolean) => {
  if (srv.type === 'built-in') return
  togglingId.value = srv.id
  const prev = srv.enabled
  srv.enabled = enabled
  try {
    const res = await update(srv.id, { enabled })
    if (res.error) {
      srv.enabled = prev
      toast.add({ title: res.error, color: 'error' })
      return
    }
  } finally {
    togglingId.value = ''
  }
}

const resetForm = () => {
  form.name = ''
  form.description = ''
  form.url = ''
  form.auth_header = ''
  form.enabled = true
  errors.name = ''
  errors.url = ''
}

const handleCreate = () => {
  dialogMode.value = 'create'
  editingId.value = ''
  resetForm()
  dialogVisible.value = true
}

const handleEdit = (srv: McpServer) => {
  dialogMode.value = 'edit'
  editingId.value = srv.id
  form.name = srv.name
  form.description = srvDesc(srv)
  form.url = srv.url || ''
  form.auth_header = srv.auth_header || ''
  form.enabled = srv.enabled
  errors.name = ''
  errors.url = ''
  dialogVisible.value = true
}

const askDelete = (srv: McpServer) => {
  deleting.value = srv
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
    await fetchServers()
  } finally {
    deletingLoading.value = false
  }
}

const handleSubmit = async () => {
  if (!validate()) return
  submitting.value = true
  try {
    const metadata: Record<string, any> = {}
    if (form.description.trim()) metadata.description = form.description.trim()
    const payload: Partial<McpServer> = {
      name: form.name.trim(),
      type: 'http',
      url: form.url.trim(),
      auth_header: form.auth_header.trim() || undefined,
      enabled: form.enabled,
      metadata,
    }
    if (dialogMode.value === 'edit') {
      const res = await update(editingId.value, payload)
      if (res.error) {
        toast.add({ title: res.error, color: 'error' })
        return
      }
      toast.add({ title: t('common.saveOk'), color: 'success' })
    } else {
      const res = await create(payload)
      if (res.error) {
        toast.add({ title: res.error, color: 'error' })
        return
      }
      toast.add({ title: t('common.createOk'), color: 'success' })
    }
    dialogVisible.value = false
    await fetchServers()
  } catch {
    toast.add({ title: dialogMode.value === 'edit' ? t('common.saveFail') : t('common.createFail'), color: 'error' })
  } finally {
    submitting.value = false
  }
}

onMounted(() => { fetchServers() })
</script>

<style scoped>
.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.list-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.85rem;
}

.list-row {
  cursor: pointer;
}

.list-row--off {
  opacity: 0.72;
}

.mcp-list-name {
  font-weight: 600;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  border: 1px solid var(--cf-line);
  background: transparent;
  color: var(--cf-ink-soft);
  font-size: 0.8125rem;
  cursor: pointer;
}

.filter-chip--on {
  color: var(--cf-ink);
  border-color: color-mix(in oklab, var(--cf-accent) 45%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-accent) 12%, transparent);
  font-weight: 600;
}

.filter-n {
  font-size: 0.7rem;
  opacity: 0.75;
}

.search-input {
  width: min(100%, 16rem);
}

.mcp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 0.85rem;
}

.mcp-card--off {
  opacity: 0.72;
}

.tool-pill {
  font-size: 0.7rem;
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  color: var(--cf-ink-soft);
  background: color-mix(in oklab, var(--cf-ink) 6%, transparent);
}

.url-snip {
  font-size: 0.7rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.action-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-hint {
  margin: 0;
  padding: 0.65rem 0.75rem;
  font-size: 0.8125rem;
  line-height: 1.45;
  color: var(--cf-ink-soft);
  background: color-mix(in oklab, var(--cf-accent) 8%, transparent);
  border-radius: 0.5rem;
  border: 1px solid color-mix(in oklab, var(--cf-accent) 22%, var(--cf-line));
}

.field {
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr);
  column-gap: 12px;
  row-gap: 6px;
  align-items: start;
}

.field > :not(.field__label) {
  grid-column: 2;
  min-width: 0;
}

.field--row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.field--row > :not(.field__label) {
  grid-column: auto;
}

.field__label {
  grid-column: 1;
  grid-row: 1;
  padding-top: 7px;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.3;
  color: var(--cf-ink);
}

.field--row .field__label {
  padding-top: 0;
}

.field__error {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-danger);
}

.field-hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.status-row {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--cf-ink-soft);
  font-size: 0.875rem;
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

.detail {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.detail-meta {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.detail-desc {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--cf-ink);
}

.detail-block h4 {
  margin: 0 0 0.5rem;
  font-size: 0.8125rem;
  font-weight: 650;
}

.detail-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.detail-block-head h4 {
  margin: 0;
}

.detail-tools-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.hint {
  margin: 0.5rem 0 0;
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  line-height: 1.45;
}

.kv {
  display: grid;
  grid-template-columns: 5.5rem 1fr;
  gap: 0.35rem 0.75rem;
  margin: 0;
  font-size: 0.8125rem;
}

.kv dt {
  color: var(--cf-ink-soft);
}

.kv dd {
  margin: 0;
  word-break: break-all;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.78rem;
}

.tool-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.tool-card {
  padding: 0.65rem 0.75rem;
  border-radius: 0.55rem;
  border: 1px solid color-mix(in oklab, var(--cf-line) 85%, transparent);
  background: color-mix(in oklab, var(--cf-nav-surface, var(--ui-bg)) 50%, transparent);
}

.tool-name {
  font-weight: 650;
  color: var(--cf-ink);
  margin-bottom: 0.25rem;
}

.tool-desc {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: var(--cf-ink-soft);
}

.tool-params {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.45rem;
}

.param-chip {
  font-size: 0.6875rem;
  padding: 0.1rem 0.4rem;
  border-radius: 0.3rem;
  background: color-mix(in oklab, var(--cf-ink) 6%, transparent);
  color: var(--cf-ink-soft);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
</style>
