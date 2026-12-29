<template>
  <form id="provider-form" class="provider-form form-grid cf-form-inline" @submit.prevent="editor.handleSubmit">
    <section class="form-section">
      <header class="form-section__head">
        <h2 class="form-section__title">{{ t('models.sectionConnect') }}</h2>
        <p class="form-section__desc">{{ t('models.sectionConnectHint') }}</p>
      </header>

      <div class="field">
        <label class="field__label">
          <span>{{ t('models.vendor') }}</span>
          <span class="field__req" aria-hidden="true">*</span>
          <CfFieldHelp :text="editor.vendorHelpText" />
        </label>
        <div v-if="editor.mode === 'edit'" class="provider-type-grid is-locked">
          <div class="provider-type-option active is-locked">
            <span class="option-icon">{{ lockedVendor.icon }}</span>
            <span class="option-label">{{ lockedVendor.label }}</span>
            <span v-if="lockedVendor.local" class="local-badge">{{ t('models.local') }}</span>
          </div>
        </div>
        <div v-else class="provider-type-grid">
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
        <p v-if="editor.mode === 'edit'" class="field__hint">{{ t('models.typeLocked') }}</p>
        <div v-if="form.provider" class="vendor-preview">
          <span class="vendor-preview-kicker">{{ t('models.cardPreviewKicker') }}</span>
          <span class="provider-name">{{ editor.previewDisplayName }}</span>
          <span v-if="editor.previewDisplayName !== editor.cardVendorLabel" class="provider-type">{{ editor.cardVendorLabel }}</span>
        </div>
        <p v-else class="vendor-preview is-empty">{{ t('models.cardPreviewEmpty') }}</p>
        <p v-if="editor.vendorMismatch && editor.mode !== 'edit'" class="field__hint vendor-mismatch">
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
    </section>

    <section class="form-section">
      <header class="form-section__head">
        <h2 class="form-section__title">
          <span>{{ t('models.sectionCaps') }}</span>
          <span class="field__req" aria-hidden="true">*</span>
          <CfFieldHelp :text="editor.capabilitiesHintText" />
        </h2>
        <p class="form-section__desc">{{ t('models.capabilitiesBoardHint') }}</p>
      </header>
      <p v-if="!form.provider" class="field__hint">{{ t('models.needVendorFirst') }}</p>
      <div v-else class="roster">
        <div class="roster-add">
          <UInput
            v-model="editor.newModelId"
            class="roster-add__input"
            :placeholder="t('models.catalogAddPh')"
            @keydown.enter.prevent="editor.addRosterModel()"
          />
          <CfButton type="button" tone="secondary" icon="i-lucide-plus" @click="editor.addRosterModel()">
            {{ t('models.rosterAdd') }}
          </CfButton>
          <a
            v-if="editor.vendorDocUrl()"
            class="cap-doc-link"
            :href="editor.vendorDocUrl()"
            :aria-label="t('models.catalogLink')"
            :title="t('models.catalogLink')"
            target="_blank"
            rel="noopener noreferrer"
          >
            <UIcon name="i-lucide-external-link" class="size-3.5" />
          </a>
        </div>
        <div v-if="editor.catalogSuggestions.length" class="roster-suggest">
          <span class="roster-suggest__label">{{ t('models.rosterSuggest') }}</span>
          <button
            v-for="id in editor.catalogSuggestions"
            :key="id"
            type="button"
            class="roster-suggest__item"
            @click="editor.addRosterModel(id)"
          >
            {{ id }}
          </button>
        </div>
        <p v-if="!form.models.length" class="field__hint">{{ t('models.rosterEmpty') }}</p>
        <div v-else class="roster-table-wrap">
          <table class="roster-table">
            <thead>
              <tr>
                <th>{{ t('models.rosterEnabled') }}</th>
                <th>{{ t('models.rosterName') }}</th>
                <th>{{ t('models.capChat') }}</th>
                <th>{{ t('models.capVision') }}</th>
                <th>{{ t('models.capEmbed') }}</th>
                <th>{{ t('models.capRerank') }}</th>
                <th>{{ t('models.capAsr') }}</th>
                <th>{{ t('models.rosterDelete') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in form.models"
                :key="row.model_id"
                :class="{ 'is-off': !row.enabled }"
              >
                <td>
                  <UCheckbox
                    :model-value="row.enabled"
                    :ui="capCheckboxUi"
                    :aria-label="t('models.rosterEnabled')"
                    @update:model-value="(checked: boolean | 'indeterminate') => editor.toggleRosterEnabled(row.model_id, checked === true)"
                  />
                </td>
                <td class="roster-name">{{ row.model_id }}</td>
                <td v-for="cap in rosterCaps" :key="cap">
                  <UCheckbox
                    :model-value="row.capabilities.includes(cap)"
                    :ui="capCheckboxUi"
                    :aria-label="capName(cap)"
                    @update:model-value="(checked: boolean | 'indeterminate') => editor.toggleRosterCap(row.model_id, cap, checked === true)"
                  />
                </td>
                <td>
                  <button
                    type="button"
                    class="roster-delete"
                    :aria-label="t('models.rosterDelete')"
                    :title="t('models.rosterDelete')"
                    @click="editor.askRemoveRosterModel(row.model_id)"
                  >
                    <UIcon name="i-lucide-trash-2" class="size-4" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-for="cap in rosterCaps" :key="`default-${cap}`">
          <div v-if="editor.showDefaultPicker(cap)" class="cap-field roster-default">
            <div class="cap-field-label">
              <span>{{ t('models.defaultCapModel', { cap: capName(cap) }) }}</span>
              <span class="field__req" aria-hidden="true">*</span>
            </div>
            <CfCatalogModelSelect
              v-if="cap === 'chat'"
              v-model="form.default_model"
              :items="editor.defaultSelectItems('chat')"
              :manage="false"
              :pick-ph="t('models.needDefaultModel')"
              :empty-ph="t('models.needDefaultModel')"
              :empty-text="t('models.catalogEmpty')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
            />
            <CfCatalogModelSelect
              v-else-if="cap === 'embedding'"
              v-model="form.embedding_model"
              :items="editor.defaultSelectItems('embedding')"
              :manage="false"
              :pick-ph="t('models.needDefaultModel')"
              :empty-ph="t('models.needDefaultModel')"
              :empty-text="t('models.catalogEmpty')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
            />
            <CfCatalogModelSelect
              v-else-if="cap === 'rerank'"
              v-model="form.rerank_model"
              :items="editor.defaultSelectItems('rerank')"
              :manage="false"
              :pick-ph="t('models.needDefaultModel')"
              :empty-ph="t('models.needDefaultModel')"
              :empty-text="t('models.catalogEmpty')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
            />
            <CfCatalogModelSelect
              v-else-if="cap === 'vision'"
              v-model="form.vision_model"
              :items="editor.defaultSelectItems('vision')"
              :manage="false"
              :pick-ph="t('models.needDefaultModel')"
              :empty-ph="t('models.needDefaultModel')"
              :empty-text="t('models.catalogEmpty')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
            />
            <CfCatalogModelSelect
              v-else
              v-model="form.asr_model"
              :items="editor.defaultSelectItems('asr')"
              :manage="false"
              :pick-ph="t('models.needDefaultModel')"
              :empty-ph="t('models.needDefaultModel')"
              :empty-text="t('models.catalogEmpty')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
            />
          </div>
        </div>
        <div v-if="editor.rosterEndpoints.length" class="roster-endpoints">
          <div v-for="item in editor.rosterEndpoints" :key="item.cap" class="cap-endpoint">
            <span class="cap-endpoint-label">{{ capName(item.cap) }}</span>
            <code class="cap-endpoint-code">
              <span class="cap-endpoint-method">{{ item.method }}</span>
              <span class="cap-endpoint-url">{{ item.url }}</span>
            </code>
          </div>
        </div>
      </div>
    </section>

    <section class="form-section">
      <header class="form-section__head">
        <h2 class="form-section__title">{{ t('models.sectionScope') }}</h2>
        <p class="form-section__desc">{{ t('models.sectionScopeHint') }}</p>
      </header>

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
    </section>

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

const capCheckboxUi = {
  base: 'rounded-sm ring-1 ring-inset ring-[color-mix(in_oklab,var(--cf-ink)_45%,transparent)] bg-[var(--cf-surface-solid,var(--ui-bg-elevated))]',
}

const lockedVendor = computed(() => {
  const preset = props.editor.formPresetList.find(item => item.id === form.provider)
  if (preset) return preset
  const meta = props.editor.getProviderMeta(form.provider)
  return {
    id: form.provider,
    label: meta?.label || props.editor.cardVendorLabel || form.provider,
    icon: meta?.icon || '',
    local: meta?.local,
  }
})

const rosterCaps = ['chat', 'vision', 'embedding', 'rerank', 'asr'] as const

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
  max-width: 960px;
  padding: 16px;
  border: 1px solid var(--cf-line);
  border-radius: 12px;
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
  container-type: inline-size;
}

.form-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-section + .form-section {
  padding-top: 16px;
  border-top: 1px solid var(--cf-line);
}

.form-section__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.form-section__title {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  line-height: 1.3;
  color: var(--cf-ink);
}

.form-section__desc {
  margin: 0;
  font-size: 12px;
  color: var(--cf-ink-soft);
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
  justify-content: flex-start;
  flex-wrap: wrap;
  gap: 4px;
  width: 100%;
  padding-top: 7px;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.3;
  color: var(--cf-ink);
  text-align: left;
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
  background: var(--cf-surface-solid, var(--ui-bg-elevated));
  position: relative;
}

.provider-type-grid.is-locked {
  grid-template-columns: minmax(0, 220px);
}

.provider-type-option:hover {
  border-color: color-mix(in srgb, var(--cf-accent) 50%, var(--cf-line));
  background: color-mix(in srgb, var(--cf-accent) 8%, transparent);
  transform: translateY(-1px);
}

.provider-type-option.is-locked,
.provider-type-option.is-locked:hover {
  cursor: default;
  transform: none;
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

.roster {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.roster-add {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.roster-add__input {
  flex: 1;
  min-width: 0;
}

.roster-suggest {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.roster-suggest__label {
  font-size: 12px;
  color: var(--cf-ink-soft);
}

.roster-suggest__item {
  border: 1px solid var(--cf-line);
  background: var(--cf-surface-solid, var(--ui-bg-elevated));
  color: var(--cf-ink);
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 12px;
  cursor: pointer;
}

.roster-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--cf-line);
  border-radius: 8px;
}

.roster-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;
}

.roster-table th,
.roster-table td {
  padding: 7px 8px;
  border-bottom: 1px solid var(--cf-line);
  text-align: center;
  white-space: nowrap;
}

.roster-table th:nth-child(2),
.roster-table td.roster-name {
  text-align: left;
}

.roster-table tbody tr:last-child td {
  border-bottom: 0;
}

.roster-table tr.is-off {
  opacity: 0.48;
}

.roster-name {
  font-weight: 600;
  color: var(--cf-ink);
}

.roster-delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--cf-ink-soft);
  cursor: pointer;
}

.roster-delete:hover {
  color: var(--cf-danger);
  background: color-mix(in srgb, var(--cf-danger) 10%, transparent);
}

.roster-default {
  max-width: 360px;
}

.roster-endpoints {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cap-board {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cap-section {
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
  overflow: hidden;
}

.cap-section-head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 6px 10px;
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
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 0 8px 8px;
  align-items: start;
}

.cap-card {
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  background: var(--cf-surface-solid, var(--ui-bg-elevated));
  padding: 7px 10px;
  min-width: 0;
}

.cap-cards > .cap-card:only-child {
  grid-column: 1 / -1;
}

.cap-card.is-on {
  border-color: color-mix(in srgb, var(--cf-accent) 40%, var(--cf-line));
}

.cap-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cap-card-name {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--cf-ink);
  cursor: pointer;
}

.cap-card-on {
  margin-left: auto;
  font-size: 11px;
  color: var(--cf-accent-ink, var(--cf-accent));
}

.cap-card-empty {
  margin: 4px 0 0 22px;
  font-size: 12px;
  line-height: 1.3;
  color: var(--cf-ink-soft);
}

.cap-card-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--cf-line);
}

.cap-endpoint {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.cap-endpoint-label {
  font-size: 12px;
  color: var(--cf-ink-soft);
}

.cap-endpoint-code {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--cf-code-bg, #161b22);
  color: var(--cf-code-fg, #e6edf3);
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 11px;
  line-height: 1.45;
}

.cap-endpoint-method {
  flex: none;
  color: var(--cf-code-method, #7ee0c8);
  font-weight: 600;
}

.cap-endpoint-url {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--cf-code-fg, #e6edf3);
}

.cap-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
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

.cap-doc-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-left: auto;
  border-radius: 4px;
  color: var(--cf-ink-soft);
}

.cap-doc-link:hover {
  color: var(--cf-accent);
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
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

  .cap-cards {
    grid-template-columns: 1fr;
  }

  .cap-endpoint-url {
    word-break: break-all;
  }
}
</style>
