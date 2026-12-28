<template>
  <form id="provider-form" class="provider-form form-grid cf-form-inline" @submit.prevent="editor.handleSubmit">
    <div class="field">
      <label class="field__label">
        <span>{{ t('models.vendor') }}</span>
        <span class="field__req" aria-hidden="true">*</span>
        <CfFieldHelp :text="editor.vendorHelpText" />
      </label>
      <div class="provider-type-grid">
        <div
          v-for="preset in editor.formPresetList"
          :key="preset.id"
          class="provider-type-option"
          :class="{ active: form.provider === preset.id }"
          @click="editor.selectProvider(preset.id)"
        >
          <span class="option-icon">{{ preset.icon }}</span>
          <span class="option-label" :class="preset.local ? 'local-hint' : ''">{{ preset.label }}</span>
          <span v-if="preset.local" class="local-badge">{{ t('models.local') }}</span>
        </div>
      </div>
      <div v-if="form.provider" class="vendor-preview">
        <span class="vendor-preview-kicker">{{ t('models.cardPreviewKicker') }}</span>
        <span class="provider-name">{{ editor.previewDisplayName }}</span>
        <span v-if="editor.previewDisplayName !== editor.cardVendorLabel" class="provider-type">{{ editor.cardVendorLabel }}</span>
      </div>
      <p v-else class="vendor-preview is-empty">{{ t('models.cardPreviewEmpty') }}</p>
      <p v-if="editor.vendorMismatch" class="field__hint vendor-mismatch">
        <span>{{ t('models.urlLooksLike', { label: editor.urlVendorLabel }) }}</span>
        <button type="button" class="vendor-fix" @click="editor.adoptUrlVendor">
          {{ t('models.useThisVendor', { label: editor.urlVendorLabel }) }}
        </button>
      </p>
      <p v-if="editor.errors.provider" class="field__error">{{ editor.errors.provider }}</p>
    </div>

    <div v-if="form.provider === 'custom'" class="field">
      <label class="field__label">{{ t('models.providerName') }} <span class="field__req" aria-hidden="true">*</span></label>
      <UInput
        v-model="form.name"
        class="w-full"
        :maxlength="100"
        :placeholder="t('models.providerNamePh')"
        :color="editor.errors.name ? 'error' : undefined"
        @update:model-value="editor.errors.name = ''"
      />
      <p v-if="editor.errors.name" class="field__error">{{ editor.errors.name }}</p>
    </div>

    <div class="field">
      <label class="field__label">API Key <span class="field__req" :class="{ 'field__req--pad': editor.mode !== 'create' }" aria-hidden="true">*</span></label>
      <UInput
        v-model="form.api_key"
        class="w-full"
        type="password"
        :placeholder="editor.mode === 'edit' ? t('models.keyKeep') : t('models.keyPh')"
        :color="editor.errors.api_key ? 'error' : undefined"
        autocomplete="off"
        @update:model-value="editor.errors.api_key = ''"
        @focus="editor.onApiKeyFocus"
        @blur="editor.onApiKeyBlur"
      />
      <p v-if="editor.errors.api_key" class="field__error">{{ editor.errors.api_key }}</p>
    </div>

    <div class="field">
      <label class="field__label">Base URL <span class="field__req field__req--pad" aria-hidden="true">*</span></label>
      <UInput
        v-model="form.base_url"
        class="w-full"
        :placeholder="t('models.baseDefault', { url: form.provider ? editor.getProviderMeta(form.provider)?.defaultBaseURL : '' })"
        @update:model-value="editor.onBaseUrlInput"
      />
      <p class="field__hint">{{ t('models.baseUrlHint') }}</p>
    </div>

    <div class="field field--stack field--caps">
      <label class="field__label">
        <span>{{ t('models.capabilities') }}</span>
        <span class="field__req field__req--pad" aria-hidden="true">*</span>
        <CfFieldHelp :text="editor.capabilitiesHintText" />
      </label>
      <div class="cap-board">
        <p class="field__hint cap-board-hint">{{ t('models.capabilitiesBoardHint') }}</p>
        <section
          v-for="group in capGroups"
          :key="group.key"
          class="cap-section"
        >
          <button
            type="button"
            class="cap-section-head"
            :aria-expanded="openGroups[group.key]"
            @click="openGroups[group.key] = !openGroups[group.key]"
          >
            <UIcon :name="openGroups[group.key] ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'" class="size-4" />
            <span class="cap-section-title">{{ group.title }}</span>
            <span class="cap-section-count">{{ t('models.capSelected', { n: selectedCount(group.caps), m: group.caps.length }) }}</span>
          </button>
          <div v-if="openGroups[group.key]" class="cap-cards">
            <article
              v-for="cap in group.caps"
              :key="cap"
              class="cap-card"
              :class="{ 'is-on': form.capabilities.includes(cap) }"
            >
              <label class="cap-card-head">
                <input v-model="form.capabilities" type="checkbox" :value="cap">
                <span class="cap-card-name">{{ capName(cap) }}</span>
                <span v-if="form.capabilities.includes(cap)" class="cap-card-on">{{ t('models.capOn') }}</span>
              </label>
              <div v-if="form.capabilities.includes(cap)" class="cap-card-body">
                <div class="cap-endpoint">
                  <span class="cap-endpoint-label">{{ t('models.endpointsTitle') }}</span>
                  <code>{{ editor.endpointFor(cap).method }} {{ editor.endpointFor(cap).url }}</code>
                </div>

                <template v-if="cap === 'chat'">
                  <div class="cap-field">
                    <div class="cap-field-label">
                      <span>{{ t('models.chatModels') }}</span>
                      <CfFieldHelp :text="editor.chatModelsHelpText" />
                    </div>
                    <CfCatalogModelCheck
                      v-model="form.chat_models"
                      :items="editor.catalogSelectItems('chat')"
                      :doc-url="editor.catalogDocUrl('chat')"
                      :empty-ph="t('models.catalogEmptyPh')"
                      :search-ph="t('models.catalogSearchPh')"
                      :search-empty="t('models.catalogSearchEmpty')"
                      :add-ph="t('models.catalogAddPh')"
                      :add-label="t('models.catalogAdd')"
                      :new-label="t('models.catalogNew')"
                      :delete-label="t('models.catalogDelete')"
                      :link-label="t('models.catalogLink')"
                      @add="(id: string) => editor.addChatCatalogModel(id)"
                      @remove="(item) => editor.askRemoveCatalogModel(item)"
                    />
                  </div>
                  <div class="cap-field">
                    <div class="cap-field-label">{{ t('models.defaultModel') }}</div>
                    <CfCatalogModelSelect
                      v-model="form.default_model"
                      :items="editor.defaultChatSelectItems"
                      :manage="false"
                      :pick-ph="t('models.catalogPickPh')"
                      :empty-ph="t('models.needChatModels')"
                      :search-ph="t('models.catalogSearchPh')"
                      :search-empty="t('models.catalogSearchEmpty')"
                    />
                  </div>
                </template>

                <div v-else-if="cap === 'embedding'" class="cap-field">
                  <div class="cap-field-label">{{ t('models.embeddingModel') }}</div>
                  <CfCatalogModelSelect
                    v-model="form.embedding_model"
                    :items="editor.catalogSelectItems('embedding')"
                    :doc-url="editor.catalogDocUrl('embedding')"
                    :pick-ph="t('models.catalogPickPh')"
                    :empty-ph="t('models.catalogEmptyPh')"
                    :search-ph="t('models.catalogSearchPh')"
                    :search-empty="t('models.catalogSearchEmpty')"
                    :add-ph="t('models.catalogAddPh')"
                    :add-label="t('models.catalogAdd')"
                    :new-label="t('models.catalogNew')"
                    :delete-label="t('models.catalogDelete')"
                    :link-label="t('models.catalogLink')"
                    @add="(id: string) => editor.addCatalogModel('embedding', id)"
                    @remove="(item) => editor.askRemoveCatalogModel(item)"
                  />
                </div>

                <div v-else-if="cap === 'rerank'" class="cap-field">
                  <div class="cap-field-label">
                    <span>{{ t('models.rerankModel') }}</span>
                    <CfFieldHelp :text="t('models.rerankModelHint')" />
                  </div>
                  <CfCatalogModelSelect
                    v-model="form.rerank_model"
                    :items="editor.catalogSelectItems('rerank')"
                    :doc-url="editor.catalogDocUrl('rerank')"
                    :pick-ph="t('models.catalogPickPh')"
                    :empty-ph="t('models.catalogEmptyPh')"
                    :search-ph="t('models.catalogSearchPh')"
                    :search-empty="t('models.catalogSearchEmpty')"
                    :add-ph="t('models.catalogAddPh')"
                    :add-label="t('models.catalogAdd')"
                    :new-label="t('models.catalogNew')"
                    :delete-label="t('models.catalogDelete')"
                    :link-label="t('models.catalogLink')"
                    @add="(id: string) => editor.addCatalogModel('rerank', id)"
                    @remove="(item) => editor.askRemoveCatalogModel(item)"
                  />
                </div>

                <div v-else-if="cap === 'vision'" class="cap-field">
                  <div class="cap-field-label">
                    <span>{{ t('models.visionModel') }}</span>
                    <CfFieldHelp :text="t('models.visionModelHint')" />
                  </div>
                  <CfCatalogModelSelect
                    v-model="form.vision_model"
                    :items="editor.catalogSelectItems('vision')"
                    :doc-url="editor.catalogDocUrl('vision')"
                    :pick-ph="t('models.catalogPickPh')"
                    :empty-ph="t('models.catalogEmptyPh')"
                    :search-ph="t('models.catalogSearchPh')"
                    :search-empty="t('models.catalogSearchEmpty')"
                    :add-ph="t('models.catalogAddPh')"
                    :add-label="t('models.catalogAdd')"
                    :new-label="t('models.catalogNew')"
                    :delete-label="t('models.catalogDelete')"
                    :link-label="t('models.catalogLink')"
                    @add="(id: string) => editor.addCatalogModel('vision', id)"
                    @remove="(item) => editor.askRemoveCatalogModel(item)"
                  />
                </div>

                <div v-else-if="cap === 'asr'" class="cap-field">
                  <div class="cap-field-label">
                    <span>{{ t('models.asrModel') }}</span>
                    <CfFieldHelp :text="t('models.asrModelHint')" />
                  </div>
                  <CfCatalogModelSelect
                    v-model="form.asr_model"
                    :items="editor.catalogSelectItems('asr')"
                    :doc-url="editor.catalogDocUrl('asr')"
                    :pick-ph="t('models.catalogPickPh')"
                    :empty-ph="t('models.catalogEmptyPh')"
                    :search-ph="t('models.catalogSearchPh')"
                    :search-empty="t('models.catalogSearchEmpty')"
                    :add-ph="t('models.catalogAddPh')"
                    :add-label="t('models.catalogAdd')"
                    :new-label="t('models.catalogNew')"
                    :delete-label="t('models.catalogDelete')"
                    :link-label="t('models.catalogLink')"
                    @add="(id: string) => editor.addCatalogModel('asr', id)"
                    @remove="(item) => editor.askRemoveCatalogModel(item)"
                  />
                </div>
              </div>
              <p v-else class="cap-card-empty">{{ t('models.capNeedCheck') }}</p>
            </article>
          </div>
        </section>
      </div>
    </div>

    <div v-if="form.provider === 'openrouter'" class="field">
      <label class="field__label">
        <span>Extra Headers</span>
        <span class="field__req field__req--pad" aria-hidden="true">*</span>
        <CfFieldHelp :text="t('models.headersHint')" />
      </label>
      <UTextarea
        v-model="form.extra_headers_raw"
        class="w-full"
        :rows="3"
        placeholder='{"HTTP-Referer": "https://your-site.com", "X-OpenRouter-Title": "Your App"}'
      />
    </div>

    <div class="field field--priority">
      <label class="field__label">
        <span>{{ t('models.priority') }}</span>
        <span class="field__req field__req--pad" aria-hidden="true">*</span>
        <CfFieldHelp :text="t('models.priorityHint')" />
      </label>
      <UInput
        v-model.number="form.priority"
        class="priority-input"
        type="number"
        :min="0"
        :max="10"
        @blur="form.priority = editor.clampPriority(form.priority)"
      />
    </div>

    <div v-if="editor.isAdmin" class="field">
      <label class="field__label">
        <span>{{ t('models.scopePublic') }}</span>
        <span class="field__req field__req--pad" aria-hidden="true">*</span>
        <CfFieldHelp :text="t('models.scopePublicHint')" />
      </label>
      <div class="scope-toggle">
        <USwitch v-model="form.is_public" />
      </div>
    </div>

    <div class="provider-form__actions">
      <CfButton tone="secondary" icon="i-lucide-x" type="button" @click="editor.cancel">
        {{ t('common.cancel') }}
      </CfButton>
      <CfButton
        form="provider-form"
        type="submit"
        tone="primary"
        :icon="editor.mode === 'edit' ? 'i-lucide-check' : 'i-lucide-plus'"
        :loading="editor.submitting"
      >
        {{ editor.mode === 'edit' ? t('common.save') : t('common.add') }}
      </CfButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import type { useProviderEditor } from '@/composables/useProviderEditor'

const props = defineProps<{
  editor: ReturnType<typeof useProviderEditor>
}>()

const { t } = useLocale()
const form = props.editor.form

const openGroups = reactive({
  chat: true,
  retrieve: true,
  speech: true,
})

const capGroups = computed(() => [
  { key: 'chat' as const, title: t('models.capGroupChat'), caps: ['chat', 'vision'] },
  { key: 'retrieve' as const, title: t('models.capGroupRetrieve'), caps: ['embedding', 'rerank'] },
  { key: 'speech' as const, title: t('models.capGroupSpeech'), caps: ['asr'] },
])

function selectedCount(caps: string[]) {
  return caps.filter(cap => form.capabilities.includes(cap)).length
}

function capName(cap: string) {
  const map: Record<string, string> = {
    chat: t('models.capChat'),
    vision: t('models.capVision'),
    embedding: t('models.capEmbed'),
    rerank: t('models.capRerank'),
    asr: t('models.capAsr'),
  }
  return map[cap] || cap
}
</script>

<style scoped>
.provider-form {
  max-width: 880px;
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
  container-type: inline-size;
}

.field,
.form-grid.cf-form-inline .field:not(.field--row):not(.field--compact):not(.field--stack) {
  display: grid;
  grid-template-columns: 6.25rem minmax(0, 1fr);
  column-gap: 6px;
  row-gap: 3px;
  align-items: start;
}

.field--stack,
.form-grid.cf-form-inline .field.field--stack {
  grid-template-columns: 1fr;
}

.field > :not(.field__label) {
  grid-column: 2;
  min-width: 0;
}

.field--stack > :not(.field__label) {
  grid-column: 1;
}

.field__label {
  grid-column: 1;
  grid-row: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 4px;
  width: 100%;
  padding-top: 7px;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.3;
  color: var(--cf-ink);
  text-align: right;
}

.field--stack > .field__label {
  justify-content: flex-start;
  padding-top: 0;
  text-align: left;
}

.form-grid.cf-form-inline .field.field--priority:not(.field--row):not(.field--compact):not(.field--stack),
.field.field--priority {
  align-items: center;
}

.priority-input {
  width: 4.75rem;
}

.field__req {
  color: var(--cf-danger);
  font-weight: 600;
}

.field__req--pad {
  visibility: hidden;
}

.field__error {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-danger);
}

.field__hint {
  margin: 0;
  font-size: 12px;
  color: var(--cf-ink-soft);
}

.scope-toggle {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding-top: 4px;
}

.provider-name {
  font-weight: 600;
  color: var(--cf-ink);
}

.provider-type {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.vendor-preview {
  margin-top: 4px;
  padding: 3px 8px;
  border-radius: 8px;
  border: 1px dashed color-mix(in srgb, var(--cf-accent) 45%, var(--cf-line));
  background: color-mix(in srgb, var(--cf-accent) 6%, transparent);
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  line-height: 1.2;
}

.vendor-preview.is-empty {
  font-size: 12px;
  color: var(--cf-ink-soft);
  padding: 3px 8px;
}

.vendor-preview-kicker {
  font-size: 11px;
  color: var(--cf-ink-soft);
  flex-shrink: 0;
  line-height: 1.2;
}

.vendor-mismatch {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.vendor-fix {
  border: 0;
  background: none;
  padding: 0;
  color: var(--cf-accent);
  font-size: inherit;
  cursor: pointer;
  text-decoration: underline;
}

.provider-type-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  width: 100%;
  min-width: 0;
}

.provider-type-option {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 6px 8px;
  border: 1.5px solid var(--cf-line);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s;
  background: var(--cf-surface, #fff);
  position: relative;
}

.provider-type-option:hover {
  border-color: color-mix(in srgb, var(--cf-accent) 50%, var(--cf-line));
  background: color-mix(in srgb, var(--cf-accent) 8%, transparent);
  transform: translateY(-1px);
}

.provider-type-option.active {
  border-color: var(--cf-accent);
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--cf-accent) 15%, transparent);
}

.option-icon {
  font-size: 16px;
  flex-shrink: 0;
}

.option-label {
  font-size: 11px;
  text-align: left;
  color: var(--cf-ink);
  line-height: 1.2;
  min-width: 0;
  white-space: normal;
}

.option-label.local-hint {
  color: var(--cf-ink-soft);
  font-size: 10px;
}

.local-badge {
  position: absolute;
  top: -6px;
  right: -6px;
  background: var(--cf-ink-soft);
  color: white;
  font-size: 9px;
  padding: 1px 5px;
  border-radius: 6px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.cap-board {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cap-board-hint {
  margin: 0;
}

.cap-section {
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
  overflow: hidden;
}

.cap-section-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border: 0;
  background: transparent;
  color: var(--cf-ink);
  cursor: pointer;
  text-align: left;
}

.cap-section-title {
  font-size: 0.875rem;
  font-weight: 600;
}

.cap-section-count {
  margin-left: auto;
  font-size: 12px;
  color: var(--cf-ink-soft);
}

.cap-cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 10px 10px;
}

.cap-card {
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  background: var(--cf-surface, #fff);
  padding: 10px 12px;
}

.cap-card.is-on {
  border-color: color-mix(in srgb, var(--cf-accent) 40%, var(--cf-line));
}

.cap-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.cap-card-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--cf-ink);
}

.cap-card-on {
  margin-left: auto;
  font-size: 11px;
  color: var(--cf-accent-ink, var(--cf-accent));
}

.cap-card-empty {
  margin: 8px 0 0 24px;
  font-size: 12px;
  color: var(--cf-ink-soft);
}

.cap-card-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--cf-line);
}

.cap-endpoint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.cap-endpoint-label {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--cf-ink-soft);
}

.cap-endpoint code {
  font-size: 12px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--cf-ink);
}

.cap-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.cap-field-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--cf-ink);
}

.provider-form__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
}

@container (max-width: 420px) {
  .field {
    grid-template-columns: 1fr;
  }

  .field > :not(.field__label),
  .field__label {
    grid-column: 1;
    grid-row: auto;
    padding-top: 0;
    text-align: left;
  }
}

@media (max-width: 640px) {
  .provider-type-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cap-endpoint code {
    white-space: normal;
    word-break: break-all;
  }
}
</style>
