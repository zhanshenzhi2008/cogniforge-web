<template>
  <div class="cf-page">
    <div class="cf-page-header kb-detail-header">
      <div class="kb-detail-heading">
        <CfButton
          tone="icon"
          icon="i-lucide-arrow-left"
          :tip="t('common.back')"
          @click="goBack"
        />
        <div class="kb-detail-titles">
          <h1 class="cf-page-title">{{ selectedKB?.name || t('kb.fallbackTitle') }}</h1>
          <p
            class="cf-page-sub"
            :title="selectedKB?.description || t('common.noDesc')"
          >
            {{ selectedKB?.description || t('common.noDesc') }}
          </p>
        </div>
      </div>
    </div>

    <div v-if="pageLoading" class="cf-state">
      <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin" />
      <span>{{ t('common.loading') }}</span>
    </div>

    <div v-else-if="!selectedKB" class="cf-state">
      <UIcon :name="CF_ICONS.knowledgeMissing" class="size-8 opacity-50" />
      <p>{{ t('kb.notFound') }}</p>
      <CfButton tone="secondary" icon="i-lucide-arrow-left" @click="goBack">
        {{ t('common.back') }}
      </CfButton>
    </div>

    <template v-else>
      <UTabs
        v-model="drawerActiveTab"
        :items="drawerTabs"
        class="w-full"
      >
        <template #docs>
          <div class="docs-toolbar">
            <div class="docs-toolbar__left">
              <span class="cf-muted">{{ t('kb.docs', { n: documents.length }) }}</span>
              <span v-if="!isKBOwner" class="cf-muted kb-readonly-hint">{{ t('kb.readOnlyHint') }}</span>
            </div>
            <CfButton
              v-if="isKBOwner"
              tone="primary"
              icon="i-lucide-plus"
              @click="openUploadModal"
            >
              {{ t('kb.addFile') }}
            </CfButton>
          </div>

          <div v-if="docsLoading" class="cf-state cf-state--compact">
            <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
            <span>{{ t('common.loading') }}</span>
          </div>

          <div v-else-if="documents.length === 0" class="cf-state cf-state--compact">
              <UIcon name="i-lucide-file" class="size-7 opacity-50" />
              <p>{{ t('kb.noDocs') }}</p>
            </div>

            <div
              v-else
              class="docs-workspace"
              :class="{
                'docs-workspace--preview': !!previewDoc,
                'docs-workspace--preview-max': !!previewDoc && previewMaximized,
              }"
            >
              <div v-show="!(previewDoc && previewMaximized)" class="docs-list-pane">
                <div class="cf-table-wrap">
                  <table class="cf-data-table">
                    <thead>
                      <tr>
                        <th>{{ t('common.name') }}</th>
                        <th>{{ t('kb.parseStatus') }}</th>
                        <th>{{ t('kb.lifecycleCol') }}</th>
                        <th v-if="!previewDoc">{{ t('kb.chunks') }}</th>
                        <th v-if="!previewDoc">{{ t('kb.size') }}</th>
                        <th v-if="!previewDoc">{{ t('kb.time') }}</th>
                        <th class="cf-col-actions">{{ t('common.actions') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="doc in pagedDocuments"
                        :key="doc.id"
                        class="doc-row"
                        :class="{ 'doc-row--active': previewDoc?.id === doc.id }"
                        @click="openDocPreview(doc)"
                      >
                        <td>
                          <button
                            type="button"
                            class="doc-name-cell doc-name-btn"
                            :title="t('kb.openPreview')"
                            @click.stop="openDocPreview(doc)"
                          >
                            <UIcon :name="getFileIcon(doc.file_type)" class="size-4 shrink-0 opacity-60" />
                            <span class="doc-name">{{ doc.name }}</span>
                          </button>
                        </td>
                        <td>
                          <UBadge size="sm" variant="subtle" :color="docStatusColor(doc.status)">
                            {{ docStatusLabel(doc.status) }}
                          </UBadge>
                        </td>
                        <td>
                          <UBadge size="sm" variant="subtle" :color="lifecycleColor(doc.lifecycle_status)">
                            {{ lifecycleLabel(doc.lifecycle_status) }}
                          </UBadge>
                        </td>
                        <td v-if="!previewDoc" class="cf-muted">{{ doc.chunk_count || '—' }}</td>
                        <td v-if="!previewDoc" class="cf-muted">{{ formatFileSize(doc.file_size) }}</td>
                        <td v-if="!previewDoc" class="cf-muted">{{ d(doc.created_at) }}</td>
                        <td @click.stop>
                          <div v-if="isKBOwner" class="action-btns">
                            <CfButton
                              tone="icon"
                              icon="i-lucide-scan-text"
                              :tip="t('kb.reparse')"
                              @click="handleReparseDoc(doc)"
                            />
                            <CfButton
                              tone="icon-danger"
                              icon="i-lucide-trash-2"
                              :tip="t('common.delete')"
                              @click="askDeleteDoc(doc)"
                            />
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div v-if="documents.length > 0" class="doc-pager">
                  <CfButton tone="secondary" icon="i-lucide-chevron-left" :disabled="docPage <= 1" @click="docPage -= 1">
                    {{ t('common.prev') }}
                  </CfButton>
                  <span class="cf-muted">{{ t('kb.pageOf', { page: docPage, total: docPageCount }) }}</span>
                  <CfButton tone="secondary" icon="i-lucide-chevron-right" :disabled="docPage >= docPageCount" @click="docPage += 1">
                    {{ t('common.next') }}
                  </CfButton>
                </div>
              </div>

              <aside
                v-if="previewDoc"
                class="docs-preview-pane"
                :class="{ 'docs-preview-pane--max': previewMaximized }"
              >
                <div class="preview-toolbar">
                  <div class="preview-title-wrap">
                    <UIcon :name="getFileIcon(previewDoc.file_type)" class="size-4 shrink-0 opacity-70" />
                    <span class="preview-title">{{ previewDoc.name }}</span>
                  </div>
                  <div class="preview-toolbar__actions">
                    <div
                      v-if="previewDoc.previewable && previewDoc.editable"
                      class="preview-mode-switch"
                      role="tablist"
                      :aria-label="t('kb.docViewMode')"
                    >
                      <button
                        type="button"
                        role="tab"
                        class="preview-mode-btn"
                        :class="{ 'preview-mode-btn--active': previewMode === 'preview' }"
                        :aria-selected="previewMode === 'preview'"
                        @click="setPreviewMode('preview')"
                      >
                        {{ t('kb.modePreview') }}
                      </button>
                      <button
                        v-if="isKBOwner && previewDoc.editable"
                        type="button"
                        role="tab"
                        class="preview-mode-btn"
                        :class="{ 'preview-mode-btn--active': previewMode === 'edit' }"
                        :aria-selected="previewMode === 'edit'"
                        @click="setPreviewMode('edit')"
                      >
                        {{ t('kb.modeEdit') }}
                      </button>
                    </div>
                    <CfButton
                      tone="icon"
                      icon="i-lucide-download"
                      :tip="t('kb.download')"
                      :loading="previewDownloading"
                      @click="downloadPreviewDoc"
                    />
                    <CfButton
                      tone="icon"
                      :icon="previewMaximized ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'"
                      :tip="previewMaximized ? t('common.restore') : t('common.maximize')"
                      @click="previewMaximized = !previewMaximized"
                    />
                    <CfButton
                      tone="icon"
                      icon="i-lucide-x"
                      :tip="t('kb.closePreview')"
                      @click="closeDocPreview"
                    />
                  </div>
                </div>
                <div class="preview-meta">
                  <UBadge size="sm" variant="subtle" :color="docStatusColor(previewDoc.status)">
                    {{ docStatusLabel(previewDoc.status) }}
                  </UBadge>
                  <USelect
                    v-model="previewLifecycle"
                    class="w-36"
                    size="sm"
                    :items="lifecycleOptions"
                    value-key="value"
                    :disabled="lifecycleSaving || !isKBOwner"
                    @update:model-value="savePreviewLifecycle"
                  />
                  <USelect
                    v-if="showSecurityLevel"
                    v-model="previewSecurity"
                    class="w-36"
                    size="sm"
                    :items="securityOptions"
                    value-key="value"
                    :disabled="lifecycleSaving || !isKBOwner"
                    @update:model-value="savePreviewSecurity"
                  />
                  <span class="cf-muted">{{ t('kb.chunks') }} {{ previewDoc.chunk_count || 0 }}</span>
                  <span class="cf-muted">{{ formatFileSize(previewDoc.file_size) }}</span>
                  <span v-if="previewDirty" class="preview-dirty">{{ t('kb.unsaved') }}</span>
                </div>
                <div v-if="isKBOwner" class="preview-validity">
                  <div class="field field--compact">
                    <label class="field__label">{{ t('kb.effectiveAt') }}</label>
                    <UInput
                      v-model="previewEffectiveLocal"
                      type="datetime-local"
                      size="sm"
                      class="w-full"
                      :disabled="lifecycleSaving"
                    />
                  </div>
                  <div class="field field--compact">
                    <label class="field__label">{{ t('kb.expireAt') }}</label>
                    <UInput
                      v-model="previewExpireLocal"
                      type="datetime-local"
                      size="sm"
                      class="w-full"
                      :disabled="lifecycleSaving"
                    />
                  </div>
                  <CfButton
                    tone="secondary"
                    size="sm"
                    icon="i-lucide-calendar-check"
                    :loading="lifecycleSaving"
                    :disabled="!validityDirty"
                    @click="savePreviewValidity"
                  >
                    {{ t('kb.saveValidity') }}
                  </CfButton>
                </div>
                <div v-if="previewDoc.error" class="preview-error">{{ previewDoc.error }}</div>
                <div v-if="previewLoading" class="cf-state cf-state--compact">
                  <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
                  <span>{{ t('common.loading') }}</span>
                </div>
                <div v-else-if="!previewDoc.previewable" class="preview-empty">
                  <UIcon name="i-lucide-eye-off" class="size-7 opacity-50" />
                  <p>{{ previewDoc.preview_note || t('kb.previewUnsupported') }}</p>
                  <CfButton
                    tone="secondary"
                    icon="i-lucide-download"
                    :loading="previewDownloading"
                    @click="downloadPreviewDoc"
                  >
                    {{ t('kb.download') }}
                  </CfButton>
                </div>
                <template v-else-if="previewMode === 'edit' && previewDoc.editable">
                  <textarea
                    v-model="previewEditContent"
                    class="preview-editor"
                    :placeholder="t('kb.editPlaceholder')"
                    spellcheck="false"
                  />
                  <div class="preview-edit-bar">
                    <span class="cf-muted">{{ t('kb.editHint') }}</span>
                    <div class="preview-edit-bar__actions">
                      <CfButton tone="secondary" icon="i-lucide-rotate-ccw" :disabled="previewSaving || !previewDirty" @click="resetPreviewEdit">
                        {{ t('common.reset') }}
                      </CfButton>
                      <CfButton
                        tone="primary"
                        icon="i-lucide-save"
                        :loading="previewSaving"
                        :disabled="!previewDirty"
                        @click="savePreviewEdit"
                      >
                        {{ t('common.save') }}
                      </CfButton>
                    </div>
                  </div>
                </template>
                <template v-else>
                  <p v-if="previewDoc.truncated" class="preview-truncated">{{ previewDoc.preview_note || t('kb.previewTruncated') }}</p>
                  <div
                    v-if="previewDoc.file_type === 'md'"
                    class="preview-body preview-body--md chat-markdown"
                    v-html="renderPreviewMarkdown(previewDisplayContent)"
                  />
                  <pre v-else class="preview-body preview-body--plain">{{ previewDisplayContent }}</pre>
                </template>
              </aside>
            </div>
          </template>

          <template #search>
            <div class="search-panel">
              <div class="search-compose">
                <div class="search-compose__bar">
                  <button
                    type="button"
                    class="search-mode-chip"
                    :aria-label="t('kb.searchSettings')"
                    @click="openSearchSettings"
                  >
                    <UIcon :name="searchModeIcon(searchMode)" class="size-3.5 shrink-0" />
                    <span>{{ searchModeLabel(searchMode) }}</span>
                    <UIcon name="i-lucide-sliders-horizontal" class="size-3.5 shrink-0 opacity-70" />
                  </button>
                  <CfFieldHelp :text="t('kb.searchQueryTip')" />
                </div>
                <UTextarea
                  v-model="searchQuery"
                  class="search-textarea"
                  :rows="4"
                  autoresize
                  :placeholder="t('kb.searchPh')"
                  @keydown="onSearchKeydown"
                />
              </div>
              <div class="search-toolbar">
                <span class="search-toolbar__meta cf-muted">
                  {{ t('kb.searchTestMeta', { mode: searchModeLabel(searchMode), k: searchTopK }) }}
                  <template v-if="searchIncludeDrafts || searchIgnoreValidity">
                    · {{ searchDebugFlagsLabel }}
                  </template>
                </span>
                <div class="search-actions">
                  <CfButton tone="secondary" icon="i-lucide-eraser" @click="clearSearch">
                    {{ t('kb.clear') }}
                  </CfButton>
                  <CfButton
                    tone="primary"
                    icon="i-lucide-play"
                    :loading="searchLoading"
                    @click="handleSearch"
                  >
                    {{ t('kb.search') }}
                  </CfButton>
                </div>
              </div>
            </div>

            <div v-if="searchResults.length > 0" class="search-results">
              <div class="results-header">
                <span>{{ t('kb.searchHits', { n: searchResults.length }) }}</span>
                <span class="cf-muted">{{ t('kb.searchMs', { ms: searchDuration }) }}</span>
              </div>

              <div v-for="result in searchResults" :key="result.chunk_id" class="result-item">
                <div class="result-header">
                  <span class="result-doc-name">{{ result.document_name }}</span>
                  <UBadge size="sm" variant="subtle" :color="getScoreColor(result.score)">
                    {{ t('kb.score', { n: (result.score * 100).toFixed(1) }) }}
                  </UBadge>
                </div>
                <div class="result-content">{{ result.content }}</div>
              </div>
            </div>

            <div v-else-if="!searchLoading && hasSearched" class="cf-state cf-state--compact">
              <UIcon name="i-lucide-search-x" class="size-7 opacity-50" />
              <p>{{ t('kb.noHits') }}</p>
            </div>
          </template>

          <template #settings>
            <div class="settings-panel" :class="{ 'settings-panel--readonly': !isKBOwner }">
              <section class="settings-section" :inert="!isKBOwner || undefined">
                <h3 class="settings-section__title">{{ t('kb.settingsSearchMode') }}</h3>
                <p class="settings-section__desc">{{ t('kb.settingsSearchModeDesc') }}</p>
                <div class="search-mode-list" role="radiogroup" :aria-label="t('kb.settingsSearchMode')">
                  <label
                    class="search-mode-card"
                    :class="{ 'search-mode-card--on': settingsForm.search_mode === 'semantic' }"
                  >
                    <input
                      v-model="settingsForm.search_mode"
                      class="search-mode-card__radio"
                      type="radio"
                      name="kb-search-mode"
                      value="semantic"
                    >
                    <div class="search-mode-card__body">
                      <div class="search-mode-card__head">
                        <span class="search-mode-card__title">{{ t('kb.searchModeSemantic') }}</span>
                        <span class="search-mode-card__hint">{{ t('kb.searchModeSemanticDesc') }}</span>
                      </div>
                      <div class="search-mode-card__params" @click.stop>
                        <div class="search-mode-card__param">
                          <span class="search-mode-card__param-label">{{ t('kb.ragTopK') }}</span>
                          <UInput
                            v-model.number="settingsForm.rag_top_k_semantic"
                            type="number"
                            :min="1"
                            :max="20"
                            size="sm"
                          />
                        </div>
                        <div class="search-mode-card__param">
                          <span class="search-mode-card__param-label">{{ t('kb.ragMinScore') }}</span>
                          <UInput
                            v-model.number="settingsForm.rag_min_score_semantic"
                            type="number"
                            :min="0"
                            :max="1"
                            :step="0.05"
                            size="sm"
                          />
                        </div>
                      </div>
                      <div class="search-mode-card__rerank" @click.stop>
                        <span>{{ t('kb.rerankEnable') }}</span>
                        <USwitch v-model="settingsForm.rerank_semantic" size="sm" />
                      </div>
                      <div v-if="settingsForm.rerank_semantic" class="search-mode-card__rerank-model" @click.stop>
                        <span class="search-mode-card__param-label">{{ t('kb.rerankModel') }}</span>
                        <USelect
                          v-model="settingsForm.rerank_provider_semantic"
                          :items="rerankProviderOptions"
                          value-key="value"
                          :placeholder="rerankSelectPlaceholder"
                          class="w-full"
                          :disabled="!rerankProviderOptions.length"
                        />
                      </div>
                    </div>
                  </label>
                  <label
                    class="search-mode-card"
                    :class="{ 'search-mode-card--on': settingsForm.search_mode === 'keyword' }"
                  >
                    <input
                      v-model="settingsForm.search_mode"
                      class="search-mode-card__radio"
                      type="radio"
                      name="kb-search-mode"
                      value="keyword"
                    >
                    <div class="search-mode-card__body">
                      <div class="search-mode-card__head">
                        <span class="search-mode-card__title">{{ t('kb.searchModeKeyword') }}</span>
                        <span class="search-mode-card__hint">{{ t('kb.searchModeKeywordDesc') }}</span>
                      </div>
                      <div class="search-mode-card__params" @click.stop>
                        <div class="search-mode-card__param">
                          <span class="search-mode-card__param-label">{{ t('kb.ragTopK') }}</span>
                          <UInput
                            v-model.number="settingsForm.rag_top_k_keyword"
                            type="number"
                            :min="1"
                            :max="20"
                            size="sm"
                          />
                        </div>
                        <div class="search-mode-card__param">
                          <span class="search-mode-card__param-label">{{ t('kb.ragMinScore') }}</span>
                          <UInput
                            v-model.number="settingsForm.rag_min_score_keyword"
                            type="number"
                            :min="0"
                            :max="1"
                            :step="0.05"
                            size="sm"
                          />
                        </div>
                      </div>
                      <div class="search-mode-card__rerank" @click.stop>
                        <span>{{ t('kb.rerankEnable') }}</span>
                        <USwitch v-model="settingsForm.rerank_keyword" size="sm" />
                      </div>
                      <div v-if="settingsForm.rerank_keyword" class="search-mode-card__rerank-model" @click.stop>
                        <span class="search-mode-card__param-label">{{ t('kb.rerankModel') }}</span>
                        <USelect
                          v-model="settingsForm.rerank_provider_keyword"
                          :items="rerankProviderOptions"
                          value-key="value"
                          :placeholder="rerankSelectPlaceholder"
                          class="w-full"
                          :disabled="!rerankProviderOptions.length"
                        />
                      </div>
                    </div>
                  </label>
                  <label
                    class="search-mode-card"
                    :class="{ 'search-mode-card--on': settingsForm.search_mode === 'hybrid' }"
                  >
                    <input
                      v-model="settingsForm.search_mode"
                      class="search-mode-card__radio"
                      type="radio"
                      name="kb-search-mode"
                      value="hybrid"
                    >
                    <div class="search-mode-card__body">
                      <div class="search-mode-card__head">
                        <span class="search-mode-card__title">{{ t('kb.searchModeHybrid') }}</span>
                        <span class="search-mode-card__hint">{{ t('kb.searchModeHybridDesc') }}</span>
                      </div>
                      <div class="search-mode-card__params" @click.stop>
                        <div class="search-mode-card__param">
                          <span class="search-mode-card__param-label">{{ t('kb.ragTopK') }}</span>
                          <UInput
                            v-model.number="settingsForm.rag_top_k_hybrid"
                            type="number"
                            :min="1"
                            :max="20"
                            size="sm"
                          />
                        </div>
                        <div class="search-mode-card__param">
                          <span class="search-mode-card__param-label">{{ t('kb.ragMinScore') }}</span>
                          <UInput
                            v-model.number="settingsForm.rag_min_score_hybrid"
                            type="number"
                            :min="0"
                            :max="1"
                            :step="0.05"
                            size="sm"
                          />
                        </div>
                      </div>
                      <div class="hybrid-weight" @click.stop>
                        <div
                          class="hybrid-weight__track"
                          :style="{ '--semantic-pct': `${Math.round(settingsForm.hybrid_semantic_weight * 100)}%` }"
                        >
                          <input
                            v-model.number="settingsForm.hybrid_semantic_weight"
                            class="hybrid-weight__range"
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            :aria-label="t('kb.hybridWeight')"
                          >
                        </div>
                        <div class="hybrid-weight__labels">
                          <span class="hybrid-weight__semantic">
                            {{ t('kb.hybridWeightSemantic') }} {{ formatHybridWeight(settingsForm.hybrid_semantic_weight) }}
                          </span>
                          <span class="hybrid-weight__keyword">
                            {{ formatHybridWeight(1 - settingsForm.hybrid_semantic_weight) }} {{ t('kb.hybridWeightKeyword') }}
                          </span>
                        </div>
                      </div>
                      <div class="search-mode-card__rerank" @click.stop>
                        <span>{{ t('kb.rerankEnable') }}</span>
                        <USwitch v-model="settingsForm.rerank_hybrid" size="sm" />
                      </div>
                      <div v-if="settingsForm.rerank_hybrid" class="search-mode-card__rerank-model" @click.stop>
                        <span class="search-mode-card__param-label">{{ t('kb.rerankModel') }}</span>
                        <USelect
                          v-model="settingsForm.rerank_provider_hybrid"
                          :items="rerankProviderOptions"
                          value-key="value"
                          :placeholder="rerankSelectPlaceholder"
                          class="w-full"
                          :disabled="!rerankProviderOptions.length"
                        />
                      </div>
                    </div>
                  </label>
                </div>
              </section>

              <section class="settings-section">
                <h3 class="settings-section__title">{{ t('kb.settingsMmr') }}</h3>
                <p class="settings-section__desc">{{ t('kb.settingsMmrDesc') }}</p>
                <div class="search-mode-card search-mode-card--on" style="margin: 0;">
                  <div class="search-mode-card__body">
                    <div class="search-mode-card__rerank">
                      <span>{{ t('kb.mmrEnable') }}</span>
                      <USwitch v-model="settingsForm.mmr_enabled" size="sm" />
                    </div>
                    <div v-if="settingsForm.mmr_enabled" class="search-mode-card__params">
                      <div class="search-mode-card__param" style="grid-column: 1 / -1;">
                        <span class="search-mode-card__param-label">{{ t('kb.mmrLambda') }}</span>
                        <UInput
                          v-model.number="settingsForm.mmr_lambda"
                          type="number"
                          :min="0"
                          :max="1"
                          :step="0.05"
                          size="sm"
                        />
                      </div>
                      <p class="settings-section__desc" style="margin: 0; grid-column: 1 / -1;">
                        {{ t('kb.mmrLambdaHint') }}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section class="settings-section">
                <h3 class="settings-section__title">{{ t('kb.settingsAccess') }}</h3>
                <p class="settings-section__desc">{{ t('kb.settingsAccessDesc') }}</p>
                <p v-if="!isKBOwner" class="settings-section__desc">{{ t('kb.readOnlyHint') }}</p>
                <div class="search-mode-list" role="radiogroup" :aria-label="t('kb.visibility')">
                  <label
                    class="search-mode-card"
                    :class="{ 'search-mode-card--on': settingsForm.visibility === 'private' }"
                  >
                    <input
                      v-model="settingsForm.visibility"
                      class="search-mode-card__radio"
                      type="radio"
                      name="kb-visibility"
                      value="private"
                      :disabled="!isKBOwner"
                    >
                    <div class="search-mode-card__body">
                      <span class="search-mode-card__title">{{ t('kb.visibilityPrivate') }}</span>
                    </div>
                  </label>
                  <label
                    class="search-mode-card"
                    :class="{ 'search-mode-card--on': settingsForm.visibility === 'org' }"
                  >
                    <input
                      v-model="settingsForm.visibility"
                      class="search-mode-card__radio"
                      type="radio"
                      name="kb-visibility"
                      value="org"
                      :disabled="!isKBOwner"
                    >
                    <div class="search-mode-card__body">
                      <span class="search-mode-card__title">{{ t('kb.visibilityOrg') }}</span>
                      <p class="search-mode-card__desc">{{ t('kb.visibilityNote') }}</p>
                    </div>
                  </label>
                </div>
              </section>

              <section class="settings-section" :inert="!isKBOwner || undefined">
                <h3 class="settings-section__title">{{ t('kb.settingsValidity') }}</h3>
                <p class="settings-section__desc">{{ t('kb.settingsValidityDesc') }}</p>
                <div class="preview-validity">
                  <div class="field field--compact">
                    <label class="field__label">{{ t('kb.effectiveAt') }}</label>
                    <UInput
                      v-model="settingsForm.effective_local"
                      type="datetime-local"
                      size="sm"
                      class="w-full"
                      :disabled="!isKBOwner || settingsSaving"
                    />
                  </div>
                  <div class="field field--compact">
                    <label class="field__label">{{ t('kb.expireAt') }}</label>
                    <UInput
                      v-model="settingsForm.expire_local"
                      type="datetime-local"
                      size="sm"
                      class="w-full"
                      :disabled="!isKBOwner || settingsSaving"
                    />
                  </div>
                </div>
              </section>

              <div v-if="isKBOwner" class="settings-actions">
                <CfButton
                  tone="primary"
                  icon="i-lucide-save"
                  :loading="settingsSaving"
                  @click="saveKBSettings"
                >
                  {{ t('common.save') }}
                </CfButton>
              </div>
            </div>
          </template>

        </UTabs>

    <USlideover
      v-model:open="searchSettingsOpen"
      :title="t('kb.searchSettings')"
      :description="t('kb.searchSettingsDesc')"
      :ui="{ content: 'max-w-md w-full' }"
    >
      <template #body>
        <div class="search-settings">
          <section class="settings-section">
            <h3 class="settings-section__title">{{ t('kb.settingsSearchMode') }}</h3>
            <div class="search-mode-list" role="radiogroup" :aria-label="t('kb.settingsSearchMode')">
              <label
                class="search-mode-card"
                :class="{ 'search-mode-card--on': searchDraft.mode === 'semantic' }"
              >
                <input
                  v-model="searchDraft.mode"
                  class="search-mode-card__radio"
                  type="radio"
                  name="kb-search-test-mode"
                  value="semantic"
                >
                <div class="search-mode-card__body">
                  <div class="search-mode-card__head">
                    <span class="search-mode-card__title">
                      <UIcon :name="searchModeIcon('semantic')" class="size-4" />
                      {{ t('kb.searchModeSemantic') }}
                    </span>
                    <span class="search-mode-card__hint">{{ t('kb.searchModeSemanticDesc') }}</span>
                  </div>
                  <template v-if="searchDraft.mode === 'semantic'">
                    <div class="search-mode-card__params" @click.stop>
                      <div class="search-mode-card__param">
                        <span class="search-mode-card__param-label">{{ t('kb.ragTopK') }}</span>
                        <UInput v-model.number="searchDraft.top_k_semantic" type="number" :min="1" :max="20" size="sm" />
                      </div>
                      <div class="search-mode-card__param">
                        <span class="search-mode-card__param-label">{{ t('kb.ragMinScore') }}</span>
                        <UInput
                          v-model.number="searchDraft.min_score_semantic"
                          type="number"
                          :min="0"
                          :max="1"
                          :step="0.05"
                          size="sm"
                        />
                      </div>
                    </div>
                    <div class="search-mode-card__rerank" @click.stop>
                      <span>{{ t('kb.rerankEnable') }}</span>
                      <USwitch v-model="searchDraft.rerank" size="sm" />
                    </div>
                    <div v-if="searchDraft.rerank" class="search-mode-card__rerank-model" @click.stop>
                      <span class="search-mode-card__param-label">{{ t('kb.rerankModel') }}</span>
                      <USelect
                        v-model="searchDraft.rerank_provider_id"
                        :items="rerankProviderOptions"
                        value-key="value"
                        :placeholder="rerankSelectPlaceholder"
                        class="w-full"
                        :disabled="!rerankProviderOptions.length"
                      />
                    </div>
                  </template>
                </div>
              </label>
              <label
                class="search-mode-card"
                :class="{ 'search-mode-card--on': searchDraft.mode === 'keyword' }"
              >
                <input
                  v-model="searchDraft.mode"
                  class="search-mode-card__radio"
                  type="radio"
                  name="kb-search-test-mode"
                  value="keyword"
                >
                <div class="search-mode-card__body">
                  <div class="search-mode-card__head">
                    <span class="search-mode-card__title">
                      <UIcon :name="searchModeIcon('keyword')" class="size-4" />
                      {{ t('kb.searchModeKeyword') }}
                    </span>
                    <span class="search-mode-card__hint">{{ t('kb.searchModeKeywordDesc') }}</span>
                  </div>
                  <template v-if="searchDraft.mode === 'keyword'">
                    <div class="search-mode-card__params" @click.stop>
                      <div class="search-mode-card__param">
                        <span class="search-mode-card__param-label">{{ t('kb.ragTopK') }}</span>
                        <UInput v-model.number="searchDraft.top_k_keyword" type="number" :min="1" :max="20" size="sm" />
                      </div>
                      <div class="search-mode-card__param">
                        <span class="search-mode-card__param-label">{{ t('kb.ragMinScore') }}</span>
                        <UInput
                          v-model.number="searchDraft.min_score_keyword"
                          type="number"
                          :min="0"
                          :max="1"
                          :step="0.05"
                          size="sm"
                        />
                      </div>
                    </div>
                    <div class="search-mode-card__rerank" @click.stop>
                      <span>{{ t('kb.rerankEnable') }}</span>
                      <USwitch v-model="searchDraft.rerank" size="sm" />
                    </div>
                    <div v-if="searchDraft.rerank" class="search-mode-card__rerank-model" @click.stop>
                      <span class="search-mode-card__param-label">{{ t('kb.rerankModel') }}</span>
                      <USelect
                        v-model="searchDraft.rerank_provider_id"
                        :items="rerankProviderOptions"
                        value-key="value"
                        :placeholder="rerankSelectPlaceholder"
                        class="w-full"
                        :disabled="!rerankProviderOptions.length"
                      />
                    </div>
                  </template>
                </div>
              </label>
              <label
                class="search-mode-card"
                :class="{ 'search-mode-card--on': searchDraft.mode === 'hybrid' }"
              >
                <input
                  v-model="searchDraft.mode"
                  class="search-mode-card__radio"
                  type="radio"
                  name="kb-search-test-mode"
                  value="hybrid"
                >
                <div class="search-mode-card__body">
                  <div class="search-mode-card__head">
                    <span class="search-mode-card__title">
                      <UIcon :name="searchModeIcon('hybrid')" class="size-4" />
                      {{ t('kb.searchModeHybrid') }}
                    </span>
                    <span class="search-mode-card__hint">{{ t('kb.searchModeHybridDesc') }}</span>
                  </div>
                  <template v-if="searchDraft.mode === 'hybrid'">
                    <div class="search-mode-card__params" @click.stop>
                      <div class="search-mode-card__param">
                        <span class="search-mode-card__param-label">{{ t('kb.ragTopK') }}</span>
                        <UInput v-model.number="searchDraft.top_k_hybrid" type="number" :min="1" :max="20" size="sm" />
                      </div>
                      <div class="search-mode-card__param">
                        <span class="search-mode-card__param-label">{{ t('kb.ragMinScore') }}</span>
                        <UInput
                          v-model.number="searchDraft.min_score_hybrid"
                          type="number"
                          :min="0"
                          :max="1"
                          :step="0.05"
                          size="sm"
                        />
                      </div>
                    </div>
                    <div class="hybrid-weight" @click.stop>
                      <div
                        class="hybrid-weight__track"
                        :style="{ '--semantic-pct': `${Math.round(searchDraft.hybrid_semantic_weight * 100)}%` }"
                      >
                        <input
                          v-model.number="searchDraft.hybrid_semantic_weight"
                          class="hybrid-weight__range"
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          :aria-label="t('kb.hybridWeight')"
                        >
                      </div>
                      <div class="hybrid-weight__labels">
                        <span class="hybrid-weight__semantic">
                          {{ t('kb.hybridWeightSemantic') }} {{ formatHybridWeight(searchDraft.hybrid_semantic_weight) }}
                        </span>
                        <span class="hybrid-weight__keyword">
                          {{ formatHybridWeight(1 - searchDraft.hybrid_semantic_weight) }} {{ t('kb.hybridWeightKeyword') }}
                        </span>
                      </div>
                    </div>
                    <div class="search-mode-card__rerank" @click.stop>
                      <span>{{ t('kb.rerankEnable') }}</span>
                      <USwitch v-model="searchDraft.rerank" size="sm" />
                    </div>
                    <div v-if="searchDraft.rerank" class="search-mode-card__rerank-model" @click.stop>
                      <span class="search-mode-card__param-label">{{ t('kb.rerankModel') }}</span>
                      <USelect
                        v-model="searchDraft.rerank_provider_id"
                        :items="rerankProviderOptions"
                        value-key="value"
                        :placeholder="rerankSelectPlaceholder"
                        class="w-full"
                        :disabled="!rerankProviderOptions.length"
                      />
                    </div>
                  </template>
                </div>
              </label>
            </div>
          </section>
          <section class="settings-section">
            <h3 class="settings-section__title">{{ t('kb.searchDebugFilters') }}</h3>
            <p class="settings-section__desc">{{ t('kb.searchDebugFiltersDesc') }}</p>
            <div class="search-debug-row">
              <div class="search-debug-row__text">
                <span>{{ t('kb.includeDrafts') }}</span>
                <span class="search-debug-row__hint">{{ t('kb.includeDraftsHint') }}</span>
              </div>
              <USwitch v-model="searchDraft.include_drafts" size="sm" />
            </div>
            <div class="search-debug-row">
              <div class="search-debug-row__text">
                <span>{{ t('kb.ignoreValidity') }}</span>
                <span class="search-debug-row__hint">{{ t('kb.ignoreValidityHint') }}</span>
              </div>
              <USwitch v-model="searchDraft.ignore_validity" size="sm" />
            </div>
          </section>
        </div>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="secondary" @click="searchSettingsOpen = false">{{ t('common.cancel') }}</CfButton>
            <CfButton tone="primary" icon="i-lucide-check" @click="applySearchSettings">
              {{ t('common.save') }}
            </CfButton>
          </div>
        </div>
      </template>
    </USlideover>

    <CfModal
      v-model:open="uploadModalVisible"
      :title="t('kb.addFile')"
      :description="t('kb.uploadModalDesc')"
      :ui="{ content: 'sm:max-w-5xl' }"
      @update:open="onUploadModalOpen"
    >
      <template #body>
        <div class="upload-panel upload-panel--modal">
          <div class="upload-panel__head">
            <nav class="upload-stepper" :aria-label="t('kb.uploadSteps')">
              <ol class="upload-stepper__list">
                <li
                  class="upload-stepper__item"
                  :class="{
                    'upload-stepper__item--on': uploadStep === 1,
                    'upload-stepper__item--done': uploadStep > 1,
                  }"
                >
                  <button
                    type="button"
                    class="upload-stepper__btn"
                    :aria-current="uploadStep === 1 ? 'step' : undefined"
                    @click="goUploadStep(1)"
                  >
                    <span class="upload-stepper__index" aria-hidden="true">
                      <UIcon v-if="uploadStep > 1" name="i-lucide-check" class="size-3.5" />
                      <template v-else>1</template>
                    </span>
                    <span class="upload-stepper__text">
                      <span class="upload-stepper__title">{{ t('kb.uploadStepSource') }}</span>
                      <span class="upload-stepper__desc">{{ t('kb.uploadStepSourceDesc') }}</span>
                    </span>
                  </button>
                </li>
                <li class="upload-stepper__rail" aria-hidden="true" />
                <li
                  class="upload-stepper__item"
                  :class="{
                    'upload-stepper__item--on': uploadStep === 2,
                    'upload-stepper__item--done': uploadStep > 2,
                    'upload-stepper__item--locked': uploadStep === 1 && !uploadItems.length,
                  }"
                >
                  <button
                    type="button"
                    class="upload-stepper__btn"
                    :aria-current="uploadStep === 2 ? 'step' : undefined"
                    :disabled="uploadStep === 1 && !uploadItems.length"
                    @click="goUploadStep(2)"
                  >
                    <span class="upload-stepper__index" aria-hidden="true">
                      <UIcon v-if="uploadStep > 2" name="i-lucide-check" class="size-3.5" />
                      <template v-else>2</template>
                    </span>
                    <span class="upload-stepper__text">
                      <span class="upload-stepper__title">{{ t('kb.uploadStepParse') }}</span>
                      <span class="upload-stepper__desc">{{ t('kb.uploadStepParseDesc') }}</span>
                    </span>
                  </button>
                </li>
                <li class="upload-stepper__rail" aria-hidden="true" />
                <li
                  class="upload-stepper__item"
                  :class="{
                    'upload-stepper__item--on': uploadStep === 3,
                    'upload-stepper__item--locked': uploadStep < 3 && !uploadItems.length,
                  }"
                >
                  <button
                    type="button"
                    class="upload-stepper__btn"
                    :aria-current="uploadStep === 3 ? 'step' : undefined"
                    :disabled="!uploadItems.length || (uploadStep === 1)"
                    @click="goUploadStep(3)"
                  >
                    <span class="upload-stepper__index" aria-hidden="true">3</span>
                    <span class="upload-stepper__text">
                      <span class="upload-stepper__title">{{ t('kb.uploadStepConfirm') }}</span>
                      <span class="upload-stepper__desc">{{ t('kb.uploadStepConfirmDesc') }}</span>
                    </span>
                  </button>
                </li>
              </ol>
            </nav>
          </div>

          <!-- Step 1: data source -->
          <div v-if="uploadStep === 1" class="source-step">
            <div class="source-tabs" role="tablist">
              <button
                v-for="tab in sourceTabs"
                :key="tab.value"
                type="button"
                role="tab"
                class="source-tabs__btn"
                :class="{ 'source-tabs__btn--on': dataSourceKind === tab.value }"
                :aria-selected="dataSourceKind === tab.value"
                @click="dataSourceKind = tab.value"
              >
                <UIcon :name="tab.icon" class="size-4" />
                {{ tab.label }}
              </button>
            </div>

            <div v-if="dataSourceKind === 'local'" class="source-pane">
              <UFileUpload
                v-model="uploadFiles"
                multiple
                accept=".pdf,.txt,.md,.docx,.html,.zip,.mp3,.wav,.m4a,.ogg,.flac,.mp4,.webm,.mov"
                icon="i-lucide-cloud-upload"
                file-icon="i-lucide-file-text"
                :file-image="false"
                :label="t('kb.uploadLabel')"
                :description="t('kb.uploadDesc')"
                layout="list"
              />
            </div>

            <div v-else-if="dataSourceKind === 'web'" class="source-pane">
              <p class="source-pane__hint">{{ t('kb.sourceWebHint') }}</p>
              <div class="source-form">
                <div class="field">
                  <label class="field__label">{{ t('kb.sourceWebUrl') }}</label>
                  <UInput v-model="webForm.url" :placeholder="t('kb.sourceWebUrlPh')" />
                </div>
                <div class="field">
                  <label class="field__label">{{ t('kb.sourceWebName') }}</label>
                  <UInput v-model="webForm.name" :placeholder="t('kb.sourceWebNamePh')" />
                </div>
                <div class="field">
                  <label class="field__label">{{ t('kb.sourceWebEngine') }}</label>
                  <USelect
                    v-model="webForm.engine"
                    :items="webEngineOptions"
                    value-key="value"
                    class="w-full"
                  />
                </div>
                <CfButton tone="secondary" icon="i-lucide-plus" @click="addWebItem">
                  {{ t('kb.sourceAdd') }}
                </CfButton>
              </div>
            </div>

            <div v-else class="source-pane">
              <p class="source-pane__hint">{{ t('kb.sourceTextHint') }}</p>
              <div class="source-form source-form--text">
                <div class="field">
                  <label class="field__label">{{ t('kb.sourceTextName') }}</label>
                  <UInput v-model="textForm.name" :placeholder="t('kb.sourceTextNamePh')" />
                </div>
                <div class="field">
                  <label class="field__label">{{ t('kb.sourceTextFormat') }}</label>
                  <USelect
                    v-model="textForm.format"
                    :items="textFormatOptions"
                    value-key="value"
                    class="w-full"
                  />
                </div>
                <div class="field field--full">
                  <label class="field__label">{{ t('kb.sourceTextContent') }}</label>
                  <UTextarea
                    v-model="textForm.content"
                    :rows="8"
                    :placeholder="t('kb.sourceTextContentPh')"
                    class="w-full"
                  />
                </div>
                <CfButton tone="secondary" icon="i-lucide-plus" @click="addTextItem">
                  {{ t('kb.sourceAdd') }}
                </CfButton>
              </div>
            </div>

            <div v-if="uploadItems.length" class="source-queue">
              <p class="source-queue__title">{{ t('kb.sourceQueue', { n: uploadItems.length }) }}</p>
              <ul class="upload-confirm-table upload-confirm-table--compact">
                <li
                  v-for="item in uploadItems"
                  :key="item.id"
                  class="upload-confirm-row"
                  :class="{ 'upload-confirm-row--bad': item.file && item.file.size > MAX_UPLOAD_BYTES }"
                >
                  <div class="upload-confirm-row__main">
                    <span class="upload-confirm-row__name">{{ item.name }}</span>
                    <span class="upload-confirm-row__meta">{{ sourceKindLabel(item.source) }}{{ itemMeta(item) }}</span>
                  </div>
                  <CfButton
                    tone="icon-danger"
                    icon="i-lucide-trash-2"
                    :tip="t('common.delete')"
                    @click="removeUploadItem(item.id)"
                  />
                </li>
              </ul>
            </div>
          </div>

          <!-- Step 2: parse -->
          <div v-else-if="uploadStep === 2" class="parse-step">
            <p class="parse-step__hint">{{ t('kb.parseHint', { n: uploadItems.length }) }}</p>
            <ul v-if="uploadItems.length" class="upload-file-list">
              <li
                v-for="item in uploadItems"
                :key="item.id"
                class="upload-file-list__item"
                :class="{ 'upload-file-list__item--bad': item.file && item.file.size > MAX_UPLOAD_BYTES }"
              >
                <span class="upload-file-list__name">{{ item.name }}</span>
                <span>{{ sourceKindLabel(item.source) }}{{ itemMeta(item) }}</span>
              </li>
            </ul>
            <p v-if="chunkPreviewError" class="field__error" role="alert">{{ chunkPreviewError }}</p>
            <div v-if="splitRecommendLoading" class="cf-muted">{{ t('kb.splitRecommendLoading') }}</div>
            <div v-else-if="splitRecommendations.length" class="split-recommend">
              <div class="field__label">
                <span>{{ t('kb.splitRecommend') }}</span>
                <CfFieldHelp :text="t('kb.splitRecommendTip')" />
              </div>
              <ul class="split-recommend__list">
                <li
                  v-for="(rec, idx) in splitRecommendations"
                  :key="rec.split_mode + idx"
                  class="split-recommend__item"
                  :class="{ 'split-recommend__item--active': parseForm.split_mode === rec.split_mode }"
                >
                  <button type="button" class="split-recommend__btn" @click="applyRecommendation(rec)">
                    <span class="split-recommend__title">
                      {{ splitModeLabel(rec.split_mode) }}
                      <span v-if="idx === 0" class="split-recommend__badge">{{ t('kb.applyRecommend') }}</span>
                    </span>
                    <span class="split-recommend__reason">{{ rec.reason }}</span>
                  </button>
                </li>
              </ul>
            </div>
            <div v-if="splitCompare?.comparisons?.length" class="split-compare">
              <div class="field__label">{{ t('kb.splitCompare') }}</div>
              <div class="split-compare__row">
                <button
                  v-for="cmp in splitCompare.comparisons"
                  :key="cmp.split_mode"
                  type="button"
                  class="split-compare__card"
                  :class="{ 'split-compare__card--active': parseForm.split_mode === cmp.split_mode }"
                  @click="selectCompareMode(cmp.split_mode)"
                >
                  <strong>{{ splitModeLabel(cmp.split_mode) }}</strong>
                  <span class="cf-muted">
                    {{ t('kb.splitCompareHint', {
                      chunks: cmp.total_chunks,
                      avg: cmp.metrics?.avg_chars ?? 0,
                      ratio: cmp.metrics?.overlap_ratio ?? 0,
                    }) }}
                  </span>
                </button>
              </div>
            </div>
            <div class="parse-grid">
              <div class="field">
                <label class="field__label">
                  <span>{{ t('kb.splitMode') }}</span>
                  <CfFieldHelp :text="t('kb.splitModeTip')" />
                </label>
                <USelect
                  v-model="parseForm.split_mode"
                  :items="splitModeOptions"
                  value-key="value"
                  class="w-full"
                />
              </div>
              <div class="field">
                <label class="field__label">
                  <span>{{ t('kb.chunkSize') }}</span>
                  <CfFieldHelp :text="t('kb.chunkSizeTip')" />
                </label>
                <UInput v-model.number="parseForm.chunk_size" type="number" :min="64" :max="4000" />
              </div>
              <div class="field">
                <label class="field__label">
                  <span>{{ t('kb.chunkOverlap') }}</span>
                  <CfFieldHelp :text="t('kb.chunkOverlapTip')" />
                </label>
                <UInput v-model.number="parseForm.chunk_overlap" type="number" :min="0" :max="2000" />
              </div>
              <div v-if="parseForm.split_mode === 'separator'" class="field">
                <label class="field__label">
                  <span>{{ t('kb.splitSeparator') }}</span>
                  <CfFieldHelp :text="t('kb.splitSeparatorTip')" />
                </label>
                <UInput v-model="parseForm.split_separator" :placeholder="t('kb.splitSeparatorPh')" />
              </div>
            </div>
            <div class="parse-preview-actions">
              <CfButton
                tone="secondary"
                icon="i-lucide-eye"
                :loading="chunkPreviewLoading"
                :disabled="!previewableItem || !!oversizedFile()"
                @click="handlePreviewChunks"
              >
                {{ t('kb.previewChunks') }}
              </CfButton>
              <span v-if="!previewableItem && uploadItems.length" class="cf-muted">
                {{ previewUnavailableHint }}
              </span>
              <span v-if="chunkPreviewPhase" class="cf-muted">{{ chunkPreviewPhase }}</span>
              <span v-if="chunkPreview" class="cf-muted">
                {{ t('kb.previewSummary', { total: chunkPreview.total_chunks, chars: chunkPreview.char_count }) }}
              </span>
              <span v-if="chunkPreview?.metrics" class="cf-muted">
                {{ t('kb.previewMetrics', {
                  avg: chunkPreview.metrics.avg_chars ?? 0,
                  pairs: chunkPreview.metrics.overlapping_pairs ?? 0,
                  ratio: chunkPreview.metrics.overlap_ratio ?? 0,
                }) }}
              </span>
            </div>
            <div v-if="chunkPreview?.chunks?.length" class="chunk-preview-list">
              <div v-for="chunk in chunkPreview.chunks" :key="chunk.index" class="chunk-preview-item">
                <div class="chunk-preview-item__meta">
                  #{{ chunk.index + 1 }} · {{ chunk.char_count }} {{ t('kb.chars') }}
                  <span v-if="chunk.heading_path" class="chunk-preview-item__path">
                    · {{ t('kb.headingPath') }} {{ chunk.heading_path }}
                  </span>
                </div>
                <pre class="chunk-preview-item__body">{{ chunk.content }}</pre>
              </div>
            </div>
          </div>

          <!-- Step 3: confirm -->
          <div v-else class="confirm-step">
            <p class="parse-step__hint">{{ t('kb.confirmHint', { n: uploadItems.length }) }}</p>
            <div class="upload-confirm-table" role="table">
              <div class="upload-confirm-head" role="row">
                <span role="columnheader">{{ t('kb.confirmColName') }}</span>
                <span role="columnheader">{{ t('kb.confirmColStatus') }}</span>
                <span role="columnheader">{{ t('kb.confirmColAction') }}</span>
              </div>
              <div
                v-for="item in uploadItems"
                :key="item.id"
                class="upload-confirm-row upload-confirm-row--grid"
                role="row"
                :class="{ 'upload-confirm-row--bad': item.file && item.file.size > MAX_UPLOAD_BYTES }"
              >
                <div class="upload-confirm-row__main" role="cell">
                  <span class="upload-confirm-row__name">{{ item.name }}</span>
                  <span class="upload-confirm-row__meta">{{ sourceKindLabel(item.source) }}{{ itemMeta(item) }}</span>
                  <span v-if="item.error" class="upload-confirm-row__err">{{ item.error }}</span>
                </div>
                <span class="upload-confirm-status" role="cell" :data-status="item.status">
                  {{ uploadStatusLabel(item.status) }}
                </span>
                <div class="upload-confirm-row__ops" role="cell">
                  <CfButton
                    v-if="item.status === 'ready' || item.status === 'error'"
                    tone="icon-danger"
                    icon="i-lucide-trash-2"
                    :tip="t('common.delete')"
                    :disabled="uploadLoading"
                    @click="removeUploadItem(item.id)"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__left">
            <CfButton
              v-if="uploadStep > 1"
              tone="secondary"
              icon="i-lucide-arrow-left"
              :disabled="uploadLoading"
              @click="uploadStep = (uploadStep - 1) as 1 | 2 | 3"
            >
              {{ t('common.back') }}
            </CfButton>
          </div>
          <div class="modal-actions__right">
            <CfButton
              v-if="uploadStep === 1"
              tone="primary"
              icon="i-lucide-arrow-right"
              :disabled="!uploadItems.length"
              @click="goParseStep"
            >
              {{ t('kb.nextParse') }}
            </CfButton>
            <CfButton
              v-else-if="uploadStep === 2"
              tone="primary"
              icon="i-lucide-arrow-right"
              :disabled="!uploadItems.length || !!oversizedFile()"
              @click="goConfirmStep"
            >
              {{ t('kb.nextConfirm') }}
            </CfButton>
            <CfButton
              v-else
              tone="primary"
              icon="i-lucide-cloud-upload"
              :loading="uploadLoading"
              :disabled="!uploadItems.length || !!oversizedFile()"
              @click="handleUploadSubmit"
            >
              {{ t('kb.upload') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>


    <!-- Delete Doc confirm -->
    <CfModal v-model:open="deleteDocVisible" :title="t('common.deleteConfirm')" :ui="{ content: 'sm:max-w-md' }">
      <template #body>
        <p class="delete-text">
          {{ t('kb.deleteDocText', { name: deletingDoc?.name ?? '' }) }}
        </p>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="secondary" @click="deleteDocVisible = false">{{ t('common.cancel') }}</CfButton>
            <CfButton
              tone="danger"
              strong
              icon="i-lucide-trash-2"
              :loading="deletingDocLoading"
              @click="confirmDeleteDoc"
            >
              {{ t('common.delete') }}
            </CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="discardEditOpen"
      :title="t('kb.unsaved')"
      :message="t('kb.discardEditConfirm')"
      :confirm-text="t('common.confirm')"
      confirm-icon="i-lucide-rotate-ccw"
      @confirm="confirmDiscardEdit"
      @cancel="onDiscardEditCancel"
    />

    </template>
  </div>
</template>

<script setup lang="ts">
import type {
  KnowledgeBase,
  Document,
  DocumentPreview,
  UpdateKBInput,
  SearchResult,
  ParseOptions,
  ChunkPreviewResponse,
  SplitRecommendation,
  ComparePreviewResponse,
} from '@/composables/useKnowledgeBases'
import { renderChatMarkdown } from '~/utils/chatMarkdown'
import { CF_ICONS } from '~/constants/icons'
import { useProviders, hasCap, rerankModelLabel, type AIProvider } from '@/composables/useProviders'

definePageMeta({
  layout: 'default',
})

const toast = useToast()
const { t, d } = useLocale()
const { currentUser } = useAuth()
const { showSecurityLevel } = useSecurityFeatures()
const route = useRoute()
const {
  getKB,
  updateKB,
  listDocs,
  getDoc,
  downloadDoc,
  updateDocContent,
  updateDocLifecycle,
  uploadDoc,
  previewChunksStream,
  recommendSplits,
  previewCompare,
  createTextDoc,
  createURLDoc,
  deleteDoc,
  reparseDoc,
  searchKB,
} = useKnowledgeBases()
const { list: listProviders } = useProviders()
const providers = ref<AIProvider[]>([])

const rerankProviders = computed(() =>
  providers.value.filter((p) => p.is_enabled && hasCap(p, 'rerank')),
)
const rerankProviderOptions = computed(() =>
  rerankProviders.value.map((p) => ({
    label: rerankModelLabel(p),
    value: p.id,
  })),
)
const rerankSelectPlaceholder = computed(() =>
  rerankProviderOptions.value.length ? t('kb.rerankModelPh') : t('kb.rerankModelEmpty'),
)

async function ensureProvidersLoaded() {
  if (providers.value.length) return
  const res = await listProviders()
  if (res.data) providers.value = res.data
}

type UploadSourceKind = 'local' | 'web' | 'text'
type UploadItemStatus = 'ready' | 'uploading' | 'ok' | 'error'
interface UploadItem {
  id: string
  source: UploadSourceKind
  name: string
  status: UploadItemStatus
  error?: string
  file?: File
  url?: string
  engine?: string
  content?: string
  textFormat?: 'md' | 'txt'
}

const pageLoading = ref(true)
const selectedKB = ref<KnowledgeBase | null>(null)
const isKBOwner = computed(() => {
  const uid = currentUser.value?.id
  const owner = selectedKB.value?.user_id
  return !!uid && !!owner && uid === owner
})
const uploadModalVisible = ref(false)

// Documents
const drawerActiveTab = ref('docs')
const docsLoading = ref(false)
const documents = ref<Document[]>([])
const previewDoc = ref<DocumentPreview | null>(null)
const previewLifecycle = ref('published')
const previewSecurity = ref('internal')
const previewEffectiveLocal = ref('')
const previewExpireLocal = ref('')
const lifecycleSaving = ref(false)
const lifecycleOptions = computed(() => [
  { label: t('kb.lifecycle.draft'), value: 'draft' },
  { label: t('kb.lifecycle.review'), value: 'review' },
  { label: t('kb.lifecycle.published'), value: 'published' },
  { label: t('kb.lifecycle.abolished'), value: 'abolished' },
])
const securityOptions = computed(() => [
  { label: t('kb.security.public'), value: 'public' },
  { label: t('kb.security.internal'), value: 'internal' },
  { label: t('kb.security.confidential'), value: 'confidential' },
  { label: t('kb.security.secret'), value: 'secret' },
])

function toDatetimeLocal(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromDatetimeLocal(local: string): string | null {
  if (!local) return null
  const d = new Date(local)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

function syncValidityFromDoc(doc: Document | DocumentPreview) {
  previewEffectiveLocal.value = toDatetimeLocal(doc.effective_at)
  previewExpireLocal.value = toDatetimeLocal(doc.expire_at)
}

const validityDirty = computed(() => {
  if (!previewDoc.value) return false
  return (
    previewEffectiveLocal.value !== toDatetimeLocal(previewDoc.value.effective_at)
    || previewExpireLocal.value !== toDatetimeLocal(previewDoc.value.expire_at)
  )
})

function lifecycleLabel(status?: string) {
  const st = status || 'published'
  const key = `kb.lifecycle.${st}`
  const translated = t(key)
  return translated === key ? st : translated
}

function lifecycleColor(status?: string): 'success' | 'warning' | 'error' | 'neutral' {
  switch (status || 'published') {
    case 'published': return 'success'
    case 'draft': return 'neutral'
    case 'review': return 'warning'
    case 'abolished': return 'error'
    default: return 'neutral'
  }
}

function applyLifecycleDoc(doc: Document) {
  if (!previewDoc.value) return
  previewDoc.value = { ...previewDoc.value, ...doc }
  previewLifecycle.value = doc.lifecycle_status || 'published'
  previewSecurity.value = doc.security_level || 'internal'
  syncValidityFromDoc(doc)
  const idx = documents.value.findIndex(d => d.id === doc.id)
  if (idx >= 0) documents.value[idx] = { ...documents.value[idx], ...doc }
}

async function savePreviewLifecycle(status: string) {
  if (!selectedKB.value || !previewDoc.value || !status) return
  if ((previewDoc.value.lifecycle_status || 'published') === status) return
  lifecycleSaving.value = true
  try {
    const res = await updateDocLifecycle(selectedKB.value.id, previewDoc.value.id, {
      lifecycle_status: status,
    })
    if (res.error || !res.data) {
      toast.add({ title: res.error || t('kb.lifecycleFail'), color: 'error' })
      previewLifecycle.value = previewDoc.value.lifecycle_status || 'published'
      return
    }
    applyLifecycleDoc(res.data)
    toast.add({ title: t('kb.lifecycleSaved'), color: 'success' })
  } finally {
    lifecycleSaving.value = false
  }
}

async function savePreviewSecurity(level: string) {
  if (!selectedKB.value || !previewDoc.value || !level) return
  if ((previewDoc.value.security_level || 'internal') === level) return
  lifecycleSaving.value = true
  try {
    const res = await updateDocLifecycle(selectedKB.value.id, previewDoc.value.id, {
      security_level: level,
    })
    if (res.error || !res.data) {
      toast.add({ title: res.error || t('kb.securityFail'), color: 'error' })
      previewSecurity.value = previewDoc.value.security_level || 'internal'
      return
    }
    applyLifecycleDoc(res.data)
    toast.add({ title: t('kb.securitySaved'), color: 'success' })
  } finally {
    lifecycleSaving.value = false
  }
}

async function savePreviewValidity() {
  if (!selectedKB.value || !previewDoc.value) return
  lifecycleSaving.value = true
  try {
    const effective = fromDatetimeLocal(previewEffectiveLocal.value)
    const expire = fromDatetimeLocal(previewExpireLocal.value)
    const res = await updateDocLifecycle(selectedKB.value.id, previewDoc.value.id, {
      effective_at: effective,
      expire_at: expire,
      clear_effective: !previewEffectiveLocal.value,
      clear_expire: !previewExpireLocal.value,
    })
    if (res.error || !res.data) {
      toast.add({ title: res.error || t('kb.lifecycleFail'), color: 'error' })
      return
    }
    applyLifecycleDoc(res.data)
    toast.add({ title: t('kb.validitySaved'), color: 'success' })
  } finally {
    lifecycleSaving.value = false
  }
}
const previewLoading = ref(false)
const previewDownloading = ref(false)
const previewMode = ref<'preview' | 'edit'>('preview')
const previewEditContent = ref('')
const previewSaving = ref(false)
const previewMaximized = ref(false)

const previewDirty = computed(() => {
  if (!previewDoc.value || previewMode.value !== 'edit') return false
  return previewEditContent.value !== (previewDoc.value.content || '')
})

const previewDisplayContent = computed(() => {
  // 可编辑文档：预览也跟编辑稿走，方便「改完切预览」对照
  if (previewDoc.value?.editable) return previewEditContent.value
  return previewDoc.value?.content || ''
})

function clearPreviewState() {
  previewDoc.value = null
  previewLoading.value = false
  previewMode.value = 'preview'
  previewEditContent.value = ''
  previewSaving.value = false
  previewMaximized.value = false
  previewLifecycle.value = 'published'
  previewSecurity.value = 'internal'
  previewEffectiveLocal.value = ''
  previewExpireLocal.value = ''
}

const discardEditOpen = ref(false)
let pendingDiscardAction: (() => void) | null = null
let revertingDocsTab = false

function askDiscardEdit(action: () => void) {
  pendingDiscardAction = action
  discardEditOpen.value = true
}

function confirmDiscardEdit() {
  const action = pendingDiscardAction
  pendingDiscardAction = null
  discardEditOpen.value = false
  if (previewDoc.value) {
    previewEditContent.value = previewDoc.value.content || ''
  }
  action?.()
}

function onDiscardEditCancel() {
  pendingDiscardAction = null
}

watch(drawerActiveTab, (tab) => {
  if (revertingDocsTab || tab === 'docs') return
  if (previewDirty.value) {
    const target = tab
    revertingDocsTab = true
    drawerActiveTab.value = 'docs'
    nextTick(() => {
      revertingDocsTab = false
    })
    askDiscardEdit(() => {
      clearPreviewState()
      drawerActiveTab.value = target
    })
    return
  }
  clearPreviewState()
})

function renderPreviewMarkdown(content: string) {
  return renderChatMarkdown(content || '')
}

function setPreviewMode(mode: 'preview' | 'edit') {
  if (!previewDoc.value?.editable && mode === 'edit') return
  if (mode === 'preview' && previewDirty.value) {
    // 切回预览时用当前编辑稿渲染，不丢未保存内容
  }
  if (mode === 'edit' && !previewDirty.value) {
    previewEditContent.value = previewDoc.value?.content || ''
  }
  previewMode.value = mode
}

function resetPreviewEdit() {
  previewEditContent.value = previewDoc.value?.content || ''
}

async function openDocPreview(doc: Document) {
  if (!selectedKB.value) return
  if (previewDirty.value) {
    askDiscardEdit(() => {
      void doOpenDocPreview(doc)
    })
    return
  }
  await doOpenDocPreview(doc)
}

async function doOpenDocPreview(doc: Document) {
  if (!selectedKB.value) return
  previewLoading.value = true
  previewMode.value = 'preview'
  previewEditContent.value = ''
  previewDoc.value = {
    ...doc,
    content: '',
    previewable: false,
    editable: false,
  }
  const res = await getDoc(selectedKB.value.id, doc.id)
  previewLoading.value = false
  if (res.error || !res.data) {
    toast.add({ title: res.error || t('kb.previewFail'), color: 'error' })
    return
  }
  previewDoc.value = res.data
  previewEditContent.value = res.data.content || ''
  previewLifecycle.value = res.data.lifecycle_status || 'published'
  previewSecurity.value = res.data.security_level || 'internal'
  syncValidityFromDoc(res.data)
}

async function downloadPreviewDoc() {
  if (!selectedKB.value || !previewDoc.value || previewDownloading.value) return
  previewDownloading.value = true
  try {
    const name = previewDoc.value.file_name || previewDoc.value.name
    const res = await downloadDoc(selectedKB.value.id, previewDoc.value.id, name)
    if (res.error) {
      toast.add({ title: res.error || t('kb.downloadFail'), color: 'error' })
      return
    }
    toast.add({ title: t('kb.downloadOk'), color: 'success' })
  } finally {
    previewDownloading.value = false
  }
}

function closeDocPreview() {
  if (previewDirty.value) {
    askDiscardEdit(() => clearPreviewState())
    return
  }
  clearPreviewState()
}

async function savePreviewEdit() {
  if (!selectedKB.value || !previewDoc.value?.editable) return
  previewSaving.value = true
  try {
    const res = await updateDocContent(selectedKB.value.id, previewDoc.value.id, {
      content: previewEditContent.value,
      reparse: true,
    })
    if (res.error || !res.data) {
      toast.add({ title: res.error || t('kb.saveDocFail'), color: 'error' })
      return
    }
    previewDoc.value = res.data
    previewEditContent.value = res.data.content || ''
    previewMode.value = 'preview'
    toast.add({ title: t('kb.saveDocOk'), color: 'success' })
    await fetchDocuments(selectedKB.value.id)
    startDocRefresh()
  } finally {
    previewSaving.value = false
  }
}

const deleteDocVisible = ref(false)
const deletingDocLoading = ref(false)
const deletingDoc = ref<Document | null>(null)

// Upload
const DOC_PAGE_SIZE = 8
const docPage = ref(1)
const docPageCount = computed(() => Math.max(1, Math.ceil(documents.value.length / DOC_PAGE_SIZE)))
const pagedDocuments = computed(() => {
  const start = (docPage.value - 1) * DOC_PAGE_SIZE
  return documents.value.slice(start, start + DOC_PAGE_SIZE)
})
watch(docPageCount, (n) => {
  if (docPage.value > n) docPage.value = n
})
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024
const uploadFiles = ref<File[] | null>(null)
const uploadItems = ref<UploadItem[]>([])
const dataSourceKind = ref<UploadSourceKind>('local')
const webForm = reactive({ url: '', name: '', engine: 'auto' })
const webEngineOptions = computed(() => [
  { label: t('kb.engineAuto'), value: 'auto' },
  { label: t('kb.engineJina'), value: 'jina' },
  { label: t('kb.engineFirecrawl'), value: 'firecrawl' },
  { label: t('kb.engineBasic'), value: 'basic' },
  { label: t('kb.engineCrawl4ai'), value: 'crawl4ai' },
])
const textForm = reactive({ name: '', content: '', format: 'md' as 'md' | 'txt' })
const uploadLoading = ref(false)
const uploadStep = ref<1 | 2 | 3>(1)
const chunkPreviewLoading = ref(false)
const chunkPreview = ref<ChunkPreviewResponse | null>(null)
const chunkPreviewError = ref('')
const chunkPreviewPhase = ref('')
const splitRecommendLoading = ref(false)
const splitRecommendations = ref<SplitRecommendation[]>([])
const splitCompare = ref<ComparePreviewResponse | null>(null)
const parseForm = reactive({
  chunk_size: 512,
  chunk_overlap: 50,
  split_mode: 'recursive',
  split_separator: '\\n\\n',
})
const splitModeOptions = computed(() => [
  { label: t('kb.splitStructure'), value: 'structure' },
  { label: t('kb.splitRecursive'), value: 'recursive' },
  { label: t('kb.splitFixed'), value: 'fixed' },
  { label: t('kb.splitSeparator'), value: 'separator' },
])

function splitModeLabel(mode: string) {
  const m = (mode || '').toLowerCase()
  if (m === 'structure' || m === 'header_recursive') return t('kb.splitStructure')
  if (m === 'fixed' || m === 'fixed_size') return t('kb.splitFixed')
  if (m === 'separator' || m === 'by_separator') return t('kb.splitSeparator')
  return t('kb.splitRecursive')
}
const textFormatOptions = computed(() => [
  { label: 'Markdown (.md)', value: 'md' },
  { label: 'Plain text (.txt)', value: 'txt' },
])
const sourceTabs = computed(() => [
  { value: 'local' as const, label: t('kb.sourceLocal'), icon: 'i-lucide-hard-drive' },
  { value: 'web' as const, label: t('kb.sourceWeb'), icon: 'i-lucide-globe' },
  { value: 'text' as const, label: t('kb.sourceText'), icon: 'i-lucide-file-pen-line' },
])

function newUploadId() {
  return `up_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function sourceKindLabel(kind: UploadSourceKind) {
  if (kind === 'local') return t('kb.sourceLocal')
  if (kind === 'web') return t('kb.sourceWeb')
  return t('kb.sourceText')
}

function itemMeta(item: UploadItem) {
  if (item.source === 'local' && item.file) return ` · ${formatBytes(item.file.size)}`
  if (item.source === 'web' && item.url) {
    const eng = item.engine && item.engine !== 'auto' ? item.engine : 'auto'
    return ` · ${eng} · ${item.url}`
  }
  if (item.source === 'text') return ` · .${item.textFormat || 'md'}`
  return ''
}

function uploadStatusLabel(status: UploadItemStatus) {
  if (status === 'uploading') return t('kb.statusUploading')
  if (status === 'ok') return t('kb.statusOk')
  if (status === 'error') return t('kb.statusError')
  return t('kb.statusReady')
}

function syncLocalItemsFromFiles(files: File[] | null) {
  const nonLocal = uploadItems.value.filter((item) => item.source !== 'local')
  const locals = (files || []).map((file) => {
    const existing = uploadItems.value.find(
      (item) => item.source === 'local' && item.file === file
    )
    return (
      existing || {
        id: newUploadId(),
        source: 'local' as const,
        name: file.name,
        status: 'ready' as const,
        file,
      }
    )
  })
  uploadItems.value = [...nonLocal, ...locals]
}

watch(uploadFiles, (files) => {
  syncLocalItemsFromFiles(files)
})

function removeUploadItem(id: string) {
  const item = uploadItems.value.find((row) => row.id === id)
  uploadItems.value = uploadItems.value.filter((row) => row.id !== id)
  if (item?.source === 'local' && item.file && uploadFiles.value) {
    uploadFiles.value = uploadFiles.value.filter((file) => file !== item.file)
  }
  if (!uploadItems.value.length && uploadStep.value > 1) {
    uploadStep.value = 1
  }
}

function addWebItem() {
  const url = webForm.url.trim()
  if (!url) {
    toast.add({ title: t('kb.needWebUrl'), color: 'warning' })
    return
  }
  try {
    const parsed = new URL(url)
    if (!/^https?:$/.test(parsed.protocol)) throw new Error('bad protocol')
  } catch {
    toast.add({ title: t('kb.invalidWebUrl'), color: 'warning' })
    return
  }
  const name = webForm.name.trim() || url
  uploadItems.value.push({
    id: newUploadId(),
    source: 'web',
    name,
    url,
    engine: webForm.engine || 'auto',
    status: 'ready',
  })
  webForm.url = ''
  webForm.name = ''
}

function addTextItem() {
  const content = textForm.content.trim()
  if (!content) {
    toast.add({ title: t('kb.needTextContent'), color: 'warning' })
    return
  }
  const format = textForm.format === 'txt' ? 'txt' : 'md'
  const name = textForm.name.trim() || `note.${format}`
  uploadItems.value.push({
    id: newUploadId(),
    source: 'text',
    name: name.endsWith(`.${format}`) ? name : `${name}.${format}`,
    content,
    textFormat: format,
    status: 'ready',
  })
  textForm.name = ''
  textForm.content = ''
}

const previewableItem = computed(() => {
  return (
    uploadItems.value.find((item) => item.source === 'local' && item.file && !isZipFile(item.file)) ||
    uploadItems.value.find((item) => item.source === 'text' && item.content) ||
    null
  )
})

const previewUnavailableHint = computed(() => {
  const onlyZip = uploadItems.value.length > 0 && uploadItems.value.every(
    (item) => item.source === 'local' && isZipFile(item.file)
  )
  return onlyZip ? t('kb.previewZipOnly') : t('kb.previewWebOnly')
})

function fileForPreview(item: UploadItem): File | null {
  if (item.source === 'local' && item.file) return item.file
  if (item.source === 'text' && item.content) {
    const format = item.textFormat || 'md'
    const mime = format === 'txt' ? 'text/plain' : 'text/markdown'
    return new File([item.content], item.name || `preview.${format}`, { type: mime })
  }
  return null
}

function currentParseOptions(): ParseOptions {
  return {
    chunk_size: Number(parseForm.chunk_size) || 512,
    chunk_overlap: Number(parseForm.chunk_overlap) || 0,
    split_mode: parseForm.split_mode || 'recursive',
    split_separator:
      parseForm.split_mode === 'separator'
        ? parseForm.split_separator.replace(/\\n/g, '\n')
        : '\n\n',
  }
}

function formatBytes(n: number) {
  if (!Number.isFinite(n) || n < 1024) return `${Math.max(0, Math.round(n || 0))} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(n >= 10 * 1024 * 1024 ? 0 : 1)} MB`
}

function oversizedFile() {
  return (
    uploadItems.value.find(
      (item) => item.source === 'local' && item.file && item.file.size > MAX_UPLOAD_BYTES
    )?.file || null
  )
}

function tooLargeMessage(file: File) {
  return t('kb.fileTooLarge', { name: file.name, size: formatBytes(file.size) })
}

function resetUploadState() {
  uploadFiles.value = null
  uploadItems.value = []
  dataSourceKind.value = 'local'
  webForm.url = ''
  webForm.name = ''
  webForm.engine = 'auto'
  textForm.name = ''
  textForm.content = ''
  textForm.format = 'md'
  uploadStep.value = 1
  chunkPreview.value = null
  chunkPreviewError.value = ''
  chunkPreviewLoading.value = false
  splitRecommendLoading.value = false
  splitRecommendations.value = []
  splitCompare.value = null
  parseForm.chunk_size = selectedKB.value?.chunk_size || 512
  parseForm.chunk_overlap = selectedKB.value?.chunk_overlap ?? 50
  parseForm.split_mode = selectedKB.value?.split_mode || 'recursive'
  const sep = selectedKB.value?.split_separator || '\n\n'
  parseForm.split_separator = sep === '\n\n' ? '\\n\\n' : sep
}

async function loadSplitAdvice() {
  const item = previewableItem.value
  const file = item ? fileForPreview(item) : null
  if (!selectedKB.value || !file || oversizedFile()) {
    splitRecommendations.value = []
    splitCompare.value = null
    return
  }
  splitRecommendLoading.value = true
  try {
    const recRes = await recommendSplits(selectedKB.value.id, file, currentParseOptions())
    if (recRes.error || !recRes.data?.recommendations?.length) {
      splitRecommendations.value = []
      splitCompare.value = null
      return
    }
    splitRecommendations.value = recRes.data.recommendations
    const top = recRes.data.recommendations[0]
    if (top) {
      parseForm.split_mode = top.split_mode || 'recursive'
      if (top.chunk_size) parseForm.chunk_size = top.chunk_size
      if (top.chunk_overlap != null) parseForm.chunk_overlap = top.chunk_overlap
    }
    const modes = recRes.data.recommendations.map((r) => r.split_mode).filter(Boolean)
    const cmpRes = await previewCompare(selectedKB.value.id, file, modes, currentParseOptions())
    if (!cmpRes.error && cmpRes.data) {
      splitCompare.value = cmpRes.data
    } else {
      splitCompare.value = null
    }
  } finally {
    splitRecommendLoading.value = false
  }
}

function applyRecommendation(rec: SplitRecommendation) {
  parseForm.split_mode = rec.split_mode || 'recursive'
  if (rec.chunk_size) parseForm.chunk_size = rec.chunk_size
  if (rec.chunk_overlap != null) parseForm.chunk_overlap = rec.chunk_overlap
  void handlePreviewChunks()
}

function selectCompareMode(mode: string) {
  parseForm.split_mode = mode || 'recursive'
  void handlePreviewChunks()
}

function goParseStep() {
  if (!uploadItems.value.length) {
    toast.add({ title: t('kb.needSources'), color: 'warning' })
    return
  }
  chunkPreview.value = null
  splitRecommendations.value = []
  splitCompare.value = null
  const big = oversizedFile()
  chunkPreviewError.value = big ? tooLargeMessage(big) : ''
  uploadStep.value = 2
  void loadSplitAdvice()
}

function goConfirmStep() {
  if (!uploadItems.value.length) {
    toast.add({ title: t('kb.needSources'), color: 'warning' })
    return
  }
  const big = oversizedFile()
  if (big) {
    chunkPreviewError.value = tooLargeMessage(big)
    toast.add({ title: chunkPreviewError.value, color: 'error' })
    return
  }
  for (const item of uploadItems.value) {
    if (item.status !== 'ok') {
      item.status = 'ready'
      item.error = undefined
    }
  }
  uploadStep.value = 3
}

function goUploadStep(step: 1 | 2 | 3) {
  if (step === 1) {
    uploadStep.value = 1
    return
  }
  if (step === 2) {
    goParseStep()
    return
  }
  if (uploadStep.value < 2) {
    goParseStep()
    if (uploadStep.value !== 2) return
  }
  goConfirmStep()
}

async function handlePreviewChunks() {
  const item = previewableItem.value
  const file = item ? fileForPreview(item) : null
  if (!selectedKB.value || !file) {
    toast.add({ title: t('kb.previewWebOnly'), color: 'warning' })
    return
  }
  const big = oversizedFile()
  if (big) {
    chunkPreviewError.value = tooLargeMessage(big)
    toast.add({ title: chunkPreviewError.value, color: 'error' })
    return
  }
  chunkPreviewLoading.value = true
  chunkPreviewError.value = ''
  chunkPreviewPhase.value = ''
  chunkPreview.value = { total_chunks: 0, preview_count: 0, char_count: 0, chunks: [] }
  try {
    const res = await previewChunksStream(
      selectedKB.value.id,
      file,
      currentParseOptions(),
      (item) => {
        if (!chunkPreview.value) {
          chunkPreview.value = { total_chunks: 0, preview_count: 0, char_count: 0, chunks: [] }
        }
        chunkPreview.value.chunks = [...chunkPreview.value.chunks, item]
      },
      (phase) => {
        chunkPreviewPhase.value = phase
      },
    )
    if (res.error) {
      const msg = /413/.test(res.error) ? t('kb.fileRejected') : res.error
      chunkPreviewError.value = msg
      toast.add({ title: msg, color: 'error' })
      return
    }
    if (res.data) {
      chunkPreview.value = res.data
    }
    if (!chunkPreview.value?.chunks?.length) {
      chunkPreviewError.value = t('kb.previewEmpty')
    }
  } finally {
    chunkPreviewLoading.value = false
  }
}

// Search
const searchQuery = ref('')
const searchLoading = ref(false)
const searchResults = ref<SearchResult[]>([])
const searchDuration = ref(0)
const hasSearched = ref(false)
const searchTopK = ref(5)
const searchMinScore = ref(0.3)
const searchHybridWeight = ref(0.7)
const searchMode = ref<'semantic' | 'keyword' | 'hybrid'>('semantic')
const searchRerank = ref(false)
const searchRerankProviderId = ref('')
const searchIncludeDrafts = ref(false)
const searchIgnoreValidity = ref(false)
const searchSettingsOpen = ref(false)
const searchDraft = reactive({
  mode: 'semantic' as 'semantic' | 'keyword' | 'hybrid',
  rerank: false,
  rerank_provider_id: '',
  top_k_semantic: 5,
  min_score_semantic: 0.3,
  top_k_keyword: 5,
  min_score_keyword: 0.3,
  top_k_hybrid: 5,
  min_score_hybrid: 0.3,
  hybrid_semantic_weight: 0.7,
  include_drafts: false,
  ignore_validity: false,
})

const searchDebugFlagsLabel = computed(() => {
  const parts: string[] = []
  if (searchIncludeDrafts.value) parts.push(t('kb.includeDraftsShort'))
  if (searchIgnoreValidity.value) parts.push(t('kb.ignoreValidityShort'))
  return parts.join(' · ')
})

function searchModeLabel(mode: string) {
  if (mode === 'keyword') return t('kb.searchModeKeyword')
  if (mode === 'hybrid') return t('kb.searchModeHybrid')
  return t('kb.searchModeSemantic')
}

function searchModeIcon(mode: string) {
  if (mode === 'keyword') return 'i-lucide-layout-grid'
  if (mode === 'hybrid') return 'i-lucide-layers'
  return CF_ICONS.ai
}

function formatHybridWeight(v: number) {
  const n = Math.min(1, Math.max(0, Number(v) || 0))
  return n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '') || '0'
}

function clampTopK(v: unknown, fallback = 5) {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.min(20, Math.max(1, Math.round(n)))
}

function clampMinScore(v: unknown, fallback = 0.3) {
  const n = Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(1, Math.max(0, n))
}

function clampHybridWeight(v: unknown, fallback = 0.7) {
  const n = Number(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(1, Math.max(0, n))
}

function modeTopK(kb: KnowledgeBase | null, mode: string) {
  if (mode === 'keyword') return clampTopK(kb?.rag_top_k_keyword ?? kb?.rag_top_k, 5)
  if (mode === 'hybrid') return clampTopK(kb?.rag_top_k_hybrid ?? kb?.rag_top_k, 5)
  return clampTopK(kb?.rag_top_k_semantic ?? kb?.rag_top_k, 5)
}

function modeMinScore(kb: KnowledgeBase | null, mode: string) {
  if (mode === 'keyword') return clampMinScore(kb?.rag_min_score_keyword ?? kb?.rag_min_score, 0.3)
  if (mode === 'hybrid') return clampMinScore(kb?.rag_min_score_hybrid ?? kb?.rag_min_score, 0.3)
  return clampMinScore(kb?.rag_min_score_semantic ?? kb?.rag_min_score, 0.3)
}

function rerankForMode(kb: KnowledgeBase | null, mode: string) {
  if (mode === 'keyword') return !!kb?.rerank_keyword
  if (mode === 'hybrid') return !!kb?.rerank_hybrid
  return !!kb?.rerank_semantic
}

function rerankProviderForMode(kb: KnowledgeBase | null, mode: string) {
  if (mode === 'keyword') return kb?.rerank_provider_keyword || ''
  if (mode === 'hybrid') return kb?.rerank_provider_hybrid || ''
  return kb?.rerank_provider_semantic || ''
}

function syncSearchDefaultsFromKB(kb: KnowledgeBase | null) {
  searchMode.value = normalizeSearchMode(kb?.search_mode)
  searchTopK.value = modeTopK(kb, searchMode.value)
  searchMinScore.value = modeMinScore(kb, searchMode.value)
  searchHybridWeight.value = clampHybridWeight(kb?.hybrid_semantic_weight, 0.7)
  searchRerank.value = rerankForMode(kb, searchMode.value)
  searchRerankProviderId.value = rerankProviderForMode(kb, searchMode.value)
}

async function openSearchSettings() {
  await ensureProvidersLoaded()
  const kb = selectedKB.value
  searchDraft.mode = searchMode.value
  searchDraft.rerank = searchRerank.value
  searchDraft.rerank_provider_id = searchRerankProviderId.value || rerankProviderForMode(kb, searchMode.value)
  searchDraft.top_k_semantic = modeTopK(kb, 'semantic')
  searchDraft.min_score_semantic = modeMinScore(kb, 'semantic')
  searchDraft.top_k_keyword = modeTopK(kb, 'keyword')
  searchDraft.min_score_keyword = modeMinScore(kb, 'keyword')
  searchDraft.top_k_hybrid = modeTopK(kb, 'hybrid')
  searchDraft.min_score_hybrid = modeMinScore(kb, 'hybrid')
  searchDraft.include_drafts = searchIncludeDrafts.value
  searchDraft.ignore_validity = searchIgnoreValidity.value
  searchDraft.hybrid_semantic_weight = clampHybridWeight(
    searchMode.value === 'hybrid' ? searchHybridWeight.value : kb?.hybrid_semantic_weight,
    0.7,
  )
  // 当前测试会话已改过的参数优先
  if (searchMode.value === 'semantic') {
    searchDraft.top_k_semantic = searchTopK.value
    searchDraft.min_score_semantic = searchMinScore.value
  } else if (searchMode.value === 'keyword') {
    searchDraft.top_k_keyword = searchTopK.value
    searchDraft.min_score_keyword = searchMinScore.value
  } else {
    searchDraft.top_k_hybrid = searchTopK.value
    searchDraft.min_score_hybrid = searchMinScore.value
    searchDraft.hybrid_semantic_weight = searchHybridWeight.value
  }
  searchSettingsOpen.value = true
}

function applySearchSettings() {
  const mode = normalizeSearchMode(searchDraft.mode)
  if (searchDraft.rerank && !String(searchDraft.rerank_provider_id || '').trim()) {
    toast.add({ title: t('kb.rerankNeedModel'), color: 'warning' })
    return
  }
  searchMode.value = mode
  searchRerank.value = !!searchDraft.rerank
  searchRerankProviderId.value = searchDraft.rerank ? String(searchDraft.rerank_provider_id || '') : ''
  searchIncludeDrafts.value = !!searchDraft.include_drafts
  searchIgnoreValidity.value = !!searchDraft.ignore_validity
  searchDraft.top_k_semantic = clampTopK(searchDraft.top_k_semantic)
  searchDraft.min_score_semantic = clampMinScore(searchDraft.min_score_semantic)
  searchDraft.top_k_keyword = clampTopK(searchDraft.top_k_keyword)
  searchDraft.min_score_keyword = clampMinScore(searchDraft.min_score_keyword)
  searchDraft.top_k_hybrid = clampTopK(searchDraft.top_k_hybrid)
  searchDraft.min_score_hybrid = clampMinScore(searchDraft.min_score_hybrid)
  searchDraft.hybrid_semantic_weight = clampHybridWeight(searchDraft.hybrid_semantic_weight)
  if (mode === 'keyword') {
    searchTopK.value = searchDraft.top_k_keyword
    searchMinScore.value = searchDraft.min_score_keyword
  } else if (mode === 'hybrid') {
    searchTopK.value = searchDraft.top_k_hybrid
    searchMinScore.value = searchDraft.min_score_hybrid
    searchHybridWeight.value = searchDraft.hybrid_semantic_weight
  } else {
    searchTopK.value = searchDraft.top_k_semantic
    searchMinScore.value = searchDraft.min_score_semantic
  }
  searchSettingsOpen.value = false
}

watch(
  () => searchDraft.mode,
  (mode) => {
    if (!searchSettingsOpen.value || !selectedKB.value) return
    searchDraft.rerank = rerankForMode(selectedKB.value, mode)
    searchDraft.rerank_provider_id = rerankProviderForMode(selectedKB.value, mode)
  },
)

const settingsSaving = ref(false)
const settingsForm = reactive({
  search_mode: 'semantic',
  visibility: 'private' as 'private' | 'org',
  rerank_semantic: false,
  rerank_keyword: false,
  rerank_hybrid: false,
  rerank_provider_semantic: '',
  rerank_provider_keyword: '',
  rerank_provider_hybrid: '',
  mmr_enabled: false,
  mmr_lambda: 0.5,
  rag_top_k_semantic: 5,
  rag_min_score_semantic: 0.3,
  rag_top_k_keyword: 5,
  rag_min_score_keyword: 0.3,
  rag_top_k_hybrid: 5,
  rag_min_score_hybrid: 0.3,
  hybrid_semantic_weight: 0.7,
  effective_local: '',
  expire_local: '',
})

function normalizeSearchMode(mode?: string) {
  if (mode === 'keyword' || mode === 'hybrid' || mode === 'semantic') return mode
  return 'semantic'
}

function syncSettingsFromKB(kb: KnowledgeBase | null) {
  settingsForm.search_mode = normalizeSearchMode(kb?.search_mode)
  settingsForm.visibility = kb?.visibility === 'org' ? 'org' : 'private'
  settingsForm.rerank_semantic = !!kb?.rerank_semantic
  settingsForm.rerank_keyword = !!kb?.rerank_keyword
  settingsForm.rerank_hybrid = !!kb?.rerank_hybrid
  settingsForm.rerank_provider_semantic = kb?.rerank_provider_semantic || ''
  settingsForm.rerank_provider_keyword = kb?.rerank_provider_keyword || ''
  settingsForm.rerank_provider_hybrid = kb?.rerank_provider_hybrid || ''
  settingsForm.mmr_enabled = !!kb?.mmr_enabled
  settingsForm.mmr_lambda = clampMinScore(kb?.mmr_lambda, 0.5)
  settingsForm.rag_top_k_semantic = modeTopK(kb, 'semantic')
  settingsForm.rag_min_score_semantic = modeMinScore(kb, 'semantic')
  settingsForm.rag_top_k_keyword = modeTopK(kb, 'keyword')
  settingsForm.rag_min_score_keyword = modeMinScore(kb, 'keyword')
  settingsForm.rag_top_k_hybrid = modeTopK(kb, 'hybrid')
  settingsForm.rag_min_score_hybrid = modeMinScore(kb, 'hybrid')
  settingsForm.hybrid_semantic_weight = clampHybridWeight(kb?.hybrid_semantic_weight, 0.7)
  settingsForm.effective_local = toDatetimeLocal(kb?.effective_at)
  settingsForm.expire_local = toDatetimeLocal(kb?.expire_at)
}

async function saveKBSettings() {
  if (!selectedKB.value) return
  if (
    (settingsForm.rerank_semantic && !settingsForm.rerank_provider_semantic) ||
    (settingsForm.rerank_keyword && !settingsForm.rerank_provider_keyword) ||
    (settingsForm.rerank_hybrid && !settingsForm.rerank_provider_hybrid)
  ) {
    toast.add({ title: t('kb.rerankNeedModel'), color: 'warning' })
    return
  }
  settingsSaving.value = true
  try {
    const input: UpdateKBInput = {
      search_mode: normalizeSearchMode(settingsForm.search_mode),
      visibility: settingsForm.visibility === 'org' ? 'org' : 'private',
      rerank_semantic: !!settingsForm.rerank_semantic,
      rerank_keyword: !!settingsForm.rerank_keyword,
      rerank_hybrid: !!settingsForm.rerank_hybrid,
      rerank_provider_semantic: settingsForm.rerank_provider_semantic || '',
      rerank_provider_keyword: settingsForm.rerank_provider_keyword || '',
      rerank_provider_hybrid: settingsForm.rerank_provider_hybrid || '',
      mmr_enabled: !!settingsForm.mmr_enabled,
      mmr_lambda: clampMinScore(settingsForm.mmr_lambda, 0.5),
      rag_top_k_semantic: clampTopK(settingsForm.rag_top_k_semantic),
      rag_min_score_semantic: clampMinScore(settingsForm.rag_min_score_semantic),
      rag_top_k_keyword: clampTopK(settingsForm.rag_top_k_keyword),
      rag_min_score_keyword: clampMinScore(settingsForm.rag_min_score_keyword),
      rag_top_k_hybrid: clampTopK(settingsForm.rag_top_k_hybrid),
      rag_min_score_hybrid: clampMinScore(settingsForm.rag_min_score_hybrid),
      hybrid_semantic_weight: clampHybridWeight(settingsForm.hybrid_semantic_weight),
      effective_at: fromDatetimeLocal(settingsForm.effective_local),
      expire_at: fromDatetimeLocal(settingsForm.expire_local),
      clear_effective: !settingsForm.effective_local,
      clear_expire: !settingsForm.expire_local,
    }
    const res = await updateKB(selectedKB.value.id, input)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    if (res.data) {
      selectedKB.value = res.data
      syncSearchDefaultsFromKB(res.data)
      syncSettingsFromKB(res.data)
    }
    toast.add({ title: t('common.saveOk'), color: 'success' })
  } finally {
    settingsSaving.value = false
  }
}

const drawerTabs = computed(() => [
  {
    label: t('kb.docsManage'),
    value: 'docs',
    slot: 'docs' as const,
    badge: documents.value.length || undefined,
  },
  {
    label: t('kb.searchTest'),
    value: 'search',
    slot: 'search' as const,
    badge: searchResults.value.length || undefined,
  },
  {
    label: t('kb.settings'),
    value: 'settings',
    slot: 'settings' as const,
  },
])

function getFileIcon(fileType: string) {
  const icons: Record<string, string> = {
    pdf: 'i-lucide-file-text',
    txt: 'i-lucide-file',
    md: 'i-lucide-file',
    docx: 'i-lucide-file',
    html: 'i-lucide-code',
  }
  return icons[fileType] || 'i-lucide-file'
}

function docStatusLabel(status: string) {
  if (status === 'pending' || status === 'processing' || status === 'completed' || status === 'failed') {
    return t(`status.${status}`)
  }
  return status
}

function docStatusColor(status: string): 'success' | 'warning' | 'error' | 'neutral' {
  const map: Record<string, 'success' | 'warning' | 'error' | 'neutral'> = {
    pending: 'neutral',
    processing: 'warning',
    completed: 'success',
    failed: 'error',
  }
  return map[status] || 'neutral'
}

function formatFileSize(bytes: number): string {
  if (!bytes) return '—'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function getScoreColor(score: number): 'success' | 'warning' | 'neutral' {
  if (score >= 0.7) return 'success'
  if (score >= 0.5) return 'warning'
  return 'neutral'
}

const fetchDocuments = async (kbId: string) => {
  docsLoading.value = true
  try {
    const res = await listDocs(kbId)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    documents.value = res.data || []
  } catch {
    toast.add({ title: t('kb.docListFail'), color: 'error' })
  } finally {
    docsLoading.value = false
  }
}

const refreshInterval = ref<ReturnType<typeof setInterval> | null>(null)

const startDocRefresh = () => {
  stopDocRefresh()
  refreshInterval.value = setInterval(() => {
    if (
      selectedKB.value &&
      documents.value.some((d) => d.status === 'pending' || d.status === 'processing')
    ) {
      fetchDocuments(selectedKB.value.id)
    }
  }, 3000)
}

const stopDocRefresh = () => {
  if (refreshInterval.value) {
    clearInterval(refreshInterval.value)
    refreshInterval.value = null
  }
}

function clearSearch() {
  searchQuery.value = ''
  searchResults.value = []
  hasSearched.value = false
  searchDuration.value = 0
  searchIncludeDrafts.value = false
  searchIgnoreValidity.value = false
}

function onSearchKeydown(e: KeyboardEvent) {
  if (e.key !== 'Enter' || e.shiftKey) return
  // Enter / Ctrl·Cmd+Enter 检索；Shift+Enter 换行
  e.preventDefault()
  void handleSearch()
}

const handleSearch = async () => {
  if (!selectedKB.value || !searchQuery.value.trim()) {
    toast.add({ title: t('kb.needQuery'), color: 'warning' })
    return
  }

  searchLoading.value = true
  hasSearched.value = true
  searchResults.value = []

  try {
    const topK = clampTopK(searchTopK.value)
    const minScore = clampMinScore(searchMinScore.value)
    const res = await searchKB(selectedKB.value!.id, {
      query: searchQuery.value.trim(),
      top_k: topK,
      min_score: minScore,
      search_mode: searchMode.value,
      rerank: searchRerank.value,
      ...(searchMode.value === 'hybrid'
        ? { hybrid_semantic_weight: clampHybridWeight(searchHybridWeight.value) }
        : {}),
      ...(searchRerank.value && searchRerankProviderId.value
        ? { rerank_provider_id: searchRerankProviderId.value }
        : {}),
      ...(searchIncludeDrafts.value ? { include_drafts: true } : {}),
      ...(searchIgnoreValidity.value ? { ignore_validity: true } : {}),
    })

    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }

    if (res.data) {
      searchResults.value = res.data.results
      searchDuration.value = res.data.duration_ms || 0
    }
  } catch {
    toast.add({ title: t('kb.searchFail'), color: 'error' })
  } finally {
    searchLoading.value = false
  }
}

const handleUploadSubmit = async () => {
  if (!selectedKB.value) return
  if (!uploadItems.value.length) {
    toast.add({ title: t('kb.needSources'), color: 'warning' })
    return
  }
  const big = oversizedFile()
  if (big) {
    chunkPreviewError.value = tooLargeMessage(big)
    toast.add({ title: chunkPreviewError.value, color: 'error' })
    return
  }

  uploadLoading.value = true
  let successCount = 0
  let failCount = 0
  let skippedCount = 0
  const opts = currentParseOptions()
  const kbId = selectedKB.value.id

  for (const item of uploadItems.value) {
    if (item.status === 'ok') {
      successCount++
      continue
    }
    item.status = 'uploading'
    item.error = undefined
    let res: { data?: unknown; error?: string }
    if (item.source === 'local' && item.file) {
      res = await uploadDoc(kbId, item.file, opts)
    } else if (item.source === 'web' && item.url) {
      res = await createURLDoc(kbId, {
        url: item.url,
        name: item.name,
        engine: item.engine || 'auto',
        ...opts,
      })
    } else if (item.source === 'text' && item.content) {
      res = await createTextDoc(kbId, {
        name: item.name,
        content: item.content,
        file_type: item.textFormat || 'md',
        ...opts,
      })
    } else {
      res = { error: t('kb.uploadItemInvalid') }
    }
    if (res.error) {
      item.status = 'error'
      item.error = res.error
      failCount++
    } else {
      item.status = 'ok'
      successCount += archiveImportedCount(res.data)
      skippedCount += archiveSkippedCount(res.data)
    }
  }

  uploadLoading.value = false

  if (failCount === 0) {
    const title = skippedCount
      ? t('kb.uploadOkSkipped', { n: successCount, skip: skippedCount })
      : t('kb.uploadOk', { n: successCount })
    toast.add({ title, color: 'success' })
    resetUploadState()
    uploadModalVisible.value = false
  } else {
    toast.add({ title: t('kb.uploadPartial', { ok: successCount, fail: failCount }), color: 'warning' })
  }

  docPage.value = 1
  if (selectedKB.value) {
    await fetchDocuments(selectedKB.value.id)
    const kbRes = await getKB(selectedKB.value.id)
    if (kbRes.data) selectedKB.value = kbRes.data
    startDocRefresh()
  }
}

const askDeleteDoc = (doc: Document) => {
  deletingDoc.value = doc
  deleteDocVisible.value = true
}

const confirmDeleteDoc = async () => {
  if (!selectedKB.value || !deletingDoc.value) return

  deletingDocLoading.value = true
  try {
    const res = await deleteDoc(selectedKB.value!.id, deletingDoc.value.id)
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    toast.add({ title: t('common.deleteOk'), color: 'success' })
    if (previewDoc.value?.id === deletingDoc.value.id) closeDocPreview()
    deleteDocVisible.value = false
    await fetchDocuments(selectedKB.value!.id)
    const kbRes = await getKB(selectedKB.value!.id)
    if (kbRes.data) selectedKB.value = kbRes.data
  } finally {
    deletingDocLoading.value = false
  }
}

const handleReparseDoc = async (doc: Document) => {
  if (!selectedKB.value) return

  const res = await reparseDoc(selectedKB.value!.id, doc.id)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: t('kb.reparseOk'), color: 'success' })
  await fetchDocuments(selectedKB.value!.id)
  startDocRefresh()
}


function goBack() {
  navigateTo('/knowledge')
}

function openUploadModal() {
  resetUploadState()
  uploadModalVisible.value = true
}

function onUploadModalOpen(open: boolean) {
  if (!open) resetUploadState()
}

async function loadKnowledgePage() {
  pageLoading.value = true
  stopDocRefresh()
  clearPreviewState()
  clearSearch()
  resetUploadState()
  docPage.value = 1
  drawerActiveTab.value = 'docs'
  try {
    const id = String(route.params.id || '')
    if (!id) {
      selectedKB.value = null
      return
    }
    const res = await getKB(id)
    if (res.error || !res.data) {
      selectedKB.value = null
      if (res.error) toast.add({ title: res.error, color: 'error' })
      return
    }
    selectedKB.value = res.data
    syncSearchDefaultsFromKB(res.data)
    syncSettingsFromKB(res.data)
    await Promise.all([fetchDocuments(res.data.id), ensureProvidersLoaded()])
    const hasProcessing = documents.value.some(
      (d) => d.status === 'pending' || d.status === 'processing',
    )
    if (hasProcessing) startDocRefresh()
  } finally {
    pageLoading.value = false
  }
}

watch(
  () => String(route.params.id || ''),
  () => {
    void loadKnowledgePage()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  stopDocRefresh()
})

</script>

<style scoped>
.cf-state--compact {
  min-height: 160px;
}

.list-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.kb-list-search {
  width: min(100%, 280px);
}

.list-count {
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
}

.list-hint {
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
}

.kb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}


.kb-card {
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  border: 1.5px solid var(--cf-line);
  transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
}

.kb-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.08);
  border-color: color-mix(in srgb, var(--cf-accent) 35%, var(--cf-line));
}

.kb-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  gap: 8px;
}

.kb-header .action-btns {
  flex-shrink: 0;
  opacity: 1;
  transition: opacity 0.15s ease;
}

/* 鼠标设备：悬停/焦点才显示操作图标，减少视觉噪音 */
@media (hover: hover) and (pointer: fine) {
  .kb-header .action-btns {
    opacity: 0;
    pointer-events: none;
  }

  .kb-card:hover .kb-header .action-btns,
  .kb-card:focus-within .kb-header .action-btns {
    opacity: 1;
    pointer-events: auto;
  }
}

.kb-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 1rem;
  color: var(--cf-ink);
  min-width: 0;
  flex: 1;
}

.kb-name > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kb-description {
  color: var(--cf-ink-soft);
  font-size: 0.875rem;
  margin: 0 0 12px;
  min-height: 40px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.kb-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  gap: 8px;
}

.meta-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.drawer-header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--cf-line);
  margin-bottom: 12px;
}

.upload-panel {
  margin-bottom: 16px;
  padding: 14px;
  border: 1px solid var(--cf-line);
  border-radius: 12px;
  background: color-mix(in srgb, var(--cf-ink) 2.5%, transparent);
}

.upload-panel__head {
  display: flex;
  align-items: flex-start;
  margin-bottom: 14px;
}

.upload-stepper {
  flex: 1;
  min-width: 0;
}

.upload-stepper__list {
  display: flex;
  align-items: center;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.upload-stepper__item {
  flex: 0 1 auto;
  min-width: 0;
}

.upload-stepper__btn {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  max-width: 100%;
  margin: 0;
  padding: 6px 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--cf-ink-soft);
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.upload-stepper__btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--cf-ink) 4%, transparent);
  color: var(--cf-ink);
}

.upload-stepper__btn:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--cf-accent, #0f9f8a) 55%, transparent);
  outline-offset: 2px;
}

.upload-stepper__btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.upload-stepper__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: 1.5px solid var(--cf-line);
  background: var(--cf-bg, #fff);
  color: var(--cf-ink-soft);
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1;
}

.upload-stepper__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding-top: 2px;
}

.upload-stepper__title {
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.25;
  color: inherit;
}

.upload-stepper__desc {
  font-size: 0.75rem;
  line-height: 1.35;
  color: var(--cf-ink-soft);
  font-weight: 400;
}

.upload-stepper__item--on .upload-stepper__btn {
  color: var(--cf-ink);
}

.upload-stepper__item--on .upload-stepper__index {
  border-color: var(--cf-accent, #0f9f8a);
  background: var(--cf-accent, #0f9f8a);
  color: #fff;
}

.upload-stepper__item--done .upload-stepper__index {
  border-color: var(--cf-accent, #0f9f8a);
  background: color-mix(in srgb, var(--cf-accent, #0f9f8a) 16%, transparent);
  color: var(--cf-accent-ink, #087a6a);
}

.upload-stepper__item--done .upload-stepper__title {
  color: var(--cf-ink);
}

.upload-stepper__rail {
  flex: 1 1 48px;
  min-width: 24px;
  max-width: 120px;
  height: 2px;
  margin: 0 4px;
  align-self: center;
  border-radius: 999px;
  background: var(--cf-line);
}

.upload-stepper__item--done + .upload-stepper__rail {
  background: color-mix(in srgb, var(--cf-accent, #0f9f8a) 55%, var(--cf-line));
}

.upload-panel__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}

.upload-panel__actions-end {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.doc-pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 12px;
}

.docs-workspace {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 280px;
}

.docs-workspace--preview {
  display: grid;
  grid-template-columns: minmax(240px, 0.95fr) minmax(280px, 1.2fr);
  gap: 14px;
  align-items: stretch;
}

.docs-workspace--preview-max {
  grid-template-columns: 1fr;
}

@media (max-width: 900px) {
  .docs-workspace--preview {
    grid-template-columns: 1fr;
  }
}

.docs-list-pane {
  min-width: 0;
}

.docs-preview-pane {
  display: flex;
  flex-direction: column;
  min-height: 320px;
  max-height: min(70vh, 640px);
  border: 1px solid var(--cf-line);
  border-radius: 12px;
  background: color-mix(in srgb, var(--cf-ink) 2.5%, transparent);
  overflow: hidden;
}

.docs-preview-pane--max {
  min-height: min(78vh, 820px);
  max-height: min(82vh, 900px);
}

.preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--cf-line);
}

.preview-toolbar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.preview-mode-switch {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid var(--cf-line);
  background: color-mix(in srgb, var(--cf-ink) 4%, transparent);
}

.preview-mode-btn {
  border: 0;
  background: transparent;
  color: var(--cf-ink-soft);
  font-size: 0.75rem;
  line-height: 1;
  padding: 6px 10px;
  border-radius: 6px;
  cursor: pointer;
}

.preview-mode-btn--active {
  background: var(--cf-nav-surface, var(--ui-bg, #fff));
  color: var(--cf-ink);
  box-shadow: 0 1px 2px color-mix(in srgb, #0b1220 12%, transparent);
}

.preview-dirty {
  color: #b54708;
  font-weight: 600;
}

.preview-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.preview-title {
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--cf-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  font-size: 0.75rem;
  border-bottom: 1px solid var(--cf-line);
}

.preview-validity {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--cf-line);
}

.preview-validity .field--compact {
  flex: 1 1 160px;
  min-width: 140px;
  margin: 0;
}

.preview-validity .field__label {
  font-size: 0.7rem;
}

.preview-error {
  margin: 8px 12px 0;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 0.8rem;
  color: #b42318;
  background: color-mix(in srgb, #f04438 12%, transparent);
}

.preview-truncated {
  margin: 8px 12px 0;
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.preview-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  color: var(--cf-ink-soft);
  text-align: center;
}

.preview-body {
  flex: 1;
  overflow: auto;
  padding: 14px 16px 18px;
  margin: 0;
}

.preview-body--md {
  font-size: 0.9rem;
  line-height: 1.65;
  color: var(--cf-ink);
}

.preview-body--plain {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8rem;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--cf-ink);
}

.preview-editor {
  flex: 1;
  min-height: 200px;
  width: 100%;
  border: 0;
  resize: none;
  padding: 14px 16px;
  margin: 0;
  background: transparent;
  color: var(--cf-ink);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.82rem;
  line-height: 1.55;
  outline: none;
}

.preview-edit-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-top: 1px solid var(--cf-line);
  background: color-mix(in srgb, var(--cf-ink) 3%, transparent);
}

.preview-edit-bar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.cf-table-wrap {
  margin-top: 8px;
}

.doc-row {
  cursor: pointer;
}

.doc-row--active {
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
}

.doc-name-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.doc-name-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.doc-name-btn:hover .doc-name {
  color: var(--cf-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.doc-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--cf-ink);
}

.action-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}

.search-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0 12px;
}

.search-compose {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
  border: 1px solid var(--cf-line);
  border-radius: 12px;
  background: color-mix(in srgb, var(--cf-ink) 2%, transparent);
}

.search-compose__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.search-mode-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 5px 10px;
  border: 1px solid var(--cf-line);
  border-radius: 999px;
  background: var(--cf-bg, #fff);
  color: var(--cf-ink);
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.search-mode-chip:hover {
  border-color: color-mix(in srgb, var(--cf-accent, #0f9f8a) 45%, var(--cf-line));
  background: color-mix(in srgb, var(--cf-accent, #0f9f8a) 8%, transparent);
}

.search-textarea {
  width: 100%;
}

.search-textarea :deep(textarea) {
  min-height: 96px;
  line-height: 1.5;
  resize: vertical;
  border: 0 !important;
  box-shadow: none !important;
  background: transparent !important;
  padding-left: 0 !important;
  padding-right: 0 !important;
}

.search-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.search-toolbar__meta {
  font-size: 0.8125rem;
}

.search-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.search-settings {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.search-debug-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px dashed var(--cf-line);
  font-size: 0.8125rem;
  color: var(--cf-ink);
}

.search-debug-row:first-of-type {
  border-top: none;
  padding-top: 0;
}

.search-debug-row__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.search-debug-row__hint {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  line-height: 1.35;
}

.search-topk-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-topk-input {
  width: 88px;
  flex-shrink: 0;
}

.search-topk-slider {
  flex: 1;
  min-width: 0;
  accent-color: var(--cf-accent, #0f9f8a);
}

.search-results {
  margin-top: 16px;
}

.results-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--cf-line);
  font-size: 0.875rem;
  color: var(--cf-ink);
}

.result-item {
  padding: 12px;
  margin-bottom: 12px;
  background: color-mix(in srgb, var(--cf-ink) 3%, transparent);
  border-radius: 8px;
  border: 1px solid var(--cf-line);
}

.result-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  gap: 8px;
}

.result-doc-name {
  font-weight: 600;
  color: var(--cf-ink);
}

.result-content {
  font-size: 0.875rem;
  color: var(--cf-ink-soft);
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--cf-ink);
}

.field__error {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-danger);
}

.field__hint {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--cf-muted, #64748b);
}

.detail-sheet {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.detail-hero {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--cf-line);
  background: color-mix(in oklab, var(--cf-accent) 6%, var(--cf-nav-surface, var(--cf-bg-elevated)));
}

.detail-hero-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--cf-accent);
  background: color-mix(in oklab, var(--cf-accent) 14%, transparent);
}

.detail-hero-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.detail-hero-name {
  font-family: var(--font-display);
  font-size: 1.2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--cf-ink);
  line-height: 1.2;
}

.detail-hero-sub {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.detail-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  overflow: hidden;
}

.detail-row {
  display: grid;
  grid-template-columns: 110px 1fr;
  gap: 12px;
  padding: 11px 14px;
  border-bottom: 1px solid var(--cf-line);
  align-items: start;
}

.detail-row:last-child {
  border-bottom: 0;
}

.detail-row dt {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--cf-ink-soft);
  padding-top: 2px;
}

.detail-row dd {
  margin: 0;
  font-size: 0.9rem;
  color: var(--cf-ink);
  min-width: 0;
  word-break: break-word;
}

.detail-row--block {
  grid-template-columns: 1fr;
  gap: 6px;
}

.modal-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.modal-actions__right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.modal-actions__left {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: auto;
  min-height: 36px;
}

.delete-text {
  margin: 0;
  color: var(--cf-ink-soft);
  line-height: 1.5;
}

.source-step {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.source-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.source-tabs__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 8px 12px;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  background: transparent;
  color: var(--cf-ink-soft);
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.source-tabs__btn:hover {
  color: var(--cf-ink);
  background: color-mix(in srgb, var(--cf-ink) 4%, transparent);
}

.source-tabs__btn--on {
  color: var(--cf-ink);
  border-color: color-mix(in srgb, var(--cf-accent, #0f9f8a) 45%, var(--cf-line));
  background: color-mix(in srgb, var(--cf-accent, #0f9f8a) 12%, transparent);
}

.source-pane__hint {
  margin: 0 0 10px;
  font-size: 0.875rem;
  color: var(--cf-ink-soft);
}

.source-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 640px;
}

.source-form--text .field--full {
  grid-column: 1 / -1;
}

.source-queue__title {
  margin: 0 0 8px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--cf-ink-soft);
}

.confirm-step {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upload-confirm-table {
  display: flex;
  flex-direction: column;
  gap: 0;
  border: 1px solid var(--cf-line);
  border-radius: 12px;
  overflow: hidden;
}

.upload-confirm-table--compact {
  border: 0;
  gap: 6px;
  overflow: visible;
}

.upload-confirm-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 100px 72px;
  gap: 12px;
  padding: 10px 12px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--cf-ink-soft);
  background: color-mix(in srgb, var(--cf-ink) 3%, transparent);
  border-bottom: 1px solid var(--cf-line);
}

.upload-confirm-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  background: color-mix(in srgb, var(--cf-ink) 1.5%, transparent);
}

.upload-confirm-row--grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 100px 72px;
  gap: 12px;
  align-items: center;
  border: 0;
  border-radius: 0;
  border-bottom: 1px solid var(--cf-line);
  background: transparent;
}

.upload-confirm-row--grid:last-child {
  border-bottom: 0;
}

.upload-confirm-row__main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.upload-confirm-row__name {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--cf-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.upload-confirm-row__meta {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.upload-confirm-row__err {
  font-size: 0.75rem;
  color: var(--cf-danger, #c0392b);
}

.upload-confirm-row--bad .upload-confirm-row__name,
.upload-confirm-row--bad .upload-confirm-row__meta {
  color: var(--cf-danger, #c0392b);
}

.upload-confirm-status {
  font-size: 0.8125rem;
  color: var(--cf-ink-soft);
}

.upload-confirm-status[data-status='uploading'] {
  color: var(--cf-accent, #0f9f8a);
}

.upload-confirm-status[data-status='ok'] {
  color: var(--cf-accent-ink, #087a6a);
}

.upload-confirm-status[data-status='error'] {
  color: var(--cf-danger, #c0392b);
}

.upload-confirm-row__ops {
  display: flex;
  justify-content: flex-end;
}

.parse-step {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.parse-step__hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--cf-ink-soft);
}

.upload-file-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.upload-file-list__item {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.8125rem;
  color: var(--cf-ink-soft);
}

.upload-file-list__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--cf-ink);
}

.upload-file-list__item--bad .upload-file-list__name,
.upload-file-list__item--bad {
  color: var(--cf-danger);
}

.parse-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.parse-preview-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.chunk-preview-list {
  max-height: 280px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  padding: 10px;
}

.chunk-preview-item {
  padding: 8px 10px;
  border-radius: 8px;
  background: color-mix(in oklab, var(--cf-ink) 3%, transparent);
}

.chunk-preview-item__meta {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  margin-bottom: 4px;
}

.chunk-preview-item__body {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 0.8125rem;
  line-height: 1.45;
  font-family: var(--font-mono, ui-monospace, monospace);
  color: var(--cf-ink);
}

.chunk-preview-item__path {
  color: var(--cf-ink-soft);
}

.split-recommend__list {
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.split-recommend__btn {
  width: 100%;
  text-align: left;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  padding: 10px 12px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.split-recommend__item--active .split-recommend__btn,
.split-recommend__btn:hover {
  border-color: color-mix(in oklab, var(--cf-accent, #3b82f6) 55%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-ink) 3%, transparent);
}

.split-recommend__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.875rem;
  font-weight: 600;
}

.split-recommend__badge {
  font-size: 0.6875rem;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 999px;
  background: color-mix(in oklab, var(--cf-accent, #3b82f6) 18%, transparent);
  color: var(--cf-ink);
}

.split-recommend__reason {
  display: block;
  margin-top: 4px;
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  line-height: 1.4;
}

.split-compare__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
  margin-top: 6px;
}

.split-compare__card {
  text-align: left;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  padding: 10px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.75rem;
}

.split-compare__card--active {
  border-color: color-mix(in oklab, var(--cf-accent, #3b82f6) 55%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-ink) 3%, transparent);
}

@media (max-width: 640px) {
  .parse-grid {
    grid-template-columns: 1fr;
  }
}

.search-params {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.field--compact {
  min-width: 140px;
  flex: 0 0 auto;
}

.search-param-input {
  width: 120px;
}

.settings-panel {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-top: 4px;
}

.settings-panel--readonly .settings-section[inert] {
  opacity: 0.72;
}

.kb-readonly-hint {
  display: block;
  margin-top: 4px;
  font-size: 0.85rem;
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
}

.settings-section__title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--cf-ink);
}

.settings-section__desc,
.settings-note {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--cf-ink-soft);
  line-height: 1.45;
}

.settings-actions {
  display: flex;
  justify-content: flex-end;
}

.search-mode-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.search-mode-card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin: 0;
  padding: 12px 14px;
  border: 1px solid var(--cf-line);
  border-radius: 12px;
  background: color-mix(in srgb, var(--cf-ink) 2%, transparent);
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.search-mode-card:hover {
  border-color: color-mix(in srgb, var(--cf-accent, #0f9f8a) 40%, var(--cf-line));
}

.search-mode-card--on {
  border-color: var(--cf-accent, #0f9f8a);
  background: color-mix(in srgb, var(--cf-accent, #0f9f8a) 8%, transparent);
}

.search-mode-card__radio {
  margin-top: 3px;
  flex-shrink: 0;
}

.search-mode-card__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.search-mode-card__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.search-mode-card__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--cf-ink);
}

.search-mode-card__hint {
  font-size: 0.8125rem;
  color: var(--cf-ink-soft);
  line-height: 1.4;
}

.search-mode-card__params {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--cf-line);
}

.search-mode-card__param {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.search-mode-card__param-label {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.search-mode-card__rerank {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px dashed var(--cf-line);
  font-size: 0.8125rem;
  color: var(--cf-ink);
}

.search-mode-card__rerank-model {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hybrid-weight {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--cf-line);
}

.hybrid-weight__track {
  --semantic-pct: 70%;
  position: relative;
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    #3b82f6 0%,
    #3b82f6 var(--semantic-pct),
    #14b8a6 var(--semantic-pct),
    #14b8a6 100%
  );
}

.hybrid-weight__range {
  position: absolute;
  inset: 0;
  width: 100%;
  margin: 0;
  appearance: none;
  background: transparent;
  cursor: pointer;
}

.hybrid-weight__range::-webkit-slider-thumb {
  appearance: none;
  width: 14px;
  height: 18px;
  border-radius: 4px;
  border: 2px solid #fff;
  background: #fff;
  box-shadow: 0 1px 3px rgb(15 23 42 / 25%);
}

.hybrid-weight__range::-moz-range-thumb {
  width: 14px;
  height: 18px;
  border-radius: 4px;
  border: 2px solid #fff;
  background: #fff;
  box-shadow: 0 1px 3px rgb(15 23 42 / 25%);
}

.hybrid-weight__labels {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
}

.hybrid-weight__semantic {
  color: #3b82f6;
}

.hybrid-weight__keyword {
  color: #0d9488;
}

.kb-detail-header {
  align-items: center;
}

.kb-detail-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.kb-detail-titles {
  min-width: 0;
}

.docs-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  min-height: 32px;
}

.upload-panel--modal {
  margin-bottom: 0;
}
</style>
