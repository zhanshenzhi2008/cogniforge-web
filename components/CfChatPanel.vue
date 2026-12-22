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
          <div class="cf-chat-panel__msg">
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
              v-if="ttsEnabled && message?.role === 'assistant' && partsToText(message?.parts)"
              class="cf-chat-panel__msg-actions"
            >
              <CfButton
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
              <span v-if="listening" class="cf-chat-panel__stt-live">{{ t('chat.sttListening') }}</span>
              <slot name="composer-actions" />
              <span v-if="hint" class="cf-chat-panel__hint">{{ hint }}</span>
            </div>
            <div class="cf-chat-panel__footer-right">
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
                  @click="startListen"
                />
              </template>
              <CfButton
                v-if="submitLabel && (submitStatus || status) !== 'streaming'"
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
const sttEnabled = computed(() => props.stt && speechRecognitionSupported())
const speakingId = ref<string | null>(null)
const listening = ref(false)
const baseBeforeListen = ref('')
let sttStop: (() => void) | null = null

function clearSpeaking() {
  speakingId.value = null
}

function stopListen() {
  sttStop?.()
  sttStop = null
  listening.value = false
}

function stopListenKeep() {
  stopListen()
}

function cancelListen() {
  stopListen()
  emit('update:modelValue', baseBeforeListen.value)
}

function joinComposer(base: string, chunk: string) {
  const c = chunk.trim()
  if (!c) return base
  const sep = base && !/\s$/.test(base) ? ' ' : ''
  return `${base}${sep}${c}`
}

function startListen() {
  if (!speechRecognitionSupported()) {
    toast.add({ title: t('chat.sttUnsupported'), color: 'warning' })
    return
  }
  if (listening.value) return
  // avoid speaking over mic
  stopSpeech()
  clearSpeaking()
  baseBeforeListen.value = props.modelValue || ''
  const handle = startSpeechDictation({
    lang: locale.value,
    onFinal: (text) => {
      baseBeforeListen.value = joinComposer(baseBeforeListen.value, text)
      emit('update:modelValue', baseBeforeListen.value)
    },
    onInterim: (text) => {
      emit('update:modelValue', joinComposer(baseBeforeListen.value, text))
    },
    onEnd: () => {
      listening.value = false
      sttStop = null
    },
    onError: (code) => {
      stopListen()
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        toast.add({ title: t('chat.sttDenied'), color: 'error' })
      } else if (code !== 'aborted' && code !== 'no-speech') {
        toast.add({ title: t('chat.sttFail'), color: 'warning' })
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
  if (ev.key !== 'Escape' || !listening.value) return
  ev.preventDefault()
  ev.stopPropagation()
  cancelListen()
}

watch(
  () => [props.disabled, props.status, props.submitStatus] as const,
  () => {
    if (!listening.value) return
    if (props.disabled || (props.submitStatus || props.status) === 'streaming') stopListenKeep()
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
}

.cf-chat-panel__msg-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  opacity: 0.72;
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
.cf-chat-panel__footer-right :deep(.cf-chat-panel__stt-cancel) {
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
