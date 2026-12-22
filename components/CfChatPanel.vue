<template>
  <div class="cf-chat-panel">
    <div class="cf-chat-panel__body">
      <slot v-if="!messages.length" name="empty" />
      <UChatMessages
        v-else
        :messages="uiMessages"
        :status="status"
        :should-auto-scroll="true"
        :user="userBubble"
        :assistant="assistantBubble"
        :spacing-offset="spacingOffset"
        class="cf-chat-panel__messages"
      >
        <template #content="{ message }">
          <div
            class="cf-chat-panel__msg"
            :class="{
              'is-user': message?.role === 'user',
              'is-assistant': message?.role === 'assistant',
              'is-speaking': speakingId === message?.id,
            }"
          >
            <slot
              name="content"
              :message="message"
              :text="partsToText(message?.parts)"
            >
              <div
                v-if="markdown && partsToText(message?.parts)"
                class="cf-chat-panel__md"
                v-html="renderChatMarkdown(partsToText(message?.parts))"
              />
              <div
                v-else-if="partsToText(message?.parts)"
                class="cf-chat-panel__plain"
              >
                {{ partsToText(message?.parts) }}
              </div>
            </slot>
            <div
              v-if="showMsgToolbar(message)"
              class="cf-chat-panel__msg-toolbar"
            >
              <slot
                name="message-actions"
                :message="message"
                :text="partsToText(message?.parts)"
              />
              <CfButton
                v-if="ttsEnabled && message?.role === 'assistant' && partsToText(message?.parts)"
                :tone="speakingId === message.id ? 'icon-accent' : 'icon'"
                :icon="speakingId === message.id ? 'i-lucide-square' : 'i-lucide-volume-2'"
                :tip="speakingId === message.id ? t('chat.ttsStop') : t('chat.ttsSpeak')"
                @click="toggleSpeak(message.id, partsToText(message?.parts))"
              />
            </div>
          </div>
        </template>
        <template #indicator>
          <slot name="indicator">
            <UChatShimmer :text="thinkingText || t('play.thinking')" />
          </slot>
        </template>
      </UChatMessages>
    </div>

    <div class="cf-chat-panel__composer-wrap" :class="composerWrapClass">
      <slot name="before-composer" />
      <UChatPrompt
        :model-value="modelValue"
        :disabled="disabled"
        :submit-on-enter="submitOnEnter"
        :placeholder="placeholder"
        variant="subtle"
        :rows="rows"
        :maxrows="maxrows"
        class="cf-chat-panel__prompt composer-prompt"
        :class="promptClass"
        @update:model-value="onInput"
        @submit="onSubmit"
      >
        <template #footer>
          <div class="cf-chat-panel__footer">
            <div class="cf-chat-panel__footer-left">
              <span v-if="voiceLiveText" class="cf-chat-panel__stt-live">{{ voiceLiveText }}</span>
              <slot name="composer-actions" />
              <span v-if="hint" class="cf-chat-panel__hint">{{ hint }}</span>
            </div>
            <div class="cf-chat-panel__footer-right">
              <template v-if="voiceChatMode">
                <CfButton
                  v-if="listening"
                  class="cf-chat-panel__stt-round cf-chat-panel__stt-stop"
                  tone="icon"
                  icon="i-lucide-mic-off"
                  :tip="t('chat.voiceDone')"
                  :disabled="disabled"
                  @click="finishVoiceTurn"
                />
                <CfButton
                  class="cf-chat-panel__stt-round cf-chat-panel__stt-cancel"
                  tone="primary"
                  icon="i-lucide-x"
                  label-mode="tip"
                  :tip="t('chat.voiceCancel')"
                  :disabled="disabled"
                  @click="cancelVoiceChat"
                />
              </template>
              <template v-else>
                <template v-if="sttEnabled">
                  <template v-if="listening">
                    <CfButton
                      class="cf-chat-panel__stt-round cf-chat-panel__stt-stop"
                      tone="icon"
                      icon="i-lucide-mic-off"
                      :tip="t('chat.sttStop')"
                      :disabled="disabled"
                      @click="stopListenKeep"
                    />
                    <CfButton
                      class="cf-chat-panel__stt-round cf-chat-panel__stt-cancel"
                      tone="primary"
                      icon="i-lucide-x"
                      label-mode="tip"
                      :tip="t('chat.sttCancel')"
                      :disabled="disabled"
                      @click="cancelListen"
                    />
                  </template>
                  <CfButton
                    v-else
                    class="cf-chat-panel__stt-start"
                    tone="icon"
                    icon="i-lucide-mic"
                    :tip="t('chat.sttStart')"
                    :disabled="disabled || (submitStatus || status) === 'streaming'"
                    @click="startListen('dictation')"
                  />
                </template>
                <CfButton
                  v-if="showVoiceChatBtn"
                  class="cf-chat-panel__stt-round cf-chat-panel__voice-chat"
                  tone="primary"
                  icon="i-lucide-audio-lines"
                  label-mode="tip"
                  :tip="t('chat.voiceStart')"
                  :disabled="disabled || (submitStatus || status) === 'streaming'"
                  @click="startVoiceChat"
                />
                <CfButton
                  v-else-if="submitLabel && (submitStatus || status) !== 'streaming'"
                  tone="primary"
                  class="cf-chat-panel__send cf-chat-panel__submit-label"
                  :disabled="submitDisabled"
                  @click="onSubmit"
                >
                  {{ submitLabel }}
                </CfButton>
                <UChatPromptSubmit
                  v-else
                  class="cf-btn cf-btn--primary cf-chat-panel__send"
                  :status="submitStatus || status"
                  color="primary"
                  variant="solid"
                  :disabled="submitDisabled"
                  @stop="emit('stop')"
                />
              </template>
            </div>
          </div>
        </template>
      </UChatPrompt>
      <slot name="after-composer" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { renderChatMarkdown } from '~/utils/chatMarkdown'
import {
  partsToText,
  toUiChatMessages,
  type CfChatMessageInput,
  type CfChatStatus,
} from '~/utils/chatUi'
import { startSpeechDictation, speechRecognitionSupported } from '~/utils/speechStt'
import { isSpeaking, speakText, speechSupported, stopSpeech } from '~/utils/speechTts'
import { CF_ICONS } from '~/constants/icons'

const props = withDefaults(
  defineProps<{
    messages: CfChatMessageInput[]
    modelValue?: string
    status?: CfChatStatus
    placeholder?: string
    hint?: string
    thinkingText?: string
    disabled?: boolean
    submitDisabled?: boolean
    submitStatus?: CfChatStatus
    submitOnEnter?: boolean
    markdown?: boolean
    /** 助手消息旁显示浏览器朗读按钮 */
    tts?: boolean
    /** 输入框旁显示浏览器语音输入 */
    stt?: boolean
    /** 空输入框时最右显示语音聊天；设为 false 可关掉 */
    voiceChat?: boolean
    rows?: number
    maxrows?: number
    spacingOffset?: number
    submitLabel?: string
    composerWrapClass?: string
    promptClass?: string
  }>(),
  {
    modelValue: '',
    status: 'ready',
    submitOnEnter: true,
    markdown: true,
    tts: true,
    stt: true,
    voiceChat: true,
    rows: 2,
    maxrows: 6,
    spacingOffset: 24,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  submit: []
  stop: []
}>()

const { t, locale } = useLocale()
const toast = useToast()

const userBubble = { side: 'right' as const, variant: 'soft' as const, icon: CF_ICONS.user }
const assistantBubble = { side: 'left' as const, variant: 'naked' as const, icon: CF_ICONS.ai }

const uiMessages = computed(() => toUiChatMessages(props.messages))
const ttsEnabled = computed(() => props.tts && speechSupported())
const slots = useSlots()

function showMsgToolbar(message?: { role?: string; parts?: Array<{ type: string; text?: string }> }) {
  if (!partsToText(message?.parts)) return false
  if (slots['message-actions']) return true
  return !!(ttsEnabled.value && message?.role === 'assistant')
}
const sttEnabled = computed(() => props.stt && speechRecognitionSupported())
const speakingId = ref<string | null>(null)
const listening = ref(false)
const baseBeforeListen = ref('')
const voiceChatMode = ref(false)
const voiceAwaitingReply = ref(false)
const voiceSawStream = ref(false)
const listenIntent = ref<'dictation' | 'voice' | null>(null)
const voicePrevAssistantId = ref('')
let listenCancelled = false
let sttStop: (() => void) | null = null

const hasComposerText = computed(() => !!(props.modelValue || '').trim())
const chatBusy = computed(() => (props.submitStatus || props.status) === 'streaming')
const voiceChatEnabled = computed(() =>
  props.voiceChat && sttEnabled.value && ttsEnabled.value && !props.submitLabel,
)
const showVoiceChatBtn = computed(() =>
  voiceChatEnabled.value
  && !hasComposerText.value
  && !!props.submitDisabled
  && !listening.value
  && !chatBusy.value,
)
const voiceLiveText = computed(() => {
  if (voiceChatMode.value && listening.value) return t('chat.voiceListening')
  if (voiceChatMode.value && speakingId.value) return t('chat.voiceSpeaking')
  if (voiceChatMode.value && (voiceAwaitingReply.value || chatBusy.value)) return t('chat.voiceReplying')
  if (listening.value) return t('chat.sttListening')
  return ''
})

function clearSpeaking() {
  speakingId.value = null
}

function stopListen() {
  sttStop?.()
  sttStop = null
  listening.value = false
}

function stopListenKeep() {
  listenCancelled = true
  stopListen()
  listenIntent.value = null
}

function cancelListen() {
  listenCancelled = true
  stopListen()
  listenIntent.value = null
  emit('update:modelValue', baseBeforeListen.value)
}

function joinComposer(base: string, chunk: string) {
  const c = chunk.trim()
  if (!c) return base
  const sep = base && !/\s$/.test(base) ? ' ' : ''
  return `${base}${sep}${c}`
}

function lastAssistantMessage() {
  for (let i = props.messages.length - 1; i >= 0; i--) {
    const row = props.messages[i]
    if (row?.role === 'assistant' && String(row.content || '').trim()) return row
  }
  return null
}

function assistantText(message: CfChatMessageInput | null) {
  return String(message?.content || '').trim()
}

function startListen(mode: 'dictation' | 'voice' = 'dictation') {
  if (!speechRecognitionSupported()) {
    toast.add({ title: t('chat.sttUnsupported'), color: 'warning' })
    return
  }
  if (listening.value) return
  // avoid speaking over mic
  stopSpeech()
  clearSpeaking()
  listenCancelled = false
  listenIntent.value = mode
  baseBeforeListen.value = mode === 'voice' ? '' : (props.modelValue || '')
  if (mode === 'voice') emit('update:modelValue', '')
  const handle = startSpeechDictation({
    lang: locale.value,
    continuous: true,
    silenceMs: mode === 'voice' ? 1200 : undefined,
    onFinal: (text) => {
      baseBeforeListen.value = joinComposer(baseBeforeListen.value, text)
      emit('update:modelValue', baseBeforeListen.value)
    },
    onInterim: (text) => {
      emit('update:modelValue', joinComposer(baseBeforeListen.value, text))
    },
    onEnd: () => {
      const intent = listenIntent.value
      const cancelled = listenCancelled
      listening.value = false
      sttStop = null
      listenIntent.value = null
      if (intent === 'voice' && !cancelled && voiceChatMode.value) {
        void submitVoiceTurn()
      }
    },
    onError: (code) => {
      listenCancelled = true
      stopListen()
      listenIntent.value = null
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        toast.add({ title: t('chat.sttDenied'), color: 'error' })
        if (mode === 'voice') cancelVoiceChat()
      } else if (code !== 'aborted' && code !== 'no-speech') {
        toast.add({ title: t('chat.sttFail'), color: 'warning' })
        if (mode === 'voice' && voiceChatMode.value) void startListen('voice')
      } else if (mode === 'voice' && voiceChatMode.value && code === 'no-speech') {
        void startListen('voice')
      }
    },
  })
  if (!handle) {
    toast.add({ title: t('chat.sttUnsupported'), color: 'warning' })
    return
  }
  sttStop = handle.stop
  listening.value = true
}

function startVoiceChat() {
  if (!voiceChatEnabled.value || props.disabled) return
  voiceChatMode.value = true
  voiceAwaitingReply.value = false
  startListen('voice')
}

function cancelVoiceChat() {
  listenCancelled = true
  voiceChatMode.value = false
  voiceAwaitingReply.value = false
  voiceSawStream.value = false
  stopListen()
  listenIntent.value = null
  stopSpeech()
  clearSpeaking()
  emit('update:modelValue', '')
}

async function submitVoiceTurn() {
  if (voiceAwaitingReply.value || chatBusy.value) return
  const text = (props.modelValue || '').trim() || baseBeforeListen.value.trim()
  if (!text) {
    if (voiceChatMode.value) startListen('voice')
    return
  }
  if ((props.modelValue || '').trim() !== text) emit('update:modelValue', text)
  voicePrevAssistantId.value = String(lastAssistantMessage()?.id || '')
  voiceAwaitingReply.value = true
  voiceSawStream.value = false
  emit('submit')
  await nextTick()
  await nextTick()
  if (!voiceChatMode.value || !voiceAwaitingReply.value) return
  if (chatBusy.value || voiceSawStream.value || speakingId.value) return
  const reply = lastAssistantMessage()
  if (reply && String(reply.id || '') !== voicePrevAssistantId.value && assistantText(reply)) {
    void speakVoiceReply()
    return
  }
  resumeVoiceListen()
}

function resumeVoiceListen() {
  voiceAwaitingReply.value = false
  voiceSawStream.value = false
  if (voiceChatMode.value && !listening.value) startListen('voice')
}

function finishVoiceTurn() {
  listenCancelled = false
  stopListen()
  if (voiceChatMode.value) void submitVoiceTurn()
}

async function speakVoiceReply() {
  const msg = lastAssistantMessage()
  const text = assistantText(msg)
  if (!msg || !text.trim()) {
    voiceAwaitingReply.value = false
    if (voiceChatMode.value) startListen('voice')
    return
  }
  const id = String(msg.id || 'voice-reply')
  if (!speechSupported()) {
    voiceAwaitingReply.value = false
    if (voiceChatMode.value) startListen('voice')
    return
  }
  speakingId.value = id
  const ok = speakText(text, {
    lang: locale.value,
    onEnd: () => {
      clearSpeaking()
      voiceAwaitingReply.value = false
      if (voiceChatMode.value) startListen('voice')
    },
    onError: () => {
      clearSpeaking()
      voiceAwaitingReply.value = false
      if (voiceChatMode.value) startListen('voice')
    },
  })
  if (!ok) {
    clearSpeaking()
    voiceAwaitingReply.value = false
    if (voiceChatMode.value) startListen('voice')
  }
}

function toggleSpeak(id: string, text: string) {
  if (!speechSupported()) {
    toast.add({ title: t('chat.ttsUnsupported'), color: 'warning' })
    return
  }
  if (speakingId.value === id && isSpeaking()) {
    stopSpeech()
    clearSpeaking()
    return
  }
  if (listening.value) stopListenKeep()
  const ok = speakText(text, {
    lang: locale.value,
    onEnd: clearSpeaking,
    onError: clearSpeaking,
  })
  if (!ok) {
    toast.add({ title: t('chat.ttsEmpty'), color: 'warning' })
    return
  }
  speakingId.value = id
}

function onListenEscape(ev: KeyboardEvent) {
  if (ev.key !== 'Escape') return
  if (voiceChatMode.value) {
    ev.preventDefault()
    ev.stopPropagation()
    cancelVoiceChat()
    return
  }
  if (!listening.value) return
  ev.preventDefault()
  ev.stopPropagation()
  cancelListen()
}

watch(
  () => [props.disabled, props.status, props.submitStatus] as const,
  () => {
    if (props.disabled && voiceChatMode.value) {
      cancelVoiceChat()
      return
    }
    if (!listening.value) return
    if (props.disabled || chatBusy.value) stopListenKeep()
  },
)

watch(
  () => [chatBusy.value, props.messages, voiceAwaitingReply.value, voiceChatMode.value] as const,
  () => {
    if (!voiceChatMode.value || !voiceAwaitingReply.value) return
    if (chatBusy.value) {
      voiceSawStream.value = true
      return
    }
    if (!voiceSawStream.value) return
    if (speakingId.value) return
    const reply = lastAssistantMessage()
    if (!reply || String(reply.id || '') === voicePrevAssistantId.value || !assistantText(reply)) {
      resumeVoiceListen()
      return
    }
    void speakVoiceReply()
  },
)

onMounted(() => {
  window.addEventListener('keydown', onListenEscape, true)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onListenEscape, true)
  stopListen()
  stopSpeech()
})

function onInput(value: string) {
  emit('update:modelValue', value)
}

function onSubmit() {
  if (voiceChatMode.value) {
    if (listening.value) finishVoiceTurn()
    return
  }
  if (listening.value) stopListenKeep()
  emit('submit')
}
</script>

<style scoped>
.cf-chat-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
  height: 100%;
}

.cf-chat-panel__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
}

.cf-chat-panel__messages {
  flex: 1;
  min-height: 0;
}

/* Nuxt 默认 min-h-12 会把短句气泡撑高；宽高跟着文字走 */
.cf-chat-panel__messages :deep([data-role="user"] [data-slot="content"]) {
  min-height: 0 !important;
  width: fit-content;
  max-width: 100%;
  padding: 0.5rem 0.75rem !important;
  overflow: visible;
}

/* 操作条在气泡外下方，空隙加在整条消息上，避免把短句气泡重新撑高 */
.cf-chat-panel__messages :deep(article[data-role]) {
  padding-bottom: 26px;
}

.cf-chat-panel__md :deep(p) {
  margin: 0 0 0.5em;
}

.cf-chat-panel__md :deep(p:last-child) {
  margin-bottom: 0;
}

.cf-chat-panel__plain {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.55;
  font-size: 0.9rem;
}

.cf-chat-panel__msg {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  position: relative;
}

.cf-chat-panel__msg-toolbar {
  display: flex;
  align-items: center;
  gap: 2px;
  position: absolute;
  top: calc(100% + 4px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s ease;
  z-index: 1;
}

.cf-chat-panel__msg.is-assistant .cf-chat-panel__msg-toolbar {
  left: 0;
  justify-content: flex-start;
}

.cf-chat-panel__msg.is-user .cf-chat-panel__msg-toolbar {
  right: 0;
  justify-content: flex-end;
}

.cf-chat-panel__messages :deep(article:hover .cf-chat-panel__msg-toolbar),
.cf-chat-panel__msg:hover .cf-chat-panel__msg-toolbar,
.cf-chat-panel__msg:focus-within .cf-chat-panel__msg-toolbar,
.cf-chat-panel__msg.is-speaking .cf-chat-panel__msg-toolbar {
  opacity: 1;
  pointer-events: auto;
}

.cf-chat-panel__stt-live {
  font-size: 0.75rem;
  color: var(--cf-accent, #0f9f8a);
  white-space: nowrap;
}

.cf-chat-panel__composer-wrap {
  flex-shrink: 0;
  border-top: 1px solid var(--cf-line);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cf-chat-panel__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.cf-chat-panel__footer-left {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.cf-chat-panel__footer-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.cf-chat-panel__footer-right :deep(.cf-chat-panel__stt-round),
.cf-chat-panel__footer-right :deep(.cf-chat-panel__stt-cancel),
.cf-chat-panel__footer-right :deep(.cf-chat-panel__voice-chat) {
  width: 32px !important;
  height: 32px !important;
  min-width: 32px !important;
  padding: 0 !important;
  border-radius: 999px !important;
}

.cf-chat-panel__footer-right :deep(.cf-chat-panel__stt-stop) {
  background: color-mix(in oklab, var(--cf-ink) 14%, var(--cf-bg-elevated)) !important;
  color: var(--cf-ink) !important;
}

.cf-chat-panel__footer-right :deep(.cf-chat-panel__stt-stop svg),
.cf-chat-panel__footer-right :deep(.cf-chat-panel__stt-stop [data-slot="leadingIcon"]) {
  color: var(--cf-ink) !important;
  opacity: 1 !important;
}

.cf-chat-panel__footer-right :deep(.cf-chat-panel__stt-cancel) {
  background: var(--cf-accent) !important;
  color: var(--cf-on-accent, #fff) !important;
}

.cf-chat-panel__hint {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
