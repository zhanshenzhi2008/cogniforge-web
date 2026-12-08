<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('evals.title') }}</h1>
        <p class="cf-page-sub">{{ t('evals.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfButton
          v-if="activeSuite"
          tone="secondary"
          icon="i-lucide-arrow-left"
          @click="closeSuite"
        >
          {{ t('evals.back') }}
        </CfButton>
        <CfViewModeToggle v-if="!activeSuite" v-model="viewMode" storage-key="cf-evals-view" />
        <CfButton v-if="!activeSuite" tone="primary" icon="i-lucide-plus" @click="showCreate = true">
          {{ t('evals.new') }}
        </CfButton>
      </div>
    </div>

    <!-- 列表 -->
    <template v-if="!activeSuite">
      <div class="list-toolbar">
        <span class="list-count">{{ t('evals.count', { n: suites.length }) }}</span>
      </div>
      <CfLoadingState v-if="loading" />
      <CfEmptyState
        v-else-if="suites.length === 0"
        icon="i-lucide-clipboard-check"
        :message="t('evals.empty')"
      />
      <div v-else-if="viewMode === 'card'" class="eval-grid">
        <CfResourceCard
          v-for="s in suites"
          :key="s.id"
          icon="i-lucide-clipboard-check"
          :title="s.name"
          :description="s.description || t('common.noDesc')"
          :meta="d(s.updated_at)"
          @click="openSuite(s)"
        >
          <template #actions>
            <CfButton
              tone="icon-danger"
              icon="i-lucide-trash-2"
              :tip="t('common.delete')"
              @click="askDelete(s)"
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
              <th>{{ t('common.updatedAt') }}</th>
              <th class="cf-col-actions">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in suites" :key="s.id" class="row-click" @click="openSuite(s)">
              <td class="name">{{ s.name }}</td>
              <td class="cf-muted">{{ s.description || '—' }}</td>
              <td class="cf-muted">{{ d(s.updated_at) }}</td>
              <td @click.stop>
                <CfButton
                  tone="icon-danger"
                  icon="i-lucide-trash-2"
                  :tip="t('common.delete')"
                  @click="askDelete(s)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- 详情：用例 + 运行 -->
    <template v-else>
      <div class="detail-head">
        <h2>{{ activeSuite.name }}</h2>
        <p class="cf-muted">{{ activeSuite.description }}</p>
      </div>

      <section class="cf-panel block">
        <div class="block-head">
          <h3>{{ t('evals.cases') }}</h3>
          <CfButton tone="secondary" icon="i-lucide-plus" @click="showCase = true">
            {{ t('evals.addCase') }}
          </CfButton>
        </div>
        <div v-if="cases.length === 0" class="cf-state compact">
          <p>{{ t('evals.noCases') }}</p>
        </div>
        <table v-else class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('evals.input') }}</th>
              <th>{{ t('evals.expected') }}</th>
              <th>{{ t('evals.judge') }}</th>
              <th class="cf-col-actions">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in cases" :key="c.id">
              <td>{{ c.input }}</td>
              <td class="cf-muted">{{ c.expected || '—' }}</td>
              <td><UBadge size="sm" variant="subtle">{{ c.judge_type }}</UBadge></td>
              <td>
                <CfButton
                  tone="icon-danger"
                  icon="i-lucide-trash-2"
                  :tip="t('common.delete')"
                  @click="removeCase(c.id)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="cf-panel block">
        <div class="block-head">
          <h3>{{ t('evals.run') }}</h3>
        </div>
        <div class="run-form">
          <USelect
            v-model="runTargetType"
            :items="targetOptions"
            value-key="value"
            class="target-type"
          />
          <template v-if="runTargetType === 'prompt'">
            <USelect
              v-if="promptOptions.length"
              v-model="selectedPromptId"
              :items="promptOptions"
              value-key="value"
              class="prompt-pick"
              :placeholder="t('evals.pickPrompt')"
            />
            <USelect
              v-if="versionOptions.length"
              v-model="runTargetId"
              :items="versionOptions"
              value-key="value"
              class="prompt-pick"
              :placeholder="t('evals.pickVersion')"
            />
            <USelect
              v-model="runModel"
              :items="modelOptions"
              value-key="value"
              class="prompt-pick"
              :placeholder="t('evals.pickChatModel')"
            />
            <p v-if="modelOptions.length === 0" class="param-hint full">{{ t('evals.noModels') }}</p>
            <p v-if="promptOptions.length === 0" class="param-hint full">{{ t('evals.noPrompts') }}</p>
          </template>
          <template v-else-if="runTargetType === 'model'">
            <USelect
              v-model="runTargetId"
              :items="modelOptions"
              value-key="value"
              class="prompt-pick"
              :placeholder="t('evals.pickChatModel')"
            />
            <p v-if="modelOptions.length === 0" class="param-hint full">{{ t('evals.noModels') }}</p>
          </template>
          <template v-else-if="runTargetType === 'knowledge'">
            <UInput
              v-model="runTargetId"
              class="w-full"
              :placeholder="t('evals.kbIdPh')"
            />
          </template>
          <UInput
            v-else
            v-model="runTargetId"
            class="w-full"
            :placeholder="t('evals.agentIdPh')"
          />
          <CfButton
            tone="primary"
            icon="i-lucide-play"
            :loading="running"
            :disabled="!canRun"
            @click="doRun"
          >
            {{ running ? t('evals.running') : t('evals.run') }}
          </CfButton>
        </div>
        <UTextarea
          v-model="runSystemPrompt"
          class="w-full sys-prompt"
          :rows="3"
          :placeholder="t('evals.systemPromptPh')"
        />
        <p class="param-hint">{{ t('evals.systemPrompt') }}</p>
        <PromptVarForm
          v-if="runTargetType === 'prompt'"
          v-model="runVars"
          :defs="runVarDefs"
          :hint="t('evals.variablesFormHint')"
          :empty-text="t('evals.variablesNone')"
          :placeholder="t('prompts.varsPh')"
          :required-label="t('prompts.varRequired')"
        />
        <template v-else-if="runTargetType === 'agent'">
          <UTextarea
            v-model="runVariablesJson"
            class="w-full sys-prompt"
            :rows="2"
            placeholder='{"brand":"CogniForge"}'
          />
          <p class="param-hint">{{ t('evals.variablesHint') }}</p>
        </template>

        <div v-if="lastRun" class="run-summary">
          <UBadge color="primary" variant="subtle">
            {{ t('evals.score') }}: {{ (lastRun.score * 100).toFixed(0) }}%
          </UBadge>
          <span class="cf-muted">
            {{ t('evals.passFail', { p: lastRun.pass_count, f: lastRun.fail_count, s: lastRun.skip_count }) }}
          </span>
          <UInput v-model="compareRunId" class="w-40" :placeholder="t('evals.compareRunId')" size="sm" />
          <CfButton tone="secondary" size="sm" :loading="comparing" :disabled="!compareRunId.trim()" @click="doCompare">
            {{ t('evals.compare') }}
          </CfButton>
        </div>

        <div v-if="compareDelta" class="run-summary">
          <span class="cf-muted">{{ t('evals.compareDelta') }}: {{ JSON.stringify(compareDelta) }}</span>
        </div>

        <div v-if="lastResults.length" class="results">
          <div v-for="r in lastResults" :key="r.id" class="result-card">
            <div class="result-top">
              <UBadge
                size="sm"
                variant="subtle"
                :color="r.status === 'pass' ? 'success' : r.status === 'fail' || r.status === 'error' ? 'error' : 'neutral'"
              >
                {{ r.status }}
              </UBadge>
              <span class="cf-muted">{{ r.latency_ms }}ms</span>
            </div>
            <p v-if="r.detail && (r.detail.recall_at_k != null)" class="cf-muted">
              recall@K={{ r.detail.recall_at_k }} · chars={{ r.detail.context_chars_at_k }} ·
              overlap={{ r.detail.overlapping_pairs_at_k }} · broken={{ r.detail.broken_recall_at_k }}
            </p>
            <p class="actual-label">{{ t('evals.actual') }}</p>
            <pre class="actual">{{ r.actual_output || '—' }}</pre>
          </div>
        </div>
      </section>
    </template>

    <CfModal v-model:open="showCreate">
      <template #content>
        <div class="modal-body">
          <h3>{{ t('evals.createTitle') }}</h3>
          <UInput v-model="form.name" :placeholder="t('evals.namePh')" class="w-full" />
          <UTextarea v-model="form.description" :placeholder="t('evals.descPh')" class="w-full" :rows="3" />
          <div class="modal-actions">
            <CfButton tone="secondary" @click="showCreate = false">{{ t('common.cancel') }}</CfButton>
            <CfButton tone="primary" :loading="saving" @click="createSuite">{{ t('common.create') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfModal v-model:open="showCase">
      <template #content>
        <div class="modal-body">
          <h3>{{ t('evals.addCase') }}</h3>
          <UTextarea v-model="caseForm.input" :placeholder="t('evals.input')" class="w-full" :rows="2" />
          <UInput v-model="caseForm.expected" :placeholder="t('evals.expected')" class="w-full" />
          <USelect
            v-model="caseForm.judge_type"
            :items="judgeOptions"
            value-key="value"
            class="w-full"
          />
          <template v-if="caseForm.judge_type === 'contains'">
            <USelect
              v-model="caseForm.contains_mode"
              :items="containsModeOptions"
              value-key="value"
              class="w-full"
            />
          </template>
          <template v-if="caseForm.judge_type === 'llm_judge'">
            <UInput
              v-model.number="caseForm.threshold"
              type="number"
              :min="0"
              :max="1"
              :step="0.05"
              class="w-full"
              :placeholder="t('evals.judgeThreshold')"
            />
            <UInput
              v-model="caseForm.judge_model"
              class="w-full"
              :placeholder="t('evals.judgeModel')"
            />
          </template>
          <UInput
            v-model="caseForm.expected_document_ids"
            class="w-full"
            :placeholder="t('evals.expectedDocIds')"
          />
          <div class="modal-actions">
            <CfButton tone="secondary" @click="showCase = false">{{ t('common.cancel') }}</CfButton>
            <CfButton tone="primary" :loading="saving" @click="addCase">{{ t('common.create') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="deleteSuiteOpen"
      :message="t('evals.deleteText', { name: pendingSuite?.name ?? '' })"
      :loading="deletingSuite"
      @confirm="confirmDeleteSuite"
    />
    <CfConfirmModal
      v-model:open="deleteCaseOpen"
      :message="t('evals.deleteCaseText')"
      :loading="deletingCase"
      @confirm="confirmDeleteCase"
    />
  </div>
</template>

<script setup lang="ts">
import type { EvalCase, EvalResult, EvalRun, EvalSuite } from '@/composables/useEvals'
import type { PromptVarDef } from '@/composables/usePrompts'
import type { ViewMode } from '@/components/CfViewModeToggle.vue'
import { buildVariableMap, initVarFormValues, missingRequiredVars } from '@/utils/promptVars'

const { t, d } = useLocale()
const toast = useToast()
const api = useEvals()

const loading = ref(true)
const viewMode = ref<ViewMode>('card')
const saving = ref(false)
const running = ref(false)
const suites = ref<EvalSuite[]>([])
const activeSuite = ref<EvalSuite | null>(null)
const cases = ref<EvalCase[]>([])
const showCreate = ref(false)
const showCase = ref(false)
const form = reactive({ name: '', description: '' })
const caseForm = reactive({
  input: '',
  expected: '',
  judge_type: 'contains',
  contains_mode: 'any',
  threshold: 0.6,
  judge_model: '',
  expected_document_ids: '',
})
const judgeOptions = [
  { label: 'contains', value: 'contains' },
  { label: 'exact', value: 'exact' },
  { label: 'llm_judge', value: 'llm_judge' },
]
const containsModeOptions = [
  { label: 'any', value: 'any' },
  { label: 'all', value: 'all' },
]
const promptApi = usePrompts()
const { list: listModels } = useModels()
const runTargetType = ref<'model' | 'agent' | 'prompt' | 'knowledge'>('model')
const runTargetId = ref('')
const runModel = ref('')
const runSystemPrompt = ref('')
const runVariablesJson = ref('')
const runVarDefs = ref<PromptVarDef[]>([])
const runVars = ref<Record<string, string>>({})
const selectedPromptId = ref('')
const promptList = ref<{ id: string; name: string }[]>([])
const versionList = ref<{ id: string; version: number; changelog?: string }[]>([])
const modelOptions = ref<{ label: string; value: string }[]>([])
const compareRunId = ref('')
const comparing = ref(false)
const compareDelta = ref<Record<string, number> | null>(null)
const targetOptions = [
  { label: 'model', value: 'model' },
  { label: 'agent', value: 'agent' },
  { label: 'prompt', value: 'prompt' },
  { label: 'knowledge', value: 'knowledge' },
]
const promptOptions = computed(() =>
  promptList.value.map(p => ({ label: p.name, value: p.id })),
)
const versionOptions = computed(() =>
  versionList.value.map(v => ({
    label: v.changelog ? `v${v.version} · ${v.changelog}` : `v${v.version}`,
    value: v.id,
  })),
)
const canRun = computed(() => {
  if (!runTargetId.value.trim() || cases.value.length === 0) return false
  if (runTargetType.value === 'prompt' && !runModel.value.trim()) return false
  return true
})
const lastRun = ref<EvalRun | null>(null)
const lastResults = ref<EvalResult[]>([])

const ensureDefaultModelPick = () => {
  const first = modelOptions.value[0]?.value || ''
  if (!first) return
  if (runTargetType.value === 'model' && !runTargetId.value) {
    runTargetId.value = first
  }
  if (runTargetType.value === 'prompt' && !runModel.value) {
    runModel.value = first
  }
}

const loadModels = async () => {
  const res = await listModels()
  modelOptions.value = (res.data || []).map(m => ({
    label: m.name || m.id,
    value: m.id,
  }))
  ensureDefaultModelPick()
}

const loadPromptCatalog = async () => {
  const res = await promptApi.list()
  if (res.error) {
    promptList.value = []
    return
  }
  promptList.value = (res.data || []).map(p => ({ id: p.id, name: p.name }))
}

watch(runTargetType, async (tt) => {
  runTargetId.value = ''
  selectedPromptId.value = ''
  versionList.value = []
  runVarDefs.value = []
  runVars.value = {}
  runVariablesJson.value = ''
  if (tt === 'prompt') {
    await Promise.all([loadPromptCatalog(), loadModels()])
  } else if (tt === 'model') {
    await loadModels()
  }
})

watch(selectedPromptId, async (pid) => {
  runTargetId.value = ''
  versionList.value = []
  runVarDefs.value = []
  runVars.value = {}
  if (!pid) return
  const [verRes, one] = await Promise.all([
    promptApi.listVersions(pid),
    promptApi.getOne(pid),
  ])
  versionList.value = (verRes.data || []).map(v => ({
    id: v.id,
    version: v.version,
    changelog: v.changelog,
  }))
  if (versionList.value[0]) {
    runTargetId.value = versionList.value[0].id
  }
  const defs = (one.data?.prompt?.variables || [])
    .map(v => ({ ...v }))
    .filter(v => !!v.name?.trim())
  runVarDefs.value = defs
  runVars.value = initVarFormValues(defs)
})

const loadSuites = async () => {
  loading.value = true
  const res = await api.listSuites()
  loading.value = false
  if (res.error) {
    toast.add({ title: t('evals.listFail'), description: res.error, color: 'error' })
    return
  }
  suites.value = res.data || []
}

const openSuite = async (s: EvalSuite) => {
  activeSuite.value = s
  lastRun.value = null
  lastResults.value = []
  runTargetType.value = 'model'
  runTargetId.value = ''
  runModel.value = ''
  selectedPromptId.value = ''
  versionList.value = []
  runVarDefs.value = []
  runVars.value = {}
  runVariablesJson.value = ''
  const [res] = await Promise.all([
    api.listCases(s.id),
    loadModels(),
  ])
  cases.value = res.data || []
}

const closeSuite = () => {
  activeSuite.value = null
  cases.value = []
}

const createSuite = async () => {
  if (!form.name.trim()) return
  saving.value = true
  const res = await api.createSuite({ name: form.name.trim(), description: form.description })
  saving.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  showCreate.value = false
  form.name = ''
  form.description = ''
  await loadSuites()
  if (res.data) await openSuite(res.data)
}

const deleteSuiteOpen = ref(false)
const deletingSuite = ref(false)
const pendingSuite = ref<EvalSuite | null>(null)

const askDelete = (s: EvalSuite) => {
  pendingSuite.value = s
  deleteSuiteOpen.value = true
}

const confirmDeleteSuite = async () => {
  if (!pendingSuite.value) return
  deletingSuite.value = true
  try {
    const res = await api.deleteSuite(pendingSuite.value.id)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    deleteSuiteOpen.value = false
    const id = pendingSuite.value.id
    pendingSuite.value = null
    if (activeSuite.value?.id === id) closeSuite()
    await loadSuites()
  } finally {
    deletingSuite.value = false
  }
}

const addCase = async () => {
  if (!activeSuite.value || !caseForm.input.trim()) return
  saving.value = true
  const judge_config: Record<string, unknown> = {}
  if (caseForm.judge_type === 'contains') {
    judge_config.match = caseForm.contains_mode || 'any'
    judge_config.mode = caseForm.contains_mode || 'any'
  }
  if (caseForm.judge_type === 'llm_judge') {
    judge_config.threshold = Number(caseForm.threshold) || 0.6
    if (caseForm.judge_model.trim()) judge_config.model = caseForm.judge_model.trim()
  }
  const docs = caseForm.expected_document_ids
    .split(/[,，\s]+/)
    .map(s => s.trim())
    .filter(Boolean)
  if (docs.length) judge_config.expected_document_ids = docs
  const res = await api.createCase(activeSuite.value.id, {
    input: caseForm.input.trim(),
    expected: caseForm.expected,
    judge_type: caseForm.judge_type,
    judge_config,
  })
  saving.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  showCase.value = false
  caseForm.input = ''
  caseForm.expected = ''
  caseForm.judge_type = 'contains'
  caseForm.contains_mode = 'any'
  caseForm.threshold = 0.6
  caseForm.judge_model = ''
  caseForm.expected_document_ids = ''
  const list = await api.listCases(activeSuite.value.id)
  cases.value = list.data || []
}

const doCompare = async () => {
  if (!lastRun.value || !compareRunId.value.trim()) return
  comparing.value = true
  try {
    const res = await api.compareRuns(lastRun.value.id, compareRunId.value.trim())
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    compareDelta.value = (res.data as any)?.metric_delta || null
  } finally {
    comparing.value = false
  }
}

const deleteCaseOpen = ref(false)
const deletingCase = ref(false)
const pendingCaseId = ref<string | null>(null)

const removeCase = (id: string) => {
  pendingCaseId.value = id
  deleteCaseOpen.value = true
}

const confirmDeleteCase = async () => {
  if (!pendingCaseId.value) return
  deletingCase.value = true
  try {
    const res = await api.deleteCase(pendingCaseId.value)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    deleteCaseOpen.value = false
    pendingCaseId.value = null
    if (activeSuite.value) {
      const list = await api.listCases(activeSuite.value.id)
      cases.value = list.data || []
    }
  } finally {
    deletingCase.value = false
  }
}

const doRun = async () => {
  if (!activeSuite.value || !canRun.value) return
  running.value = true
  const body: {
    target_type: string
    target_id: string
    model?: string
    system_prompt?: string
    variables?: Record<string, string>
  } = {
    target_type: runTargetType.value,
    target_id: runTargetId.value.trim(),
  }
  if (runTargetType.value === 'prompt') {
    body.model = runModel.value.trim()
  }
  if (runSystemPrompt.value.trim()) {
    body.system_prompt = runSystemPrompt.value.trim()
  }
  if (runTargetType.value === 'prompt') {
    const missing = missingRequiredVars(runVarDefs.value, runVars.value)
    if (missing.length) {
      toast.add({
        title: t('prompts.tryMissingVars', { names: missing.join(', ') }),
        color: 'warning',
      })
      running.value = false
      return
    }
    const vars = buildVariableMap(runVarDefs.value, runVars.value)
    if (Object.keys(vars).length) body.variables = vars
  } else if (runVariablesJson.value.trim()) {
    try {
      body.variables = JSON.parse(runVariablesJson.value.trim()) as Record<string, string>
    } catch {
      toast.add({ title: t('evals.variablesInvalid'), color: 'error' })
      running.value = false
      return
    }
  }
  const res = await api.createRun(activeSuite.value.id, body)
  running.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  lastRun.value = res.data?.run || null
  lastResults.value = res.data?.results || []
}

onMounted(loadSuites)
</script>

<style scoped>
.header-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.eval-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}
.list-toolbar { margin-bottom: 10px; }
.list-count { font-size: 13px; color: var(--cf-ink-soft); }
.row-click { cursor: pointer; }
.row-click:hover { background: color-mix(in oklab, var(--cf-ink) 4%, transparent); }
.name { font-weight: 600; }
.detail-head { margin-bottom: 16px; }
.detail-head h2 { margin: 0 0 4px; font-size: 18px; }
.block { margin-bottom: 16px; padding: 16px; }
.block-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.block-head h3 { margin: 0; font-size: 15px; }
.cf-state.compact { padding: 24px; }
.run-form { display: flex; gap: 10px; align-items: center; margin-bottom: 12px; flex-wrap: wrap; }
.target-type { width: 120px; flex-shrink: 0; }
.prompt-pick { min-width: 160px; flex: 1; }
.sys-prompt { margin-bottom: 4px; }
.param-hint { font-size: 11px; color: var(--cf-ink-soft); margin: 0 0 12px; }
.param-hint.full { width: 100%; flex-basis: 100%; margin: 0; }
.run-summary { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; }
.results { display: flex; flex-direction: column; gap: 10px; }
.result-card {
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  padding: 10px 12px;
}
.result-top { display: flex; justify-content: space-between; margin-bottom: 6px; }
.actual-label { margin: 0; font-size: 11px; color: var(--cf-ink-soft); }
.actual {
  margin: 4px 0 0;
  white-space: pre-wrap;
  font-size: 13px;
  max-height: 160px;
  overflow: auto;
}
.modal-body { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.modal-body h3 { margin: 0; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
