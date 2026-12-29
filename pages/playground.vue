<template>
  <div class="playground-page">
    <div class="playground-container" :class="{ 'is-history-collapsed': sidebarCollapsed }">
      <aside class="sidebar">
        <PlaygroundHistoryPanel
          :items="conversations"
          :active-id="currentConversationId"
          @new="startNewChat"
          @select="loadConversation"
          @delete="deleteConversation"
          @pin="togglePinConversation"
        />
      </aside>

      <main class="chat-area">
        <div class="chat-topbar">
          <div class="chat-title">
            <CfButton
              class="sidebar-fold"
              tone="icon"
              :icon="sidebarCollapsed ? 'i-lucide-panel-left-open' : 'i-lucide-panel-left-close'"
              :tip="sidebarCollapsed ? t('play.showHistory') : t('play.hideHistory')"
              @click="toggleDesktopHistory"
            />
            <CfButton
              v-if="showStudioBack"
              class="studio-back"
              tone="secondary"
              icon="i-lucide-arrow-left"
              :tip="t('play.backToStudio')"
              @click="goBackToAgentStudio"
            >
              <span class="studio-back-label">{{ t('play.backToStudio') }}</span>
            </CfButton>
            <div class="chat-title-text">
              <div class="chat-title-main-row">
                <button
                  v-if="selectedAgentInfo"
                  type="button"
                  class="agent-chip"
                  :title="t('play.agentChipTip')"
                  @click="configOpen = true"
                >
                  <UIcon :name="CF_ICONS.agent" class="agent-chip-icon" />
                  <span class="agent-chip-name">{{ selectedAgentInfo.name }}</span>
                  <span v-if="selectedAgentInfo.model" class="agent-chip-model">
                    {{ selectedAgentInfo.model }}
                  </span>
                </button>
                <span v-else class="chat-title-main">{{ conversationTitle || t('play.title') }}</span>
              </div>
            </div>
          </div>
          <div class="chat-topbar-actions">
            <CfButton
              class="history-toggle"
              tone="secondary"
              icon="i-lucide-history"
              @click="historyOpen = true"
            >
              {{ t('play.history') }}
            </CfButton>
          </div>
        </div>

        <div
          class="play-chat-shell"
          :class="{ 'is-dragover': imageDragOver }"
          @paste="onComposerPaste"
          @dragenter.prevent="onComposerDragEnter"
          @dragover.prevent="onComposerDragOver"
          @dragleave.prevent="onComposerDragLeave"
          @drop.prevent="onComposerDrop"
          @keydown.escape="onComposerEscape"
        >
        <CfChatPanel
          v-model="inputMessage"
          class="play-chat"
          :messages="cfChatMessages"
          :status="chatStatus"
          :disabled="quotaGone"
          :placeholder="composerPlaceholder"
          :hint="composerHint"
          :submit-status="queueEditingId ? 'ready' : chatStatus"
          :submit-disabled="quotaGone || (!canSend && (queueEditingId ? true : chatStatus === 'ready'))"
          :thinking-text="toolProgress || undefined"
          @submit="onComposerSubmit"
          @stop="stopStreaming"
        >
          <template #empty>
            <div class="empty-state" :class="{ 'empty-state--opening': !!agentOpening }">
              <div class="empty-glow" />
              <template v-if="agentOpening">
                <p class="empty-title font-display">{{ emptyHeroTitle }}</p>
                <div class="opening-bubble" role="status">
                  <span class="opening-bubble__tag">{{ t('agents.openingMessage') }}</span>
                  <p class="opening-bubble__text">{{ agentOpening }}</p>
                </div>
              </template>
              <template v-else>
                <UIcon :name="CF_ICONS.chat" class="size-14 empty-icon" />
                <p class="empty-title font-display">{{ emptyHeroTitle }}</p>
                <p class="empty-sub">{{ emptyHeroSub }}</p>
              </template>
              <div class="suggestion-chips">
                <p v-if="suggestionChipsAreGuessed" class="suggestion-chips__label">
                  {{ t('agents.guessYouWant') }}
                </p>
                <CfButton
                  v-for="chip in suggestionChips"
                  :key="chip"
                  tone="secondary"
                  :icon="CF_ICONS.ai"
                  @click="sendSuggestion(chip)"
                >
                  {{ chip }}
                </CfButton>
              </div>
            </div>
          </template>

          <template #content="{ message, text }">
            <div class="message-body">
              <div
                v-if="messageImages(message?.id).length > 0"
                class="message-images"
              >
                <a
                  v-for="(src, idx) in messageImages(message?.id)"
                  :key="`${message?.id}-${idx}`"
                  class="message-md-img-link"
                  :href="src"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <img class="message-md-img" :src="src" alt="" loading="lazy" />
                </a>
              </div>
              <div
                v-if="messageAttachments(message?.id).length > 0"
                class="message-attachments"
              >
                <span
                  v-for="(att, idx) in messageAttachments(message?.id)"
                  :key="`${message?.id}-att-${idx}`"
                  class="message-attachment-chip"
                  :title="att.name"
                >
                  <UIcon name="i-lucide-paperclip" class="message-attachment-icon" />
                  {{ att.name }}
                </span>
              </div>
              <div
                v-if="text"
                class="message-md"
                v-html="renderMarkdown(text)"
              />
            </div>
          </template>

          <template #message-actions="{ message, text }">
            <div
              v-if="text && !streaming"
              class="message-actions"
              :class="message?.role === 'user' ? 'is-user' : 'is-assistant'"
            >
              <CfButton
                tone="icon"
                icon="i-lucide-copy"
                :tip="t('common.copy')"
                @click="copyMessageText(text)"
              />
              <CfButton
                v-if="message?.role === 'user' && !insertAfterId"
                tone="icon"
                icon="i-lucide-git-branch"
                :tip="t('play.insertAfter')"
                @click="beginInsert(message.id)"
              />
              <span
                v-if="messageTimeLabel(message?.id)"
                class="message-actions__time"
              >{{ messageTimeLabel(message?.id) }}</span>
            </div>
          </template>

          <template #before-composer>
            <div v-if="imageDragOver" class="composer-drop-hint">
              {{ t('play.dropImages') }}
            </div>
            <div class="composer-meta-row">
              <QuotaBar :snap="quotaSnap" />
              <span class="token-hint">{{ tokenCount }} tokens</span>
            </div>

            <div v-if="insertAfterId" class="insert-bar">
              <p class="insert-bar-hint">{{ t('play.insertHint') }}</p>
              <div class="insert-bar-actions">
                <CfButton tone="secondary" icon="i-lucide-x" @click="cancelInsert">
                  {{ t('play.insertCancel') }}
                </CfButton>
              </div>
            </div>

            <PlaygroundQueueBar
              :items="messageQueue"
              :editing-id="queueEditingId"
              @update="onQueueUpdate"
              @move="onQueueMove"
              @edit="startQueueEdit"
              @cancel-edit="cancelQueueEdit"
            />

            <div v-if="pendingImages.length > 0" class="pending-images">
              <div
                v-for="(src, idx) in pendingImages"
                :key="idx"
                class="pending-image"
              >
                <a
                  class="pending-image-link"
                  :href="src"
                  target="_blank"
                  rel="noopener noreferrer"
                  :title="t('play.previewImage')"
                >
                  <img :src="src" alt="" />
                </a>
                <CfButton
                  tone="icon-danger"
                  icon="i-lucide-x"
                  :tip="t('play.removeImage')"
                  @click.stop="removePendingImage(idx)"
                />
              </div>
            </div>
            <div v-if="pendingAttachments.length > 0" class="pending-attachments">
              <div
                v-for="att in pendingAttachments"
                :key="att.localId"
                class="pending-attachment"
                :class="`is-${att.status}`"
              >
                <UIcon name="i-lucide-file-text" class="pending-attachment-icon" />
                <div class="pending-attachment-meta">
                  <span class="pending-attachment-name">{{ att.name }}</span>
                  <span class="pending-attachment-status">
                    {{ att.status === 'uploading' ? t('play.docUploading') : (att.status || '') }}
                  </span>
                </div>
                <CfButton
                  tone="icon-danger"
                  icon="i-lucide-x"
                  :tip="t('play.removeFile')"
                  @click.stop="removePendingAttachment(att.localId)"
                />
              </div>
            </div>
            <p v-if="pendingImages.length > 0" class="vision-hint">{{ t('play.visionHint') }}</p>
            <p v-if="pendingAttachments.length > 0" class="vision-hint">{{ t('play.ragHint') }}</p>
          </template>

          <template #composer-actions>
            <div class="composer-picks">
              <USelect
                v-model="composerKind"
                :items="composerKindOptions"
                value-key="value"
                size="sm"
                class="composer-kind-select"
                :ui="{
                  content: 'composer-kind-menu min-w-36',
                }"
                @update:model-value="onComposerKindChange"
              />
              <USelect
                v-if="composerKind === 'ask'"
                v-model="selectedModel"
                v-model:open="composerModelOpen"
                :items="modelOptions"
                :placeholder="t('play.pickModel')"
                value-key="value"
                size="sm"
                class="composer-model-select"
                :disabled="!modelOptions.length"
                :ui="{
                  content: 'composer-model-menu min-w-64 w-max max-w-[min(22rem,92vw)]',
                  itemLabel: 'whitespace-nowrap overflow-visible text-clip',
                }"
              >
                <template #item-trailing>
                  <span
                    role="button"
                    tabindex="0"
                    class="composer-model-edit"
                    :aria-label="t('play.editParams')"
                    :title="t('play.editParams')"
                    @pointerdown.prevent.stop
                    @mousedown.prevent.stop
                    @click.prevent.stop="openComposerParams"
                    @keydown.enter.prevent.stop="openComposerParams"
                    @keydown.space.prevent.stop="openComposerParams"
                  >
                    <UIcon name="i-lucide-pencil" class="size-3" />
                  </span>
                </template>
              </USelect>
              <USelect
                v-else
                :model-value="composerAgentValue"
                v-model:open="composerAgentOpen"
                :items="composerAgentOptions"
                :placeholder="t('play.pickAgent')"
                value-key="value"
                size="sm"
                class="composer-agent-select"
                :disabled="!composerAgentOptions.length"
                :title="selectedAgentInfo?.name || t('play.pickAgent')"
                :ui="{
                  content: 'composer-model-menu min-w-64 w-max max-w-[min(22rem,92vw)]',
                  itemLabel: 'whitespace-nowrap overflow-visible text-clip',
                }"
                @update:model-value="onComposerAgentPick"
              >
                <template #default>
                  {{ composerAgentClosedLabel }}
                </template>
                <template #item-trailing>
                  <span
                    role="button"
                    tabindex="0"
                    class="composer-model-edit"
                    :aria-label="t('play.editParams')"
                    :title="t('play.editParams')"
                    @pointerdown.prevent.stop
                    @mousedown.prevent.stop
                    @click.prevent.stop="openComposerParams"
                    @keydown.enter.prevent.stop="openComposerParams"
                    @keydown.space.prevent.stop="openComposerParams"
                  >
                    <UIcon name="i-lucide-pencil" class="size-3" />
                  </span>
                </template>
              </USelect>
            </div>
            <input
              ref="imageInput"
              type="file"
              :accept="CHAT_IMAGE_ACCEPT"
              multiple
              class="sr-only"
              @change="onImageInputChange"
            >
            <input
              ref="fileInput"
              type="file"
              :accept="CHAT_DOC_ACCEPT"
              multiple
              class="sr-only"
              @change="onFileInputChange"
            >
            <CfButton
              tone="icon"
              icon="i-lucide-image-plus"
              :tip="t('play.attachImage')"
              :disabled="quotaGone || pendingImages.length >= CHAT_IMAGE_MAX_COUNT"
              @click="imageInput?.click()"
            />
            <CfButton
              v-if="fileAttachAllowed"
              tone="icon"
              icon="i-lucide-paperclip"
              :tip="t('play.attachFile')"
              :disabled="quotaGone || pendingAttachments.length >= CHAT_DOC_MAX_COUNT"
              @click="fileInput?.click()"
            />
          </template>
        </CfChatPanel>
        </div>
      </main>
    </div>

    <USlideover v-model:open="historyOpen" :title="t('play.historyTitle')" :ui="{ content: 'max-w-sm w-full' }">
      <template #body>
        <PlaygroundHistoryPanel
          :items="conversations"
          :active-id="currentConversationId"
          @new="startNewChat(); historyOpen = false"
          @select="id => { loadConversation(id); historyOpen = false }"
          @delete="deleteConversation"
          @pin="togglePinConversation"
        />
      </template>
    </USlideover>

    <USlideover v-model:open="configOpen" :title="t('play.paramsTitle')" :ui="{ content: 'max-w-sm w-full' }">
      <template #body>
        <PlaygroundConfigPanel
          v-model:selected-agent="selectedAgent"
          v-model:selected-model="selectedModel"
          v-model:prompt-vars="promptVars"
          :selected-agent-info="selectedAgentInfo"
          :agent-options="agentOptions"
          :model-options="modelOptions"
          :prompt-var-defs="promptVarDefs"
          :params="params"
          @agent-change="handleAgentChange"
        />
      </template>
    </USlideover>

    <CfConfirmModal
      v-model:open="deleteConvOpen"
      :message="t('play.deleteConfirm')"
      :loading="deletingConv"
      @confirm="confirmDeleteConversation"
    />
    <CfConfirmModal
      v-model:open="insertConfirmOpen"
      :message="t('play.insertConfirm', { n: insertRemoveCount })"
      :confirm-text="t('common.confirm')"
      confirm-icon="i-lucide-corner-down-left"
      :loading="insertConfirming"
      @confirm="doInsertAndSend"
    />
  </div>
</template>

<script setup lang="ts">
import { renderChatMarkdown } from '~/utils/chatMarkdown'
import type { CfChatStatus } from '~/utils/chatUi'
import { guessSuggestedPrompts } from '~/utils/guessSuggestedPrompts'
import { CF_ICONS } from '~/constants/icons'
import {
  CHAT_IMAGE_ACCEPT,
  CHAT_IMAGE_MAX_COUNT,
  ChatImageError,
  collectClipboardFiles,
  filesToChatDataUrls,
  partitionChatImages,
  toVisionContent,
} from '~/utils/chatImages'
import {
  assertDocBatch,
  CHAT_DOC_ACCEPT,
  CHAT_DOC_MAX_COUNT,
  ChatDocError,
  guessChatDocType,
  partitionChatDocs,
  toSendAttachments,
  type MessageAttachment,
  type PendingAttachment,
} from '~/utils/chatAttachments'
import {
  buildVariableMap,
  initVarFormValues,
  missingRequiredVars,
} from '@/utils/promptVars'
import type { Agent } from '@/composables/useAgents'
import type { ChatMessage } from '@/composables/useAgentChat'
import type { PromptVarDef } from '@/composables/usePrompts'
import type {
  ConversationAttachment,
  ConversationMessage,
  ConversationQueueItem,
  ConversationSummary,
} from '@/composables/useConversations'
import type { QuotaSnapshot } from '@/composables/useQuota'

definePageMeta({
  layout: 'default',
  requiresAuth: true,
})

const MAX_MESSAGE_QUEUE = 5

/** Local playground message. */
interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  images?: string[]
  attachments?: MessageAttachment[]
  time?: string
}

interface Model {
  id: string
  name: string
}

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { t, locale } = useLocale()
const { list: listAgents, get: getAgent } = useAgents()
const { getOne: getPrompt } = usePrompts()
const { list: listConversations, get: getConversation, create: createConversation, update: updateConversation, remove: removeConversation } = useConversations()
const { listKBs, createKB, uploadDoc } = useKnowledgeBases()
const { get } = useApi()
const { me: fetchQuota } = useQuota()
const {
  streamChat: streamAgentChat,
  stopStream: stopAgentStream,
  error: agentChatError,
} = useAgentChat()
const {
  streamChat: streamModelChat,
  stopStream: stopModelStream,
  error: modelChatError,
} = useChatStream()
const quotaSnap = ref<QuotaSnapshot | null>(null)
const quotaGone = computed(() => quotaExhausted(quotaSnap.value))

const messages = ref<Message[]>([])
const messageQueue = ref<ConversationQueueItem[]>([])
const queueEditingId = ref('')
const insertAfterId = ref('')
const inputMessage = ref('')
const pendingImages = ref<string[]>([])
const pendingAttachments = ref<PendingAttachment[]>([])
const imageInput = ref<HTMLInputElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const imageDragOver = ref(false)
let imageDragDepth = 0
/** Cached KB id for Playground file uploads */
const playgroundKBId = ref('')
const streaming = ref(false)
const toolProgress = ref('')
const selectedModel = ref('')
const models = ref<Model[]>([])
const agents = ref<Agent[]>([])
/** USelect forbids empty-string item values; sentinel = “no agent”. */
const NONE_AGENT = '__none__'
const selectedAgent = ref(NONE_AGENT)
const selectedAgentInfo = ref<Agent | null>(null)
const AGENT_NAME_MAX = 8
type ComposerKind = 'ask' | 'agent'
const composerKind = ref<ComposerKind>('ask')
/** 绑定 Prompt 的变量定义（17.14） */
const promptVarDefs = ref<PromptVarDef[]>([])
const promptVars = ref<Record<string, string>>({})
const configOpen = ref(false)
const composerModelOpen = ref(false)
const composerAgentOpen = ref(false)

function openComposerParams() {
  composerModelOpen.value = false
  composerAgentOpen.value = false
  configOpen.value = true
}

function clipAgentName(name: string) {
  const chars = Array.from(name.trim())
  return chars.length > AGENT_NAME_MAX ? chars.slice(0, AGENT_NAME_MAX).join('') : chars.join('')
}

const composerKindOptions = computed(() => [
  { label: t('play.modeAsk'), value: 'ask', icon: 'i-lucide-message-circle' },
  { label: t('play.modeAgent'), value: 'agent', icon: CF_ICONS.agent },
])

const composerAgentOptions = computed(() =>
  agents.value.map(a => ({ label: a.name, value: a.id })),
)

const composerAgentValue = computed(() =>
  selectedAgent.value === NONE_AGENT ? undefined : selectedAgent.value,
)

const composerAgentClosedLabel = computed(() => {
  const name = selectedAgentInfo.value?.name?.trim()
  if (!name) return t('play.pickAgent')
  return clipAgentName(name)
})

async function onComposerKindChange(kind: string) {
  const next: ComposerKind = kind === 'agent' ? 'agent' : 'ask'
  composerKind.value = next
  if (next === 'ask') {
    await handleAgentChange(NONE_AGENT)
  }
}

async function onComposerAgentPick(agentId: string | undefined) {
  composerKind.value = 'agent'
  await handleAgentChange(agentId)
}
const historyOpen = ref(false)
const SIDEBAR_KEY = 'cf-play-sidebar-collapsed'
const sidebarCollapsed = ref(false)
const conversations = ref<ConversationSummary[]>([])
const currentConversationId = ref('')
const conversationTitle = ref('')
let persistSeq = 0

const suggestionChipsAreGuessed = computed(() => {
  const fromAgent = (selectedAgentInfo.value?.suggested_prompts || [])
    .map(s => String(s || '').trim())
    .filter(Boolean)
  return !!selectedAgentInfo.value && fromAgent.length === 0
})

const suggestionChips = computed(() => {
  const fromAgent = (selectedAgentInfo.value?.suggested_prompts || [])
    .map(s => String(s || '').trim())
    .filter(Boolean)
    .slice(0, 6)
  if (fromAgent.length) return fromAgent
  if (selectedAgentInfo.value) {
    return guessSuggestedPrompts({
      name: selectedAgentInfo.value.name,
      description: selectedAgentInfo.value.description,
      locale: locale.value,
      max: 3,
    })
  }
  return [t('play.chip1'), t('play.chip2'), t('play.chip3')]
})

/** 无 Agent 时始终可传文件；有 Agent 时看 allow_attachments */
const fileAttachAllowed = computed(() => {
  if (selectedAgent.value === NONE_AGENT) return true
  return !!selectedAgentInfo.value?.allow_attachments
})

const agentOpening = computed(() =>
  selectedAgentInfo.value?.opening_message?.trim() || '',
)

const emptyHeroTitle = computed(() => {
  if (selectedAgentInfo.value?.name) {
    return t('play.withAgent', { name: selectedAgentInfo.value.name })
  }
  return t('play.emptyTitle')
})

const emptyHeroSub = computed(() => t('play.emptySub'))

const composerPlaceholder = computed(() => {
  if (quotaGone.value) return t('quota.placeholderDone')
  if (queueEditingId.value) return t('play.queueEditingPlaceholder')
  if (insertAfterId.value) return t('play.insertSend')
  if (streaming.value) return t('play.queueAdd')
  return t('play.placeholder')
})

const composerHint = computed(() => {
  if (queueEditingId.value) return t('play.queueEditingHint')
  if (streaming.value) return `${t('play.queueAdd')} · ${t('play.hint')}`
  return t('play.hint')
})

const fromStudio = computed(() => {
  const agentId = route.query.agent
  return typeof agentId === 'string' && agentId.length > 0
})

const showStudioBack = computed(() => fromStudio.value && !!selectedAgentInfo.value)

const goBackToAgentStudio = () => {
  const id = selectedAgentInfo.value?.id
  if (!id) return
  void navigateTo(`/agents/${encodeURIComponent(id)}`)
}

const agentOptions = computed(() =>
  [
    { label: t('play.noAgent'), value: NONE_AGENT },
    ...agents.value.map(a => ({ label: a.name, value: a.id })),
  ],
)

const modelOptions = computed(() =>
  models.value.map(m => ({ label: m.name, value: m.id })),
)

const params = reactive({
  temperature: 0.7,
  max_tokens: 2048,
  top_p: 0.9,
  memory_turns: 10, // 阶段十四 14.2：服务端滑动窗口轮数
  rag_top_k: 3, // 阶段十三 13.5
  rag_min_score: 0.5,
  enable_web_search: true, // 无 Agent 时默认开 web_search（mcp_servers）
})

const tokenCount = computed(() => {
  return messages.value.reduce((acc, msg) => {
    const imgBoost = (msg.images?.length || 0) * 300
    return acc + msg.content.length / 4 + imgBoost
  }, 0) | 0
})

const hasReadyAttachments = computed(() =>
  pendingAttachments.value.some(a => a.id && a.status !== 'failed' && a.status !== 'uploading'),
)
const attachmentsUploading = computed(() =>
  pendingAttachments.value.some(a => a.status === 'uploading'),
)
const canSend = computed(
  () =>
    inputMessage.value.trim().length > 0
    || pendingImages.value.length > 0
    || hasReadyAttachments.value,
)

const chatStatus = computed<CfChatStatus>(() => (streaming.value ? 'streaming' : 'ready'))

/** Shared CfChatPanel message shape (id preserved for image/attachment lookup). */
const cfChatMessages = computed(() =>
  messages.value.map(m => ({
    id: m.id,
    role: m.role,
    content: m.content,
  })),
)

function messageImages(id?: string): string[] {
  if (!id) return []
  return messages.value.find(m => m.id === id)?.images || []
}

function messageAttachments(id?: string): MessageAttachment[] {
  if (!id) return []
  return messages.value.find(m => m.id === id)?.attachments || []
}

function messageTimeLabel(id?: string): string {
  if (!id) return ''
  const iso = messages.value.find(m => m.id === id)?.time
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const diffSec = Math.round((d.getTime() - Date.now()) / 1000)
  const abs = Math.abs(diffSec)
  const loc = locale.value === 'zh-CN' ? 'zh-CN' : 'en-US'
  const rtf = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' })
  if (abs < 60) return rtf.format(diffSec, 'second')
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), 'day')
  return d.toLocaleString(loc, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

async function copyMessageText(text?: string) {
  const value = String(text || '').trim()
  if (!value) return
  try {
    await navigator.clipboard.writeText(value)
    toast.add({ title: t('common.copied'), color: 'success' })
  } catch {
    notifyError(t('common.copyFail'))
  }
}

const renderMarkdown = (content: string) => renderChatMarkdown(content)

function notifyImageError(err: unknown) {
  if (err instanceof ChatImageError) {
    const map: Record<string, string> = {
      tooMany: t('play.imageTooMany'),
      tooBig: t('play.imageTooBig'),
      badType: t('play.imageBadType'),
      readFail: t('play.imageReadFail'),
    }
    notifyError(map[err.code] || t('play.imageReadFail'))
    return
  }
  notifyError(t('play.imageReadFail'))
}

function notifyDocError(err: unknown) {
  if (err instanceof ChatDocError) {
    const map: Record<string, string> = {
      tooMany: t('play.docTooMany'),
      tooBig: t('play.docTooBig'),
      badType: t('play.docBadType'),
      uploadFail: t('play.docUploadFail'),
    }
    notifyError(map[err.code] || t('play.docUploadFail'))
    return
  }
  notifyError(t('play.docUploadFail'))
}

async function ensurePlaygroundKB(): Promise<string | null> {
  if (playgroundKBId.value) return playgroundKBId.value
  const listed = await listKBs()
  if (listed.error) {
    notifyError(listed.error)
    return null
  }
  const first = (listed.data || []).find(k => k.status !== 'disabled') || listed.data?.[0]
  if (first?.id) {
    playgroundKBId.value = first.id
    return first.id
  }
  const created = await createKB({ name: 'Playground' })
  if (created.error || !created.data?.id) {
    notifyError(created.error || t('play.docUploadFail'))
    return null
  }
  playgroundKBId.value = created.data.id
  return created.data.id
}

async function uploadDocFiles(docs: File[]) {
  if (!docs.length) return
  try {
    assertDocBatch(docs, pendingAttachments.value.length)
  } catch (err) {
    notifyDocError(err)
    return
  }
  const kbId = await ensurePlaygroundKB()
  if (!kbId) return

  for (const file of docs) {
    const localId = crypto.randomUUID()
    const fileType = guessChatDocType(file)
    pendingAttachments.value = [
      ...pendingAttachments.value,
      {
        localId,
        name: file.name || `file.${fileType}`,
        file_type: fileType,
        status: 'uploading',
      },
    ]
    const res = await uploadDoc(kbId, file)
    pendingAttachments.value = pendingAttachments.value.map((a) => {
      if (a.localId !== localId) return a
      if (res.error || !res.data) {
        return { ...a, status: 'failed', error: res.error || 'upload failed' }
      }
      return {
        ...a,
        id: res.data.id,
        name: res.data.name || res.data.file_name || a.name,
        file_type: res.data.file_type || fileType,
        status: res.data.status || 'pending',
        chunk_count: res.data.chunk_count,
      }
    })
    if (res.error || !res.data) {
      notifyError(res.error || t('play.docUploadFail'))
    }
  }
}

async function addComposerFiles(files: File[]) {
  if (!files.length) return
  const { images, rejected: afterImages } = partitionChatImages(files)
  const { docs, rejected } = partitionChatDocs(afterImages)

  if (images.length) {
    try {
      const urls = await filesToChatDataUrls(images, pendingImages.value.length)
      pendingImages.value = [...pendingImages.value, ...urls]
    } catch (err) {
      notifyImageError(err)
    }
  }
  if (docs.length) {
    await uploadDocFiles(docs)
  }
  if (!images.length && !docs.length && rejected.length > 0) {
    notifyError(t('play.docBadType'))
  } else if (rejected.length > 0) {
    notifyError(t('play.docBadType'))
  }
}

function removePendingImage(idx: number) {
  pendingImages.value = pendingImages.value.filter((_, i) => i !== idx)
}

function removePendingAttachment(localId: string) {
  pendingAttachments.value = pendingAttachments.value.filter(a => a.localId !== localId)
}

async function onImageInputChange(ev: Event) {
  const input = ev.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  await addComposerFiles(files)
}

async function onFileInputChange(ev: Event) {
  const input = ev.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  await addComposerFiles(files)
}

async function onComposerPaste(ev: ClipboardEvent) {
  const files = collectClipboardFiles(ev.clipboardData)
  if (!files.length) return
  ev.preventDefault()
  if (quotaGone.value) return
  await addComposerFiles(files)
}

function dragHasFiles(ev: DragEvent): boolean {
  const types = Array.from(ev.dataTransfer?.types || [])
  return types.includes('Files')
}

function onComposerDragEnter(ev: DragEvent) {
  if (!dragHasFiles(ev) || quotaGone.value) return
  imageDragDepth += 1
  imageDragOver.value = true
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy'
}

function onComposerDragOver(ev: DragEvent) {
  if (!dragHasFiles(ev) || quotaGone.value) return
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy'
  imageDragOver.value = true
}

function onComposerDragLeave() {
  imageDragDepth = Math.max(0, imageDragDepth - 1)
  if (imageDragDepth === 0) imageDragOver.value = false
}

async function onComposerDrop(ev: DragEvent) {
  imageDragDepth = 0
  imageDragOver.value = false
  if (quotaGone.value) return
  await addComposerFiles(collectClipboardFiles(ev.dataTransfer))
}

const notifyError = (title: string) => {
  toast.add({ title, color: 'error' })
}

const refreshQuota = async () => {
  const res = await fetchQuota()
  if (res.data) quotaSnap.value = res.data
}

const fetchAgents = async () => {
  try {
    const res = await listAgents()
    if (res.error) {
      notifyError(res.error)
      return
    }
    agents.value = res.data || []
  } catch (error) {
    console.error('Failed to fetch agents:', error)
  }
}

const clearPromptVars = () => {
  promptVarDefs.value = []
  promptVars.value = {}
}

const loadPromptVarsForAgent = async (agent: Agent | null) => {
  const promptId = agent?.prompt_id?.trim()
  if (!promptId) {
    clearPromptVars()
    return
  }
  const res = await getPrompt(promptId)
  if (res.error) {
    clearPromptVars()
    notifyError(res.error)
    return
  }
  const defs = (res.data?.prompt?.variables || [])
    .map(v => ({ ...v }))
    .filter(v => !!v.name?.trim())
  promptVarDefs.value = defs
  promptVars.value = initVarFormValues(defs)
}

const handleAgentChange = async (agentId: string | undefined | null) => {
  const id = !agentId || agentId === NONE_AGENT ? NONE_AGENT : agentId
  selectedAgent.value = id
  if (id === NONE_AGENT) {
    selectedAgentInfo.value = null
    clearPromptVars()
    selectedModel.value = models.value[0]?.id || selectedModel.value
    composerKind.value = 'ask'
    return
  }
  composerKind.value = 'agent'
  const res = await getAgent(id)
  if (res.error) {
    notifyError(res.error)
    return
  }
  selectedAgentInfo.value = res.data || null
  if (res.data?.model) {
    selectedModel.value = res.data.model
  }
  await loadPromptVarsForAgent(res.data || null)
}

const fetchModels = async () => {
  try {
    const res = await get<{ models: Model[] }>('/api/v1/models')
    if (res.error) return
    models.value = res.data?.models || []
    if (models.value.length > 0 && !selectedModel.value) {
      selectedModel.value = models.value[0].id
    }
  } catch (error) {
    console.error('Failed to fetch models:', error)
  }
}

const fetchConversationList = async () => {
  const res = await listConversations()
  if (res.error) {
    notifyError(res.error)
    return
  }
  conversations.value = res.data || []
}

function conversationPayload() {
  return {
    agent_id: selectedAgent.value === NONE_AGENT ? '' : selectedAgent.value,
    model: selectedModel.value,
    messages: messages.value.map((m): ConversationMessage => ({
      id: m.id,
      role: m.role,
      content: m.content,
      images: m.images?.length ? m.images : undefined,
      attachments: m.attachments?.length ? m.attachments : undefined,
      time: m.time,
    })),
    message_queue: messageQueue.value.map((q, i): ConversationQueueItem => ({
      id: q.id,
      content: q.content,
      images: q.images?.length ? q.images : undefined,
      attachments: q.attachments?.length ? q.attachments : undefined,
      status: q.status === 'sending' ? 'sending' : 'queued',
      sort: i,
    })),
  }
}

function attachmentsToPending(atts?: ConversationAttachment[]): PendingAttachment[] {
  return (atts || [])
    .filter(a => a?.id)
    .map(a => ({
      localId: crypto.randomUUID(),
      id: a.id,
      name: a.name || a.id,
      file_type: a.file_type || '',
      status: (a.status === 'failed' || a.status === 'pending' || a.status === 'processing' || a.status === 'completed')
        ? a.status
        : 'completed',
      chunk_count: a.chunk_count,
    }))
}

async function setConversationQuery(id: string | null) {
  const query = { ...route.query }
  if (id) {
    await router.replace({ query: { ...query, c: id } })
    return
  }
  const { c: _omit, ...rest } = query
  await router.replace({ query: rest })
}

async function persistConversation(opts?: { allowEmpty?: boolean; queueOnly?: boolean }) {
  if (!opts?.allowEmpty && messages.value.length === 0 && messageQueue.value.length === 0) return
  const seq = ++persistSeq
  const snapshotId = currentConversationId.value
  const payload = conversationPayload()
  if (opts?.queueOnly && snapshotId) {
    const res = await updateConversation(snapshotId, { message_queue: payload.message_queue })
    if (seq !== persistSeq) return
    if (res.error) notifyError(res.error || t('play.saveFail'))
    return
  }
  const res = snapshotId
    ? await updateConversation(snapshotId, payload)
    : await createConversation(payload)
  if (seq !== persistSeq) return
  if (res.error) {
    notifyError(res.error || t('play.saveFail'))
    return
  }
  if (!snapshotId && res.data?.id) {
    currentConversationId.value = res.data.id
    conversationTitle.value = res.data.title || ''
    await setConversationQuery(res.data.id)
  } else if (res.data?.title) {
    conversationTitle.value = res.data.title
  }
  await fetchConversationList()
}

async function persistQueue() {
  if (!currentConversationId.value) {
    if (messages.value.length > 0) await persistConversation()
    return
  }
  await persistConversation({ allowEmpty: true, queueOnly: true })
}

function onQueueUpdate(items: ConversationQueueItem[]) {
  if (queueEditingId.value && !items.some(i => i.id === queueEditingId.value)) {
    restoreComposerStash()
    queueEditingId.value = ''
  }
  messageQueue.value = items.map((item, i) => ({ ...item, sort: i }))
  void persistQueue()
}

function onQueueMove(id: string, delta: number) {
  const idx = messageQueue.value.findIndex(i => i.id === id)
  if (idx < 0) return
  const next = idx + delta
  if (next < 0 || next >= messageQueue.value.length) return
  if (messageQueue.value[idx].status === 'sending' || messageQueue.value[next].status === 'sending') return
  const copy = [...messageQueue.value]
  const [row] = copy.splice(idx, 1)
  copy.splice(next, 0, row)
  messageQueue.value = copy.map((item, i) => ({ ...item, sort: i }))
  void persistQueue()
}

let composerStash: { text: string; images: string[]; attachments: PendingAttachment[] } | null = null

function restoreComposerStash() {
  inputMessage.value = composerStash?.text ?? ''
  pendingImages.value = composerStash?.images ?? []
  pendingAttachments.value = composerStash?.attachments ?? []
  composerStash = null
}

function startQueueEdit(id: string) {
  const item = messageQueue.value.find(i => i.id === id)
  if (!item || item.status === 'sending') return
  if (queueEditingId.value && queueEditingId.value !== id) {
    if (!saveQueueEdit({ drain: false })) return
  }
  if (insertAfterId.value) cancelInsert()
  if (!queueEditingId.value) {
    composerStash = {
      text: inputMessage.value,
      images: [...pendingImages.value],
      attachments: [...pendingAttachments.value],
    }
  }
  queueEditingId.value = id
  inputMessage.value = item.content || ''
  pendingImages.value = [...(item.images || [])]
  pendingAttachments.value = attachmentsToPending(item.attachments)
}

function cancelQueueEdit() {
  if (!queueEditingId.value) return
  queueEditingId.value = ''
  restoreComposerStash()
  if (!streaming.value) void drainQueueIfNeeded()
}

function saveQueueEdit(opts?: { drain?: boolean }): boolean {
  const id = queueEditingId.value
  if (!id) return false
  if (attachmentsUploading.value) {
    notifyError(t('play.docWaitUpload'))
    return false
  }
  const content = inputMessage.value.trim()
  const images = [...pendingImages.value]
  const attachments = toSendAttachments(pendingAttachments.value)
  if (!content && images.length === 0 && attachments.length === 0) return false
  messageQueue.value = messageQueue.value.map((item, i) => {
    if (item.id !== id) return item
    return {
      ...item,
      content,
      images: images.length ? images : undefined,
      attachments: attachments.length ? attachments : undefined,
      sort: i,
    }
  })
  queueEditingId.value = ''
  restoreComposerStash()
  void persistQueue()
  if (opts?.drain !== false && !streaming.value) void drainQueueIfNeeded()
  return true
}

function onComposerEscape() {
  if (queueEditingId.value) {
    cancelQueueEdit()
    return
  }
  if (insertAfterId.value) cancelInsert()
}

function beginInsert(messageId: string) {
  if (streaming.value) return
  if (queueEditingId.value) cancelQueueEdit()
  insertAfterId.value = messageId
}

function cancelInsert() {
  insertAfterId.value = ''
}

const stopStreaming = () => {
  stopAgentStream()
  stopModelStream()
  streaming.value = false
  toolProgress.value = ''
  messageQueue.value = messageQueue.value.map(item => (
    item.status === 'sending' ? { ...item, status: 'queued' as const } : item
  ))
}

const toggleDesktopHistory = () => {
  sidebarCollapsed.value = !sidebarCollapsed.value
}

const startNewChat = () => {
  persistSeq++
  stopStreaming()
  messages.value = []
  messageQueue.value = []
  queueEditingId.value = ''
  composerStash = null
  insertAfterId.value = ''
  pendingImages.value = []
  pendingAttachments.value = []
  imageDragOver.value = false
  imageDragDepth = 0
  currentConversationId.value = ''
  conversationTitle.value = ''
  void setConversationQuery(null)
}

const sendSuggestion = (text: string) => {
  inputMessage.value = text
  void onComposerSubmit()
}

function enqueueFromComposer(): boolean {
  if (messageQueue.value.length >= MAX_MESSAGE_QUEUE) {
    notifyError(t('play.queueFull'))
    return false
  }
  if (attachmentsUploading.value) {
    notifyError(t('play.docWaitUpload'))
    return false
  }
  const content = inputMessage.value.trim()
  const images = [...pendingImages.value]
  const attachments = toSendAttachments(pendingAttachments.value)
  if (!content && images.length === 0 && attachments.length === 0) return false
  messageQueue.value = [
    ...messageQueue.value,
    {
      id: crypto.randomUUID(),
      content,
      images: images.length ? images : undefined,
      attachments: attachments.length ? attachments : undefined,
      status: 'queued',
      sort: messageQueue.value.length,
    },
  ]
  inputMessage.value = ''
  pendingImages.value = []
  pendingAttachments.value = []
  void persistQueue()
  return true
}

async function onComposerSubmit() {
  if (quotaGone.value) return
  if (!canSend.value) return

  if (queueEditingId.value) {
    saveQueueEdit()
    return
  }

  if (insertAfterId.value) {
    await confirmAndInsert()
    return
  }

  if (streaming.value) {
    enqueueFromComposer()
    return
  }

  await sendMessage()
}

const insertConfirmOpen = ref(false)
const insertRemoveCount = ref(0)
const insertConfirming = ref(false)
let pendingInsertIdx: number | null = null

async function confirmAndInsert() {
  const afterId = insertAfterId.value
  if (!afterId) return
  const idx = messages.value.findIndex(m => m.id === afterId)
  if (idx < 0) {
    cancelInsert()
    return
  }
  const removeCount = messages.value.length - idx - 1
  if (removeCount > 0) {
    pendingInsertIdx = idx
    insertRemoveCount.value = removeCount
    insertConfirmOpen.value = true
    return
  }
  await applyInsertAndSend(idx)
}

async function doInsertAndSend() {
  const idx = pendingInsertIdx
  pendingInsertIdx = null
  if (idx == null) {
    insertConfirmOpen.value = false
    return
  }
  insertConfirming.value = true
  try {
    await applyInsertAndSend(idx)
    insertConfirmOpen.value = false
  } finally {
    insertConfirming.value = false
  }
}

async function applyInsertAndSend(idx: number) {
  messages.value = messages.value.slice(0, idx + 1)
  messageQueue.value = []
  queueEditingId.value = ''
  composerStash = null
  insertAfterId.value = ''
  await sendMessage()
}

async function drainQueueIfNeeded() {
  if (streaming.value || quotaGone.value || queueEditingId.value) return
  const next = messageQueue.value.find(i => i.status === 'queued')
  if (!next) return
  messageQueue.value = messageQueue.value.map(item => (
    item.id === next.id ? { ...item, status: 'sending' as const } : item
  ))
  await persistQueue()
  inputMessage.value = next.content
  pendingImages.value = [...(next.images || [])]
  pendingAttachments.value = attachmentsToPending(next.attachments)
  messageQueue.value = messageQueue.value.filter(item => item.id !== next.id)
  await persistQueue()
  await sendMessage()
}

const sendMessage = async () => {
  if (
    (!inputMessage.value.trim() && pendingImages.value.length === 0 && !hasReadyAttachments.value)
    || streaming.value
    || quotaGone.value
  ) return
  if (attachmentsUploading.value) {
    notifyError(t('play.docWaitUpload'))
    return
  }
  if (composerKind.value === 'agent' && selectedAgent.value === NONE_AGENT) {
    notifyError(t('play.needAgent'))
    return
  }

  // 17.14：选中绑定 Prompt 的 Agent 时，校验并带上 variables
  let agentVariables: Record<string, string> | undefined
  if (selectedAgent.value !== NONE_AGENT && promptVarDefs.value.length) {
    const missing = missingRequiredVars(promptVarDefs.value, promptVars.value)
    if (missing.length) {
      notifyError(t('play.promptVarsMissing', { names: missing.join(', ') }))
      return
    }
    agentVariables = buildVariableMap(promptVarDefs.value, promptVars.value)
  }

  const userMessage = inputMessage.value.trim()
  const images = [...pendingImages.value]
  const attachments = toSendAttachments(pendingAttachments.value)
  messages.value.push({
    id: crypto.randomUUID(),
    role: 'user',
    content: userMessage,
    images: images.length ? images : undefined,
    attachments: attachments.length ? attachments : undefined,
    time: new Date().toISOString(),
  })
  inputMessage.value = ''
  pendingImages.value = []
  pendingAttachments.value = []

  streaming.value = true

  const { enable_web_search, ...chatParams } = params
  const history: ChatMessage[] = messages.value
    .filter(m =>
      m.content.trim().length > 0
      || (m.images?.length ?? 0) > 0
      || (m.attachments?.length ?? 0) > 0,
    )
    .map(m => ({
      role: m.role as ChatMessage['role'],
      content: toVisionContent(m.content, m.images),
    }))

  messages.value.push({
    id: crypto.randomUUID(),
    role: 'assistant',
    content: '',
    time: new Date().toISOString(),
  })
  const assistantMessage = messages.value[messages.value.length - 1]

  toolProgress.value = ''
  const onChunk = (content: string, _done: boolean) => {
    if (content) toolProgress.value = ''
    assistantMessage.content = content
  }
  const onProgress = (message: string) => {
    if (!assistantMessage.content) toolProgress.value = message
  }

  try {
    if (selectedAgent.value !== NONE_AGENT) {
      await streamAgentChat(selectedAgent.value, history, onChunk, {
        model: selectedModel.value,
        conversation_id: currentConversationId.value || undefined,
        attachments: attachments.length ? attachments : undefined,
        variables: agentVariables,
        ...chatParams,
      }, onProgress)
      const err = agentChatError.value
      if (err) {
        if (err === t('quota.exhausted')) void refreshQuota()
        if (err === t('play.authExpired')) useAuth().redirectToLogin()
        notifyError(err)
        if (!assistantMessage.content || assistantMessage.content === err) {
          messages.value.pop()
        }
      }
    } else {
      await streamModelChat(history, onChunk, {
        model: selectedModel.value,
        conversation_id: currentConversationId.value || undefined,
        attachments: attachments.length ? attachments : undefined,
        mcp_servers: enable_web_search ? ['web_search'] : undefined,
        ...chatParams,
      }, onProgress)
      const err = modelChatError.value
      if (err) {
        if (err === t('quota.exhausted')) void refreshQuota()
        if (err === t('play.authExpired')) useAuth().redirectToLogin()
        notifyError(err)
        if (!assistantMessage.content || assistantMessage.content === err) {
          messages.value.pop()
        }
      }
    }
  } finally {
    streaming.value = false
    toolProgress.value = ''
    await persistConversation({ allowEmpty: true })
    await refreshQuota()
    await drainQueueIfNeeded()
  }
}

const loadConversation = async (id: string) => {
  if (!id || id === currentConversationId.value) return
  persistSeq++
  stopStreaming()
  const res = await getConversation(id)
  if (res.error || !res.data) {
    notifyError(res.error || t('play.loadFail'))
    return
  }
  currentConversationId.value = res.data.id
  conversationTitle.value = res.data.title || ''
  messages.value = (res.data.messages || []).map(m => ({
    id: m.id || crypto.randomUUID(),
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: m.content || '',
    images: Array.isArray(m.images) ? m.images.filter(Boolean) : undefined,
    attachments: Array.isArray(m.attachments)
      ? m.attachments.filter(a => a && a.id).map(a => ({
          id: a.id,
          name: a.name || a.id,
          file_type: a.file_type || '',
          status: a.status,
          chunk_count: a.chunk_count,
        }))
      : undefined,
    time: m.time,
  }))
  messageQueue.value = (res.data.message_queue || []).map((q, i) => ({
    id: q.id || crypto.randomUUID(),
    content: q.content || '',
    images: Array.isArray(q.images) ? q.images.filter(Boolean) : undefined,
    attachments: Array.isArray(q.attachments)
      ? q.attachments.filter(a => a && a.id).map(a => ({
          id: a.id,
          name: a.name || a.id,
          file_type: a.file_type || '',
          status: a.status,
          chunk_count: a.chunk_count,
        }))
      : undefined,
    status: q.status === 'sending' ? 'queued' : (q.status || 'queued'),
    sort: typeof q.sort === 'number' ? q.sort : i,
  }))
  insertAfterId.value = ''
  queueEditingId.value = ''
  composerStash = null
  pendingImages.value = []
  pendingAttachments.value = []
  await handleAgentChange(res.data.agent_id || NONE_AGENT)
  if (res.data.model) {
    selectedModel.value = res.data.model
  }
  await setConversationQuery(res.data.id)
}

const deleteConvOpen = ref(false)
const deletingConv = ref(false)
const pendingDeleteConvId = ref<string | null>(null)

const deleteConversation = (id: string) => {
  if (!id) return
  pendingDeleteConvId.value = id
  deleteConvOpen.value = true
}

const confirmDeleteConversation = async () => {
  const id = pendingDeleteConvId.value
  if (!id) return
  deletingConv.value = true
  try {
    const res = await removeConversation(id)
    if (res.error) {
      notifyError(res.error)
      return
    }
    conversations.value = conversations.value.filter(item => item.id !== id)
    deleteConvOpen.value = false
    pendingDeleteConvId.value = null
    if (currentConversationId.value === id) {
      startNewChat()
    }
  } finally {
    deletingConv.value = false
  }
}

const togglePinConversation = async (id: string, pinned: boolean) => {
  if (!id) return
  const res = await updateConversation(id, { pinned })
  if (res.error) {
    notifyError(res.error || t('play.pinFail'))
    return
  }
  await fetchConversationList()
}

onMounted(async () => {
  if (import.meta.client) {
    sidebarCollapsed.value = localStorage.getItem(SIDEBAR_KEY) === '1'
  }
  await fetchAgents()
  await fetchModels()
  await fetchConversationList()
  await refreshQuota()

  const conversationId = typeof route.query.c === 'string' ? route.query.c : ''
  if (conversationId) {
    await loadConversation(conversationId)
    return
  }

  const agentId = route.query.agent as string
  if (agentId) {
    selectedAgent.value = agentId
    await handleAgentChange(agentId)
  }
})

watch(
  () => (typeof route.query.c === 'string' ? route.query.c : ''),
  (id) => {
    if (id && id !== currentConversationId.value) {
      void loadConversation(id)
    }
  },
)

watch(sidebarCollapsed, (collapsed) => {
  if (!import.meta.client) return
  localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0')
})
</script>

<style scoped>
.playground-page {
  height: calc(100vh - 64px);
  overflow: hidden;
}

.playground-container {
  display: flex;
  height: 100%;
}

.sidebar {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 16px;
  border-right: 1px solid var(--cf-line);
  overflow: hidden;
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
  transition: width 0.2s ease, padding 0.2s ease, opacity 0.2s ease, border-width 0.2s ease;
}

.playground-container.is-history-collapsed .sidebar {
  width: 0;
  padding-left: 0;
  padding-right: 0;
  border-right-width: 0;
  opacity: 0;
  pointer-events: none;
}

.chat-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chat-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 6px 16px;
  border-bottom: 1px solid var(--cf-line);
  border-radius: 0;
  flex-shrink: 0;
  min-height: 44px;
  background: var(--cf-chrome, var(--cf-bg-elevated));
  backdrop-filter: var(--cf-blur);
  -webkit-backdrop-filter: var(--cf-blur);
}

.chat-topbar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.history-toggle {
  display: none;
}

.sidebar-fold {
  flex-shrink: 0;
}

.chat-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.chat-title-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.studio-back {
  flex-shrink: 0;
}

.chat-title-main-row {
  display: flex;
  align-items: center;
  min-width: 0;
}

.chat-title-main {
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--cf-ink);
  letter-spacing: -0.02em;
}

.agent-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-width: 0;
  padding: 2px 10px 2px 8px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--cf-accent, #0f9f8a) 35%, var(--cf-line));
  background: color-mix(in srgb, var(--cf-accent, #0f9f8a) 10%, transparent);
  color: var(--cf-ink);
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.agent-chip:hover {
  background: color-mix(in srgb, var(--cf-accent, #0f9f8a) 16%, transparent);
  border-color: color-mix(in srgb, var(--cf-accent, #0f9f8a) 55%, var(--cf-line));
}

.agent-chip-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  color: var(--cf-accent, #0f9f8a);
}

.agent-chip-name {
  font-family: var(--font-display);
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.agent-chip-model {
  flex-shrink: 0;
  max-width: 9rem;
  font-size: 11px;
  font-weight: 500;
  color: var(--cf-ink-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.play-chat-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  position: relative;
}

.play-chat-shell.is-dragover {
  background: color-mix(in oklab, var(--cf-accent) 8%, transparent);
  box-shadow: inset 0 0 0 2px color-mix(in oklab, var(--cf-accent) 45%, transparent);
}

.play-chat {
  flex: 1;
  min-height: 0;
}

.play-chat :deep(.cf-chat-panel__body) {
  padding: 20px 24px;
  scroll-behavior: smooth;
}

.play-chat :deep(.cf-chat-panel__messages) {
  width: min(780px, 100%);
  margin: 0 auto;
}

.play-chat :deep(.cf-chat-panel__composer-wrap) {
  width: min(780px, 100%);
  margin: 0 auto;
  padding: 0 24px 20px;
  border-top: 0;
}

.empty-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 10px;
  text-align: center;
}

.empty-glow {
  position: absolute;
  width: 280px;
  height: 280px;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in oklab, var(--cf-accent) 22%, transparent), transparent 70%);
  pointer-events: none;
}

.empty-icon {
  color: color-mix(in oklab, var(--cf-ink-soft) 55%, transparent);
  position: relative;
}

.empty-title {
  font-size: 20px;
  font-weight: 650;
  color: var(--cf-ink);
  margin: 0;
  position: relative;
}

.empty-sub {
  font-size: 13px;
  color: var(--cf-ink-soft);
  margin: 0;
  position: relative;
}

.empty-state--opening {
  justify-content: flex-start;
  padding-top: 28px;
}

.opening-bubble {
  position: relative;
  z-index: 1;
  width: min(520px, 100%);
  text-align: left;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid color-mix(in oklab, var(--cf-accent) 28%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-accent) 8%, var(--cf-surface-solid, #fff));
  box-shadow: 0 1px 2px color-mix(in oklab, var(--cf-ink) 6%, transparent);
}

.opening-bubble__tag {
  display: inline-block;
  margin-bottom: 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--cf-accent-ink, var(--cf-accent));
}

.opening-bubble__text {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--cf-ink);
  white-space: pre-wrap;
}

.suggestion-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin-top: 12px;
  position: relative;
  max-width: 480px;
}

.suggestion-chips__label {
  flex-basis: 100%;
  margin: 0;
  text-align: center;
  font-size: 0.75rem;
  color: var(--ui-text-muted);
}

.message-md {
  line-height: 1.7;
  word-break: break-word;
  font-size: 14px;
  color: var(--cf-ink);
}

.message-md :deep(p) {
  margin: 0 0 0.6em;
}

.message-md :deep(p:last-child) {
  margin-bottom: 0;
}

.message-md :deep(code) {
  background: color-mix(in oklab, var(--cf-ink) 6%, transparent);
  padding: 2px 6px;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--cf-accent-ink);
}

.message-md :deep(pre) {
  background: color-mix(in oklab, var(--cf-ink) 92%, #0a0a0f);
  border-radius: 10px;
  padding: 14px;
  overflow-x: auto;
  margin: 8px 0;
}

.message-md :deep(pre code) {
  background: none;
  padding: 0;
  color: #e2e8f0;
}

.message-md :deep(.message-md-img-link) {
  display: block;
  max-width: 100%;
  margin: 10px 0;
  line-height: 0;
  border-radius: 12px;
  overflow: hidden;
  background: color-mix(in oklab, var(--cf-ink) 4%, transparent);
}

.message-md :deep(.message-md-img),
.message-md :deep(img) {
  display: block;
  max-width: min(100%, 520px);
  width: auto;
  height: auto;
  max-height: 420px;
  object-fit: contain;
  border-radius: 12px;
  border: 1px solid color-mix(in oklab, var(--cf-ink) 10%, transparent);
  cursor: zoom-in;
}

.message-md :deep(a.message-md-img-link:hover .message-md-img),
.message-md :deep(a.message-md-img-link:hover img) {
  opacity: 0.92;
}

.message-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  position: relative;
}

.message-actions {
  display: contents;
}

.message-actions__time {
  order: 5;
  margin-left: 4px;
  padding: 0 4px;
  font-size: 11px;
  line-height: 1;
  color: var(--cf-ink-soft);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.insert-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px dashed color-mix(in oklab, var(--cf-accent) 50%, transparent);
  background: color-mix(in oklab, var(--cf-accent) 8%, transparent);
}

.insert-bar-hint {
  margin: 0;
  font-size: 12px;
  color: var(--cf-ink);
  line-height: 1.4;
}

.insert-bar-actions {
  flex-shrink: 0;
}

.message-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.message-images .message-md-img-link {
  margin: 0;
  max-width: min(100%, 280px);
}

.message-images .message-md-img {
  max-height: 240px;
}

.pending-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 6px;
}

.pending-attachments {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 8px;
}

.pending-attachment {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 10px;
  border: 1px solid color-mix(in oklab, var(--cf-ink) 12%, transparent);
  background: color-mix(in oklab, var(--cf-ink) 4%, transparent);
}

.pending-attachment.is-failed {
  border-color: color-mix(in oklab, #e11 35%, transparent);
}

.pending-attachment-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  color: var(--cf-ink-soft);
}

.pending-attachment-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pending-attachment-name {
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pending-attachment-status {
  font-size: 10px;
  color: var(--cf-ink-soft);
}

.message-attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.message-attachment-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 220px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  background: color-mix(in oklab, var(--cf-ink) 8%, transparent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.message-attachment-icon {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
}

.vision-hint {
  margin: 0 0 10px;
  font-size: 11px;
  color: var(--cf-ink-soft);
  line-height: 1.4;
}

.pending-image {
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid color-mix(in oklab, var(--cf-ink) 12%, transparent);
  background: color-mix(in oklab, var(--cf-ink) 4%, transparent);
}

.pending-image-link {
  display: block;
  width: 100%;
  height: 100%;
  cursor: zoom-in;
}

.pending-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pending-image :deep(.cf-btn) {
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 2;
  background: color-mix(in oklab, #000 45%, transparent) !important;
}

.composer-footer-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.composer-picks {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: min(420px, 78vw);
}

.composer-picks :deep(.composer-kind-select),
.composer-picks :deep(.composer-model-select),
.composer-picks :deep(.composer-agent-select) {
  min-width: 0;
  max-width: 100%;
}

.composer-picks :deep(.composer-kind-select) {
  flex: 0 0 auto;
}

.composer-agent-select :deep([data-slot='value']),
.composer-agent-select :deep([data-slot='placeholder']) {
  overflow: hidden;
  white-space: nowrap;
}

.composer-model-edit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 3px;
  color: var(--ui-text-muted, currentColor);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
}

.composer-model-edit:hover {
  background: color-mix(in oklab, var(--ui-bg-elevated, #f4f4f5) 80%, transparent);
  color: var(--ui-text-highlighted, currentColor);
}

:global(.composer-model-menu [data-slot='itemTrailing']) {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

:global(.composer-model-menu .composer-model-edit) {
  position: absolute;
  inset: 0;
  margin: auto;
}

:global(.composer-model-menu [data-slot='item']:hover .composer-model-edit),
:global(.composer-model-menu .composer-model-edit:focus-visible) {
  opacity: 1;
  pointer-events: auto;
}

:global(.composer-model-menu [data-slot='item']:hover [data-slot='itemTrailingIcon']),
:global(.composer-model-menu [data-slot='item']:has(.composer-model-edit:focus-visible) [data-slot='itemTrailingIcon']) {
  opacity: 0;
  visibility: hidden;
}

.composer-model-select :deep([data-slot='value']),
.composer-model-select :deep([data-slot='placeholder']) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.composer-model-menu [data-slot='itemLabel']) {
  overflow: visible;
  text-overflow: unset;
  white-space: nowrap;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.composer-drop-hint {
  position: absolute;
  inset: 8px 24px 12px;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  border: 1.5px dashed color-mix(in oklab, var(--cf-accent) 55%, transparent);
  background: color-mix(in oklab, var(--cf-bg, #fff) 88%, transparent);
  color: var(--cf-accent-ink, var(--cf-accent));
  font-size: 14px;
  font-weight: 600;
  pointer-events: none;
}

.composer-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
  min-height: 18px;
}

.composer-meta-row :deep(.quota-bar) {
  flex: 1;
  min-width: 0;
}

.token-hint {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--cf-ink-soft);
  font-family: var(--font-mono);
}

.play-chat :deep(.cf-chat-panel__prompt button:disabled),
.play-chat :deep(.cf-chat-panel__prompt button[aria-disabled="true"]) {
  background: var(--cf-btn-disabled-bg) !important;
  color: var(--cf-btn-disabled-fg) !important;
  border-color: transparent !important;
  opacity: 1 !important;
  cursor: not-allowed !important;
}

@media (max-width: 900px) {
  .sidebar,
  .sidebar-fold {
    display: none;
  }

  .history-toggle {
    display: inline-flex;
  }

  .studio-back-label {
    display: none;
  }

  .agent-chip-model {
    display: none;
  }

  .chat-topbar,
  .play-chat :deep(.cf-chat-panel__body),
  .play-chat :deep(.cf-chat-panel__composer-wrap) {
    padding-left: 12px;
    padding-right: 12px;
  }

  .play-chat :deep(.cf-chat-panel__hint) {
    display: none;
  }
}
</style>
