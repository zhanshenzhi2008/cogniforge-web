<template>
  <div class="cf-page">
    <div class="cf-page-header">
      <div>
        <h1 class="cf-page-title">{{ t('teams.title') }}</h1>
        <p class="cf-page-sub">{{ t('teams.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfViewModeToggle v-model="viewMode" storage-key="cf-teams-view" />
        <UButton v-if="hasPermission(PERM.multiagentCreate)" color="primary" @click="showCreate = true">
          {{ t('teams.new') }}
        </UButton>
      </div>
    </div>

    <AgentsSectionTabs />

    <div v-if="!loading && teams.length > 0" class="list-toolbar">
      <div class="list-toolbar__filters">
        <UInput
          v-model="searchQuery"
          class="search-input"
          icon="i-lucide-search"
          :placeholder="t('teams.searchPh')"
        />
        <USelect
          v-model="statusFilter"
          class="status-filter"
          :items="statusFilterOptions"
          value-key="value"
        />
        <USelect
          v-model="modeFilter"
          class="mode-filter"
          :items="modeFilterOptions"
          value-key="value"
        />
      </div>
      <div class="list-toolbar__meta">
        <details class="canvas-tip">
          <summary>{{ t('teams.canvasGuideSummary') }}</summary>
          <p>{{ t('teams.canvasGuide') }}</p>
        </details>
        <span class="list-count">{{ teamsCountLabel }}</span>
      </div>
    </div>

    <div v-if="loading" class="cf-panel">
      <CfLoadingState />
    </div>
    <div v-else-if="teams.length === 0" class="cf-panel">
      <CfEmptyState :icon="CF_ICONS.team" :message="t('teams.empty')">
        <template #action>
          <UButton v-if="hasPermission(PERM.multiagentCreate)" color="primary" @click="showCreate = true">
            {{ t('teams.new') }}
          </UButton>
        </template>
      </CfEmptyState>
    </div>
    <div v-else-if="filteredTeams.length === 0" class="cf-panel">
      <CfEmptyState :icon="CF_ICONS.team" :message="t('teams.filterEmpty')" />
    </div>
    <div v-else-if="viewMode === 'card'" class="team-grid">
      <CfResourceCard
        v-for="team in filteredTeams"
        :key="team.id"
        :icon="CF_ICONS.team"
        :title="team.name"
        :description="team.description || t('teams.noDesc')"
        :meta="memberMeta(team)"
        @click="openPreview(team)"
      >
        <template #badges>
          <UBadge variant="subtle" color="neutral" size="sm">{{ modeLabel(team.mode) }}</UBadge>
          <UBadge
            size="sm"
            variant="subtle"
            :color="isTeamActive(team) ? 'success' : 'neutral'"
          >
            {{ isTeamActive(team) ? t('common.enabled') : t('common.disabled') }}
          </UBadge>
          <UBadge
            v-if="isWorkerRetry(team)"
            variant="subtle"
            color="warning"
            size="sm"
            :title="t('teams.workerRetryHint')"
          >
            {{ t('teams.workerRetryBadge') }}
          </UBadge>
          <UBadge
            v-if="isWorkerAutoHandoff(team)"
            variant="subtle"
            color="info"
            size="sm"
            :title="t('teams.workerHandoffHint')"
          >
            {{ t('teams.workerHandoffBadge') }}
          </UBadge>
        </template>
        <template #actions>
          <CfButton
            tone="icon"
            icon="i-lucide-message-square"
            :tip="isTeamActive(team) ? t('teams.preview') : t('teams.inactiveBlocked')"
            :disabled="!isTeamActive(team)"
            @click="openPreview(team)"
          />
          <CfButton
            tone="icon-accent"
            icon="i-lucide-pencil"
            :tip="t('teams.edit')"
            @click="openEdit(team)"
          />
          <CfButton
            tone="icon"
            icon="i-lucide-workflow"
            :tip="flowActionTitle(team) || flowActionLabel(team)"
            :loading="expandingId === team.id"
            :disabled="!team.workflow_id && !isTeamActive(team)"
            @click="expandPipeline(team)"
          />
          <CfButton
            tone="icon"
            icon="i-lucide-git-fork"
            :tip="!isTeamActive(team) ? t('teams.inactiveBlocked') : t('teams.genParallelHint')"
            :loading="expandingParallelId === team.id"
            :disabled="!isTeamActive(team) || !(team.member_agent_ids || []).length"
            @click="expandParallel(team)"
          />
          <UDropdownMenu :items="cardMoreItems(team)">
            <CfButton tone="icon" icon="i-lucide-ellipsis" :tip="t('common.more')" />
          </UDropdownMenu>
        </template>
      </CfResourceCard>
    </div>
    <div v-else class="cf-panel">
      <div class="cf-table-wrap">
        <table class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('common.name') }}</th>
              <th>{{ t('teams.mode') }}</th>
              <th>{{ t('common.description') }}</th>
              <th>{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="team in filteredTeams" :key="team.id">
              <td>
                <div class="team-name-cell">
                  <span class="name">{{ team.name }}</span>
                  <span class="cf-muted text-xs">{{ memberMeta(team) }}</span>
                </div>
              </td>
              <td>
                <div class="team-mode-cell">
                  <UBadge variant="subtle" color="neutral" size="sm">{{ modeLabel(team.mode) }}</UBadge>
                  <UBadge
                    size="sm"
                    variant="subtle"
                    :color="isTeamActive(team) ? 'success' : 'neutral'"
                  >
                    {{ isTeamActive(team) ? t('common.enabled') : t('common.disabled') }}
                  </UBadge>
                  <UBadge
                    v-if="isWorkerRetry(team)"
                    variant="subtle"
                    color="warning"
                    size="sm"
                  >
                    {{ t('teams.workerRetryBadge') }}
                  </UBadge>
                  <UBadge
                    v-if="isWorkerAutoHandoff(team)"
                    variant="subtle"
                    color="info"
                    size="sm"
                  >
                    {{ t('teams.workerHandoffBadge') }}
                  </UBadge>
                </div>
              </td>
              <td class="cf-muted">{{ team.description || '—' }}</td>
              <td>
                <div class="team-list-actions">
                  <UButton
                    size="sm"
                    variant="ghost"
                    :loading="statusUpdatingId === team.id"
                    :title="isTeamActive(team) ? t('teams.disable') : t('teams.enable')"
                    @click="toggleTeamStatus(team)"
                  >
                    {{ isTeamActive(team) ? t('common.disabled') : t('common.enabled') }}
                  </UButton>
                  <UButton size="sm" variant="ghost" :title="t('teams.edit')" @click="openEdit(team)">
                    {{ t('common.edit') }}
                  </UButton>
                  <UButton size="sm" variant="ghost" :title="t('teams.editLimits')" @click="openLimits(team)">
                    {{ t('teams.limits') }}
                  </UButton>
                  <UButton
                    size="sm"
                    variant="ghost"
                    :title="t('teams.clone')"
                    :loading="cloningId === team.id"
                    @click="cloneTeam(team)"
                  >
                    {{ t('common.copy') }}
                  </UButton>
                  <UButton
                    size="sm"
                    variant="soft"
                    :disabled="!isTeamActive(team)"
                    :title="isTeamActive(team) ? t('teams.preview') : t('teams.inactiveBlocked')"
                    @click="openPreview(team)"
                  >
                    {{ t('teams.preview') }}
                  </UButton>
                  <UButton
                    size="sm"
                    :variant="needsCanvas(team.mode) ? 'outline' : 'ghost'"
                    :loading="expandingId === team.id"
                    :disabled="!team.workflow_id && !isTeamActive(team)"
                    :title="flowActionTitle(team)"
                    @click="expandPipeline(team)"
                  >
                    {{ flowActionLabel(team) }}
                  </UButton>
                  <UButton
                    v-if="team.workflow_id"
                    size="sm"
                    variant="ghost"
                    icon="i-lucide-refresh-cw"
                    :loading="expandingId === team.id"
                    :disabled="!isTeamActive(team)"
                    :title="isTeamActive(team) ? t('teams.regenPipelineTip') : t('teams.inactiveBlocked')"
                    @click="askRegenPipeline(team, 'linear')"
                  >
                    {{ t('teams.regenPipeline') }}
                  </UButton>
                  <UButton
                    size="sm"
                    :variant="needsCanvas(team.mode) ? 'outline' : 'ghost'"
                    :loading="expandingParallelId === team.id"
                    :disabled="!isTeamActive(team) || !(team.member_agent_ids || []).length"
                    :title="!isTeamActive(team) ? t('teams.inactiveBlocked') : t('teams.genParallelHint')"
                    @click="expandParallel(team)"
                  >
                    {{ t('teams.genParallel') }}
                  </UButton>
                  <UButton size="sm" color="error" variant="ghost" @click="askDelete(team)">
                    {{ t('common.delete') }}
                  </UButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <CfModal
      v-model:open="showCreate"
      :title="t('teams.new')"
      :ui="{ content: 'sm:max-w-md' }"
    >
      <template #body>
        <div class="space-y-3">
          <UFormField :label="t('common.name')" orientation="horizontal">
            <UInput v-model="form.name" class="w-full" />
          </UFormField>
          <UFormField :label="t('teams.mode')" orientation="horizontal">
            <USelect v-model="form.mode" :items="modeItems" class="w-full" :portal="false" />
          </UFormField>
          <p class="text-xs opacity-65">{{ modeCanvasHint(form.mode) }}</p>
          <UFormField :label="t('teams.supervisor')" orientation="horizontal">
            <USelect v-model="form.supervisor_agent_id" :items="agentItems" class="w-full" :portal="false" />
          </UFormField>
          <UFormField :label="t('teams.workerAgents')" orientation="horizontal">
            <USelect
              v-model="form.member_agent_ids"
              :items="agentItems"
              multiple
              class="w-full"
              :portal="false"
            />
          </UFormField>
          <UFormField :label="t('common.description')" orientation="horizontal">
            <UTextarea v-model="form.description" :rows="2" class="w-full" />
          </UFormField>
          <div class="limits-row">
            <UFormField :label="t('teams.maxDepth')">
              <UInput v-model.number="form.max_depth" type="number" :min="1" :max="32" class="w-full" />
            </UFormField>
            <UFormField :label="t('teams.maxSteps')">
              <UInput v-model.number="form.max_steps" type="number" :min="1" :max="200" class="w-full" />
            </UFormField>
          </div>
          <p class="text-xs opacity-65">{{ t('teams.limitsHint') }}</p>
          <UCheckbox
            v-model="form.worker_retry_once"
            :label="t('teams.workerRetry')"
          />
          <p class="text-xs opacity-65">{{ t('teams.workerRetryHint') }}</p>
          <UCheckbox
            v-model="form.worker_auto_handoff"
            :label="t('teams.workerHandoff')"
          />
          <p class="text-xs opacity-65">{{ t('teams.workerHandoffHint') }}</p>
          <UFormField v-if="form.worker_auto_handoff" :label="t('teams.workerFallbackIds')" orientation="horizontal">
            <USelect
              v-model="form.worker_fallback_agent_ids"
              :items="createFallbackItems"
              multiple
              class="w-full"
              :placeholder="t('teams.workerFallbackIdsPh')"
              :portal="false"
            />
          </UFormField>
        </div>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="secondary" icon="i-lucide-x" @click="showCreate = false">
              {{ t('common.cancel') }}
            </CfButton>
            <CfButton tone="primary" icon="i-lucide-plus" :loading="creating" @click="submitCreate">
              {{ t('common.create') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfModal
      v-model:open="showEdit"
      :title="`${t('teams.edit')} · ${editEditing?.name || ''}`"
      :ui="{ content: 'sm:max-w-md' }"
    >
      <template #body>
        <div class="space-y-3">
          <UFormField :label="t('common.name')" orientation="horizontal">
            <UInput v-model="editForm.name" class="w-full" />
          </UFormField>
          <UFormField :label="t('teams.mode')" orientation="horizontal">
            <USelect v-model="editForm.mode" :items="modeItems" class="w-full" :portal="false" />
          </UFormField>
          <p class="text-xs opacity-65">{{ modeCanvasHint(editForm.mode) }}</p>
          <UFormField :label="t('teams.supervisor')" orientation="horizontal">
            <USelect v-model="editForm.supervisor_agent_id" :items="agentItems" class="w-full" :portal="false" />
          </UFormField>
          <UFormField :label="t('teams.workerAgents')" orientation="horizontal">
            <USelect
              v-model="editForm.member_agent_ids"
              :items="agentItems"
              multiple
              class="w-full"
              :portal="false"
            />
          </UFormField>
          <UFormField :label="t('common.description')" orientation="horizontal">
            <UTextarea v-model="editForm.description" :rows="2" class="w-full" />
          </UFormField>
        </div>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="secondary" icon="i-lucide-x" @click="showEdit = false">
              {{ t('common.cancel') }}
            </CfButton>
            <CfButton tone="primary" icon="i-lucide-save" :loading="editSaving" @click="saveEdit">
              {{ t('common.save') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfModal
      v-model:open="showLimits"
      :title="`${t('teams.editLimits')} · ${limitsEditing?.name || ''}`"
      :ui="{ content: 'sm:max-w-md' }"
    >
      <template #body>
        <div class="space-y-3">
          <div class="limits-row">
            <UFormField :label="t('teams.maxDepth')">
              <UInput v-model.number="limitsForm.max_depth" type="number" :min="1" :max="32" class="w-full" />
            </UFormField>
            <UFormField :label="t('teams.maxSteps')">
              <UInput v-model.number="limitsForm.max_steps" type="number" :min="1" :max="200" class="w-full" />
            </UFormField>
          </div>
          <p class="text-xs opacity-65">{{ t('teams.limitsHint') }}</p>
          <UCheckbox
            v-model="limitsForm.worker_retry_once"
            :label="t('teams.workerRetry')"
          />
          <UCheckbox
            v-model="limitsForm.worker_auto_handoff"
            :label="t('teams.workerHandoff')"
          />
          <p class="text-xs opacity-65">{{ t('teams.workerHandoffHint') }}</p>
          <UFormField v-if="limitsForm.worker_auto_handoff" :label="t('teams.workerFallbackIds')" orientation="horizontal">
            <USelect
              v-model="limitsForm.worker_fallback_agent_ids"
              :items="limitsFallbackItems"
              multiple
              class="w-full"
              :placeholder="t('teams.workerFallbackIdsPh')"
              :portal="false"
            />
          </UFormField>
        </div>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="secondary" icon="i-lucide-x" @click="showLimits = false">
              {{ t('common.cancel') }}
            </CfButton>
            <CfButton tone="primary" icon="i-lucide-save" :loading="limitsSaving" @click="saveLimits">
              {{ t('common.save') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfModal
      v-model:open="showPreview"
      :title="`${t('teams.preview')} · ${previewing?.name || ''}`"
      :ui="{ content: 'sm:max-w-lg' }"
    >
      <template #body>
        <div class="space-y-3">
          <div class="flex justify-end">
            <CfButton
              tone="secondary"
              icon="i-lucide-message-square-plus"
              :disabled="previewBusy"
              @click="startFreshPreview"
            >
              {{ t('teams.newChat') }}
            </CfButton>
          </div>
          <UFormField :label="t('teams.previewGoal')">
            <UInput
              v-model="previewGoal"
              class="w-full"
              :placeholder="t('teams.previewGoalPh')"
              :disabled="previewBusy"
            />
          </UFormField>
          <p v-if="previewing?.mode === 'pipeline'" class="text-xs text-amber-700 dark:text-amber-300">
            {{ t('teams.pipelinePreviewHint') }}
          </p>
          <p v-if="lastRunState?.active_agent_id" class="text-xs opacity-80">
            {{ t('teams.activeAgent', { id: agentLabel(lastRunState.active_agent_id) }) }}
            <template v-if="previewUsageText"> · {{ previewUsageText }}</template>
          </p>
          <p v-else-if="previewUsageText" class="text-xs opacity-80">
            {{ previewUsageText }}
          </p>
          <p v-if="lastHandoffHint" class="text-xs text-sky-600 dark:text-sky-400">
            {{ lastHandoffHint }}
          </p>
          <p v-if="lastFailHint" class="text-xs text-amber-600 dark:text-amber-400">
            {{ lastFailHint }}
          </p>
          <div v-if="previewProgress.length" class="preview-progress">
            <p class="preview-progress__title">{{ t('teams.previewProgress') }}</p>
            <ul>
              <li v-for="(line, i) in previewProgress" :key="i">{{ line }}</li>
            </ul>
          </div>
          <div class="preview-log">
            <div
              v-for="(m, i) in previewMsgs"
              :key="i"
              class="preview-log__row"
              :class="[`is-${m.role}`, { 'is-fail': m.failed }]"
            >
              <span class="preview-log__role">
                {{ m.role }}
                <template v-if="m.agentId"> · {{ m.agentId }}</template>
              </span>
              <span>{{ m.content }}</span>
            </div>
            <p v-if="previewMsgs.length === 0 && !previewLoadingHist" class="text-xs opacity-50">
              {{ t('teams.previewEmpty') }}
            </p>
            <p v-if="previewLoadingHist" class="text-xs opacity-50">{{ t('common.loading') }}</p>
          </div>
          <div class="flex gap-2">
            <UInput
              v-model="previewInput"
              class="flex-1"
              :placeholder="t('teams.previewPh')"
              @keydown.enter.prevent="sendPreview"
            />
            <CfButton tone="primary" icon="i-lucide-send" :loading="previewBusy" @click="sendPreview">
              {{ t('teams.send') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="deleteVisible"
      :message="t('teams.deleteText', { name: deleting?.name ?? '' })"
      :loading="deletingLoading"
      @confirm="confirmDelete"
    />
    <CfConfirmModal
      v-model:open="regenVisible"
      :title="t('teams.regenPipeline')"
      :message="regenConfirmMessage"
      :confirm-text="t('teams.regenConfirmBtn')"
      confirm-icon="i-lucide-refresh-cw"
      :loading="regenLoading"
      @confirm="confirmRegenPipeline"
    />
  </div>
</template>

<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { Agent } from '@/composables/useAgents'
import type { AgentTeam, TeamMode, TeamRunState } from '@/composables/useTeams'
import type { ViewMode } from '@/components/CfViewModeToggle.vue'
import { CF_ICONS } from '~/constants/icons'
import { workflowEditorHref } from '@/utils/returnTo'

definePageMeta({ layout: 'default' })

const toast = useToast()
const { t } = useLocale()
const { hasPermission, PERM } = usePermission()
const router = useRouter()
const { list, create, update, remove, streamChat, expandPipeline: apiExpandPipeline } = useTeams()
const { list: listAgents } = useAgents()
const { list: listConversations, get: getConversation } = useConversations()
const expandingId = ref('')
const expandingParallelId = ref('')
const cloningId = ref('')
const statusUpdatingId = ref('')
const viewMode = ref<ViewMode>('card')
const searchQuery = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')
const modeFilter = ref<'all' | TeamMode>('all')
const showLimits = ref(false)
const limitsSaving = ref(false)
const limitsEditing = ref<AgentTeam | null>(null)
const limitsForm = reactive({
  max_depth: 8,
  max_steps: 40,
  worker_retry_once: false,
  worker_auto_handoff: false,
  worker_fallback_agent_ids: [] as string[],
})
const showEdit = ref(false)
const editSaving = ref(false)
const editEditing = ref<AgentTeam | null>(null)
const editForm = reactive({
  name: '',
  description: '',
  mode: 'supervisor' as TeamMode,
  supervisor_agent_id: '',
  member_agent_ids: [] as string[],
})

type PreviewMsg = { role: string, content: string, agentId?: string, failed?: boolean }

const loading = ref(false)
const creating = ref(false)
const teams = ref<AgentTeam[]>([])
const agents = ref<Agent[]>([])
const showCreate = ref(false)
const showPreview = ref(false)
const previewing = ref<AgentTeam | null>(null)
const previewInput = ref('')
const previewBusy = ref(false)
const previewLoadingHist = ref(false)
const previewMsgs = ref<PreviewMsg[]>([])
const previewConversationId = ref('')
const lastRunState = ref<TeamRunState | null>(null)
const lastFailHint = ref('')
const lastHandoffHint = ref('')
const previewProgress = ref<string[]>([])
const previewGoal = ref('')
const deleteVisible = ref(false)

const previewUsageText = computed(() => {
  const rs = lastRunState.value
  if (!rs) return ''
  const steps = typeof rs.step_count === 'number' ? rs.step_count : 0
  const maxSteps = typeof rs.max_steps === 'number' && rs.max_steps > 0
    ? rs.max_steps
    : configInt(previewing.value || { config: {} } as AgentTeam, 'max_steps', 40)
  const depth = (rs.delegate_history?.length || 0) + (rs.handoff_history?.length || 0)
  const maxDepth = typeof rs.max_depth === 'number' && rs.max_depth > 0
    ? rs.max_depth
    : configInt(previewing.value || { config: {} } as AgentTeam, 'max_depth', 8)
  return t('teams.previewUsage', { steps, maxSteps, depth, maxDepth })
})
const deletingLoading = ref(false)
const deleting = ref<AgentTeam | null>(null)
const regenVisible = ref(false)
const regenLoading = ref(false)
const regenTeam = ref<AgentTeam | null>(null)
const regenLayout = ref<'linear' | 'parallel'>('linear')
const regenConfirmMessage = computed(() => {
  const name = regenTeam.value?.name ?? ''
  return regenLayout.value === 'parallel'
    ? t('teams.regenParallelConfirm', { name })
    : t('teams.regenPipelineConfirm', { name })
})

function agentLabel(id?: string) {
  if (!id) return ''
  return agents.value.find(a => a.id === id)?.name || id
}

function failHintFromRunState(rs: TeamRunState | null | undefined): string {
  if (!rs) return ''
  const hist = rs.delegate_history || []
  for (let i = hist.length - 1; i >= 0; i--) {
    const s = hist[i]?.result_summary || ''
    if (s.includes('工人执行失败')) return s
  }
  const pad = rs.scratchpad || {}
  for (const [k, v] of Object.entries(pad)) {
    if (k.startsWith('last_delegate_error_') && typeof v === 'string' && v) return v
  }
  return ''
}

/** 最近一次自动换人成功提示（result_summary 前缀或 scratchpad） */
function handoffHintFromRunState(rs: TeamRunState | null | undefined): string {
  if (!rs) return ''
  const hist = rs.delegate_history || []
  for (let i = hist.length - 1; i >= 0; i--) {
    const s = hist[i]?.result_summary || ''
    const m = s.match(/^\[自动换人→([^\]]+)\]/)
    if (m) {
      const toId = m[1]
      const fromId = String(rs.scratchpad?.[`last_delegate_fallback_from_${toId}`] || '')
      return t('teams.workerHandoffDone', {
        from: agentLabel(fromId) || fromId || '—',
        to: agentLabel(toId) || toId,
      })
    }
  }
  const pad = rs.scratchpad || {}
  for (const [k, v] of Object.entries(pad)) {
    if (!k.startsWith('last_delegate_fallback_from_') || typeof v !== 'string' || !v) continue
    const toId = k.slice('last_delegate_fallback_from_'.length)
    return t('teams.workerHandoffDone', {
      from: agentLabel(v) || v,
      to: agentLabel(toId) || toId,
    })
  }
  return ''
}

const form = reactive({
  name: '',
  description: '',
  mode: 'supervisor' as TeamMode,
  supervisor_agent_id: '',
  member_agent_ids: [] as string[],
  max_depth: 8,
  max_steps: 40,
  worker_retry_once: false,
  worker_auto_handoff: false,
  worker_fallback_agent_ids: [] as string[],
})

const modeItems = computed(() => [
  { label: t('teams.modeSupervisor'), value: 'supervisor' },
  { label: t('teams.modePipeline'), value: 'pipeline' },
  { label: t('teams.modeHandoff'), value: 'handoff' },
])

const agentItems = computed(() =>
  agents.value.map(a => ({ label: a.name, value: a.id })),
)

const statusFilterOptions = computed(() => [
  { label: t('teams.filterAll'), value: 'all' },
  { label: t('teams.filterActive'), value: 'active' },
  { label: t('teams.filterInactive'), value: 'inactive' },
])

const modeFilterOptions = computed(() => [
  { label: t('teams.filterModeAll'), value: 'all' },
  { label: t('teams.modeSupervisor'), value: 'supervisor' },
  { label: t('teams.modePipeline'), value: 'pipeline' },
  { label: t('teams.modeHandoff'), value: 'handoff' },
])

const filteredTeams = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return teams.value.filter((team) => {
    if (statusFilter.value === 'active' && !isTeamActive(team)) return false
    if (statusFilter.value === 'inactive' && isTeamActive(team)) return false
    if (modeFilter.value !== 'all') {
      const mode = (team.mode || 'supervisor') as TeamMode
      if (mode !== modeFilter.value) return false
    }
    if (!q) return true
    const name = (team.name || '').toLowerCase()
    const desc = (team.description || '').toLowerCase()
    return name.includes(q) || desc.includes(q)
  })
})

const teamsCountLabel = computed(() => {
  const total = teams.value.length
  const shown = filteredTeams.value.length
  if (shown === total) return t('teams.count', { n: total })
  return t('teams.countFiltered', { shown, total })
})

/** 新建：备用工人仅可选已选工人成员 */
const createFallbackItems = computed(() => {
  const allowed = new Set(form.member_agent_ids || [])
  return agentItems.value.filter(a => allowed.has(a.value))
})

/** 限额：备用工人仅可选该小队成员 */
const limitsFallbackItems = computed(() => {
  const allowed = new Set(limitsEditing.value?.member_agent_ids || [])
  return agentItems.value.filter(a => allowed.has(a.value))
})

function modeLabel(mode: string) {
  if (mode === 'pipeline') return t('teams.modePipeline')
  if (mode === 'handoff') return t('teams.modeHandoff')
  return t('teams.modeSupervisor')
}

/** 流水线串行依赖画布；主管/交接默认表单即可 */
function needsCanvas(mode: string) {
  return mode === 'pipeline'
}

function modeCanvasHint(mode: string) {
  if (mode === 'pipeline') return t('teams.modeHintPipeline')
  if (mode === 'handoff') return t('teams.modeHintHandoff')
  return t('teams.modeHintSupervisor')
}

function flowActionLabel(team: AgentTeam) {
  if (team.workflow_id) {
    return needsCanvas(team.mode) ? t('teams.openPipeline') : t('teams.openFlow')
  }
  return needsCanvas(team.mode) ? t('teams.genPipeline') : t('teams.genFlow')
}

function flowActionTitle(team: AgentTeam) {
  if (!team.workflow_id && !isTeamActive(team)) return t('teams.inactiveBlocked')
  if (needsCanvas(team.mode)) return undefined
  return t('teams.canvasOptional')
}

function cardMoreItems(team: AgentTeam): DropdownMenuItem[][] {
  const active = isTeamActive(team)
  const primary: DropdownMenuItem[] = [
    {
      label: active ? t('teams.disable') : t('teams.enable'),
      icon: active ? 'i-lucide-pause-circle' : 'i-lucide-play-circle',
      onSelect: () => { void toggleTeamStatus(team) },
    },
    {
      label: t('teams.limits'),
      icon: 'i-lucide-sliders-horizontal',
      onSelect: () => openLimits(team),
    },
    {
      label: t('common.copy'),
      icon: 'i-lucide-copy',
      onSelect: () => { void cloneTeam(team) },
    },
  ]
  if (team.workflow_id) {
    primary.push({
      label: t('teams.regenPipeline'),
      icon: 'i-lucide-refresh-cw',
      disabled: !active,
      onSelect: () => askRegenPipeline(team, 'linear'),
    })
  }
  const danger: DropdownMenuItem[] = [
    {
      label: t('common.delete'),
      icon: 'i-lucide-trash-2',
      color: 'error',
      onSelect: () => askDelete(team),
    },
  ]
  return [primary, danger]
}

function configInt(team: AgentTeam, key: string, fallback: number) {
  const v = team.config?.[key]
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
}

function isConfigTruthy(v: unknown) {
  return v === true || v === 'true' || v === 1 || v === '1'
}

function isTeamActive(team: AgentTeam) {
  return !team.status || team.status === 'active'
}

function ensureTeamActive(team: AgentTeam): boolean {
  if (isTeamActive(team)) return true
  toast.add({ title: t('teams.inactiveBlocked'), color: 'warning' })
  return false
}

function isWorkerRetry(team: AgentTeam) {
  return isConfigTruthy(team.config?.worker_retry_once)
}

function isWorkerAutoHandoff(team: AgentTeam) {
  return isConfigTruthy(team.config?.worker_auto_handoff)
}

function fallbackIdsList(team: AgentTeam): string[] {
  const v = team.config?.worker_fallback_agent_ids
  const members = new Set(team.member_agent_ids || [])
  let raw: string[] = []
  if (Array.isArray(v)) raw = v.map(String).map(s => s.trim()).filter(Boolean)
  else if (typeof v === 'string') {
    raw = v.split(/[,，\s]+/).map(s => s.trim()).filter(Boolean)
  }
  return raw.filter(id => members.has(id))
}

function memberMeta(team: AgentTeam) {
  const n = (team.member_agent_ids || []).length
  const parts = [
    t('teams.members', { n }),
    t('teams.limitsMeta', {
      depth: configInt(team, 'max_depth', 8),
      steps: configInt(team, 'max_steps', 40),
    }),
  ]
  if (team.supervisor_agent_id) parts.push(t('teams.hasSupervisor'))
  return parts.join(' · ')
}

function clampLimit(n: number, min: number, max: number, fallback: number) {
  const v = Number(n)
  if (!Number.isFinite(v)) return fallback
  return Math.min(max, Math.max(min, Math.floor(v)))
}

function openEdit(team: AgentTeam) {
  editEditing.value = team
  editForm.name = team.name || ''
  editForm.description = team.description || ''
  editForm.mode = (team.mode || 'supervisor') as TeamMode
  editForm.supervisor_agent_id = team.supervisor_agent_id || ''
  editForm.member_agent_ids = [...(team.member_agent_ids || [])]
  showEdit.value = true
}

async function saveEdit() {
  if (!editEditing.value) return
  if (!editForm.name.trim()) {
    toast.add({ title: t('common.nameRequired'), color: 'warning' })
    return
  }
  const members = editForm.member_agent_ids || []
  const memberSet = new Set(members)
  const prevCfg = { ...(editEditing.value.config || {}) }
  const prevFallback = fallbackIdsList(editEditing.value)
  const nextFallback = prevFallback.filter(id => memberSet.has(id))
  editSaving.value = true
  try {
    const res = await update(editEditing.value.id, {
      name: editForm.name.trim(),
      description: editForm.description,
      mode: editForm.mode,
      supervisor_agent_id: editForm.supervisor_agent_id || '',
      member_agent_ids: members,
      config: {
        ...prevCfg,
        worker_fallback_agent_ids: nextFallback,
      },
    })
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    if (res.data) {
      const i = teams.value.findIndex(x => x.id === editEditing.value!.id)
      if (i >= 0) teams.value[i] = res.data
    }
    toast.add({ title: t('teams.editSaved'), color: 'success' })
    showEdit.value = false
  }
  finally {
    editSaving.value = false
  }
}

async function toggleTeamStatus(team: AgentTeam) {
  const next = isTeamActive(team) ? 'inactive' : 'active'
  statusUpdatingId.value = team.id
  try {
    const res = await update(team.id, { status: next })
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    if (res.data) {
      const i = teams.value.findIndex(x => x.id === team.id)
      if (i >= 0) teams.value[i] = res.data
    }
    toast.add({
      title: next === 'active' ? t('teams.enabledOk') : t('teams.disabledOk'),
      color: 'success',
    })
  }
  finally {
    statusUpdatingId.value = ''
  }
}

async function cloneTeam(team: AgentTeam) {
  cloningId.value = team.id
  try {
    const cfg = { ...(team.config || {}) }
    // 复制不带已绑定流水线，避免两支小队共用一张图
    const res = await create({
      name: t('teams.cloneName', { name: team.name }),
      description: team.description || '',
      mode: team.mode || 'supervisor',
      supervisor_agent_id: team.supervisor_agent_id || undefined,
      member_agent_ids: [...(team.member_agent_ids || [])],
      config: cfg,
      status: team.status || 'active',
    })
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    toast.add({
      title: t('teams.cloneOk', { name: res.data?.name || '' }),
      color: 'success',
    })
    await fetchAll()
  }
  finally {
    cloningId.value = ''
  }
}

function openLimits(team: AgentTeam) {
  limitsEditing.value = team
  limitsForm.max_depth = configInt(team, 'max_depth', 8)
  limitsForm.max_steps = configInt(team, 'max_steps', 40)
  limitsForm.worker_retry_once = isWorkerRetry(team)
  limitsForm.worker_auto_handoff = isWorkerAutoHandoff(team)
  limitsForm.worker_fallback_agent_ids = fallbackIdsList(team)
  showLimits.value = true
}

async function saveLimits() {
  if (!limitsEditing.value) return
  const depth = clampLimit(limitsForm.max_depth, 1, 32, 8)
  const steps = clampLimit(limitsForm.max_steps, 1, 200, 40)
  const members = new Set(limitsEditing.value.member_agent_ids || [])
  const fallbacks = (limitsForm.worker_fallback_agent_ids || []).filter(id => members.has(id))
  limitsSaving.value = true
  try {
    const res = await update(limitsEditing.value.id, {
      config: {
        ...(limitsEditing.value.config || {}),
        max_depth: depth,
        max_steps: steps,
        worker_retry_once: limitsForm.worker_retry_once,
        worker_auto_handoff: limitsForm.worker_auto_handoff,
        worker_fallback_agent_ids: fallbacks,
      },
    })
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    if (res.data) {
      const i = teams.value.findIndex(x => x.id === limitsEditing.value!.id)
      if (i >= 0) teams.value[i] = res.data
    }
    toast.add({ title: t('teams.limitsSaved'), color: 'success' })
    showLimits.value = false
  }
  finally {
    limitsSaving.value = false
  }
}

async function fetchAll() {
  loading.value = true
  try {
    const [tr, ar] = await Promise.all([list(), listAgents()])
    if (tr.error) toast.add({ title: tr.error, color: 'error' })
    else teams.value = tr.data || []
    if (!ar.error) agents.value = ar.data || []
  }
  finally {
    loading.value = false
  }
}

async function submitCreate() {
  if (!form.name.trim()) {
    toast.add({ title: t('common.nameRequired'), color: 'warning' })
    return
  }
  creating.value = true
  try {
    const res = await create({
      name: form.name.trim(),
      description: form.description,
      mode: form.mode,
      supervisor_agent_id: form.supervisor_agent_id || undefined,
      member_agent_ids: form.member_agent_ids,
      config: {
        max_depth: clampLimit(form.max_depth, 1, 32, 8),
        max_steps: clampLimit(form.max_steps, 1, 200, 40),
        worker_retry_once: form.worker_retry_once,
        worker_auto_handoff: form.worker_auto_handoff,
        worker_fallback_agent_ids: (form.worker_fallback_agent_ids || [])
          .filter(id => (form.member_agent_ids || []).includes(id)),
      },
    })
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    toast.add({ title: t('common.createOk'), color: 'success' })
    showCreate.value = false
    form.name = ''
    form.description = ''
    form.member_agent_ids = []
    form.max_depth = 8
    form.max_steps = 40
    form.worker_retry_once = false
    form.worker_auto_handoff = false
    form.worker_fallback_agent_ids = []
    await fetchAll()
  }
  finally {
    creating.value = false
  }
}

function resetPreviewLocal() {
  previewMsgs.value = []
  lastRunState.value = null
  lastFailHint.value = ''
  lastHandoffHint.value = ''
  previewProgress.value = []
  previewGoal.value = ''
  previewConversationId.value = ''
  previewInput.value = ''
}

function startFreshPreview() {
  resetPreviewLocal()
}

async function openPreview(team: AgentTeam) {
  if (!ensureTeamActive(team)) return
  previewing.value = team
  resetPreviewLocal()
  showPreview.value = true
  previewLoadingHist.value = true
  try {
    const listed = await listConversations({ team_id: team.id })
    const latest = listed.data?.[0]
    if (!latest?.id) return
    const detail = await getConversation(latest.id)
    if (detail.error || !detail.data) return
    previewConversationId.value = detail.data.id
    previewMsgs.value = (detail.data.messages || [])
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .map(m => ({
        role: m.role,
        content: m.content || '',
        agentId: m.active_agent_id || undefined,
        failed: (m.content || '').includes('工人执行失败'),
      }))
  }
  finally {
    previewLoadingHist.value = false
  }
}

async function sendPreview() {
  if (!previewing.value || !previewInput.value.trim() || previewBusy.value) return
  const text = previewInput.value.trim()
  previewMsgs.value.push({ role: 'user', content: text })
  previewInput.value = ''
  previewBusy.value = true
  previewProgress.value = []
  const assistantIdx = previewMsgs.value.length
  previewMsgs.value.push({ role: 'assistant', content: '' })
  try {
    const goal = previewGoal.value.trim() || lastRunState.value?.goal || undefined
    const res = await streamChat(
      previewing.value.id,
      {
        messages: previewMsgs.value
          .slice(0, assistantIdx)
          .map(m => ({ role: m.role, content: m.content })),
        goal,
        run_state: lastRunState.value || undefined,
        conversation_id: previewConversationId.value || undefined,
      },
      (content) => {
        const row = previewMsgs.value[assistantIdx]
        if (row) row.content = content
      },
      (message) => {
        previewProgress.value = [...previewProgress.value, message]
      },
    )
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      previewMsgs.value.splice(assistantIdx, 1)
      previewMsgs.value.pop()
      return
    }
    lastRunState.value = res.data?.run_state || null
    if (lastRunState.value?.goal && !previewGoal.value.trim()) {
      previewGoal.value = lastRunState.value.goal
    }
    lastFailHint.value = failHintFromRunState(lastRunState.value)
    lastHandoffHint.value = handoffHintFromRunState(lastRunState.value)
    if (res.data?.conversation_id) {
      previewConversationId.value = res.data.conversation_id
    }
    const content = res.data?.response?.choices?.[0]?.message?.content
    const reply = typeof content === 'string' ? content : (previewMsgs.value[assistantIdx]?.content || '')
    const active = lastRunState.value?.active_agent_id
    if (previewMsgs.value[assistantIdx]) {
      previewMsgs.value[assistantIdx] = {
        role: 'assistant',
        content: reply || '—',
        agentId: active ? agentLabel(active) : active,
        failed: !!lastFailHint.value && (reply || '').includes('工人执行失败'),
      }
    }
    if (lastFailHint.value) {
      toast.add({ title: t('teams.workerFailToast'), description: lastFailHint.value, color: 'warning' })
    }
    else if (lastHandoffHint.value) {
      toast.add({ title: t('teams.workerHandoffToast'), description: lastHandoffHint.value, color: 'info' })
    }
  }
  finally {
    previewBusy.value = false
  }
}

/** 已有绑定则只打开；没有则首次生成串行流水线 */
async function expandPipeline(team: AgentTeam) {
  if (team.workflow_id) {
    await router.push(workflowEditorHref(team.workflow_id, '/agents/multi'))
    return
  }
  if (!ensureTeamActive(team)) return
  await runExpandPipeline(team, 'linear')
}

/** 并行图：已有工作流时先确认覆盖 */
function expandParallel(team: AgentTeam) {
  if (!ensureTeamActive(team)) return
  if (team.workflow_id) {
    askRegenPipeline(team, 'parallel')
    return
  }
  void runExpandPipeline(team, 'parallel')
}

function askRegenPipeline(team: AgentTeam, layout: 'linear' | 'parallel') {
  if (!ensureTeamActive(team)) return
  if (expandingId.value || expandingParallelId.value || regenLoading.value) return
  regenTeam.value = team
  regenLayout.value = layout
  regenVisible.value = true
}

async function confirmRegenPipeline() {
  if (!regenTeam.value) return
  regenLoading.value = true
  try {
    await runExpandPipeline(regenTeam.value, regenLayout.value)
    regenVisible.value = false
    regenTeam.value = null
  }
  finally {
    regenLoading.value = false
  }
}

async function runExpandPipeline(team: AgentTeam, layout: 'linear' | 'parallel') {
  if (expandingId.value || expandingParallelId.value) return
  const loadingRef = layout === 'parallel' ? expandingParallelId : expandingId
  loadingRef.value = team.id
  try {
    const res = await apiExpandPipeline(
      team.id,
      layout === 'parallel' ? { layout: 'parallel' } : undefined,
    )
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    const wfId = res.data?.workflow?.id || res.data?.team?.workflow_id
    if (!wfId) {
      toast.add({
        title: layout === 'parallel' ? t('teams.genParallelFail') : t('teams.genPipelineFail'),
        color: 'error',
      })
      return
    }
    toast.add({
      title: layout === 'parallel' ? t('teams.genParallelOk') : t('teams.genPipelineOk'),
      color: 'success',
    })
    await fetchAll()
    await router.push(workflowEditorHref(wfId, '/agents/multi'))
  }
  finally {
    loadingRef.value = ''
  }
}

function askDelete(team: AgentTeam) {
  deleting.value = team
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
    await fetchAll()
  }
  finally {
    deletingLoading.value = false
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
  gap: 10px;
}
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
  max-width: 32vw;
  flex-shrink: 1;
}
.status-filter,
.mode-filter {
  width: 112px;
  flex-shrink: 0;
}
.canvas-tip {
  position: relative;
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}
.canvas-tip[open] {
  z-index: 2;
}
.canvas-tip summary {
  cursor: pointer;
  list-style: none;
  user-select: none;
  white-space: nowrap;
  opacity: 0.85;
}
.canvas-tip summary::-webkit-details-marker {
  display: none;
}
.canvas-tip summary::after {
  content: ' ▾';
  opacity: 0.6;
}
.canvas-tip[open] summary::after {
  content: ' ▴';
}
.canvas-tip p {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  width: min(360px, 70vw);
  margin: 0;
  padding: 8px 10px;
  line-height: 1.45;
  white-space: normal;
  border-radius: 8px;
  background: var(--cf-surface-solid, var(--ui-bg, #fff));
  border: 1px solid color-mix(in srgb, var(--cf-ink) 10%, transparent);
  box-shadow: 0 8px 24px color-mix(in srgb, var(--cf-ink) 12%, transparent);
}
.team-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 14px;
}
.team-name-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.team-mode-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.limits-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.team-name-cell .name {
  font-weight: 600;
}
.team-list-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.preview-progress {
  max-height: 120px;
  overflow: auto;
  border: 1px dashed color-mix(in oklab, var(--ui-border) 80%, transparent);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
}
.preview-progress__title {
  font-weight: 600;
  margin-bottom: 4px;
  opacity: 0.85;
}
.preview-progress ul {
  margin: 0;
  padding-left: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.preview-log {
  max-height: 280px;
  overflow: auto;
  border: 1px solid color-mix(in oklab, var(--ui-border) 80%, transparent);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
}
.preview-log__row {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.preview-log__role {
  font-size: 11px;
  opacity: 0.55;
  text-transform: uppercase;
}
.preview-log__row.is-fail span:last-child {
  color: color-mix(in oklab, var(--ui-warning) 80%, var(--ui-text));
}
</style>
