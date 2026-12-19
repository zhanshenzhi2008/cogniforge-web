<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('prompts.title') }}</h1>
        <p class="cf-page-sub">{{ t('prompts.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfButton v-if="active" tone="secondary" icon="i-lucide-arrow-left" @click="closeDetail">
          {{ t('evals.back') }}
        </CfButton>
        <CfButton
          v-if="active"
          tone="danger"
          icon="i-lucide-trash-2"
          @click="askDelete(active)"
        >
          {{ t('prompts.deletePrompt') }}
        </CfButton>
        <CfViewModeToggle v-if="!active" v-model="viewMode" storage-key="cf-prompts-view" />
        <CfButton v-if="!active" tone="secondary" icon="i-lucide-download" @click="showImport = true">
          {{ t('prompts.import') }}
        </CfButton>
        <CfButton v-if="!active" tone="primary" icon="i-lucide-plus" @click="showCreate = true">
          {{ t('prompts.new') }}
        </CfButton>
      </div>
    </div>

    <template v-if="!active">
      <div class="list-toolbar">
        <span class="list-count">{{ t('prompts.count', { n: filteredItems.length }) }}</span>
        <USelect
          v-model="filterTag"
          class="tag-filter"
          :items="tagFilterOptions"
          value-key="value"
          :placeholder="t('prompts.filterTagPh')"
        />
      </div>
      <CfLoadingState v-if="loading" />
      <CfEmptyState
        v-else-if="items.length === 0"
        icon="i-lucide-file-text"
        :message="t('prompts.empty')"
      />
      <CfEmptyState
        v-else-if="filteredItems.length === 0"
        icon="i-lucide-tags"
        :message="t('prompts.filterTagEmpty')"
      />
      <div v-else-if="viewMode === 'card'" class="prompt-grid">
        <CfResourceCard
          v-for="p in filteredItems"
          :key="p.id"
          icon="i-lucide-file-text"
          :title="p.name"
          :description="p.description || t('common.noDesc')"
          :meta="d(p.updated_at)"
          @click="openDetail(p)"
        >
          <template #badges>
            <UBadge
              v-for="tag in (p.tags || []).slice(0, 3)"
              :key="tag"
              size="sm"
              variant="subtle"
              color="neutral"
            >
              {{ tag }}
            </UBadge>
          </template>
          <template #actions>
            <CfButton
              tone="icon-danger"
              icon="i-lucide-trash-2"
              :tip="t('common.delete')"
              @click="askDelete(p)"
            />
          </template>
        </CfResourceCard>
      </div>
      <div v-else class="cf-panel">
        <table class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('common.name') }}</th>
              <th>{{ t('common.description') }}</th>
              <th>{{ t('prompts.tags') }}</th>
              <th>{{ t('common.updatedAt') }}</th>
              <th class="cf-col-actions">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in filteredItems" :key="p.id" class="row-click" @click="openDetail(p)">
              <td class="name">{{ p.name }}</td>
              <td class="cf-muted">{{ p.description || '—' }}</td>
              <td class="cf-muted">{{ (p.tags || []).join(', ') || '—' }}</td>
              <td class="cf-muted">{{ d(p.updated_at) }}</td>
              <td @click.stop>
                <CfButton
                  tone="icon-danger"
                  icon="i-lucide-trash-2"
                  :tip="t('common.delete')"
                  @click="askDelete(p)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template v-else>
      <div class="detail-head">
        <h2>{{ active.name }}</h2>
        <p v-if="sourceLabel(active)" class="source-line">{{ sourceLabel(active) }}</p>
        <p class="cf-muted">{{ active.description }}</p>
      </div>

      <section class="cf-panel block">
        <div class="block-head">
          <h3>{{ t('prompts.tags') }}</h3>
          <CfButton tone="primary" :loading="savingTags" @click="saveTags">{{ t('prompts.saveTags') }}</CfButton>
        </div>
        <UInput v-model="tagsDraft" class="w-full" :placeholder="t('prompts.tagsPh')" />
        <p class="cf-muted try-hint">{{ t('prompts.tagsHint') }}</p>
      </section>

      <section class="cf-panel block">
        <div class="block-head">
          <h3>{{ t('prompts.varDefs') }}</h3>
          <div class="block-actions">
            <CfButton tone="secondary" icon="i-lucide-plus" @click="addVarDef">{{ t('prompts.addVar') }}</CfButton>
            <CfButton tone="primary" :loading="savingVars" @click="saveVarDefs">{{ t('prompts.saveVars') }}</CfButton>
          </div>
        </div>
        <div v-if="!varDefs.length" class="cf-muted">{{ t('prompts.varsNone') }}</div>
        <div v-for="(vd, i) in varDefs" :key="i" class="vars-row">
          <UInput v-model="vd.name" :placeholder="t('prompts.varName')" size="sm" class="var-input" />
          <UInput v-model="vd.default" :placeholder="t('prompts.varDefault')" size="sm" class="var-input" />
          <UCheckbox v-model="vd.required" :label="t('prompts.varRequired')" />
          <CfButton tone="icon-danger" icon="i-lucide-trash-2" @click="varDefs.splice(i, 1)" />
        </div>
      </section>

      <section class="cf-panel block">
        <div class="block-head">
          <h3>{{ t('prompts.tryTitle') }}</h3>
          <CfButton
            tone="primary"
            icon="i-lucide-play"
            :loading="trying"
            :disabled="!canTry"
            @click="doTry"
          >
            {{ trying ? t('prompts.trying') : t('prompts.tryRun') }}
          </CfButton>
        </div>
        <p class="cf-muted try-hint">{{ t('prompts.tryHint') }}</p>
        <div class="try-form">
          <USelect
            v-model="tryVersionId"
            :items="tryVersionOptions"
            value-key="value"
            class="try-select"
            :placeholder="t('prompts.tryVersionPh')"
          />
          <USelect
            v-model="tryModel"
            :items="modelOptions"
            value-key="value"
            class="try-select"
            :placeholder="t('prompts.tryModelPh')"
          />
        </div>
        <PromptVarForm
          v-model="tryVars"
          :defs="varDefs.filter(v => !!v.name?.trim())"
          :hint="t('prompts.tryVarsHint')"
          :empty-text="t('prompts.tryVarsNone')"
          :placeholder="t('prompts.varsPh')"
          :required-label="t('prompts.varRequired')"
        />
        <UTextarea
          v-model="tryMessage"
          class="w-full"
          :rows="3"
          :placeholder="t('prompts.tryMessagePh')"
        />
        <div v-if="tryAnswer || trying" class="try-answer">
          <div class="try-answer-label">{{ t('prompts.tryAnswer') }}</div>
          <pre class="content try-answer-body">{{ tryAnswer || '…' }}</pre>
        </div>
        <p v-if="tryError" class="try-error">{{ tryError }}</p>
      </section>

      <section class="cf-panel block">
        <div class="block-head">
          <h3>{{ t('prompts.usages') }}</h3>
        </div>
        <div v-if="!usages.length" class="cf-muted">{{ t('prompts.usagesEmpty') }}</div>
        <ul v-else class="usage-list">
          <li v-for="u in usages" :key="u.agent_id">{{ u.agent_name }}</li>
        </ul>
      </section>

      <section class="cf-panel block">
        <div class="block-head">
          <h3>{{ t('prompts.versions') }}</h3>
          <div class="block-actions">
            <CfButton
              tone="secondary"
              icon="i-lucide-columns-2"
              :disabled="compareIds.length !== 2"
              @click="openCompare"
            >
              {{ t('prompts.compare') }}
            </CfButton>
            <CfButton tone="secondary" icon="i-lucide-plus" @click="showVer = true">
              {{ t('prompts.newVersion') }}
            </CfButton>
          </div>
        </div>
        <p class="cf-muted compare-hint">{{ t('prompts.compareHint') }}</p>
        <div v-for="v in versions" :key="v.id" class="ver-card" :class="{ current: v.id === active.current_version_id }">
          <div class="ver-top">
            <UCheckbox
              :model-value="compareIds.includes(v.id)"
              @update:model-value="(on: boolean | 'indeterminate') => toggleCompare(v.id, on === true)"
            />
            <UBadge size="sm" variant="subtle" color="primary">v{{ v.version }}</UBadge>
            <UBadge
              size="sm"
              variant="subtle"
              :color="versionStatusColor(v.status)"
            >
              {{ versionStatusLabel(v.status) }}
            </UBadge>
            <UBadge
              v-if="v.id === active.current_version_id"
              size="sm"
              variant="solid"
              color="success"
            >
              {{ t('prompts.current') }}
            </UBadge>
            <span class="cf-muted">{{ v.changelog || '—' }}</span>
            <div class="ver-actions">
              <CfButton
                v-if="v.status === 'draft'"
                tone="secondary"
                icon="i-lucide-rocket"
                @click="doPublish(v)"
              >
                {{ t('prompts.publish') }}
              </CfButton>
              <CfButton
                v-if="v.status === 'published' && v.id !== active.current_version_id"
                tone="secondary"
                icon="i-lucide-check"
                @click="doSetCurrent(v)"
              >
                {{ t('prompts.setCurrent') }}
              </CfButton>
              <CfButton
                v-if="v.status === 'published' && v.id !== active.current_version_id"
                tone="secondary"
                icon="i-lucide-archive"
                :tip="t('prompts.archive')"
                @click="doArchive(v)"
              >
                {{ t('prompts.archive') }}
              </CfButton>
              <CfButton
                v-if="v.status === 'archived' || (v.status === 'published' && v.id !== active.current_version_id)"
                tone="secondary"
                icon="i-lucide-history"
                :tip="t('prompts.rollbackTip')"
                @click="doRollback(v)"
              >
                {{ t('prompts.rollback') }}
              </CfButton>
              <CfButton
                tone="icon-danger"
                icon="i-lucide-trash-2"
                :tip="t('common.delete')"
                :disabled="versions.length <= 1"
                @click="askDeleteVersion(v)"
              />
            </div>
          </div>
          <pre class="content">{{ v.content }}</pre>
          <div v-if="extractVars(v.content).length" class="vars-box">
            <div class="vars-head">{{ t('prompts.vars') }}</div>
            <div class="vars-row" v-for="name in extractVars(v.content)" :key="`${v.id}-${name}`">
              <code>{{ name }}</code>
              <UInput
                v-model="varSamples[`${v.id}:${name}`]"
                :placeholder="t('prompts.varsPh')"
                size="sm"
                class="var-input"
              />
            </div>
            <div class="preview-label">{{ t('prompts.preview') }}</div>
            <pre class="content preview">{{ previewContent(v) }}</pre>
          </div>
        </div>
      </section>
    </template>

    <CfModal v-model:open="showCreate">
      <template #content>
        <div class="modal-body">
          <h3>{{ t('prompts.new') }}</h3>
          <UInput v-model="form.name" :placeholder="t('prompts.namePh')" class="w-full" />
          <UTextarea v-model="form.description" :placeholder="t('prompts.descPh')" class="w-full" :rows="2" />
          <UInput v-model="form.tags" :placeholder="t('prompts.tagsPh')" class="w-full" />
          <p class="cf-muted try-hint">{{ t('prompts.tagsHint') }}</p>
          <UTextarea v-model="form.content" :placeholder="t('prompts.contentPh')" class="w-full" :rows="6" />
          <div class="modal-actions">
            <CfButton tone="secondary" @click="showCreate = false">{{ t('common.cancel') }}</CfButton>
            <CfButton tone="primary" :loading="saving" @click="doCreate">{{ t('common.create') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfModal v-model:open="showVer">
      <template #content>
        <div class="modal-body">
          <h3>{{ t('prompts.newVersion') }}</h3>
          <UTextarea v-model="verForm.content" :placeholder="t('prompts.contentPh')" class="w-full" :rows="8" />
          <UInput v-model="verForm.changelog" :placeholder="t('prompts.changelogPh')" class="w-full" />
          <UCheckbox v-model="verForm.publish" :label="t('prompts.publishNow')" />
          <div class="modal-actions">
            <CfButton tone="secondary" @click="showVer = false">{{ t('common.cancel') }}</CfButton>
            <CfButton tone="primary" :loading="saving" @click="doVersion">{{ t('common.create') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfModal v-model:open="showImport">
      <template #content>
        <div class="modal-body">
          <h3>{{ t('prompts.import') }}</h3>
          <div class="cf-form-inline">
            <div class="field">
              <label class="field__label">{{ t('prompts.importFrom') }}</label>
              <USelect v-model="importKind" class="w-full" :items="importKindOptions" />
            </div>
          </div>
          <USelect
            v-if="importKind === 'agent'"
            v-model="importAgentId"
            class="w-full"
            :items="agentOptions"
            :placeholder="t('prompts.importAgentPh')"
          />
          <USelect
            v-else
            v-model="importSkillId"
            class="w-full"
            :items="skillOptions"
            :placeholder="t('prompts.importSkillPh')"
          />
          <div class="modal-actions">
            <CfButton tone="secondary" @click="showImport = false">{{ t('common.cancel') }}</CfButton>
            <CfButton tone="primary" :loading="saving" @click="doImport">{{ t('common.create') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="deleteVisible"
      :message="t('prompts.deleteText', { name: deleting?.name ?? '' })"
      :loading="deletingLoading"
      @confirm="confirmDelete"
    />

    <CfConfirmModal
      v-model:open="deleteVerVisible"
      :message="t('prompts.deleteVersionText', { n: deletingVer?.version ?? '' })"
      :loading="deletingLoading"
      @confirm="confirmDeleteVersion"
    />

    <CfModal v-model:open="compareVisible" :title="t('prompts.compareTitle')" :ui="{ content: 'sm:max-w-4xl' }">
      <template #body>
        <div v-if="comparePair.length === 2" class="compare-wrap">
          <div class="compare-mode">
            <CfButton
              :tone="compareMode === 'line' ? 'primary' : 'secondary'"
              icon="i-lucide-list"
              @click="compareMode = 'line'"
            >
              {{ t('prompts.compareLine') }}
            </CfButton>
            <CfButton
              :tone="compareMode === 'side' ? 'primary' : 'secondary'"
              icon="i-lucide-columns-2"
              @click="compareMode = 'side'"
            >
              {{ t('prompts.compareSide') }}
            </CfButton>
          </div>

          <div v-if="compareMode === 'line'" class="diff-panel">
            <div class="compare-label">
              <UBadge size="sm" variant="subtle" color="neutral">
                v{{ comparePair[0]!.version }} → v{{ comparePair[1]!.version }}
              </UBadge>
              <span class="cf-muted">{{ t('prompts.compareLineHint') }}</span>
            </div>
            <div class="diff-body" role="table">
              <div
                v-for="(row, idx) in compareDiffLines"
                :key="idx"
                class="diff-row"
                :data-op="row.op"
              >
                <span class="diff-no">{{ row.leftNo ?? '' }}</span>
                <span class="diff-no">{{ row.rightNo ?? '' }}</span>
                <span class="diff-sign">{{ row.op === 'add' ? '+' : row.op === 'del' ? '−' : ' ' }}</span>
                <pre class="diff-text">{{ row.text || ' ' }}</pre>
              </div>
              <p v-if="!compareDiffLines.length" class="cf-muted">{{ t('prompts.compareSame') }}</p>
            </div>
          </div>

          <div v-else class="compare-grid">
            <div v-for="v in comparePair" :key="v.id" class="compare-col">
              <div class="compare-label">
                <UBadge size="sm" variant="subtle" color="primary">v{{ v.version }}</UBadge>
                <span class="cf-muted">{{ v.changelog || '—' }}</span>
              </div>
              <pre class="content compare-body">{{ v.content }}</pre>
            </div>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="modal-actions">
          <CfButton tone="secondary" @click="compareVisible = false">{{ t('common.close') }}</CfButton>
        </div>
      </template>
    </CfModal>
  </div>
</template>

<script setup lang="ts">
import type { Prompt, PromptVarDef, PromptVersion, PromptUsage } from '@/composables/usePrompts'
import type { ViewMode } from '@/components/CfViewModeToggle.vue'
import { buildVariableMap, initVarFormValues, missingRequiredVars } from '@/utils/promptVars'
import { lineDiff } from '@/utils/lineDiff'

const { t, d } = useLocale()
const toast = useToast()
const api = usePrompts()
const { streamChat: streamModelChat, stopStream: stopModelStream, error: modelChatError } = useChatStream()
const { list: listAgents } = useAgents()
const { list: listSkills } = useSkills()
const { list: listModels } = useModels()

const loading = ref(true)
const viewMode = ref<ViewMode>('card')
const saving = ref(false)
const savingVars = ref(false)
const savingTags = ref(false)
const items = ref<Prompt[]>([])
const active = ref<Prompt | null>(null)
const versions = ref<PromptVersion[]>([])
const usages = ref<PromptUsage[]>([])
const varDefs = ref<PromptVarDef[]>([])
const tagsDraft = ref('')
/** USelect 禁止 item.value 为空串；用哨兵表示「全部」 */
const FILTER_TAG_ALL = '__all__'
const filterTag = ref(FILTER_TAG_ALL)
const showCreate = ref(false)
const showVer = ref(false)
const showImport = ref(false)
const importKind = ref<'agent' | 'skill'>('agent')
const importAgentId = ref<string | undefined>(undefined)
const importSkillId = ref<string | undefined>(undefined)
const agentOptions = ref<{ label: string; value: string }[]>([])
const skillOptions = ref<{ label: string; value: string }[]>([])
const importKindOptions = computed(() => [
  { label: t('prompts.importAgent'), value: 'agent' },
  { label: t('prompts.importSkill'), value: 'skill' },
])
const modelOptions = ref<{ label: string; value: string }[]>([])
const form = reactive({ name: '', description: '', content: '', tags: '' })
const verForm = reactive({ content: '', changelog: '', publish: true })

function parseTags(raw: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of String(raw || '').split(/[,，]/)) {
    const tag = part.trim()
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    out.push(tag)
  }
  return out
}

const tagFilterOptions = computed(() => {
  const set = new Set<string>()
  for (const p of items.value) {
    for (const tag of p.tags || []) {
      const t0 = String(tag || '').trim()
      if (t0) set.add(t0)
    }
  }
  return [
    { label: t('prompts.filterTagAll'), value: FILTER_TAG_ALL },
    ...[...set].sort((a, b) => a.localeCompare(b)).map(tag => ({ label: tag, value: tag })),
  ]
})

const filteredItems = computed(() => {
  const tag = filterTag.value.trim()
  if (!tag || tag === FILTER_TAG_ALL) return items.value
  return items.value.filter(p => (p.tags || []).includes(tag))
})

const tryVersionId = ref('')
const tryModel = ref('')
const tryMessage = ref('')
const tryVars = ref<Record<string, string>>({})
const tryAnswer = ref('')
const tryError = ref('')
const trying = ref(false)

const tryVersionOptions = computed(() =>
  versions.value.map(v => ({
    label: [
      `v${v.version}`,
      versionStatusLabel(v.status),
      v.id === active.value?.current_version_id ? t('prompts.current') : '',
    ].filter(Boolean).join(' · '),
    value: v.id,
  })),
)
const canTry = computed(() =>
  !!active.value
  && !!tryVersionId.value
  && !!tryModel.value
  && !!tryMessage.value.trim()
  && !trying.value,
)

const deleteVisible = ref(false)
const deleteVerVisible = ref(false)
const deleting = ref<Prompt | null>(null)
const deletingVer = ref<PromptVersion | null>(null)
const deletingLoading = ref(false)

const compareIds = ref<string[]>([])
const compareVisible = ref(false)
const comparePair = ref<PromptVersion[]>([])
const compareMode = ref<'line' | 'side'>('line')

const compareDiffLines = computed(() => {
  if (comparePair.value.length !== 2) return []
  const [left, right] = comparePair.value
  // 按版本号旧→新，方便读 diff
  const older = (left!.version <= right!.version) ? left! : right!
  const newer = older === left ? right! : left!
  return lineDiff(older.content || '', newer.content || '')
})
const varSamples = reactive<Record<string, string>>({})

const VAR_RE = /\{\{\s*([a-zA-Z_][\w]*)\s*\}\}/g

const sourceLabel = (p: Prompt) => {
  if (p.source_type === 'agent' && p.source_name) {
    return t('prompts.sourceAgent', { name: p.source_name })
  }
  if (p.source_type === 'skill' && p.source_name) {
    return t('prompts.sourceSkill', { name: p.source_name })
  }
  return ''
}

const extractVars = (content: string): string[] => {
  const names = new Set<string>()
  for (const m of content.matchAll(VAR_RE)) {
    if (m[1]) names.add(m[1])
  }
  return [...names]
}

const previewContent = (v: PromptVersion) => {
  return v.content.replace(VAR_RE, (_, name: string) => {
    const key = `${v.id}:${name}`
    const sample = varSamples[key]
    return sample?.trim() ? sample : `{{${name}}}`
  })
}

const load = async () => {
  loading.value = true
  const res = await api.list()
  loading.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  items.value = res.data || []
}

const resetTry = (prompt: Prompt | null, vers: PromptVersion[]) => {
  stopModelStream()
  trying.value = false
  tryAnswer.value = ''
  tryError.value = ''
  tryMessage.value = ''
  const defs = (prompt?.variables || []).map(v => ({ ...v }))
  tryVars.value = initVarFormValues(defs)
  tryVersionId.value =
    prompt?.current_version_id
    || vers.find(v => v.status === 'published')?.id
    || vers[0]?.id
    || ''
  if (!tryModel.value && modelOptions.value[0]) {
    tryModel.value = modelOptions.value[0].value
  }
}

const openDetail = async (p: Prompt) => {
  active.value = p
  compareIds.value = []
  varDefs.value = (p.variables || []).map(v => ({ ...v }))
  tagsDraft.value = (p.tags || []).join(', ')
  const [verRes, useRes, one] = await Promise.all([
    api.listVersions(p.id),
    api.listUsages(p.id),
    api.getOne(p.id),
  ])
  versions.value = verRes.data || []
  usages.value = useRes.data || []
  if (one.data?.prompt) {
    active.value = one.data.prompt
    varDefs.value = (one.data.prompt.variables || []).map(v => ({ ...v }))
    tagsDraft.value = (one.data.prompt.tags || []).join(', ')
  }
  if (versions.value[0]) {
    verForm.content = versions.value[0].content
  }
  resetTry(active.value, versions.value)
}

const closeDetail = () => {
  stopModelStream()
  trying.value = false
  active.value = null
  versions.value = []
  usages.value = []
  varDefs.value = []
  tagsDraft.value = ''
  compareIds.value = []
  tryAnswer.value = ''
  tryError.value = ''
  tryMessage.value = ''
  tryVars.value = {}
  tryVersionId.value = ''
}

const addVarDef = () => {
  varDefs.value.push({ name: '', default: '', required: false })
}

const saveVarDefs = async () => {
  if (!active.value) return
  savingVars.value = true
  const cleaned = varDefs.value
    .map(v => ({
      name: (v.name || '').trim(),
      default: v.default || '',
      required: !!v.required,
      description: v.description || '',
    }))
    .filter(v => v.name)
  const res = await api.update(active.value.id, { variables: cleaned })
  savingVars.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  if (res.data) {
    active.value = res.data
    tryVars.value = initVarFormValues(cleaned)
  }
  toast.add({ title: t('common.saveOk'), color: 'success' })
  await load()
}

const saveTags = async () => {
  if (!active.value) return
  savingTags.value = true
  const tags = parseTags(tagsDraft.value)
  const res = await api.update(active.value.id, { tags })
  savingTags.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  if (res.data) {
    active.value = res.data
    tagsDraft.value = (res.data.tags || []).join(', ')
  }
  toast.add({ title: t('common.saveOk'), color: 'success' })
  await load()
}

const doTry = async () => {
  if (!active.value || !canTry.value) return
  const defs = varDefs.value.filter(v => !!v.name?.trim())
  const missing = missingRequiredVars(defs, tryVars.value)
  if (missing.length) {
    toast.add({
      title: t('prompts.tryMissingVars', { names: missing.join(', ') }),
      color: 'warning',
    })
    return
  }

  trying.value = true
  tryAnswer.value = ''
  tryError.value = ''

  const variables = buildVariableMap(defs, tryVars.value)
  const rendered = await api.render(active.value.id, {
    version_id: tryVersionId.value,
    variables,
  })
  if (rendered.error || !rendered.data?.content) {
    trying.value = false
    tryError.value = rendered.error || t('prompts.tryRenderFail')
    toast.add({ title: tryError.value, color: 'error' })
    return
  }

  try {
    await streamModelChat(
      [
        { role: 'system', content: rendered.data.content },
        { role: 'user', content: tryMessage.value.trim() },
      ],
      (content) => {
        tryAnswer.value = content
      },
      { model: tryModel.value },
    )
    if (modelChatError.value) {
      tryError.value = modelChatError.value
      toast.add({ title: tryError.value, color: 'error' })
    } else if (!tryAnswer.value) {
      tryError.value = t('prompts.tryEmpty')
    }
  } finally {
    trying.value = false
  }
}

function versionStatusLabel(status: string) {
  if (status === 'published') return t('prompts.published')
  if (status === 'archived') return t('prompts.archived')
  return t('prompts.draft')
}

function versionStatusColor(status: string): 'success' | 'warning' | 'neutral' {
  if (status === 'published') return 'success'
  if (status === 'archived') return 'warning'
  return 'neutral'
}

const doPublish = async (v: PromptVersion) => {
  if (!active.value) return
  const res = await api.publishVersion(v.id)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  if (res.data?.prompt) active.value = res.data.prompt
  await load()
  await openDetail(active.value)
}

const doArchive = async (v: PromptVersion) => {
  if (!active.value) return
  const res = await api.archiveVersion(v.id)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: t('prompts.archiveOk', { n: v.version }), color: 'success' })
  await load()
  await openDetail(active.value)
}

const doRollback = async (v: PromptVersion) => {
  if (!active.value) return
  const res = await api.rollbackVersion(v.id)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  if (res.data?.prompt) active.value = res.data.prompt
  const n = res.data?.current_version?.version
  toast.add({
    title: n ? t('prompts.rollbackOk', { n }) : t('prompts.rollback'),
    color: 'success',
  })
  await load()
  await openDetail(active.value)
}

const doImport = async () => {
  if (importKind.value === 'agent' && !importAgentId.value) return
  if (importKind.value === 'skill' && !importSkillId.value) return
  saving.value = true
  const res = importKind.value === 'skill'
    ? await api.importFromSkill({ skill_id: importSkillId.value })
    : await api.importFromAgent({ agent_id: importAgentId.value })
  saving.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  showImport.value = false
  importAgentId.value = undefined
  importSkillId.value = undefined
  const ver = res.data?.current_version
  toast.add({
    title: ver && ver.version > 1 ? t('prompts.importUpdated') : t('prompts.importCreated'),
    color: 'success',
  })
  await load()
  if (res.data?.prompt) await openDetail(res.data.prompt)
}

const loadAgents = async () => {
  const res = await listAgents()
  const list = Array.isArray(res.data) ? res.data : []
  agentOptions.value = list.map(a => ({ label: a.name, value: a.id }))
}

const loadSkills = async () => {
  const res = await listSkills()
  const list = Array.isArray(res.data) ? res.data : []
  skillOptions.value = list.map(s => ({
    label: s.is_built_in ? `${s.name}` : s.name,
    value: s.id,
  }))
}

const loadModels = async () => {
  const res = await listModels()
  const list = Array.isArray(res.data) ? res.data : []
  modelOptions.value = list.map(m => ({
    label: m.name || m.id,
    value: m.id,
  }))
  if (!tryModel.value && modelOptions.value[0]) {
    tryModel.value = modelOptions.value[0].value
  }
}

const doCreate = async () => {
  if (!form.name.trim()) return
  saving.value = true
  const tags = parseTags(form.tags)
  const res = await api.create({
    name: form.name.trim(),
    description: form.description,
    content: form.content,
    tags: tags.length ? tags : undefined,
  })
  saving.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  showCreate.value = false
  form.name = ''
  form.description = ''
  form.content = ''
  form.tags = ''
  await load()
  if (res.data?.prompt) await openDetail(res.data.prompt)
}

const doVersion = async () => {
  if (!active.value || !verForm.content.trim()) return
  saving.value = true
  const res = await api.createVersion(active.value.id, {
    content: verForm.content.trim(),
    changelog: verForm.changelog,
    publish: verForm.publish,
  })
  saving.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  showVer.value = false
  verForm.changelog = ''
  verForm.publish = true
  await load()
  await openDetail(active.value)
}

const askDelete = (p: Prompt) => {
  deleting.value = p
  deleteVisible.value = true
}

const confirmDelete = async () => {
  if (!deleting.value) return
  deletingLoading.value = true
  const res = await api.remove(deleting.value.id)
  deletingLoading.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  deleteVisible.value = false
  const id = deleting.value.id
  deleting.value = null
  if (active.value?.id === id) closeDetail()
  await load()
}

const askDeleteVersion = (v: PromptVersion) => {
  if (versions.value.length <= 1) {
    toast.add({ title: t('prompts.onlyOneVersion'), color: 'warning' })
    return
  }
  deletingVer.value = v
  deleteVerVisible.value = true
}

const confirmDeleteVersion = async () => {
  if (!deletingVer.value || !active.value) return
  deletingLoading.value = true
  const res = await api.removeVersion(deletingVer.value.id)
  deletingLoading.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  deleteVerVisible.value = false
  compareIds.value = compareIds.value.filter(id => id !== deletingVer.value?.id)
  deletingVer.value = null
  await load()
  await openDetail(active.value)
}

const doSetCurrent = async (v: PromptVersion) => {
  if (!active.value) return
  const res = await api.setCurrentVersion(active.value.id, v.id)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  if (res.data) {
    active.value = res.data
    const idx = items.value.findIndex(x => x.id === res.data!.id)
    if (idx >= 0) items.value[idx] = res.data
  }
}

const toggleCompare = (id: string, on: boolean) => {
  if (on) {
    if (compareIds.value.includes(id)) return
    if (compareIds.value.length >= 2) {
      compareIds.value = [compareIds.value[1]!, id]
      return
    }
    compareIds.value = [...compareIds.value, id]
  } else {
    compareIds.value = compareIds.value.filter(x => x !== id)
  }
}

const openCompare = () => {
  if (compareIds.value.length !== 2) {
    toast.add({ title: t('prompts.compareNeedTwo'), color: 'warning' })
    return
  }
  comparePair.value = compareIds.value
    .map(id => versions.value.find(v => v.id === id))
    .filter((v): v is PromptVersion => !!v)
  if (comparePair.value.length !== 2) {
    toast.add({ title: t('prompts.compareNeedTwo'), color: 'warning' })
    return
  }
  // 保证 pair[0] 为较低版本，行级 diff 更直观
  comparePair.value = [...comparePair.value].sort((a, b) => a.version - b.version)
  compareMode.value = 'line'
  compareVisible.value = true
}

onMounted(() => {
  load()
  loadAgents()
  loadSkills()
  loadModels()
})
</script>

<style scoped>
.header-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.prompt-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.list-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.list-count { font-size: 13px; color: var(--cf-ink-soft); }
.tag-filter { width: 180px; }
.row-click { cursor: pointer; }
.row-click:hover { background: color-mix(in oklab, var(--cf-ink) 4%, transparent); }
.name { font-weight: 600; }
.detail-head { margin-bottom: 16px; }
.detail-head h2 { margin: 0 0 4px; font-size: 18px; }
.source-line {
  margin: 0 0 6px;
  font-size: 0.8125rem;
  font-weight: 550;
  color: var(--cf-accent-ink, var(--cf-ink-soft));
}
.block { margin-bottom: 16px; padding: 16px; }
.block-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 12px; flex-wrap: wrap; }
.block-head h3 { margin: 0; font-size: 15px; }
.block-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.compare-hint { margin: 0 0 12px; font-size: 12px; }
.compare-wrap { display: flex; flex-direction: column; gap: 12px; }
.compare-mode { display: flex; gap: 8px; flex-wrap: wrap; }
.diff-panel { display: flex; flex-direction: column; gap: 8px; }
.diff-body {
  max-height: 60vh;
  overflow: auto;
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 12px;
  line-height: 1.45;
}
.diff-row {
  display: grid;
  grid-template-columns: 40px 40px 16px 1fr;
  gap: 4px;
  padding: 0 6px;
  white-space: pre-wrap;
  word-break: break-word;
}
.diff-row[data-op='add'] { background: color-mix(in oklab, #16a34a 12%, transparent); }
.diff-row[data-op='del'] { background: color-mix(in oklab, #dc2626 12%, transparent); }
.diff-no {
  color: var(--cf-ink-soft);
  text-align: right;
  user-select: none;
}
.diff-sign { text-align: center; user-select: none; }
.diff-row[data-op='add'] .diff-sign { color: #16a34a; }
.diff-row[data-op='del'] .diff-sign { color: #dc2626; }
.diff-text {
  margin: 0;
  font: inherit;
  white-space: pre-wrap;
  word-break: break-word;
}
.ver-card {
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 10px;
}
.ver-card.current {
  border-color: color-mix(in oklab, var(--cf-accent, #2563eb) 45%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-accent, #2563eb) 4%, transparent);
}
.ver-top { display: flex; gap: 10px; align-items: center; margin-bottom: 8px; flex-wrap: wrap; }
.ver-actions { margin-left: auto; display: flex; gap: 6px; align-items: center; }
.mono { font-family: ui-monospace, monospace; font-size: 11px; }
.content {
  margin: 0;
  white-space: pre-wrap;
  font-size: 13px;
  max-height: 200px;
  overflow: auto;
}
.content.preview { max-height: 140px; background: color-mix(in oklab, var(--cf-ink) 3%, transparent); padding: 8px; border-radius: 6px; }
.vars-box { margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--cf-line); }
.vars-head { font-size: 12px; font-weight: 600; margin-bottom: 8px; }
.vars-row { display: flex; gap: 8px; align-items: center; margin-bottom: 6px; }
.vars-row code { font-size: 12px; min-width: 80px; }
.var-input { flex: 1; }
.preview-label { font-size: 12px; color: var(--cf-ink-soft); margin: 8px 0 4px; }
.modal-body { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.cf-form-inline .field { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); column-gap: 12px; row-gap: 6px; align-items: start; }
.cf-form-inline .field > :not(.field__label) { grid-column: 2; min-width: 0; }
.cf-form-inline .field__label { grid-column: 1; grid-row: 1; padding-top: 7px; font-size: 0.875rem; font-weight: 500; }
.modal-body h3 { margin: 0; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
.delete-text { margin: 0; line-height: 1.5; }
.compare-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
@media (max-width: 720px) {
  .compare-grid { grid-template-columns: 1fr; }
}
.compare-label { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
.compare-body { max-height: 60vh; border: 1px solid var(--cf-line); border-radius: 8px; padding: 10px; }
.usage-list { margin: 0; padding-left: 18px; font-size: 13px; }
.usage-list li { margin-bottom: 4px; }
.try-hint { margin: 0 0 12px; font-size: 12px; }
.try-form { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
.try-select { min-width: 160px; flex: 1; }
.try-answer { margin-top: 12px; }
.try-answer-label { font-size: 12px; font-weight: 600; margin-bottom: 6px; }
.try-answer-body {
  max-height: 280px;
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  padding: 10px;
  background: color-mix(in oklab, var(--cf-ink) 3%, transparent);
}
.try-error { margin: 8px 0 0; font-size: 13px; color: var(--ui-error, #dc2626); }
</style>
