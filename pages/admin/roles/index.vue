<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('roles.title') }}</h1>
        <p class="cf-page-sub">{{ t('roles.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfViewModeToggle v-model="viewMode" storage-key="cf-roles-view" />
        <CfButton tone="primary" icon="i-lucide-shield-plus" @click="goCreate">
          {{ t('roles.new') }}
        </CfButton>
      </div>
    </div>

    <div class="list-toolbar">
      <span class="list-count">{{ t('roles.count', { n: roles.length }) }}</span>
      <span class="list-hint">{{ t('common.hintDblclickEdit') }}</span>
    </div>

    <CfLoadingState v-if="loading" />
    <CfEmptyState v-else-if="pagedRoles.length === 0" icon="i-lucide-shield" :message="t('roles.empty')" />

    <div v-else-if="viewMode === 'card'" class="role-grid">
      <CfResourceCard
        v-for="row in pagedRoles"
        :key="row.id"
        icon="i-lucide-shield"
        :title="row.name"
        :description="row.description || t('common.noDesc')"
        :meta="roleCardMeta(row)"
        @click="handleEdit(row)"
      >
        <template #sub>
          <code class="role-code">{{ row.code }}</code>
        </template>
        <template #badges>
          <UBadge
            v-if="row.is_system"
            size="sm"
            variant="subtle"
            color="error"
          >
            {{ t('roles.system') }}
          </UBadge>
          <UBadge
            v-if="row.is_default"
            size="sm"
            variant="subtle"
            color="success"
          >
            {{ t('roles.default') }}
          </UBadge>
        </template>
        <template #actions>
          <CfButton
            tone="icon-accent"
            icon="i-lucide-pencil"
            :tip="t('common.edit')"
            @click="handleEdit(row)"
          />
          <CfButton
            v-if="!row.is_system"
            tone="icon-danger"
            icon="i-lucide-trash-2"
            :tip="t('common.delete')"
            @click="askDelete(row.id)"
          />
        </template>
      </CfResourceCard>
    </div>

    <div v-else class="cf-panel">
      <div class="cf-table-wrap">
        <table class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('roles.name') }}</th>
              <th>{{ t('roles.code') }}</th>
              <th>{{ t('common.description') }}</th>
              <th>{{ t('roles.system') }}</th>
              <th>{{ t('roles.default') }}</th>
              <th>{{ t('roles.permCount') }}</th>
              <th v-if="showSecurityLevel">{{ t('roles.clearance') }}</th>
              <th>{{ t('common.createdAt') }}</th>
              <th class="cf-col-actions">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in pagedRoles"
              :key="row.id"
              class="list-row"
              @dblclick="handleEdit(row)"
            >
              <td class="name">{{ row.name }}</td>
              <td><code class="role-code">{{ row.code }}</code></td>
              <td class="cf-muted desc-cell" :title="row.description">{{ row.description || '—' }}</td>
              <td>
                <UBadge
                  size="sm"
                  variant="subtle"
                  :color="row.is_system ? 'error' : 'neutral'"
                >
                  {{ row.is_system ? t('common.yes') : t('common.no') }}
                </UBadge>
              </td>
              <td>
                <UBadge
                  size="sm"
                  variant="subtle"
                  :color="row.is_default ? 'success' : 'neutral'"
                >
                  {{ row.is_default ? t('common.yes') : t('common.no') }}
                </UBadge>
              </td>
              <td class="cf-muted">{{ row.permissions?.length || 0 }}</td>
              <td v-if="showSecurityLevel" class="cf-muted">{{ clearanceLabel(row.max_security_level) }}</td>
              <td class="cf-muted">{{ d(row.created_at) }}</td>
              <td @dblclick.stop>
                <div class="action-btns">
                  <CfButton
                    tone="icon-accent"
                    icon="i-lucide-pencil"
                    :tip="t('common.edit')"
                    @click="handleEdit(row)"
                  />
                  <CfButton
                    v-if="!row.is_system"
                    tone="icon-danger"
                    icon="i-lucide-trash-2"
                    :tip="t('common.delete')"
                    @click="askDelete(row.id)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="!loading && roles.length > pageSize" class="pager">
      <CfButton
        tone="secondary"
        icon="i-lucide-chevron-left"
        :disabled="page <= 1"
        @click="page--"
      >
        {{ t('common.prev') }}
      </CfButton>
      <span class="pager-page">{{ page }} / {{ roleTotalPages }}</span>
      <CfButton
        tone="secondary"
        icon="i-lucide-chevron-right"
        :disabled="page >= roleTotalPages"
        @click="page++"
      >
        {{ t('common.next') }}
      </CfButton>
    </div>

    <CfConfirmModal
      v-model:open="showDeleteModal"
      :title="t('roles.deleteTitle')"
      :message="t('roles.deleteText')"
      :loading="deletingLoading"
      @confirm="handleDeleteConfirm"
    />
  </div>
</template>

<script setup lang="ts">
import type { ViewMode } from '@/components/CfViewModeToggle.vue'

definePageMeta({
  layout: 'default',
  requiresAuth: true,
})

const toast = useToast()
const { t, d } = useLocale()
const { showSecurityLevel } = useSecurityFeatures()
const { get, del } = useApi()
const router = useRouter()

const loading = ref(false)
const viewMode = ref<ViewMode>('card')
const deletingLoading = ref(false)
const roles = ref<any[]>([])
const showDeleteModal = ref(false)
const selectedRoleId = ref('')
const page = ref(1)
const pageSize = 10

function clearanceLabel(level?: string) {
  const lv = (level || '').trim()
  if (!lv) return t('roles.clearanceUnlimited')
  const key = `kb.security.${lv}`
  const translated = t(key)
  return translated === key ? lv : translated
}

function roleCardMeta(row: {
  created_at?: string
  permissions?: unknown[]
  max_security_level?: string
}) {
  const parts = [
    t('roles.permCount') + ': ' + (row.permissions?.length || 0),
    d(row.created_at),
  ]
  if (showSecurityLevel.value) {
    parts.push(clearanceLabel(row.max_security_level))
  }
  return parts.filter(Boolean).join(' · ')
}

const roleTotalPages = computed(() => Math.max(1, Math.ceil(roles.value.length / pageSize)))

const pagedRoles = computed(() => {
  const start = (page.value - 1) * pageSize
  return roles.value.slice(start, start + pageSize)
})

const fetchRoles = async () => {
  loading.value = true
  try {
    const res = await get<any[]>('/api/v1/roles')
    if (res.error) {
      toast.add({ title: t('roles.listFail'), color: 'error' })
      roles.value = []
      return
    }
    roles.value = res.data || []
    page.value = 1
  } catch {
    toast.add({ title: t('roles.listFail'), color: 'error' })
  } finally {
    loading.value = false
  }
}

const goCreate = () => {
  router.push('/admin/roles/new')
}

const handleEdit = (row: any) => {
  router.push(`/admin/roles/${row.id}`)
}

const askDelete = (roleId: string) => {
  selectedRoleId.value = roleId
  showDeleteModal.value = true
}

const handleDeleteConfirm = async () => {
  deletingLoading.value = true
  try {
    const res = await del(`/api/v1/roles/${selectedRoleId.value}`)
    if (res.error) {
      toast.add({ title: res.error || t('common.deleteFail'), color: 'error' })
      return
    }
    toast.add({ title: t('roles.deleted'), color: 'success' })
    showDeleteModal.value = false
    await fetchRoles()
  } catch (error: any) {
    toast.add({ title: error.data?.message || t('common.deleteFail'), color: 'error' })
  } finally {
    deletingLoading.value = false
  }
}

onMounted(() => {
  fetchRoles()
})
</script>

<style scoped>
.header-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}

.role-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

.name {
  font-weight: 600;
  color: var(--cf-ink);
}

.desc-cell {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role-code {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--cf-ink);
  background: color-mix(in oklab, var(--cf-ink) 5%, transparent);
  padding: 2px 6px;
  border-radius: 4px;
}

.action-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}

.pager {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
}

.pager-page {
  font-size: 0.8125rem;
  color: var(--cf-ink-soft);
  min-width: 64px;
  text-align: center;
}
</style>
