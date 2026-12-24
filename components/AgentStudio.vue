<template>
  <div class="studio">
    <header class="studio-top">
      <div class="studio-top__left">
        <CfButton
          tone="icon"
          icon="i-lucide-arrow-left"
          :tip="t('common.back')"
          @click="goBack"
        />
        <input
          v-model="form.name"
          class="studio-name-input"
          :placeholder="t('agents.namePh')"
          :title="form.description || t('agents.createDesc')"
          @input="markDirty"
        >
      </div>
      <div class="studio-top__right">
        <CfButton
          v-if="agentId"
          tone="icon"
          icon="i-lucide-history"
          :tip="versionsTip"
          @click="openVersions"
        />
        <CfButton
          v-if="agentId"
          tone="icon"
          icon="i-lucide-share-2"
          :tip="t('agents.studioPublish')"
          @click="openPublish"
        />
        <CfButton
          v-if="agentId"
          tone="icon"
          icon="i-lucide-scroll-text"
          :tip="t('agents.studioChatLogs')"
          @click="openChatLogs"
        />
        <CfButton
          :tone="dirty ? 'icon-accent' : 'icon'"
          icon="i-lucide-save"
          :tip="dirty ? t('common.save') : t('agents.studioSaved')"
          :loading="saving"
          :disabled="!dirty && !saving"
          @click="handleSave"
        />
      </div>
    </header>

    <USlideover v-model:open="chatLogsOpen" :title="t('agents.studioChatLogs')" :ui="{ content: 'max-w-sm w-full' }">
      <template #body>
        <div class="chat-logs">
          <p class="chat-logs__hint">{{ t('agents.studioChatLogsHint') }}</p>
          <CfLoadingState v-if="chatLogsLoading" />
          <CfEmptyState
            v-else-if="!chatLogs.length"
            icon="i-lucide-scroll-text"
            :message="t('agents.studioChatLogsEmpty')"
          >
            <template #action>
              <CfButton tone="primary" icon="i-lucide-messages-square" @click="goPlaygroundNew">
                {{ t('agents.studioOpenPlayground') }}
              </CfButton>
            </template>
          </CfEmptyState>
          <ul v-else class="chat-logs__list">
            <li v-for="item in chatLogs" :key="item.id">
              <button type="button" class="chat-logs__item" @click="openConversation(item.id)">
                <span class="chat-logs__title">{{ item.title || t('play.newChat') }}</span>
                <span class="chat-logs__time">{{ formatChatLogTime(item.updated_at) }}</span>
              </button>
            </li>
          </ul>
        </div>
      </template>
    </USlideover>

    <USlideover v-model:open="publishOpen" :title="t('agents.studioPublishTitle')" :ui="{ content: 'max-w-md w-full' }">
      <template #body>
        <div class="publish-panel">
          <p class="chat-logs__hint">{{ t('agents.studioPublishHint') }}</p>

          <section class="publish-block">
            <h3 class="publish-block__title">
              <UIcon name="i-lucide-globe" class="size-3.5" />
              {{ t('agents.studioPublishWeb') }}
            </h3>
            <p class="publish-block__desc">{{ t('agents.studioPublishWebDesc') }}</p>
            <pre class="publish-code">{{ publishWebLink }}</pre>
            <div class="publish-actions">
              <CfButton tone="secondary" icon="i-lucide-copy" @click="copyText(publishWebLink, 'web')">
                {{ t('common.copy') }}
              </CfButton>
              <CfButton tone="secondary" icon="i-lucide-external-link" @click="openPublishWeb">
                {{ t('agents.studioPublishOpen') }}
              </CfButton>
            </div>
          </section>

          <section class="publish-block">
            <h3 class="publish-block__title">
              <UIcon name="i-lucide-code-xml" class="size-3.5" />
              {{ t('agents.studioPublishApi') }}
            </h3>
            <p class="publish-block__desc">{{ t('agents.studioPublishApiDesc') }}</p>
            <pre class="publish-code">{{ publishApiCurl }}</pre>
            <div class="publish-actions">
              <CfButton tone="secondary" icon="i-lucide-copy" @click="copyText(publishApiCurl, 'api')">
                {{ t('common.copy') }}
              </CfButton>
            </div>
          </section>

          <section class="publish-block">
            <h3 class="publish-block__title">
              <UIcon name="i-lucide-app-window" class="size-3.5" />
              {{ t('agents.studioPublishEmbed') }}
            </h3>
            <p class="publish-block__desc">{{ t('agents.studioPublishEmbedDesc') }}</p>
            <pre class="publish-code">{{ publishEmbedHtml }}</pre>
            <div class="publish-actions">
              <CfButton tone="secondary" icon="i-lucide-copy" @click="copyText(publishEmbedHtml, 'embed')">
                {{ t('common.copy') }}
              </CfButton>
            </div>
          </section>

          <section class="publish-block publish-block--soon">
            <h3 class="publish-block__title">
              <UIcon name="i-lucide-messages-square" class="size-3.5" />
              {{ t('agents.studioPublishIm') }}
              <UBadge size="sm" variant="subtle" color="neutral">{{ t('common.comingSoon') }}</UBadge>
            </h3>
            <p class="publish-block__desc">{{ t('agents.studioPublishImDesc') }}</p>
          </section>

          <section class="publish-block">
            <h3 class="publish-block__title">
              <UIcon name="i-lucide-terminal" class="size-3.5" />
              {{ t('agents.codeSandbox') }}
            </h3>
            <p class="publish-block__desc">{{ t('agents.codeSandboxPublishDesc') }}</p>
          </section>
        </div>
      </template>
    </USlideover>

    <USlideover v-model:open="versionsOpen" :title="t('agents.studioVersionsTitle')" :ui="{ content: 'max-w-sm w-full' }">
      <template #body>
        <div class="chat-logs">
          <p class="chat-logs__hint">{{ t('agents.studioVersionsHint') }}</p>
          <CfLoadingState v-if="versionsLoading" />
          <CfEmptyState
            v-else-if="!versionList.length"
            icon="i-lucide-history"
            :message="t('agents.studioVersionsEmpty')"
          />
          <ul v-else class="chat-logs__list">
            <li v-for="v in versionList" :key="v.id" class="version-row">
              <div class="version-row__meta">
                <strong>v{{ v.version }}</strong>
                <span class="chat-logs__time">{{ formatChatLogTime(v.created_at) }}</span>
                <span v-if="v.note" class="version-row__note">{{ v.note }}</span>
              </div>
              <CfButton
                tone="secondary"
                icon="i-lucide-undo-2"
                :loading="rollingBackVersion === v.version"
                @click="askRollback(v.version)"
              >
                {{ t('agents.studioRollback') }}
              </CfButton>
            </li>
          </ul>
        </div>
      </template>
    </USlideover>

    <div class="studio-body">
      <!-- Left: configuration -->
      <aside class="studio-config">
        <section class="cfg-block">
          <label class="cfg-label">{{ t('common.description') }}</label>
          <UTextarea
            v-model="form.description"
            class="w-full"
            :rows="1"
            :placeholder="t('common.optionalDesc')"
            @update:model-value="markDirty"
          />
        </section>

        <section class="cfg-block">
          <label class="cfg-label">{{ t('common.model') }}</label>
          <USelectMenu
            v-model="form.model"
            class="w-full"
            :items="modelOptions"
            value-key="value"
            :placeholder="t('agents.pickModel')"
            :search-input="{ placeholder: t('common.search') }"
            @update:model-value="markDirty"
          />
          <p v-if="errors.model" class="field__error">{{ errors.model }}</p>
        </section>

        <section class="cfg-block">
          <label class="cfg-label">{{ t('agents.boundPrompt') }}</label>
          <USelectMenu
            v-model="boundPromptSelect"
            class="w-full"
            :items="promptOptions"
            value-key="value"
            :placeholder="t('agents.boundPromptPh')"
            :search-input="{ placeholder: t('common.search') }"
          />
          <p class="cfg-hint">{{ t('agents.boundPromptHint') }}</p>
        </section>

        <section class="cfg-block">
          <label class="cfg-label">{{ t('agents.systemPrompt') }}</label>
          <div class="cfg-prompt-wrap">
            <UTextarea
              ref="promptTextareaRef"
              v-model="form.system_prompt"
              class="w-full cfg-prompt"
              :rows="6"
              :placeholder="form.prompt_id ? t('agents.studioPromptPh') : t('agents.studioPromptMentionPh')"
              :disabled="!!form.prompt_id"
              @update:model-value="onPromptInput"
              @keydown="onPromptKeydown"
            />
            <PromptMentionMenu
              ref="mentionMenuRef"
              :open="mentionOpen"
              :items="mentionItems"
              :hint="mentionHint"
              :aria-label="t('agents.studioPromptMentionAria')"
              @pick="pickMention"
              @close="closeMention"
            />
          </div>
          <p v-if="!form.prompt_id" class="cfg-hint">{{ t('agents.studioPromptMentionHint') }}</p>
        </section>

        <section class="cfg-block">
          <label class="cfg-label">{{ t('agents.openingMessage') }}</label>
          <UTextarea
            v-model="form.opening_message"
            class="w-full"
            :rows="1"
            :placeholder="t('agents.openingMessagePh')"
            @update:model-value="markDirty"
          />
          <p class="cfg-hint">{{ t('agents.openingMessageHint') }}</p>
        </section>

        <section class="cfg-block">
          <label class="cfg-label">{{ t('agents.suggestedPrompts') }}</label>
          <div class="suggested-list">
            <div
              v-for="(_item, idx) in form.suggested_prompts"
              :key="idx"
              class="suggested-row"
            >
              <UInput
                v-model="form.suggested_prompts[idx]"
                class="w-full"
                :placeholder="t('agents.suggestedPromptPh', { n: idx + 1 })"
                @update:model-value="markDirty"
              />
              <CfButton
                tone="secondary"
                icon="i-lucide-x"
                :aria-label="t('common.delete')"
                @click="removeSuggested(idx)"
              />
            </div>
            <div class="suggested-actions">
              <CfButton
                v-if="form.suggested_prompts.length < 6"
                tone="secondary"
                icon="i-lucide-plus"
                @click="addSuggested"
              >
                {{ t('agents.addSuggestedPrompt') }}
              </CfButton>
              <CfButton
                tone="secondary"
                icon="i-lucide-sparkles"
                :disabled="form.suggested_prompts.filter(s => s.trim()).length >= 6"
                @click="fillGuessedSuggested"
              >
                {{ t('agents.fillGuessedPrompts') }}
              </CfButton>
            </div>
          </div>
          <p class="cfg-hint">{{ t('agents.suggestedPromptsHint') }}</p>
        </section>

        <section class="cfg-row">
          <div class="cfg-row__main">
            <UIcon :name="CF_ICONS.ai" class="size-4" />
            <span>{{ t('agents.sourceSkill') }}</span>
          </div>
          <USelect
            v-model="skillSelect"
            class="cfg-row__select"
            :items="skillOptions"
            :placeholder="t('agents.pickSkill')"
            @update:model-value="onSkillChange"
          />
        </section>

        <section class="cfg-row cfg-row--stack">
          <div class="cfg-row__main">
            <UIcon name="i-lucide-wrench" class="size-4" />
            <span>{{ t('agents.tools') }}</span>
          </div>
          <div class="tools">
            <UCheckbox
              v-for="tool in toolOptions"
              :key="tool.value"
              :model-value="form.tools.includes(tool.value)"
              :label="tool.label"
              :ui="toolCheckboxUi"
              @update:model-value="(checked: boolean) => toggleTool(tool.value, checked)"
            />
          </div>
        </section>

        <section class="cfg-row cfg-row--stack">
          <div class="cfg-row__main">
            <UIcon :name="CF_ICONS.knowledge" class="size-4" />
            <span>{{ t('agents.boundKnowledge') }}</span>
          </div>
          <div class="tools">
            <p v-if="!kbOptions.length" class="cfg-hint">{{ t('agents.boundKnowledgeEmpty') }}</p>
            <UCheckbox
              v-for="kb in kbOptions"
              :key="kb.value"
              :model-value="form.rag_kb_ids.includes(kb.value)"
              :label="kb.label"
              :ui="toolCheckboxUi"
              @update:model-value="(checked: boolean) => toggleKnowledge(kb.value, checked)"
            />
          </div>
          <p class="cfg-hint">{{ t('agents.boundKnowledgeHint') }}</p>
        </section>

        <section class="cfg-row">
          <div class="cfg-row__main">
            <UIcon name="i-lucide-library-big" class="size-4" />
            <span>{{ t('agents.ragMode') }}</span>
          </div>
          <USelect
            v-model="form.rag_mode"
            :items="ragModeOptions"
            class="cfg-row__select"
            @update:model-value="markDirty"
          />
          <p class="cfg-hint">{{ t('agents.ragModeHint') }}</p>
        </section>

        <section class="cfg-row">
          <div class="cfg-row__main">
            <UIcon name="i-lucide-paperclip" class="size-4" />
            <span>{{ t('agents.allowAttachments') }}</span>
          </div>
          <div class="status-row">
            <USwitch v-model="form.allow_attachments" @update:model-value="markDirty" />
            <span>{{ form.allow_attachments ? t('common.enabled') : t('common.disabled') }}</span>
          </div>
          <p class="cfg-hint">{{ t('agents.allowAttachmentsHint') }}</p>
        </section>

        <section class="cfg-row">
          <div class="cfg-row__main">
            <UIcon name="i-lucide-terminal" class="size-4" />
            <span>{{ t('agents.codeSandbox') }}</span>
          </div>
          <div class="status-row">
            <USwitch v-model="form.enable_code_sandbox" @update:model-value="markDirty" />
            <span>{{ form.enable_code_sandbox ? t('common.enabled') : t('common.disabled') }}</span>
          </div>
          <p class="cfg-hint">{{ t('agents.codeSandboxHint') }}</p>
        </section>

        <section class="cfg-row">
          <div class="cfg-row__main">
            <UIcon name="i-lucide-power" class="size-4" />
            <span>{{ t('common.status') }}</span>
          </div>
          <div class="status-row">
            <USwitch v-model="statusEnabled" @update:model-value="markDirty" />
            <span>{{ statusEnabled ? t('common.enabled') : t('common.disabled') }}</span>
          </div>
        </section>

        <p v-if="errors.name" class="field__error">{{ errors.name }}</p>
      </aside>

      <!-- Right: build / preview -->
      <section class="studio-stage">
        <div class="stage-tabs" role="tablist">
          <div class="stage-tabs-track">
          <div class="stage-tab-group">
            <button
              type="button"
              class="stage-tab"
              :class="{ 'stage-tab--on': stage === 'build' }"
              role="tab"
              :aria-selected="stage === 'build'"
              @click="stage = 'build'"
            >
              <UIcon name="i-lucide-hammer" class="size-3" />
              {{ t('agents.studioBuild') }}
            </button>
            <UTooltip :content="stageTipContent" :ui="stageTipUi">
              <button
                type="button"
                class="stage-tab__help-btn"
                :aria-label="t('agents.studioBuildTip')"
                @click.stop
              >
                <UIcon name="i-lucide-circle-help" class="size-3" />
              </button>
              <template #content>
                <div class="flex flex-col gap-1.5 text-left">
                  <strong class="text-sm text-[var(--cf-ink)]">{{ t('agents.studioBuild') }}</strong>
                  <p class="text-xs leading-relaxed text-[var(--cf-ink-soft)]">{{ t('agents.studioBuildTip') }}</p>
                  <NuxtLink
                    to="/help/agent-studio"
                    class="text-xs font-medium underline underline-offset-2 text-[var(--cf-accent-ink)] hover:text-[var(--cf-accent)]"
                    @click.stop
                  >
                    {{ t('agents.studioLearnMore') }}
                  </NuxtLink>
                </div>
              </template>
            </UTooltip>
          </div>
          <div class="stage-tab-group">
            <button
              type="button"
              class="stage-tab"
              :class="{ 'stage-tab--on': stage === 'preview' }"
              role="tab"
              :aria-selected="stage === 'preview'"
              @click="stage = 'preview'"
            >
              <UIcon name="i-lucide-message-circle" class="size-3" />
              {{ t('agents.studioPreview') }}
            </button>
            <UTooltip :content="stageTipContent" :ui="stageTipUi">
              <button
                type="button"
                class="stage-tab__help-btn"
                :aria-label="t('agents.studioPreviewTip')"
                @click.stop
              >
                <UIcon name="i-lucide-circle-help" class="size-3" />
              </button>
              <template #content>
                <div class="flex flex-col gap-1.5 text-left">
                  <strong class="text-sm text-[var(--cf-ink)]">{{ t('agents.studioPreview') }}</strong>
                  <p class="text-xs leading-relaxed text-[var(--cf-ink-soft)]">{{ t('agents.studioPreviewTip') }}</p>
                  <NuxtLink
                    to="/help/agent-studio"
                    class="text-xs font-medium underline underline-offset-2 text-[var(--cf-accent-ink)] hover:text-[var(--cf-accent)]"
                    @click.stop
                  >
                    {{ t('agents.studioLearnMore') }}
                  </NuxtLink>
                </div>
              </template>
            </UTooltip>
          </div>
          </div>
        </div>

        <CfChatPanel
          v-model="composer"
          class="stage-chat"
          :messages="activeMessages"
          :status="chatStatus"
          :placeholder="stagePlaceholder"
          :submit-label="stageSubmitLabel"
          :submit-disabled="composerSubmitDisabled"
          :thinking-text="stage === 'preview' ? (previewToolProgress || undefined) : undefined"
          :markdown="true"
          composer-wrap-class="stage-composer-wrap"
          prompt-class="stage-prompt"
          @submit="sendComposer"
          @stop="stopActiveStream"
        >
          <template v-if="stage === 'preview' && form.allow_attachments" #before-composer>
            <div v-if="pendingAttachments.length" class="stage-pending">
              <div
                v-for="att in pendingAttachments"
                :key="att.localId"
                class="stage-pending__chip"
              >
                <UIcon name="i-lucide-file-text" class="size-3.5 shrink-0" />
                <span class="stage-pending__name">{{ att.name }}</span>
                <span class="stage-pending__st">{{ att.status }}</span>
                <button
                  type="button"
                  class="stage-pending__rm"
                  :aria-label="t('common.delete')"
                  @click="removePendingAttachment(att.localId)"
                >
                  <UIcon name="i-lucide-x" class="size-3.5" />
                </button>
              </div>
            </div>
          </template>
          <template v-if="stage === 'preview' && form.allow_attachments" #composer-actions>
            <input
              ref="fileInput"
              type="file"
              class="sr-only"
              :accept="CHAT_DOC_ACCEPT"
              multiple
              @change="onFileInputChange"
            >
            <CfButton
              tone="secondary"
              icon="i-lucide-paperclip"
              :tip="t('play.attachFile')"
              :disabled="chatBusy || !agentId || pendingAttachments.length >= CHAT_DOC_MAX_COUNT"
              @click="fileInput?.click()"
            />
          </template>
          <template #empty>
            <div class="stage-hero">
              <div class="stage-hero__mark" aria-hidden="true">
                <img src="/favicon.svg" alt="" class="stage-hero__logo">
              </div>
              <h2 class="stage-hero__title">
                {{ stage === 'build' ? t('agents.studioBuildHeroTitle') : t('agents.studioPreviewHeroTitle') }}
              </h2>
              <p class="stage-hero__sub">
                {{
                  stage === 'build'
                    ? t('agents.studioBuildHeroSub')
                    : (form.opening_message.trim() || t('agents.studioPreviewHeroSub'))
                }}
              </p>
              <div
                v-if="stage === 'preview' && previewChips.length"
                class="stage-suggested"
              >
                <p v-if="previewChipsAreGuessed" class="stage-suggested__label">
                  {{ t('agents.guessYouWant') }}
                </p>
                <CfButton
                  v-for="chip in previewChips"
                  :key="chip"
                  tone="secondary"
                  icon="i-lucide-sparkles"
                  @click="sendSuggestion(chip)"
                >
                  {{ chip }}
                </CfButton>
              </div>
              <p
                v-if="stage === 'build' && !agentId"
                class="stage-hero__warn"
              >
                <UIcon name="i-lucide-triangle-alert" class="size-3.5 shrink-0" />
                <span>{{ t('agents.studioBuildWarnUnsaved') }}</span>
              </p>
              <p
                v-else-if="stage === 'preview' && !agentId"
                class="stage-hero__warn"
              >
                <UIcon name="i-lucide-triangle-alert" class="size-3.5 shrink-0" />
                <span>{{ t('agents.studioPreviewNeedSave') }}</span>
              </p>
            </div>
          </template>
          <template #content="{ message, text }">
            <div class="stage-msg-body">
              <div
                v-if="text"
                class="stage-msg-md"
                v-html="renderChatMarkdown(displayBuildText(text))"
              />
              <CfButton
                v-if="canApplyBuild(message)"
                tone="secondary"
                icon="i-lucide-check"
                class="stage-msg__apply"
                @click="applyBuildFromContent(text)"
              >
                {{ t('agents.studioApplyConfig') }}
              </CfButton>
            </div>
          </template>
          <template #after-composer>
            <div class="stage-composer-foot">
              {{ stage === 'build' ? t('agents.studioBuildFoot') : t('agents.studioPreviewFoot') }}
            </div>
          </template>
        </CfChatPanel>
      </section>
    </div>

    <CfConfirmModal
      v-model:open="rollbackOpen"
      :title="t('agents.studioRollback')"
      :message="t('agents.studioRollbackConfirm', { v: pendingRollbackVersion ?? '' })"
      confirm-icon="i-lucide-undo-2"
      :loading="rollingBackVersion != null"
      @confirm="doRollback"
    />
  </div>
</template>

<script setup lang="ts">
import type { Agent, AgentVersionSnap, CreateAgentInput, UpdateAgentInput } from '@/composables/useAgents'
import type { ChatMessage } from '@/composables/useAgentChat'
import type { ConversationSummary } from '@/composables/useConversations'
import type { KnowledgeBase } from '@/composables/useKnowledgeBases'
import type { McpServer } from '@/composables/useMcpServers'
import type { Skill } from '@/composables/useSkills'
import PromptMentionMenu from '@/components/PromptMentionMenu.vue'
import type { PromptMentionItem } from '@/components/PromptMentionMenu.vue'
import { CF_ICONS } from '~/constants/icons'
import {
  detectUnsupportedBuildIntents,
  extractAgentBuildConfig,
  listUnresolvedBuildTools,
  resolveBuildToolIds,
  stripAgentBuildFence,
  type UnsupportedBuildKind,
} from '~/utils/agentBuildConfig'
import {
  assertDocBatch,
  CHAT_DOC_ACCEPT,
  CHAT_DOC_MAX_COUNT,
  ChatDocError,
  guessChatDocType,
  partitionChatDocs,
  toSendAttachments,
  type PendingAttachment,
} from '~/utils/chatAttachments'
import { renderChatMarkdown } from '~/utils/chatMarkdown'
import type { CfChatStatus } from '~/utils/chatUi'
import { resolveApiBase } from '~/utils/apiBase'
import { guessSuggestedPrompts } from '~/utils/guessSuggestedPrompts'
import {
  DEFAULT_PROMPT_VAR_SUGGESTIONS,
  detectMentionTrigger,
  extractVarNames,
  formatVarInsert,
  replaceRange,
  type MentionTrigger,
} from '~/utils/promptInsert'

const props = defineProps<{
  mode: 'create' | 'edit'
  agentId?: string
  initial?: Agent | null
}>()

const emit = defineEmits<{
  saved: [agent: Agent]
}>()

const toast = useToast()
const { t, d, locale } = useLocale()
const { create, update, listVersions, rollbackVersion } = useAgents()
const { streamChat: streamAgentChat, streaming: agentStreaming, stopStream: stopAgentStream, error: agentChatError } = useAgentChat()
const { streamChat: streamModelChat, streaming: buildStreaming, stopStream: stopBuildStream, error: buildChatError } = useChatStream()
const { list: listMcpServers } = useMcpServers()
const { list: listSkills } = useSkills()
const { list: listModels } = useModels()
const { list: listPrompts } = usePrompts()
const { listKBs, createKB, uploadDoc } = useKnowledgeBases()
const { list: listConversations, get: getConversation, create: createConversation } = useConversations()

const promptTextareaRef = ref<{ $el?: HTMLElement } | null>(null)
const mentionMenuRef = ref<{ onKey: (e: KeyboardEvent) => boolean } | null>(null)
const mentionOpen = ref(false)
const mentionTrigger = ref<MentionTrigger | null>(null)
const mentionItems = ref<PromptMentionItem[]>([])

const saving = ref(false)
const dirty = ref(false)
const stage = ref<'build' | 'preview'>('build')
const composer = ref('')
const pendingAttachments = ref<PendingAttachment[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
const studioUploadKBId = ref('')
const chatLogsOpen = ref(false)
const chatLogsLoading = ref(false)
const chatLogs = ref<ConversationSummary[]>([])
const versionsOpen = ref(false)
const versionsLoading = ref(false)
const versionList = ref<AgentVersionSnap[]>([])
const rollingBackVersion = ref<number | null>(null)
const currentVersion = ref<number | null>(null)
const versionsTip = computed(() => {
  const base = t('agents.studioVersions')
  return currentVersion.value != null ? `${base} v${currentVersion.value}` : base
})
const publishOpen = ref(false)
const copiedKey = ref<'web' | 'api' | 'embed' | ''>('')
let copiedTimer: ReturnType<typeof setTimeout> | null = null

const runtimeConfig = useRuntimeConfig()
const siteOrigin = computed(() => {
  if (import.meta.client) return window.location.origin
  return ''
})
const publishWebLink = computed(() => {
  if (!agentId.value) return ''
  return `${siteOrigin.value}/playground?agent=${encodeURIComponent(agentId.value)}`
})
const publishApiBase = computed(() => {
  const base = resolveApiBase(String(runtimeConfig.public?.apiBase ?? ''))
  if (base) return base
  return siteOrigin.value || 'https://cogniforge.example.com'
})
const publishApiCurl = computed(() => {
  if (!agentId.value) return ''
  const url = `${publishApiBase.value}/api/v1/agents/${agentId.value}/chat`
  return [
    `curl -N -X POST '${url}' \\`,
    `  -H 'Authorization: Bearer <API_KEY_OR_JWT>' \\`,
    `  -H 'Content-Type: application/json' \\`,
    `  -d '{"messages":[{"role":"user","content":"你好"}],"stream":true}'`,
  ].join('\n')
})
const publishEmbedHtml = computed(() => {
  if (!publishWebLink.value) return ''
  return `<iframe\n  src="${publishWebLink.value}"\n  title="CogniForge Agent"\n  style="width:100%;height:640px;border:0;border-radius:12px"\n  allow="clipboard-write"\n></iframe>`
})
const stageTipContent = {
  side: 'bottom' as const,
  align: 'start' as const,
  sideOffset: 10,
  collisionPadding: 12,
}
/** 覆盖 Nuxt UI 默认 h-6 / bg-default：多行说明需要实心底，避免主题 elevated 半透明透底 */
const stageTipUi = {
  content:
    '!h-auto max-w-sm whitespace-normal text-left z-50 !px-3 !py-2.5 rounded-md shadow-lg '
    + '!bg-[var(--cf-surface-solid,#fff)] !text-[var(--cf-ink)] ring ring-[var(--cf-line)]',
  text: 'whitespace-normal overflow-visible text-clip break-words',
}
/** 未勾选时 Nuxt UI 默认 ring-accented 几乎看不见；底色跟工作室面板内凹字段对齐 */
const toolCheckboxUi = {
  base: 'rounded-sm ring-1 ring-inset ring-[color-mix(in_oklab,var(--cf-ink)_45%,transparent)] bg-[var(--studio-field,var(--cf-surface-solid))]',
}
const mcpServers = ref<McpServer[]>([])
const knowledgeBases = ref<KnowledgeBase[]>([])
const skills = ref<Skill[]>([])
const modelOptions = ref<{ label: string; value: string }[]>([])
/** SelectMenu 不能用空字符串作 value；未绑定用哨兵，读写时再映射回 '' */
const NONE_PROMPT = '__none__'
const promptOptions = ref<{ label: string; value: string }[]>([
  { label: '—', value: NONE_PROMPT },
])
const buildMessages = ref<ChatMessage[]>([])
const previewMessages = ref<ChatMessage[]>([])
const previewToolProgress = ref('')
/** 预览会话沙箱目录键（同页多次执行共享） */
const previewSandboxSessionId = ref(`studio-${Date.now().toString(36)}`)
const previewConversationId = ref('')
/** Last build reply already applied into the left form (avoid double-apply). */
const buildAppliedKey = ref('')

const form = reactive({
  name: '',
  description: '',
  model: '',
  system_prompt: '',
  prompt_id: '',
  opening_message: '',
  suggested_prompts: [] as string[],
  rag_kb_ids: [] as string[],
  rag_mode: 'classic' as 'classic' | 'agentic',
  enable_code_sandbox: false,
  allow_attachments: false,
  tools: [] as string[],
  skill_id: '',
})
const boundPromptSelect = computed({
  get: () => form.prompt_id || NONE_PROMPT,
  set: (v: string | undefined | null) => {
    form.prompt_id = !v || v === NONE_PROMPT ? '' : String(v)
    markDirty()
  },
})
/** USelect 不能用空字符串作 value；未选 Skill 用哨兵 */
const NONE_SKILL = '__none__'
const skillSelect = computed({
  get: () => form.skill_id || NONE_SKILL,
  set: (v: string | undefined | null) => {
    form.skill_id = !v || v === NONE_SKILL ? '' : String(v)
  },
})
const statusEnabled = ref(true)
const errors = reactive({ name: '', model: '' })

const agentId = computed(() => props.agentId || '')
const chatBusy = computed(() => buildStreaming.value || agentStreaming.value)
const chatStatus = computed<CfChatStatus>(() => (chatBusy.value ? 'streaming' : 'ready'))
const activeMessages = computed(() =>
  stage.value === 'build' ? buildMessages.value : previewMessages.value,
)
const previewSuggested = computed(() =>
  form.suggested_prompts.map(s => s.trim()).filter(Boolean).slice(0, 6),
)
const previewChipsAreGuessed = computed(() => previewSuggested.value.length === 0)
const previewChips = computed(() => {
  if (previewSuggested.value.length) return previewSuggested.value
  return guessSuggestedPrompts({
    name: form.name,
    description: form.description,
    locale: locale.value,
    max: 3,
  })
})
const hasReadyAttachments = computed(() =>
  pendingAttachments.value.some(a => a.id && a.status !== 'failed' && a.status !== 'uploading'),
)
const attachmentsUploading = computed(() =>
  pendingAttachments.value.some(a => a.status === 'uploading'),
)
const composerSubmitDisabled = computed(() => {
  if (chatBusy.value) return true
  if (stage.value === 'preview' && !agentId.value) return true
  if (attachmentsUploading.value) return true
  const hasText = !!composer.value.trim()
  const canAttach = stage.value === 'preview' && form.allow_attachments && hasReadyAttachments.value
  return !hasText && !canAttach
})

function addSuggested() {
  if (form.suggested_prompts.length >= 6) return
  form.suggested_prompts.push('')
  markDirty()
}

function removeSuggested(idx: number) {
  form.suggested_prompts.splice(idx, 1)
  markDirty()
}

function fillGuessedSuggested() {
  const existing = form.suggested_prompts.map(s => s.trim()).filter(Boolean)
  const room = 6 - existing.length
  if (room <= 0) return
  const guessed = guessSuggestedPrompts({
    name: form.name,
    description: form.description,
    locale: locale.value,
    max: room,
  }).filter(g => !existing.includes(g))
  if (!guessed.length) {
    toast.add({ title: t('agents.fillGuessedEmpty'), color: 'warning' })
    return
  }
  form.suggested_prompts = [...existing, ...guessed].slice(0, 6)
  markDirty()
  toast.add({ title: t('agents.fillGuessedOk', { n: guessed.length }), color: 'success' })
}

function sendSuggestion(text: string) {
  if (!text.trim() || chatBusy.value) return
  composer.value = text
  void sendComposer()
}

const stagePlaceholder = computed(() =>
  stage.value === 'build'
    ? t('agents.studioBuildPh')
    : t('agents.studioPreviewPh'),
)

const stageSubmitLabel = computed(() =>
  stage.value === 'build'
    ? t('agents.studioBuildStart')
    : t('agents.studioPreviewStart'),
)

function lastBuildAssistant(): ChatMessage | null {
  for (let i = buildMessages.value.length - 1; i >= 0; i--) {
    const msg = buildMessages.value[i]
    if (msg?.role === 'assistant' && msg.content.trim()) return msg
  }
  return null
}

function canApplyBuild(message: { id?: string; role?: string }) {
  if (stage.value !== 'build' || message?.role !== 'assistant') return false
  const last = lastBuildAssistant()
  if (!last) return false
  const lastIdx = buildMessages.value.lastIndexOf(last)
  const lastId = `msg-${lastIdx}-assistant`
  if (message.id !== lastId || chatBusy.value) return false
  return buildAppliedKey.value !== last.content
}

function displayBuildText(text: string) {
  return stage.value === 'build' ? stripAgentBuildFence(text) : text
}

function stopActiveStream() {
  if (stage.value === 'build') stopBuildStream()
  else stopAgentStream()
}

const toolOptions = computed(() =>
  mcpServers.value.map((srv) => ({
    label: `${srv.name}${srv.type === 'built-in' ? '' : ' (HTTP)'}`,
    value: srv.id,
  })),
)

const ragModeOptions = computed(() => [
  { label: t('agents.ragModeClassic'), value: 'classic' },
  { label: t('agents.ragModeAgentic'), value: 'agentic' },
])
const kbOptions = computed(() =>
  knowledgeBases.value
    .filter(kb => kb.status === 'active')
    .map(kb => ({ label: kb.name, value: kb.id })),
)

const skillOptions = computed(() => [
  { label: t('agents.clearSkill'), value: NONE_SKILL },
  ...skills.value.map((s) => ({ label: `${s.icon || ''} ${s.name}`.trim(), value: s.id })),
])

const mentionHint = computed(() =>
  mentionTrigger.value?.kind === '@'
    ? t('agents.studioPromptAtHint')
    : t('agents.studioPromptSlashHint'),
)

function getPromptNativeTextarea(): HTMLTextAreaElement | null {
  const root = promptTextareaRef.value?.$el
  if (!root) return null
  if (root instanceof HTMLTextAreaElement) return root
  return root.querySelector?.('textarea') ?? null
}

function closeMention() {
  mentionOpen.value = false
  mentionTrigger.value = null
  mentionItems.value = []
}

function buildSlashItems(query: string): PromptMentionItem[] {
  const q = query.trim().toLowerCase()
  const fromText = extractVarNames(form.system_prompt)
  const names = [...new Set([...fromText, ...DEFAULT_PROMPT_VAR_SUGGESTIONS])]
  const filtered = names.filter(n => !q || n.toLowerCase().includes(q))
  const items: PromptMentionItem[] = filtered.slice(0, 12).map(name => ({
    id: `var:${name}`,
    label: `{{${name}}}`,
    group: t('agents.studioPromptVarGroup'),
    icon: 'i-lucide-braces',
    insert: `${formatVarInsert(name)} `,
    kind: 'var',
  }))
  if (q && /^[a-zA-Z_][\w]*$/.test(q) && !names.some(n => n.toLowerCase() === q)) {
    items.unshift({
      id: `var-new:${q}`,
      label: formatVarInsert(q),
      group: t('agents.studioPromptVarNew'),
      icon: 'i-lucide-plus',
      insert: `${formatVarInsert(q)} `,
      kind: 'var',
    })
  }
  return items
}

function buildAtItems(query: string): PromptMentionItem[] {
  const q = query.trim().toLowerCase()
  const match = (label: string) => !q || label.toLowerCase().includes(q)
  const items: PromptMentionItem[] = []
  for (const s of skills.value) {
    if (!match(s.name)) continue
    items.push({
      id: `skill:${s.id}`,
      label: s.name,
      group: t('agents.skill'),
      icon: 'i-lucide-sparkles',
      insert: `[@${t('agents.skill')}: ${s.name}] `,
      kind: 'skill',
      resourceId: s.id,
    })
  }
  for (const srv of mcpServers.value) {
    if (!match(srv.name)) continue
    items.push({
      id: `tool:${srv.id}`,
      label: srv.name,
      group: t('agents.tools'),
      icon: 'i-lucide-wrench',
      insert: `[@${t('agents.tools')}: ${srv.name}] `,
      kind: 'tool',
      resourceId: srv.id,
    })
  }
  for (const kb of knowledgeBases.value.filter(k => k.status === 'active')) {
    if (!match(kb.name)) continue
    items.push({
      id: `kb:${kb.id}`,
      label: kb.name,
      group: t('agents.boundKnowledge'),
      icon: CF_ICONS.knowledge,
      insert: `[@${t('agents.boundKnowledge')}: ${kb.name}] `,
      kind: 'kb',
      resourceId: kb.id,
    })
  }
  return items.slice(0, 16)
}

function refreshMentionFromCaret() {
  if (form.prompt_id) {
    closeMention()
    return
  }
  const el = getPromptNativeTextarea()
  if (!el) {
    closeMention()
    return
  }
  const trigger = detectMentionTrigger(el.value, el.selectionStart)
  mentionTrigger.value = trigger
  if (!trigger) {
    closeMention()
    return
  }
  mentionItems.value = trigger.kind === '/'
    ? buildSlashItems(trigger.query)
    : buildAtItems(trigger.query)
  mentionOpen.value = mentionItems.value.length > 0
}

function onPromptInput() {
  markDirty()
  nextTick(() => refreshMentionFromCaret())
}

function onPromptKeydown(e: KeyboardEvent) {
  if (mentionOpen.value && mentionMenuRef.value?.onKey(e)) return
  if (e.key === 'Escape' && mentionOpen.value) {
    closeMention()
    return
  }
  nextTick(() => refreshMentionFromCaret())
}

function applyPromptText(value: string, caret: number) {
  form.system_prompt = value
  markDirty()
  nextTick(() => {
    const el = getPromptNativeTextarea()
    if (!el) return
    el.focus()
    el.setSelectionRange(caret, caret)
  })
}

function pickMention(item: PromptMentionItem) {
  const trigger = mentionTrigger.value
  const el = getPromptNativeTextarea()
  if (!trigger || !el) {
    closeMention()
    return
  }
  if (item.kind === 'skill' && item.resourceId) {
    form.skill_id = item.resourceId
  } else if (item.kind === 'tool' && item.resourceId) {
    toggleTool(item.resourceId, true)
  } else if (item.kind === 'kb' && item.resourceId) {
    toggleKnowledge(item.resourceId, true)
  }
  const { value, caret } = replaceRange(el.value, trigger.start, trigger.end, item.insert)
  closeMention()
  applyPromptText(value, caret)
}

function goBack() {
  navigateTo('/agents')
}

function formatChatLogTime(iso: string) {
  return d(iso)
}

function openPublish() {
  if (!agentId.value) return
  publishOpen.value = true
  copiedKey.value = ''
}

function openPublishWeb() {
  if (!publishWebLink.value) return
  if (import.meta.client) {
    window.open(publishWebLink.value, '_blank', 'noopener,noreferrer')
  }
}

async function copyText(text: string, key: 'web' | 'api' | 'embed') {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    copiedKey.value = key
    if (copiedTimer) clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => {
      copiedKey.value = ''
    }, 1600)
    toast.add({ title: t('common.copied'), color: 'success' })
  } catch {
    toast.add({ title: t('common.copyFail'), color: 'error' })
  }
}

async function openVersions() {
  if (!agentId.value) return
  versionsOpen.value = true
  versionsLoading.value = true
  try {
    const res = await listVersions(agentId.value)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      versionList.value = []
      return
    }
    versionList.value = res.data || []
  } finally {
    versionsLoading.value = false
  }
}

const rollbackOpen = ref(false)
const pendingRollbackVersion = ref<number | null>(null)

function askRollback(version: number) {
  if (!agentId.value || rollingBackVersion.value != null) return
  pendingRollbackVersion.value = version
  rollbackOpen.value = true
}

async function doRollback() {
  const version = pendingRollbackVersion.value
  if (!agentId.value || version == null || rollingBackVersion.value != null) return
  rollingBackVersion.value = version
  try {
    const res = await rollbackVersion(agentId.value, version)
    if (res.error || !res.data) {
      toast.add({ title: res.error || t('agents.studioRollbackFail'), color: 'error' })
      return
    }
    fillFromAgent(res.data)
    emit('saved', res.data)
    toast.add({ title: t('agents.studioRollbackOk', { v: version }), color: 'success' })
    rollbackOpen.value = false
    pendingRollbackVersion.value = null
    versionsOpen.value = false
  } finally {
    rollingBackVersion.value = null
  }
}

async function openChatLogs() {
  if (!agentId.value) return
  chatLogsOpen.value = true
  chatLogsLoading.value = true
  try {
    const res = await listConversations({ agent_id: agentId.value })
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      chatLogs.value = []
      return
    }
    chatLogs.value = res.data || []
  } finally {
    chatLogsLoading.value = false
  }
}

function openConversation(id: string) {
  if (!agentId.value || !id) return
  chatLogsOpen.value = false
  void navigateTo(`/playground?agent=${encodeURIComponent(agentId.value)}&c=${encodeURIComponent(id)}`)
}

function goPlaygroundNew() {
  if (!agentId.value) return
  chatLogsOpen.value = false
  void navigateTo(`/playground?agent=${encodeURIComponent(agentId.value)}`)
}

function markDirty() {
  dirty.value = true
}

function firstConfiguredModel() {
  return modelOptions.value[0]?.value || ''
}

function fillFromAgent(agent: Agent) {
  form.name = agent.name
  form.description = agent.description || ''
  form.model = agent.model
  form.system_prompt = agent.system_prompt || ''
  form.prompt_id = agent.prompt_id || ''
  form.opening_message = agent.opening_message || ''
  form.suggested_prompts = [...(agent.suggested_prompts || [])]
  form.rag_kb_ids = [...(agent.rag_kb_ids || [])]
  form.rag_mode = agent.metadata?.rag_mode === 'agentic' ? 'agentic' : 'classic'
  form.enable_code_sandbox = !!agent.metadata?.enable_code_sandbox
  form.allow_attachments = !!agent.allow_attachments
  form.tools = [...(agent.tools || [])]
  form.skill_id = agent.skill_id || ''
  statusEnabled.value = agent.status === 'active'
  currentVersion.value = agent.version ?? null
  dirty.value = false
  errors.name = ''
  errors.model = ''
}

function skillSystemPrompt(skill: Skill) {
  const parts: string[] = []
  if (skill.description) parts.push(skill.description)
  if (skill.instructions) parts.push(skill.instructions)
  return parts.join('\n\n')
}

function onSkillChange(id: string | undefined) {
  markDirty()
  const skillId = !id || id === NONE_SKILL ? '' : id
  form.skill_id = skillId
  if (!skillId) return
  const skill = skills.value.find((s) => s.id === skillId)
  if (!skill) return
  if (!form.name.trim()) form.name = `${skill.name}`
  if (!form.description.trim()) form.description = skill.description || ''
  if (!form.prompt_id) form.system_prompt = skillSystemPrompt(skill)
  form.model = skill.model || form.model || firstConfiguredModel()
  form.tools = [...(skill.mcp_servers || [])]
  toast.add({ title: t('agents.skillApplied', { name: skill.name }), color: 'success' })
}

function toggleTool(value: string, checked: boolean | string) {
  markDirty()
  const on = Boolean(checked)
  if (on) {
    if (!form.tools.includes(value)) form.tools.push(value)
  } else {
    form.tools = form.tools.filter((t) => t !== value)
  }
}

function toggleKnowledge(value: string, checked: boolean | string) {
  markDirty()
  const on = Boolean(checked)
  if (on) {
    if (form.rag_kb_ids.length >= 8) {
      toast.add({ title: t('agents.boundKnowledgeMax'), color: 'warning' })
      return
    }
    if (!form.rag_kb_ids.includes(value)) form.rag_kb_ids.push(value)
  } else {
    form.rag_kb_ids = form.rag_kb_ids.filter((id) => id !== value)
  }
}

function validate() {
  errors.name = form.name.trim() ? '' : t('common.nameRequired')
  if (form.name.trim().length > 100) errors.name = t('common.nameTooLong')
  errors.model = form.model ? '' : t('agents.needModel')
  return !errors.name && !errors.model
}

function toolCatalog() {
  return mcpServers.value.map(s => ({ id: s.id, name: s.name }))
}

function unsupportedBuildReply(kinds: UnsupportedBuildKind[]): string {
  const lines = kinds.map((k) => {
    if (k === 'vm') return t('agents.studioUnsupportedVm')
    if (k === 'voice') return t('agents.studioUnsupportedVoice')
    if (k === 'publish') return t('agents.studioUnsupportedPublish')
    return t('agents.studioUnsupportedToolInstall')
  })
  return [t('agents.studioUnsupportedLead'), ...lines.map(l => `- ${l}`), t('agents.studioUnsupportedTail')].join('\n')
}

function warnUnresolvedTools(unresolved: string[]) {
  if (!unresolved.length) return
  toast.add({
    title: t('agents.studioToolsMissing', { names: unresolved.join('、') }),
    color: 'warning',
  })
}

function applyBuildFromContent(content: string, opts?: { silent?: boolean }): boolean {
  const { config } = extractAgentBuildConfig(content)
  if (!config) {
    if (!opts?.silent) toast.add({ title: t('agents.studioApplyEmpty'), color: 'warning' })
    return false
  }

  const catalog = toolCatalog()
  const unresolved = listUnresolvedBuildTools(config.tools, catalog)
  let changed = false
  if (config.name && !form.name.trim()) {
    form.name = config.name
    changed = true
  }
  if (config.description) {
    form.description = config.description
    changed = true
  }
  if (config.system_prompt && !form.prompt_id) {
    form.system_prompt = config.system_prompt
    changed = true
  }
  if (config.tools?.length) {
    const ids = resolveBuildToolIds(config.tools, catalog)
    if (ids.length) {
      form.tools = [...new Set([...form.tools, ...ids])]
      changed = true
    }
  }

  if (!changed) {
    if (!opts?.silent) {
      if (unresolved.length) warnUnresolvedTools(unresolved)
      else toast.add({ title: t('agents.studioApplyEmpty'), color: 'warning' })
    }
    return false
  }

  buildAppliedKey.value = content
  markDirty()
  if (!opts?.silent) {
    toast.add({ title: t('agents.studioApplyConfigOk'), color: 'success' })
    warnUnresolvedTools(unresolved)
  }
  return true
}

/** Before save: solidify latest build reply into the left form if not applied yet. */
function solidifyPendingBuild() {
  const last = lastBuildAssistant()
  if (!last || buildAppliedKey.value === last.content) return
  applyBuildFromContent(last.content, { silent: true })
}

async function handleSave() {
  solidifyPendingBuild()
  if (!validate()) return
  saving.value = true
  try {
    if (props.mode === 'edit' && agentId.value) {
      const input: UpdateAgentInput = {
        name: form.name,
        description: form.description,
        model: form.model,
        system_prompt: form.system_prompt,
        prompt_id: form.prompt_id || '',
        opening_message: form.opening_message,
        suggested_prompts: form.suggested_prompts.map(s => s.trim()).filter(Boolean),
        rag_kb_ids: [...form.rag_kb_ids],
        rag_mode: form.rag_mode,
        enable_code_sandbox: form.enable_code_sandbox,
        allow_attachments: form.allow_attachments,
        tools: form.tools,
        skill_id: form.skill_id || '',
        status: statusEnabled.value ? 'active' : 'disabled',
      }
      const res = await update(agentId.value, input)
      if (res.error) {
        toast.add({ title: res.error, color: 'error' })
        return
      }
      if (res.data) {
        fillFromAgent(res.data)
        emit('saved', res.data)
        toast.add({ title: t('common.saveOk'), color: 'success' })
      }
      return
    }

    const input: CreateAgentInput = {
      name: form.name,
      description: form.description,
      model: form.model,
      system_prompt: form.system_prompt,
      prompt_id: form.prompt_id || undefined,
      opening_message: form.opening_message || undefined,
      suggested_prompts: form.suggested_prompts.map(s => s.trim()).filter(Boolean),
      rag_kb_ids: [...form.rag_kb_ids],
      rag_mode: form.rag_mode,
      enable_code_sandbox: form.enable_code_sandbox,
      allow_attachments: form.allow_attachments,
      tools: form.tools,
      skill_id: form.skill_id || undefined,
    }
    const res = await create(input)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    if (res.data) {
      dirty.value = false
      toast.add({ title: t('common.createOk'), color: 'success' })
      emit('saved', res.data)
      await navigateTo(`/agents/${encodeURIComponent(res.data.id)}`)
    }
  } catch {
    toast.add({ title: props.mode === 'edit' ? t('common.saveFail') : t('common.createFail'), color: 'error' })
  } finally {
    saving.value = false
  }
}

function buildAssistantSystemPrompt() {
  const toolLines = mcpServers.value.length
    ? mcpServers.value.map(s => `- id: ${s.id} | name: ${s.name}`).join('\n')
    : '- （当前无可用工具）'
  return [
    '你是智能体「构建」助手。通过对话帮用户定目标、选工具、带跑示例，并输出可固化到 Agent 的配置。',
    '规则：',
    '1. 先用简短中文说明你做了什么、如何试用（可给 1～2 轮示例对话）。',
    '2. 文末必须附带一个 ```agent-config 代码块，JSON 字段：',
    '   - system_prompt（必填，完整系统提示词）',
    '   - tools（可选，工具 id 或 name 数组，只能从下方清单选）',
    '   - name / description（可选，名称与简介）',
    '3. 严禁编造清单外的工具名；用户要的工具不在清单时，必须明确说「当前不支持，请先到工具页接入」，tools 只填清单内项或留空。',
    '4. 当前构建不支持：虚拟机、语音播放/输入、发布渠道、在对话里安装新 MCP。被问及时直接说明不支持并给出替代（用已有工具 / 去对应页面配置）。',
    '5. 需要鉴权的工具，提醒用户去工具页配置密钥，不要假装已经装好。',
    '6. 不要省略 agent-config 代码块（即使部分能力不支持，仍可输出能落地的 system_prompt）。',
    '',
    `当前名称：${form.name || '（未填）'}`,
    `当前简介：${form.description || '（未填）'}`,
    `当前模型：${form.model || '（未选）'}`,
    `已选工具：${form.tools.length ? form.tools.join(', ') : '（无）'}`,
    '可用工具清单：',
    toolLines,
  ].join('\n')
}

async function sendComposer() {
  if (chatBusy.value) return
  const text = composer.value.trim()
  const attachments = stage.value === 'preview' && form.allow_attachments
    ? toSendAttachments(pendingAttachments.value)
    : []
  if (!text && !attachments.length) return
  if (attachmentsUploading.value) {
    toast.add({ title: t('play.docWaitUpload'), color: 'warning' })
    return
  }
  composer.value = ''
  if (stage.value === 'preview') {
    pendingAttachments.value = []
    await sendPreview(text, attachments)
  } else {
    await sendBuild(text)
  }
}

function removePendingAttachment(localId: string) {
  pendingAttachments.value = pendingAttachments.value.filter(a => a.localId !== localId)
}

async function ensureStudioUploadKB(): Promise<string | null> {
  if (studioUploadKBId.value) return studioUploadKBId.value
  const bound = form.rag_kb_ids.find(Boolean)
  if (bound) {
    studioUploadKBId.value = bound
    return bound
  }
  const first = knowledgeBases.value.find(k => k.status === 'active') || knowledgeBases.value[0]
  if (first?.id) {
    studioUploadKBId.value = first.id
    return first.id
  }
  const created = await createKB({ name: 'Agent Studio' })
  if (created.error || !created.data?.id) {
    toast.add({ title: created.error || t('play.docUploadFail'), color: 'error' })
    return null
  }
  knowledgeBases.value = [...knowledgeBases.value, created.data]
  studioUploadKBId.value = created.data.id
  return created.data.id
}

async function uploadDocFiles(docs: File[]) {
  if (!docs.length) return
  try {
    assertDocBatch(docs, pendingAttachments.value.length)
  } catch (err) {
    if (err instanceof ChatDocError) {
      const map: Record<string, string> = {
        tooMany: t('play.docTooMany'),
        tooBig: t('play.docTooBig'),
        badType: t('play.docBadType'),
        uploadFail: t('play.docUploadFail'),
      }
      toast.add({ title: map[err.code] || t('play.docUploadFail'), color: 'error' })
    } else {
      toast.add({ title: t('play.docUploadFail'), color: 'error' })
    }
    return
  }
  const kbId = await ensureStudioUploadKB()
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
      toast.add({ title: res.error || t('play.docUploadFail'), color: 'error' })
    }
  }
}

async function onFileInputChange(ev: Event) {
  const input = ev.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length) return
  const { docs, rejected } = partitionChatDocs(files)
  if (docs.length) await uploadDocFiles(docs)
  if (rejected.length) toast.add({ title: t('play.docBadType'), color: 'error' })
}

function studioPreviewStorageKey() {
  return agentId.value ? `cogniforge.studio.preview.${agentId.value}` : ''
}

async function restoreStudioPreview() {
  if (!import.meta.client || !agentId.value) return
  const key = studioPreviewStorageKey()
  const saved = key ? localStorage.getItem(key) || '' : ''
  if (!saved) return
  const res = await getConversation(saved)
  if (res.error || !res.data) {
    localStorage.removeItem(key)
    previewConversationId.value = ''
    return
  }
  previewConversationId.value = saved
  previewMessages.value = (res.data.messages || [])
    .filter(m => m.role === 'user' || m.role === 'assistant')
    .map(m => ({ role: m.role as ChatMessage['role'], content: m.content }))
}

async function ensureStudioPreviewConversation() {
  if (previewConversationId.value) return previewConversationId.value
  if (!agentId.value) return ''
  const res = await createConversation({
    title: '工作室预览',
    agent_id: agentId.value,
    model: form.model,
    messages: [],
  })
  if (!res.data?.id) return ''
  previewConversationId.value = res.data.id
  if (import.meta.client) localStorage.setItem(studioPreviewStorageKey(), res.data.id)
  return res.data.id
}

async function sendPreview(text: string, attachments: ReturnType<typeof toSendAttachments> = []) {
  if (!agentId.value) {
    toast.add({ title: t('agents.studioPreviewNeedSave'), color: 'warning' })
    return
  }
  const conversationId = await ensureStudioPreviewConversation()
  const userContent = text || (attachments.length ? t('agents.studioAttachOnly') : '')
  previewMessages.value.push({ role: 'user', content: userContent })
  previewMessages.value.push({ role: 'assistant', content: '' })
  const idx = previewMessages.value.length - 1
  const history = previewMessages.value.slice(0, -1)
  previewToolProgress.value = ''
  await streamAgentChat(agentId.value, history, (content) => {
    if (content) previewToolProgress.value = ''
    previewMessages.value[idx] = { role: 'assistant', content }
  }, {
    attachments: attachments.length ? attachments : undefined,
    session_id: previewSandboxSessionId.value,
    conversation_id: conversationId || undefined,
  }, (message) => {
    if (!previewMessages.value[idx]?.content) previewToolProgress.value = message
  })
  previewToolProgress.value = ''
  if (agentChatError.value) {
    toast.add({ title: agentChatError.value, color: 'error' })
    if (agentChatError.value === t('play.authExpired')) {
      useAuth().redirectToLogin()
    }
  }
}

async function sendBuild(text: string) {
  buildMessages.value.push({ role: 'user', content: text })
  buildMessages.value.push({ role: 'assistant', content: '' })
  const idx = buildMessages.value.length - 1
  buildAppliedKey.value = ''

  // Hard gate: clearly unsupported asks get a fixed reply (no model call).
  const unsupported = detectUnsupportedBuildIntents(text)
  if (unsupported.length) {
    buildMessages.value[idx] = { role: 'assistant', content: unsupportedBuildReply(unsupported) }
    toast.add({ title: t('agents.studioUnsupportedToast'), color: 'warning' })
    return
  }

  await streamModelChat(
    [
      { role: 'system', content: buildAssistantSystemPrompt() },
      ...buildMessages.value.slice(0, -1),
    ],
    (content) => {
      buildMessages.value[idx] = { role: 'assistant', content }
    },
    { model: form.model || undefined },
  )
  if (buildChatError.value) {
    toast.add({ title: buildChatError.value, color: 'error' })
    if (buildChatError.value === t('play.authExpired')) {
      useAuth().redirectToLogin()
    }
    return
  }

  const last = buildMessages.value[idx]?.content || ''
  const { config } = extractAgentBuildConfig(last)
  const unresolved = listUnresolvedBuildTools(config?.tools, toolCatalog())
  if (unresolved.length) {
    warnUnresolvedTools(unresolved)
    const note = `\n\n${t('agents.studioToolsMissingNote', { names: unresolved.join('、') })}`
    buildMessages.value[idx] = {
      role: 'assistant',
      content: `${last}${note}`,
    }
  }
}

watch(
  () => props.initial,
  (agent) => {
    if (agent) fillFromAgent(agent)
  },
  { immediate: true },
)

onMounted(async () => {
  const [modelsRes, mcpRes, skillsRes, promptsRes, kbRes] = await Promise.all([
    listModels(),
    listMcpServers(),
    listSkills(),
    listPrompts(),
    listKBs(),
  ])
  modelOptions.value = (modelsRes.data || [])
    .filter((m) => m.id)
    .map((m) => ({ label: m.name || m.id, value: m.id }))
  if (!form.model && firstConfiguredModel()) form.model = firstConfiguredModel()
  if (mcpRes.data) mcpServers.value = mcpRes.data
  if (skillsRes.data) skills.value = skillsRes.data
  if (kbRes.data) knowledgeBases.value = kbRes.data
  const items = (promptsRes.data || []).map((p) => ({ label: p.name, value: p.id }))
  promptOptions.value = [{ label: t('agents.boundPromptNone'), value: NONE_PROMPT }, ...items]
  if (props.initial) fillFromAgent(props.initial)
  await restoreStudioPreview()
})
</script>

<style scoped>
.studio {
  --studio-panel: var(--cf-surface-solid);
  --studio-field: color-mix(in oklab, var(--cf-ink) 3.5%, var(--cf-surface-solid));
  --studio-line: color-mix(in oklab, var(--cf-line) 90%, transparent);
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - var(--ui-header-height, 3.25rem) - 16px);
  gap: 0;
  /* 一整块工作区：顶栏 + 左右同框，靠内部分割线，不要间隙卡片 */
  border: 1px solid var(--studio-line);
  border-radius: 14px;
  background: var(--studio-panel);
}

.studio-top {
  position: sticky;
  top: var(--ui-header-height, 3.25rem);
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  margin-bottom: 0;
  border-bottom: 1px solid var(--studio-line);
  border-radius: 14px 14px 0 0;
  background: var(--studio-panel);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  box-shadow: none;
}

.studio-top__left,
.studio-top__right {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.publish-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.publish-block {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.85rem 0.9rem;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
}

.publish-block__title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
}

.publish-block__desc {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--ui-text-muted);
}

.publish-code {
  margin: 0;
  padding: 0.65rem 0.75rem;
  border-radius: 8px;
  background: color-mix(in oklab, var(--cf-ink) 6%, transparent);
  font-size: 0.7rem;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-all;
  overflow: auto;
  max-height: 160px;
}

.publish-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.publish-block--soon {
  opacity: 0.9;
  background: color-mix(in oklab, var(--cf-ink) 3%, transparent);
}

.cfg-row--soon {
  opacity: 0.85;
}

.version-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--cf-line);
}

.version-row__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.version-row__note {
  font-size: 0.75rem;
  color: var(--ui-text-muted);
}

.chat-logs {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.chat-logs__hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
  line-height: 1.45;
}

.chat-logs__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chat-logs__item {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--cf-line);
  border-radius: 0.65rem;
  background: color-mix(in oklab, var(--cf-accent) 4%, transparent);
  text-align: left;
  cursor: pointer;
}

.chat-logs__item:hover {
  border-color: color-mix(in oklab, var(--cf-accent) 40%, var(--cf-line));
}

.chat-logs__title {
  font-size: 0.9rem;
  font-weight: 550;
  color: var(--cf-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.chat-logs__time {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.studio-top__right {
  justify-content: flex-end;
  flex-shrink: 0;
}

.studio-top__left {
  flex: 1;
}

.studio-name-input {
  width: 100%;
  max-width: 320px;
  min-width: 0;
  border: 0;
  background: transparent;
  font-family: var(--font-display, inherit);
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--cf-ink);
  outline: none;
}

.studio-save-state {
  font-size: 0.75rem;
  color: var(--cf-muted, #64748b);
  white-space: nowrap;
}

.studio-save-state--ok {
  color: #16a34a;
}

.studio-body {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(300px, 380px) 1fr;
  gap: 0;
  min-height: 0;
  padding: 0;
  align-items: stretch;
}

.studio-config {
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px 18px;
  border: 0;
  border-right: 1px solid var(--studio-line);
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

/* 左栏控件统一内凹底，避免 Nuxt UI bg-default 与面板各唱各的 */
.studio-config :deep(textarea[data-slot='base']),
.studio-config :deep(input[data-slot='base']),
.studio-config :deep(button[role='combobox']) {
  background-color: var(--studio-field) !important;
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--cf-ink) 8%, transparent);
  --tw-ring-shadow: 0 0 #0000;
  --tw-ring-color: transparent;
}

/* 标签左、控件右：少占纵向高度；英文长标签可折行 */
.cfg-block {
  display: grid;
  grid-template-columns: minmax(4.5rem, 6.5rem) minmax(0, 1fr);
  column-gap: 10px;
  row-gap: 4px;
  align-items: start;
}

.cfg-block > :not(.cfg-label) {
  grid-column: 2;
  min-width: 0;
}

.cfg-label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--cf-ink);
  line-height: 1.25;
  padding-top: 0.4rem;
  hyphens: auto;
}

.suggested-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.suggested-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.suggested-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stage-suggested {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 4px;
}

.stage-suggested__label {
  flex-basis: 100%;
  margin: 0 0 2px;
  text-align: center;
  font-size: 0.75rem;
  color: var(--ui-text-muted);
}

.stage-pending {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 8px;
}

.stage-pending__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 4px 8px;
  border-radius: 999px;
  border: 1px solid var(--studio-line);
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  background: color-mix(in oklab, var(--cf-accent) 8%, var(--studio-field));
}

.stage-pending__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 140px;
  color: var(--cf-ink);
}

.stage-pending__st {
  opacity: 0.7;
}

.stage-pending__rm {
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--cf-ink-soft);
  cursor: pointer;
}

.stage-pending__rm:hover {
  color: var(--cf-ink);
}

.cfg-hint {
  margin: 0;
  font-size: 0.72rem;
  color: var(--cf-ink-soft);
  line-height: 1.4;
}

.cfg-prompt-wrap {
  position: relative;
}

.cfg-prompt :deep(textarea) {
  min-height: 120px;
}

.cfg-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--studio-line);
  border-radius: 10px;
  background: var(--studio-field);
}

/* 带说明的横排行：说明折到下一行全宽，不把高度撑成三列 */
.cfg-row:has(> .cfg-hint) {
  flex-wrap: wrap;
}

.cfg-row > .cfg-hint {
  flex: 1 1 100%;
}

.cfg-row--stack {
  flex-direction: column;
  align-items: stretch;
}

.cfg-row__main {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.875rem;
  color: var(--cf-ink);
  font-weight: 500;
}

.cfg-row__select {
  width: min(180px, 55%);
}

.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
}

.tools :deep(button[role='checkbox'][data-state='unchecked']) {
  box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--cf-ink) 42%, transparent);
  background: var(--studio-field);
}

.status-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8125rem;
  color: var(--cf-ink-soft);
}

.field__error {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-danger);
}

.studio-stage {
  min-height: 0;
  display: flex;
  flex-direction: column;
  border: 0;
  border-radius: 0;
  background: transparent;
  overflow: hidden;
  box-shadow: none;
}

.stage-tabs {
  display: flex;
  padding: 10px 14px 8px;
  background: transparent;
  border-bottom: 1px solid var(--studio-line);
}

.stage-tabs-track {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  padding: 2px;
  border-radius: 8px;
  background: var(--studio-field);
  border: 1px solid var(--studio-line);
}

.stage-tab-group {
  display: inline-flex;
  align-items: center;
  gap: 0;
}

.stage-tab {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--cf-ink-soft);
  font-size: 0.75rem;
  line-height: 1.2;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.stage-tab:hover:not(.stage-tab--on) {
  color: var(--cf-ink);
  background: color-mix(in oklab, var(--cf-ink) 5%, transparent);
}

.stage-tab--on {
  background: var(--cf-accent);
  color: var(--cf-on-accent);
  font-weight: 650;
  box-shadow: 0 1px 2px color-mix(in oklab, var(--cf-ink) 18%, transparent);
}

.stage-tab__help-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  margin-right: 2px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--cf-ink-soft);
  opacity: 0.55;
  cursor: help;
}

.stage-tab-group:has(.stage-tab--on) .stage-tab__help-btn {
  color: color-mix(in oklab, var(--cf-accent) 55%, var(--cf-ink-soft));
  opacity: 0.85;
}

.stage-tab__help-btn:hover {
  opacity: 1;
  background: color-mix(in oklab, var(--cf-ink) 6%, transparent);
}

.stage-chat {
  flex: 1;
  min-height: 280px;
}

.stage-chat :deep(.cf-chat-panel__body) {
  padding: 8px 24px 16px;
}

.stage-chat :deep(.cf-chat-panel__messages) {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
}

.stage-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 10px;
  width: 100%;
  max-width: 420px;
  min-height: 100%;
  margin: 0 auto;
  padding: 48px 16px 32px;
  flex: 1;
}

.stage-hero__mark {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: color-mix(in oklab, var(--cf-accent) 12%, var(--studio-field));
  box-shadow: 0 6px 18px color-mix(in oklab, var(--cf-accent) 14%, transparent);
  margin-bottom: 6px;
}

.stage-hero__logo {
  width: 34px;
  height: 34px;
  object-fit: contain;
}

.stage-hero__title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--cf-ink);
  letter-spacing: -0.02em;
}

.stage-hero__sub {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--cf-ink-soft);
}

.stage-hero__warn {
  margin: 8px 0 0;
  display: inline-flex;
  align-items: flex-start;
  gap: 6px;
  max-width: 360px;
  font-size: 0.78rem;
  line-height: 1.45;
  color: #b45309;
  text-align: left;
}

.stage-chat :deep(.stage-composer-wrap) {
  border-top: 0;
  padding: 0 20px 16px;
  max-width: 760px;
  width: 100%;
  margin: 0 auto;
  gap: 0;
}

.stage-chat :deep(.stage-prompt) {
  --tw-ring-shadow: 0 0 #0000;
  background: var(--studio-field);
  border: 1px solid var(--studio-line);
  border-bottom: 0;
  border-radius: 14px 14px 0 0;
  box-shadow: none;
}

.stage-composer-foot {
  padding: 10px 16px;
  border: 1px solid var(--studio-line);
  border-top: 0;
  border-radius: 0 0 14px 14px;
  background: color-mix(in oklab, var(--cf-accent) 8%, var(--studio-field));
  color: var(--cf-ink-soft);
  font-size: 0.78rem;
  line-height: 1.4;
  text-align: center;
}

.stage-msg-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stage-msg-md :deep(p) {
  margin: 0 0 0.5em;
}

.stage-msg-md :deep(p:last-child) {
  margin-bottom: 0;
}

.stage-msg__apply {
  align-self: flex-start;
}

@media (max-width: 900px) {
  .studio-top {
    flex-wrap: wrap;
    gap: 6px;
  }

  .studio-body {
    grid-template-columns: 1fr;
  }

  .studio-config {
    max-height: none;
    border-right: 0;
    border-bottom: 1px solid var(--studio-line);
  }
}
</style>
