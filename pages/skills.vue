<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('skills.title') }}</h1>
        <p class="cf-page-sub">{{ t('skills.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfButton v-if="active" tone="secondary" icon="i-lucide-arrow-left" @click="active = null">
          {{ t('evals.back') }}
        </CfButton>
        <CfButton
          v-if="!active && hasPermission(PERM.toolEdit)"
          tone="primary"
          icon="i-lucide-upload"
          @click="openImport"
        >
          {{ t('skills.import') }}
        </CfButton>
      </div>
    </div>

    <template v-if="!active">
      <CfLoadingState v-if="loading" />
      <CfEmptyState
        v-else-if="items.length === 0"
        icon="i-lucide-sparkles"
        :message="t('skills.empty')"
      />
      <div v-else class="skill-grid">
        <CfResourceCard
          v-for="item in items"
          :key="item.id"
          icon="i-lucide-sparkles"
          :title="item.name"
          :description="item.description || t('common.noDesc')"
          @click="active = item"
        >
          <template #badges>
            <UBadge size="sm" variant="subtle" :color="item.is_built_in ? 'primary' : 'neutral'">
              {{ item.is_built_in ? t('skills.builtin') : t('skills.custom') }}
            </UBadge>
          </template>
          <template #actions>
            <CfButton
              tone="icon-accent"
              icon="i-lucide-download"
              :tip="t('common.download')"
              :loading="downloadingId === item.id"
              @click="downloadSkill(item)"
            />
            <CfButton
              v-if="!item.is_built_in && hasPermission(PERM.toolEdit)"
              tone="icon-danger"
              icon="i-lucide-trash-2"
              :tip="t('common.delete')"
              @click="askDelete(item)"
            />
          </template>
        </CfResourceCard>
      </div>
    </template>

    <template v-else>
      <div class="detail-head">
        <div class="detail-head__row">
          <h2>{{ active.name }}</h2>
          <CfButton
            tone="secondary"
            icon="i-lucide-download"
            :loading="downloadingId === active.id"
            @click="downloadSkill(active)"
          >
            {{ t('common.download') }}
          </CfButton>
        </div>
        <p class="cf-muted">{{ active.description }}</p>
      </div>
      <section class="cf-panel block">
        <h3>{{ t('skills.instructions') }}</h3>
        <pre class="skill-body">{{ active.instructions || '—' }}</pre>
      </section>
      <section class="cf-panel block">
        <h3>{{ t('skills.files') }}</h3>
        <p v-if="activeFiles.length === 0" class="cf-muted">{{ t('skills.noFiles') }}</p>
        <ul v-else class="file-list">
          <li v-for="file in activeFiles" :key="file.path || file.title">
            <strong>{{ file.title || file.path }}</strong>
            <pre v-if="file.content" class="skill-body">{{ file.content }}</pre>
          </li>
        </ul>
      </section>
    </template>

    <CfModal v-model:open="importVisible" :title="t('skills.importTitle')" :description="t('skills.importDesc')">
      <template #body>
        <div class="modal-body">
          <input
            ref="fileInput"
            class="file-input"
            type="file"
            accept=".md,.zip"
            @change="onFileChange"
          >
          <p v-if="pickedName" class="cf-muted">{{ pickedName }}</p>
          <p v-if="importError" class="import-error">{{ importError }}</p>
          <ul v-if="importNotes.length" class="note-list">
            <li v-for="note in importNotes" :key="note">{{ note }}</li>
          </ul>
          <div class="modal-actions">
            <CfButton tone="secondary" @click="importVisible = false">{{ t('common.cancel') }}</CfButton>
            <CfButton tone="primary" :loading="importing" @click="doImport">{{ t('skills.import') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="deleteVisible"
      :message="t('skills.deleteText', { name: deleting?.name ?? '' })"
      :loading="deletingLoading"
      @confirm="confirmDelete"
    />
  </div>
</template>

<script setup lang="ts">
import type { Skill, SkillImportBatch, SkillImportSingle } from '@/composables/useSkills'
import { parseSkillReferences } from '@/utils/skillRefs'

const { t } = useLocale()
const toast = useToast()
const { hasPermission, PERM } = usePermission()
const { list, remove, importFile, download } = useSkills()

const loading = ref(true)
const items = ref<Skill[]>([])
const active = ref<Skill | null>(null)
const importVisible = ref(false)
const importing = ref(false)
const importError = ref('')
const importNotes = ref<string[]>([])
const picked = ref<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const deleteVisible = ref(false)
const deleting = ref<Skill | null>(null)
const deletingLoading = ref(false)
const downloadingId = ref('')

const pickedName = computed(() => picked.value?.name || '')
const activeFiles = computed(() => parseSkillReferences(active.value?.references).filter(ref => ref.type === 'file' || !!ref.path))

const load = async () => {
  loading.value = true
  const res = await list()
  loading.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    items.value = []
    return
  }
  items.value = res.data || []
}

const openImport = () => {
  picked.value = null
  importError.value = ''
  importNotes.value = []
  importVisible.value = true
}

const onFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  picked.value = input.files?.[0] || null
  importError.value = ''
}

const isBatch = (data: SkillImportSingle | SkillImportBatch): data is SkillImportBatch => {
  return Array.isArray((data as SkillImportBatch).results)
}

const doImport = async () => {
  if (!picked.value) {
    importError.value = t('skills.needFile')
    return
  }
  importing.value = true
  importError.value = ''
  importNotes.value = []
  const res = await importFile(picked.value)
  importing.value = false
  if (res.error || !res.data) {
    importError.value = res.error || t('skills.importFail')
    return
  }
  if (isBatch(res.data)) {
    const notes = res.data.results.flatMap(item => [...(item.errors || []), ...(item.warnings || [])])
    importNotes.value = notes
    if (res.data.failed > 0 && res.data.success === 0) {
      importError.value = notes[0] || t('skills.importFail')
      return
    }
    toast.add({
      title: res.data.failed
        ? t('skills.importPartial', { ok: res.data.success, fail: res.data.failed })
        : t('skills.importOk', { n: res.data.success }),
      color: res.data.failed ? 'warning' : 'success',
    })
  } else {
    importNotes.value = res.data.warnings || []
    toast.add({ title: t('skills.importOk', { n: 1 }), color: 'success' })
  }
  importVisible.value = false
  await load()
}

const downloadSkill = async (item: Skill) => {
  if (downloadingId.value) return
  downloadingId.value = item.id
  const res = await download(item)
  downloadingId.value = ''
  if (res.error) {
    toast.add({ title: res.error || t('common.downloadFail'), color: 'error' })
    return
  }
  toast.add({ title: t('common.downloadOk'), color: 'success' })
}

const askDelete = (item: Skill) => {
  deleting.value = item
  deleteVisible.value = true
}

const confirmDelete = async () => {
  if (!deleting.value) return
  deletingLoading.value = true
  const res = await remove(deleting.value.id)
  deletingLoading.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  deleteVisible.value = false
  if (active.value?.id === deleting.value.id) active.value = null
  deleting.value = null
  await load()
}

onMounted(load)
</script>

<style scoped>
.skill-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}
.detail-head { margin-bottom: 16px; }
.detail-head h2 { margin: 0 0 6px; }
.detail-head__row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.detail-head__row h2 { margin: 0; }
.block { padding: 16px; margin-bottom: 12px; }
.block h3 { margin: 0 0 10px; font-size: 0.95rem; }
.skill-body {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font: inherit;
  font-size: 13px;
}
.file-list { margin: 0; padding-left: 18px; }
.file-list li { margin-bottom: 10px; }
.modal-body { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
.file-input { font: inherit; }
.import-error { margin: 0; color: var(--ui-error, #dc2626); font-size: 13px; }
.note-list { margin: 0; padding-left: 18px; font-size: 13px; color: var(--cf-ink-soft); }
</style>
