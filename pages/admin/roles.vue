<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('roles.title') }}</h1>
        <p class="cf-page-sub">{{ t('roles.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfViewModeToggle v-model="viewMode" storage-key="cf-roles-view" />
        <CfButton tone="primary" icon="i-lucide-shield-plus" @click="openCreateModal">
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

    <CfModal
      v-model:open="showRoleModal"
      :title="isEditing ? t('roles.editTitle') : t('roles.createTitle')"
      :ui="{ content: 'sm:max-w-xl' }"
    >
      <template #body>
        <form id="role-form" class="form-grid cf-form-inline" @submit.prevent="handleRoleSubmit">
          <div class="field">
            <label class="field__label">{{ t('roles.name') }}</label>
            <UInput
              v-model="roleForm.name"
              class="w-full"
              :placeholder="t('roles.namePh')"
              :disabled="editingSystemRole"
              @update:model-value="errors.name = ''"
            />
            <p v-if="errors.name" class="field__error">{{ errors.name }}</p>
          </div>

          <div class="field">
            <label class="field__label">{{ t('roles.code') }}</label>
            <UInput
              v-model="roleForm.code"
              class="w-full"
              :placeholder="t('roles.codePh')"
              :disabled="isEditing"
              @update:model-value="errors.code = ''"
            />
            <p class="field__hint">{{ t('roles.codeHint') }}</p>
            <p v-if="errors.code" class="field__error">{{ errors.code }}</p>
          </div>

          <div class="field">
            <label class="field__label">{{ t('common.description') }}</label>
            <UTextarea
              v-model="roleForm.description"
              class="w-full"
              :rows="3"
              :placeholder="t('roles.descPh')"
              :disabled="editingSystemRole"
            />
          </div>

          <div v-if="showSecurityLevel" class="field">
            <label class="field__label">{{ t('roles.clearance') }}</label>
            <USelect
              v-model="roleForm.max_security_level"
              class="w-full"
              :items="clearanceOptions"
              value-key="value"
            />
            <p class="field__hint">{{ t('roles.clearanceHint') }}</p>
          </div>

          <div v-if="!editingSystemRole" class="field">
            <label class="field__label">{{ t('roles.perms') }}</label>
            <div class="perm-groups">
              <details
                v-for="group in groupedPermissions"
                :key="group.name"
                class="perm-group"
                open
              >
                <summary class="perm-group__title">{{ group.name }}</summary>
                <div class="perm-grid">
                  <UCheckbox
                    v-for="perm in group.permissions"
                    :key="perm.id"
                    v-model="roleForm.permission_ids"
                    :value="perm.id"
                    :label="perm.name"
                  />
                </div>
              </details>
            </div>
          </div>
          <p v-else class="field__hint">{{ t('roles.systemClearanceOnly') }}</p>
        </form>
      </template>

      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="secondary" icon="i-lucide-x" @click="closeRoleModal">{{ t('common.cancel') }}</CfButton>
            <CfButton
              form="role-form"
              type="submit"
              tone="primary"
              :icon="isEditing ? 'i-lucide-check' : 'i-lucide-plus'"
              :loading="submitting"
            >
              {{ isEditing ? t('common.save') : t('common.create') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>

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
const { get, post, put, del } = useApi()

const loading = ref(false)
const viewMode = ref<ViewMode>('card')
const submitting = ref(false)
const deletingLoading = ref(false)
const roles = ref<any[]>([])
const permissions = ref<any[]>([])
const showRoleModal = ref(false)
const showDeleteModal = ref(false)
const isEditing = ref(false)
const selectedRoleId = ref('')
const page = ref(1)
const pageSize = 10

const roleForm = reactive({
  id: '',
  name: '',
  code: '',
  description: '',
  max_security_level: '',
  permission_ids: [] as string[],
  is_system: false,
})

const editingSystemRole = computed(() => isEditing.value && roleForm.is_system)

const clearanceOptions = computed(() => [
  { label: t('roles.clearanceUnlimited'), value: '' },
  { label: t('kb.security.public'), value: 'public' },
  { label: t('kb.security.internal'), value: 'internal' },
  { label: t('kb.security.confidential'), value: 'confidential' },
  { label: t('kb.security.secret'), value: 'secret' },
])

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

const errors = reactive({
  name: '',
  code: '',
})

const roleTotalPages = computed(() => Math.max(1, Math.ceil(roles.value.length / pageSize)))

const pagedRoles = computed(() => {
  const start = (page.value - 1) * pageSize
  return roles.value.slice(start, start + pageSize)
})

const groupedPermissions = computed(() => {
  const groups: Record<string, any[]> = {}

  permissions.value.forEach((perm) => {
    const groupName = perm.group || t('roles.otherGroup')
    if (!groups[groupName]) {
      groups[groupName] = []
    }
    groups[groupName].push({
      id: perm.id,
      name: `${perm.name} (${perm.code})`,
    })
  })

  return Object.entries(groups).map(([name, perms]) => ({
    name,
    permissions: perms,
  }))
})

function validateRoleForm() {
  errors.name = ''
  errors.code = ''

  if (!editingSystemRole.value) {
    if (!roleForm.name.trim()) {
      errors.name = t('roles.needName')
    } else if (roleForm.name.trim().length < 2 || roleForm.name.trim().length > 100) {
      errors.name = t('roles.nameLen')
    }
  }

  if (!isEditing.value) {
    if (!roleForm.code.trim()) {
      errors.code = t('roles.needCode')
    } else if (!/^[a-z][a-z0-9_]*$/.test(roleForm.code.trim())) {
      errors.code = t('roles.badCode')
    }
  }

  return !errors.name && !errors.code
}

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

const fetchPermissions = async () => {
  try {
    const res = await get<any[]>('/api/v1/permissions')
    if (res.error) {
      toast.add({ title: t('roles.permFail'), color: 'error' })
      permissions.value = []
      return
    }
    permissions.value = res.data || []
  } catch {
    toast.add({ title: t('roles.permFail'), color: 'error' })
  }
}

const openCreateModal = () => {
  isEditing.value = false
  resetRoleForm()
  showRoleModal.value = true
}

const handleEdit = (row: any) => {
  isEditing.value = true
  selectedRoleId.value = row.id
  roleForm.id = row.id
  roleForm.name = row.name
  roleForm.code = row.code
  roleForm.description = row.description || ''
  roleForm.max_security_level = row.max_security_level || ''
  roleForm.permission_ids = row.permissions?.map((p: any) => p.id) || []
  roleForm.is_system = !!row.is_system
  errors.name = ''
  errors.code = ''
  showRoleModal.value = true
}

const closeRoleModal = () => {
  showRoleModal.value = false
  resetRoleForm()
}

const resetRoleForm = () => {
  roleForm.id = ''
  roleForm.name = ''
  roleForm.code = ''
  roleForm.description = ''
  roleForm.max_security_level = ''
  roleForm.permission_ids = []
  roleForm.is_system = false
  selectedRoleId.value = ''
  errors.name = ''
  errors.code = ''
}

const handleRoleSubmit = async () => {
  if (!validateRoleForm()) return

  submitting.value = true
  try {
    let payload: any
    if (editingSystemRole.value) {
      payload = { max_security_level: roleForm.max_security_level || '' }
    } else {
      payload = {
        name: roleForm.name,
        description: roleForm.description,
        max_security_level: roleForm.max_security_level || '',
        permission_ids: roleForm.permission_ids,
      }
      if (!isEditing.value) {
        payload.code = roleForm.code
      }
    }

    const url = isEditing.value
      ? `/api/v1/roles/${roleForm.id}`
      : '/api/v1/roles'

    const res = isEditing.value
      ? await put(url, payload)
      : await post(url, payload)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }

    toast.add({ title: isEditing.value ? t('roles.updated') : t('roles.created'), color: 'success' })
    closeRoleModal()
    await fetchRoles()
  } catch (error: any) {
    if (error?.data?.message) {
      toast.add({ title: error.data.message, color: 'error' })
    }
  } finally {
    submitting.value = false
  }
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

onMounted(async () => {
  await Promise.all([fetchRoles(), fetchPermissions()])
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

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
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

.field__label {
  grid-column: 1;
  grid-row: 1;
  padding-top: 7px;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.3;
  color: var(--cf-ink);
}

.field__hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.field__error {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-danger);
}

.perm-groups {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 280px;
  overflow-y: auto;
}

.perm-group {
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  padding: 8px 12px;
}

.perm-group__title {
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--cf-ink);
  list-style: none;
}

.perm-group__title::-webkit-details-marker {
  display: none;
}

.perm-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
}

.modal-actions__right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.confirm-text {
  margin: 0;
  color: var(--cf-ink-soft);
  line-height: 1.5;
}
</style>
