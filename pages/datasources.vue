<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('ds.title') }}</h1>
        <p class="cf-page-sub">{{ t('ds.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfButton
          v-if="hasPermission(PERM.datasourceEdit)"
          tone="primary"
          icon="i-lucide-plus"
          @click="openCreate"
        >
          {{ t('ds.new') }}
        </CfButton>
      </div>
    </div>

    <CfLoadingState v-if="loading" />
    <CfEmptyState
      v-else-if="items.length === 0"
      icon="i-lucide-database"
      :message="t('ds.empty')"
    />

    <div v-else class="ds-grid">
      <CfResourceCard
        v-for="row in items"
        :key="row.id"
        icon="i-lucide-database"
        :title="row.name"
        :description="`${row.host}:${row.port} / ${row.database}`"
        :meta="t('ds.tables', { n: row.table_count || 0 })"
      >
        <template #actions>
          <CfButton
            v-if="hasPermission(PERM.datasourceEdit)"
            tone="icon"
            icon="i-lucide-plug"
            :tip="t('ds.test')"
            @click="testRow(row)"
          />
          <CfButton
            v-if="hasPermission(PERM.datasourceEdit)"
            tone="icon"
            icon="i-lucide-refresh-cw"
            :tip="t('ds.sync')"
            @click="syncRow(row)"
          />
          <CfButton
            v-if="hasPermission(PERM.datasourceEdit)"
            tone="icon-accent"
            icon="i-lucide-pencil"
            :tip="t('common.edit')"
            @click="openEdit(row)"
          />
          <CfButton
            v-if="hasPermission(PERM.datasourceEdit)"
            tone="icon-danger"
            icon="i-lucide-trash-2"
            :tip="t('common.delete')"
            @click="askDelete(row)"
          />
        </template>
      </CfResourceCard>
    </div>

    <CfModal
      v-model:open="dialogVisible"
      :title="editing ? t('ds.editTitle') : t('ds.createTitle')"
      :ui="{ content: 'sm:max-w-lg' }"
    >
      <template #body>
        <form id="ds-form" class="form-grid cf-form-inline" @submit.prevent="submitForm">
          <div class="field">
            <label class="field__label">{{ t('common.name') }}</label>
            <UInput v-model="form.name" class="w-full" :placeholder="t('ds.namePh')" />
          </div>
          <div class="field">
            <label class="field__label">{{ t('ds.host') }}</label>
            <UInput v-model="form.host" class="w-full" placeholder="db.example.com" />
          </div>
          <div class="field">
            <label class="field__label">{{ t('ds.port') }}</label>
            <UInput v-model.number="form.port" class="w-full" type="number" />
          </div>
          <div class="field">
            <label class="field__label">{{ t('ds.database') }}</label>
            <UInput v-model="form.database" class="w-full" />
          </div>
          <div class="field">
            <label class="field__label">{{ t('ds.username') }}</label>
            <UInput v-model="form.username" class="w-full" />
          </div>
          <div class="field">
            <label class="field__label">{{ t('common.password') }}</label>
            <UInput
              v-model="form.password"
              class="w-full"
              type="password"
              :placeholder="editing ? t('ds.passwordKeep') : ''"
            />
          </div>
          <div class="field">
            <label class="field__label">SSL</label>
            <USelect
              v-model="form.ssl_mode"
              class="w-full"
              :items="sslItems"
              value-key="value"
            />
          </div>
        </form>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton
              tone="secondary"
              icon="i-lucide-plug"
              :loading="testing"
              @click="testForm"
            >
              {{ t('ds.test') }}
            </CfButton>
            <CfButton tone="secondary" icon="i-lucide-x" @click="dialogVisible = false">
              {{ t('common.cancel') }}
            </CfButton>
            <CfButton
              form="ds-form"
              type="submit"
              tone="primary"
              icon="i-lucide-check"
              :loading="saving"
            >
              {{ t('common.save') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="deleteVisible"
      :title="t('ds.deleteTitle')"
      :message="t('ds.deleteText')"
      :confirm-text="t('common.delete')"
      :loading="deleting"
      @confirm="confirmDelete"
    />
  </div>
</template>

<script setup lang="ts">
import type { Datasource } from '@/composables/useDatasources'

definePageMeta({ layout: 'default' })

const { t } = useLocale()
const toast = useToast()
const { hasPermission, PERM } = usePermission()
const api = useDatasources()

const loading = ref(true)
const items = ref<Datasource[]>([])
const dialogVisible = ref(false)
const editing = ref<Datasource | null>(null)
const saving = ref(false)
const testing = ref(false)
const deleteVisible = ref(false)
const deleting = ref(false)
const pendingDelete = ref<Datasource | null>(null)

const form = reactive({
  name: '',
  host: '',
  port: 5432,
  database: '',
  username: '',
  password: '',
  ssl_mode: 'disable',
})

const sslItems = [
  { label: 'disable', value: 'disable' },
  { label: 'require', value: 'require' },
]

async function load() {
  loading.value = true
  const res = await api.list()
  loading.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  items.value = res.data || []
}

function resetForm() {
  form.name = ''
  form.host = ''
  form.port = 5432
  form.database = ''
  form.username = ''
  form.password = ''
  form.ssl_mode = 'disable'
}

function openCreate() {
  editing.value = null
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: Datasource) {
  editing.value = row
  form.name = row.name
  form.host = row.host
  form.port = row.port
  form.database = row.database
  form.username = row.username
  form.password = row.password
  form.ssl_mode = row.ssl_mode || 'disable'
  dialogVisible.value = true
}

async function testForm() {
  testing.value = true
  const payload = {
    host: form.host,
    port: Number(form.port) || 5432,
    database: form.database,
    username: form.username,
    password: form.password,
    ssl_mode: form.ssl_mode,
  }
  const res = editing.value && (!form.password || form.password.includes('***'))
    ? await api.testSaved(editing.value.id)
    : await api.testDraft(payload)
  testing.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: t('ds.testOk'), color: 'success' })
}

async function submitForm() {
  saving.value = true
  const payload = {
    name: form.name,
    host: form.host,
    port: Number(form.port) || 5432,
    database: form.database,
    username: form.username,
    password: form.password,
    ssl_mode: form.ssl_mode,
  }
  const res = editing.value
    ? await api.update(editing.value.id, payload)
    : await api.create(payload)
  saving.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  dialogVisible.value = false
  toast.add({ title: t('ds.saved'), color: 'success' })
  await load()
}

async function testRow(row: Datasource) {
  const res = await api.testSaved(row.id)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: t('ds.testOk'), color: 'success' })
}

async function syncRow(row: Datasource) {
  const res = await api.sync(row.id)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: t('ds.synced', { n: res.data?.table_count || 0 }), color: 'success' })
  await load()
}

function askDelete(row: Datasource) {
  pendingDelete.value = row
  deleteVisible.value = true
}

async function confirmDelete() {
  if (!pendingDelete.value) return
  deleting.value = true
  const res = await api.remove(pendingDelete.value.id)
  deleting.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  deleteVisible.value = false
  await load()
}

onMounted(() => {
  void load()
})
</script>

<style scoped>
.ds-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}
</style>
