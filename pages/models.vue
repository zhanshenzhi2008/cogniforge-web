<template>
  <div class="cf-page models-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('models.title') }}</h1>
        <p class="cf-page-sub">{{ t('models.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfViewModeToggle v-model="viewMode" storage-key="cf-models-view" :aria-label="t('models.viewMode')" />
        <CfButton v-if="hasPermission(PERM.providerEdit)" tone="primary" icon="i-lucide-plus" @click="handleCreate">
          {{ t('models.add') }}
        </CfButton>
      </div>
    </div>

    <!-- 区域一：默认配置。只决定「没另选时用谁」，不是供应商清单 -->
    <section class="models-section" aria-labelledby="models-defaults-title">
      <div class="models-section-head">
        <div>
          <h2 id="models-defaults-title" class="models-section-title">{{ t('models.defaultsSection') }}</h2>
          <p class="models-section-desc">{{ t('models.defaultsSectionDesc') }}</p>
        </div>
      </div>
      <div class="default-pickers">
        <div class="default-groups">
          <div v-for="group in defaultGroups" :key="group.key" class="default-group">
            <div class="default-group-title">{{ group.title }}</div>
            <div class="default-group-body">
              <div v-for="slot in group.slots" :key="slot.purpose" class="default-picker">
                <div class="default-picker-head">
                  <span class="default-picker-label">{{ slot.label }}</span>
                  <UBadge size="sm" variant="subtle" color="warning">
                    {{ isAdmin ? t('models.stripSiteDefault') : t('models.stripMyDefault') }}
                  </UBadge>
                </div>
                <div class="default-picker-select-wrap" :title="slot.hoverTitle || undefined">
                  <USelect
                    class="default-picker-select"
                    :model-value="slot.selectedId || undefined"
                    :items="slot.items"
                    value-key="value"
                    :placeholder="slot.items.length ? t('models.defaultUnset') : slot.emptyHint"
                    :disabled="!slot.items.length"
                    @update:model-value="(id: string | undefined) => onPickDefault(slot.purpose, id)"
                  >
                    <template #default="{ modelValue }">
                      {{ defaultClosedLabel(slot, modelValue) }}
                    </template>
                  </USelect>
                </div>
              </div>
            </div>
          </div>
        </div>
        <p class="default-picker-hint">{{ t('models.defaultPickerHint') }}</p>
      </div>
    </section>

    <div v-if="!providers.length && !loading" class="no-active-strip">
      {{ t('models.noActive') }}
      <CfButton v-if="hasPermission(PERM.providerEdit)" tone="primary" icon="i-lucide-plus" @click="handleCreate">{{ t('models.add') }}</CfButton>
    </div>

    <!-- 区域二：已保存的模型供应商 -->
    <section class="models-section" aria-labelledby="models-providers-title">
      <div class="models-section-head">
        <div>
          <h2 id="models-providers-title" class="models-section-title">
            {{ t('models.modelsSection') }}
            <span class="models-section-count">{{ t('models.count', { n: modelProviders.length }) }}</span>
          </h2>
          <p class="models-section-desc">{{ t('models.modelsSectionDesc') }}</p>
        </div>
        <span class="list-hint">{{ t('models.hint') }}</span>
      </div>

    <div v-if="loading" class="cf-panel">
      <CfLoadingState />
    </div>

    <div v-else-if="modelProviders.length === 0" class="cf-panel">
      <CfEmptyState icon="i-lucide-boxes" :message="t('models.empty')" />
    </div>

    <!-- Card view (default): compact 3–4+ columns -->
    <div v-else-if="viewMode === 'card'" class="provider-grid">
      <div
        v-for="p in modelProviders"
        :key="p.id"
        class="provider-card"
        :class="{
          'is-enabled': p.is_enabled,
          'is-default': p.is_default,
          'is-error': p.status === 'error',
        }"
        :title="t('models.hint')"
        @dblclick="handleView(p)"
      >
        <div class="provider-card-top">
          <div class="provider-cell">
            <span
              class="provider-icon"
              :style="{ background: getProviderMeta(p.provider)?.color + '18', color: getProviderMeta(p.provider)?.color }"
            >
              {{ getProviderMeta(p.provider)?.icon }}
            </span>
            <div class="provider-cell-text">
              <div class="provider-name-row">
                <span class="provider-name" :title="p.name">{{ p.name }}</span>
                <UBadge v-if="p.scope === 'public'" size="sm" variant="subtle" color="info">{{ t('models.scopePublic') }}</UBadge>
                <UBadge v-else size="sm" variant="subtle">{{ t('models.scopePrivate') }}</UBadge>
                <UBadge v-if="p.is_default" size="sm" variant="subtle" color="warning">{{ t('models.default') }}</UBadge>
                <UBadge v-if="p.is_preferred_chat" size="sm" variant="subtle" color="success">{{ t('models.myDefault') }}</UBadge>
              </div>
              <span v-if="showVendorSubtitle(p)" class="provider-type">{{ getProviderMeta(p.provider)?.label || p.provider }}</span>
            </div>
          </div>
        </div>

        <div class="provider-card-meta">
          <div class="cap-row">
            <UBadge v-if="hasCap(p, 'chat')" size="sm" variant="subtle">{{ t('models.capChat') }}</UBadge>
            <UBadge v-if="hasCap(p, 'embedding')" size="sm" variant="subtle">{{ t('models.capEmbed') }}</UBadge>
            <UBadge v-if="hasCap(p, 'rerank')" size="sm" variant="subtle" color="info">{{ t('models.capRerank') }}</UBadge>
            <UBadge v-if="hasCap(p, 'vision')" size="sm" variant="subtle" color="info">{{ t('models.capVision') }}</UBadge>
            <UBadge v-if="hasCap(p, 'asr')" size="sm" variant="subtle">{{ t('models.capAsr') }}</UBadge>
          </div>
          <code class="model-code" :title="chatModelsTitle(p)">{{ chatModelsLabel(p) }}</code>
          <span
            :class="['status-badge', connectionKind(p)]"
            :title="connectionTitle(p)"
          >
            <span class="dot" />{{ connectionLabel(p) }}
          </span>
        </div>
        <div class="provider-card-url cf-muted" :title="p.base_url || ''">{{ p.base_url || '—' }}</div>

        <div class="provider-card-footer" @dblclick.stop>
          <USwitch
            :model-value="p.is_enabled"
            size="sm"
            :disabled="!canWrite(p)"
            @update:model-value="handleToggleEnable(p)"
          />
          <div class="action-btns">
            <CfButton
              v-if="hasCap(p, 'chat')"
              tone="icon"
              icon="i-lucide-messages-square"
              :class="{ 'default-affordance--on': isChatDefault(p) }"
              :tip="defaultChatTip(p)"
              :loading="settingDefaultId === p.id + ':chat'"
              @click="handleSetDefault(p.id, 'chat')"
            />
            <CfButton
              v-if="hasCap(p, 'embedding')"
              tone="icon"
              icon="i-lucide-database"
              :class="{ 'default-affordance--on': isEmbedDefault(p) }"
              :tip="defaultEmbedTip(p)"
              :loading="settingDefaultId === p.id + ':embedding'"
              @click="handleSetDefault(p.id, 'embedding')"
            />
            <CfButton
              tone="icon"
              icon="i-lucide-plug-zap"
              :tip="t('models.test')"
              :loading="testLoading && testingProviderId === p.id"
              @click="handleTest(p.id)"
            />
            <CfButton
              v-if="canWrite(p)"
              tone="icon-accent"
              icon="i-lucide-pencil"
              :tip="t('common.edit')"
              @click="handleEdit(p)"
            />
            <CfButton
              v-if="canWrite(p)"
              tone="icon-danger"
              icon="i-lucide-trash-2"
              :tip="t('common.delete')"
              @click="askDelete(p)"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- List view -->
    <div v-else class="cf-panel">
      <div class="cf-table-wrap">
        <table class="cf-data-table">
          <thead>
            <tr>
              <th>{{ t('models.provider') }}</th>
              <th>{{ t('common.model') }}</th>
              <th>{{ t('models.connection') }}</th>
              <th>Base URL</th>
              <th>{{ t('models.enable') }}</th>
              <th class="cf-col-actions actions-col">{{ t('common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in modelProviders"
              :key="p.id"
              class="list-row"
              :class="{
                'row-default': p.is_default,
                'row-error': p.status === 'error',
              }"
              :title="t('models.hint')"
              @dblclick="handleView(p)"
            >
              <td>
                <div class="provider-cell">
                  <span
                    class="provider-icon"
                    :style="{ background: getProviderMeta(p.provider)?.color + '18', color: getProviderMeta(p.provider)?.color }"
                  >
                    {{ getProviderMeta(p.provider)?.icon }}
                  </span>
                  <div class="provider-cell-text">
                    <div class="provider-name-row">
                      <span class="provider-name">{{ p.name }}</span>
                      <UBadge v-if="p.scope === 'public'" size="sm" variant="subtle" color="info">{{ t('models.scopePublic') }}</UBadge>
                      <UBadge v-else size="sm" variant="subtle">{{ t('models.scopePrivate') }}</UBadge>
                      <UBadge v-if="p.is_default" size="sm" variant="subtle" color="warning">{{ t('models.default') }}</UBadge>
                      <UBadge v-if="p.is_preferred_chat" size="sm" variant="subtle" color="success">{{ t('models.myDefault') }}</UBadge>
                    </div>
                    <span v-if="showVendorSubtitle(p)" class="provider-type">{{ getProviderMeta(p.provider)?.label || p.provider }}</span>
                  </div>
                </div>
              </td>
              <td>
                <code class="model-code" :title="chatModelsTitle(p)">{{ chatModelsLabel(p) }}</code>
              </td>
              <td>
                <span
                  :class="['status-badge', connectionKind(p)]"
                  :title="connectionTitle(p)"
                >
                  <span class="dot" />{{ connectionLabel(p) }}
                </span>
              </td>
              <td class="cf-muted url-cell" :title="p.base_url || ''">{{ p.base_url || '—' }}</td>
              <td @dblclick.stop>
                <USwitch
                  :model-value="p.is_enabled"
                  size="sm"
                  :disabled="!canWrite(p)"
                  @update:model-value="handleToggleEnable(p)"
                />
              </td>
              <td @dblclick.stop>
                <div class="action-btns">
                  <CfButton
                    v-if="hasCap(p, 'chat')"
                    tone="icon"
                    icon="i-lucide-messages-square"
                    :class="{ 'default-affordance--on': isChatDefault(p) }"
                    :tip="defaultChatTip(p)"
                    :loading="settingDefaultId === p.id + ':chat'"
                    @click="handleSetDefault(p.id, 'chat')"
                  />
                  <CfButton
                    v-if="hasCap(p, 'embedding')"
                    tone="icon"
                    icon="i-lucide-database"
                    :class="{ 'default-affordance--on': isEmbedDefault(p) }"
                    :tip="defaultEmbedTip(p)"
                    :loading="settingDefaultId === p.id + ':embedding'"
                    @click="handleSetDefault(p.id, 'embedding')"
                  />
                  <CfButton
                    tone="icon"
                    icon="i-lucide-plug-zap"
                    :tip="t('models.test')"
                    :loading="testLoading && testingProviderId === p.id"
                    @click="handleTest(p.id)"
                  />
                  <CfButton
                    v-if="canWrite(p)"
                    tone="icon-accent"
                    icon="i-lucide-pencil"
                    :tip="t('common.edit')"
                    @click="handleEdit(p)"
                  />
                  <CfButton
                    v-if="canWrite(p)"
                    tone="icon-danger"
                    icon="i-lucide-trash-2"
                    :tip="t('common.delete')"
                    @click="askDelete(p)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    </section>

    <!-- Add / view / edit (same modal) -->
    <CfModal
      v-model:open="dialogVisible"
      :title="dialogTitle"
      :description="dialogDescription"
      :ui="{ content: 'sm:max-w-3xl' }"
    >
      <template #body>
        <!-- View: read-only detail sheet -->
        <div v-if="dialogMode === 'view' && viewingProvider" class="detail-sheet">
          <div class="detail-hero">
            <span
              class="detail-hero-icon"
              :style="{
                background: getProviderMeta(viewingProvider.provider)?.color + '18',
                color: getProviderMeta(viewingProvider.provider)?.color,
              }"
            >
              {{ getProviderMeta(viewingProvider.provider)?.icon }}
            </span>
            <div class="detail-hero-text">
              <div class="detail-hero-name">{{ viewingProvider.name }}</div>
              <div class="detail-hero-sub">
                {{ getProviderMeta(viewingProvider.provider)?.label || viewingProvider.provider }}
                <span class="active-strip-sep">·</span>
                <span
                  :class="['status-badge', connectionKind(viewingProvider)]"
                  :title="connectionTitle(viewingProvider)"
                >
                  <span class="dot" />{{ connectionLabel(viewingProvider) }}
                </span>
              </div>
              <div class="detail-hero-badges">
                <UBadge v-if="viewingProvider.scope === 'public'" size="sm" variant="subtle" color="info">{{ t('models.scopePublic') }}</UBadge>
                <UBadge v-else size="sm" variant="subtle">{{ t('models.scopePrivate') }}</UBadge>
                <UBadge v-if="viewingProvider.is_default" size="sm" variant="subtle" color="warning">{{ t('models.default') }}</UBadge>
                <UBadge v-if="viewingProvider.is_preferred_chat" size="sm" variant="subtle" color="success">{{ t('models.myDefault') }}</UBadge>
                <UBadge
                  size="sm"
                  variant="subtle"
                  :color="viewingProvider.is_enabled ? 'success' : 'neutral'"
                >
                  {{ viewingProvider.is_enabled ? t('models.enabledOn') : t('models.enabledOff') }}
                </UBadge>
              </div>
            </div>
          </div>

          <dl class="detail-list">
            <div class="detail-row">
              <dt>{{ t('models.providerName') }}</dt>
              <dd>{{ viewingProvider.name }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.vendor') }}</dt>
              <dd>{{ providerLabel(viewingProvider.provider) }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.scope') }}</dt>
              <dd>{{ viewingProvider.scope === 'public' ? t('models.scopePublic') : t('models.scopePrivate') }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.chatModels') }}</dt>
              <dd><code class="model-code">{{ chatModelsTitle(viewingProvider) }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.defaultModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.default_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.embeddingModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.embedding_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.rerankModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.rerank_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.visionModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.vision_model || viewingProvider.default_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.asrModel') }}</dt>
              <dd><code class="model-code">{{ viewingProvider.asr_model || '—' }}</code></dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.capabilities') }}</dt>
              <dd>{{ formatCapLabels(viewingProvider.capabilities) }}</dd>
            </div>
            <div class="detail-row">
              <dt>Base URL</dt>
              <dd class="detail-mono">{{ viewingProvider.base_url || '—' }}</dd>
            </div>
            <div class="detail-row">
              <dt>API Key</dt>
              <dd class="detail-mono">{{ maskApiKey(viewingProvider.api_key) }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.priority') }}</dt>
              <dd>{{ viewingProvider.priority }}</dd>
            </div>
            <div v-if="viewingProvider.extra_headers" class="detail-row detail-row--block">
              <dt>Extra Headers</dt>
              <dd>
                <pre class="detail-pre">{{ formatExtraHeaders(viewingProvider.extra_headers) }}</pre>
              </dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('models.lastTest') }}</dt>
              <dd>{{ d(viewingProvider.last_test_at) }}</dd>
            </div>
            <div v-if="viewingProvider.status === 'error' && viewingProvider.last_error" class="detail-row detail-row--block">
              <dt>{{ t('models.lastError') }}</dt>
              <dd class="detail-error">{{ viewingProvider.last_error }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('common.createdAt') }}</dt>
              <dd>{{ d(viewingProvider.created_at) }}</dd>
            </div>
            <div class="detail-row">
              <dt>{{ t('common.updatedAt') }}</dt>
              <dd>{{ d(viewingProvider.updated_at) }}</dd>
            </div>
          </dl>
        </div>

        <!-- Create / Edit form -->
        <form v-else id="provider-form" class="form-grid cf-form-inline" @submit.prevent="handleSubmit">
          <div class="field">
            <label class="field__label">
              <span>{{ t('models.vendor') }}</span>
              <span class="field__req" aria-hidden="true">*</span>
              <CfFieldHelp :text="vendorHelpText" />
            </label>
            <div class="provider-type-grid">
              <div
                v-for="preset in formPresetList"
                :key="preset.id"
                class="provider-type-option"
                :class="{ active: form.provider === preset.id }"
                @click="selectProvider(preset.id)"
              >
                <span class="option-icon">{{ preset.icon }}</span>
                <span class="option-label" :class="preset.local ? 'local-hint' : ''">{{ preset.label }}</span>
                <span v-if="preset.local" class="local-badge">{{ t('models.local') }}</span>
              </div>
            </div>
            <div v-if="form.provider" class="vendor-preview">
              <span class="vendor-preview-kicker">{{ t('models.cardPreviewKicker') }}</span>
              <span class="provider-name">{{ previewDisplayName }}</span>
              <span v-if="previewDisplayName !== cardVendorLabel" class="provider-type">{{ cardVendorLabel }}</span>
            </div>
            <p v-else class="vendor-preview is-empty">{{ t('models.cardPreviewEmpty') }}</p>
            <p v-if="vendorMismatch" class="field__hint vendor-mismatch">
              <span>{{ t('models.urlLooksLike', { label: urlVendorLabel }) }}</span>
              <button type="button" class="vendor-fix" @click="adoptUrlVendor">
                {{ t('models.useThisVendor', { label: urlVendorLabel }) }}
              </button>
            </p>
            <p v-if="errors.provider" class="field__error">{{ errors.provider }}</p>
          </div>

          <div v-if="form.provider === 'custom'" class="field">
            <label class="field__label">{{ t('models.providerName') }} <span class="field__req" aria-hidden="true">*</span></label>
            <UInput
              v-model="form.name"
              class="w-full"
              :maxlength="100"
              :placeholder="t('models.providerNamePh')"
              :color="errors.name ? 'error' : undefined"
              @update:model-value="errors.name = ''"
            />
            <p v-if="errors.name" class="field__error">{{ errors.name }}</p>
          </div>

          <div class="field">
            <label class="field__label">API Key <span class="field__req" :class="{ 'field__req--pad': dialogMode !== 'create' }" aria-hidden="true">*</span></label>
            <UInput
              v-model="form.api_key"
              class="w-full"
              type="password"
              :placeholder="dialogMode === 'edit' ? t('models.keyKeep') : t('models.keyPh')"
              :color="errors.api_key ? 'error' : undefined"
              autocomplete="off"
              @update:model-value="errors.api_key = ''"
              @focus="onApiKeyFocus"
              @blur="onApiKeyBlur"
            />
            <p v-if="errors.api_key" class="field__error">{{ errors.api_key }}</p>
          </div>

          <div class="field">
            <label class="field__label">Base URL <span class="field__req field__req--pad" aria-hidden="true">*</span></label>
            <UInput
              v-model="form.base_url"
              class="w-full"
              :placeholder="t('models.baseDefault', { url: form.provider ? getProviderMeta(form.provider)?.defaultBaseURL : '' })"
              @update:model-value="onBaseUrlInput"
            />
            <p class="field__hint">{{ t('models.baseUrlHint') }}</p>
          </div>

          <div class="field">
            <label class="field__label">
              <span>{{ t('models.capabilities') }}</span>
              <span class="field__req field__req--pad" aria-hidden="true">*</span>
              <CfFieldHelp :text="capabilitiesHintText" />
            </label>
            <div class="cap-groups">
              <div class="cap-group">
                <div class="cap-group-title">{{ t('models.capGroupChat') }}</div>
                <div class="cap-checks">
                  <label class="cap-check"><input v-model="form.capabilities" type="checkbox" value="chat"> {{ t('models.capChat') }}</label>
                  <label class="cap-check"><input v-model="form.capabilities" type="checkbox" value="vision"> {{ t('models.capVision') }}</label>
                </div>
              </div>
              <div class="cap-group">
                <div class="cap-group-title">{{ t('models.capGroupRetrieve') }}</div>
                <div class="cap-checks">
                  <label class="cap-check"><input v-model="form.capabilities" type="checkbox" value="embedding"> {{ t('models.capEmbed') }}</label>
                  <label class="cap-check"><input v-model="form.capabilities" type="checkbox" value="rerank"> {{ t('models.capRerank') }}</label>
                </div>
              </div>
              <div class="cap-group">
                <div class="cap-group-title">{{ t('models.capGroupSpeech') }}</div>
                <div class="cap-checks">
                  <label class="cap-check"><input v-model="form.capabilities" type="checkbox" value="asr"> {{ t('models.capAsr') }}</label>
                </div>
              </div>
            </div>
          </div>

          <div v-if="endpointRows.length" class="field field--endpoints">
            <label class="field__label">{{ t('models.endpointsTitle') }}</label>
            <ul class="endpoint-list">
              <li v-for="row in endpointRows" :key="row.key">
                <span class="endpoint-cap">{{ row.label }}</span>
                <code>{{ row.method }} {{ row.url }}</code>
              </li>
            </ul>
          </div>

          <div v-if="form.capabilities.includes('chat')" class="field">
            <label class="field__label">
              <span>{{ t('models.chatModels') }}</span>
              <span class="field__req field__req--pad" aria-hidden="true">*</span>
              <CfFieldHelp :text="chatModelsHelpText" />
            </label>
            <CfCatalogModelCheck
              v-model="form.chat_models"
              :items="catalogSelectItems('chat')"
              :doc-url="catalogDocUrl('chat')"
              :empty-ph="t('models.catalogEmptyPh')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
              :add-ph="t('models.catalogAddPh')"
              :add-label="t('models.catalogAdd')"
              :new-label="t('models.catalogNew')"
              :delete-label="t('models.catalogDelete')"
              :link-label="t('models.catalogLink')"
              @add="(id: string) => addChatCatalogModel(id)"
              @remove="(item) => askRemoveCatalogModel(item)"
            />
          </div>

          <div v-if="form.capabilities.includes('chat')" class="field">
            <label class="field__label">
              <span>{{ t('models.defaultModel') }}</span>
              <span class="field__req field__req--pad" aria-hidden="true">*</span>
            </label>
            <CfCatalogModelSelect
              v-model="form.default_model"
              :items="defaultChatSelectItems"
              :manage="false"
              :pick-ph="t('models.catalogPickPh')"
              :empty-ph="t('models.needChatModels')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
            />
          </div>

          <div v-if="form.capabilities.includes('embedding')" class="field">
            <label class="field__label">{{ t('models.embeddingModel') }} <span class="field__req field__req--pad" aria-hidden="true">*</span></label>
            <CfCatalogModelSelect
              v-model="form.embedding_model"
              :items="catalogSelectItems('embedding')"
              :doc-url="catalogDocUrl('embedding')"
              :pick-ph="t('models.catalogPickPh')"
              :empty-ph="t('models.catalogEmptyPh')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
              :add-ph="t('models.catalogAddPh')"
              :add-label="t('models.catalogAdd')"
              :new-label="t('models.catalogNew')"
              :delete-label="t('models.catalogDelete')"
              :link-label="t('models.catalogLink')"
              @add="(id: string) => addCatalogModel('embedding', id)"
              @remove="(item) => askRemoveCatalogModel(item)"
            />
          </div>

          <div v-if="form.capabilities.includes('rerank')" class="field">
            <label class="field__label">
              <span>{{ t('models.rerankModel') }}</span>
              <span class="field__req field__req--pad" aria-hidden="true">*</span>
              <CfFieldHelp :text="t('models.rerankModelHint')" />
            </label>
            <CfCatalogModelSelect
              v-model="form.rerank_model"
              :items="catalogSelectItems('rerank')"
              :doc-url="catalogDocUrl('rerank')"
              :pick-ph="t('models.catalogPickPh')"
              :empty-ph="t('models.catalogEmptyPh')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
              :add-ph="t('models.catalogAddPh')"
              :add-label="t('models.catalogAdd')"
              :new-label="t('models.catalogNew')"
              :delete-label="t('models.catalogDelete')"
              :link-label="t('models.catalogLink')"
              @add="(id: string) => addCatalogModel('rerank', id)"
              @remove="(item) => askRemoveCatalogModel(item)"
            />
          </div>

          <div v-if="form.capabilities.includes('vision')" class="field">
            <label class="field__label">
              <span>{{ t('models.visionModel') }}</span>
              <span class="field__req field__req--pad" aria-hidden="true">*</span>
              <CfFieldHelp :text="t('models.visionModelHint')" />
            </label>
            <CfCatalogModelSelect
              v-model="form.vision_model"
              :items="catalogSelectItems('vision')"
              :doc-url="catalogDocUrl('vision')"
              :pick-ph="t('models.catalogPickPh')"
              :empty-ph="t('models.catalogEmptyPh')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
              :add-ph="t('models.catalogAddPh')"
              :add-label="t('models.catalogAdd')"
              :new-label="t('models.catalogNew')"
              :delete-label="t('models.catalogDelete')"
              :link-label="t('models.catalogLink')"
              @add="(id: string) => addCatalogModel('vision', id)"
              @remove="(item) => askRemoveCatalogModel(item)"
            />
          </div>

          <div v-if="form.capabilities.includes('asr')" class="field">
            <label class="field__label">
              <span>{{ t('models.asrModel') }}</span>
              <span class="field__req field__req--pad" aria-hidden="true">*</span>
              <CfFieldHelp :text="t('models.asrModelHint')" />
            </label>
            <CfCatalogModelSelect
              v-model="form.asr_model"
              :items="catalogSelectItems('asr')"
              :doc-url="catalogDocUrl('asr')"
              :pick-ph="t('models.catalogPickPh')"
              :empty-ph="t('models.catalogEmptyPh')"
              :search-ph="t('models.catalogSearchPh')"
              :search-empty="t('models.catalogSearchEmpty')"
              :add-ph="t('models.catalogAddPh')"
              :add-label="t('models.catalogAdd')"
              :new-label="t('models.catalogNew')"
              :delete-label="t('models.catalogDelete')"
              :link-label="t('models.catalogLink')"
              @add="(id: string) => addCatalogModel('asr', id)"
              @remove="(item) => askRemoveCatalogModel(item)"
            />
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
              @blur="form.priority = clampPriority(form.priority)"
            />
          </div>

          <div v-if="isAdmin" class="field">
            <label class="field__label">
              <span>{{ t('models.scopePublic') }}</span>
              <span class="field__req field__req--pad" aria-hidden="true">*</span>
              <CfFieldHelp :text="t('models.scopePublicHint')" />
            </label>
            <div class="scope-toggle">
              <USwitch v-model="form.is_public" />
            </div>
          </div>
        </form>
      </template>

      <template #footer>
        <div class="modal-actions" :class="{ 'modal-actions--view': dialogMode === 'view' }">
          <template v-if="dialogMode === 'view'">
            <div class="modal-actions__right">
              <CfButton
                tone="secondary"
                icon="i-lucide-plug-zap"
                :loading="!!viewingProvider && testLoading && testingProviderId === viewingProvider.id"
                @click="viewingProvider && handleTest(viewingProvider.id)"
              >
                {{ t('models.test') }}
              </CfButton>
              <CfButton
                v-if="viewingProvider && canWrite(viewingProvider)"
                tone="primary"
                icon="i-lucide-pencil"
                @click="enterEditFromView"
              >
                {{ t('common.edit') }}
              </CfButton>
            </div>
          </template>
          <template v-else>
            <div class="modal-actions__left">
              <CfButton
                v-if="dialogMode === 'edit'"
                tone="secondary"
                icon="i-lucide-arrow-left"
                @click="dialogMode = 'view'"
              >
                {{ t('common.detail') }}
              </CfButton>
            </div>
            <div class="modal-actions__right">
              <CfButton tone="secondary" icon="i-lucide-x" @click="dialogVisible = false">{{ t('common.cancel') }}</CfButton>
              <CfButton
                form="provider-form"
                type="submit"
                tone="primary"
                :icon="dialogMode === 'edit' ? 'i-lucide-check' : 'i-lucide-plus'"
                :loading="submitting"
              >
                {{ dialogMode === 'edit' ? t('common.save') : t('common.add') }}
              </CfButton>
            </div>
          </template>
        </div>
      </template>
    </CfModal>

    <!-- 失败才弹出：成功只更新卡片 -->
    <CfModal v-model:open="testModalVisible" :title="t('models.testTitle')" :ui="{ content: 'sm:max-w-md' }">
      <template #body>
        <div class="test-result">
          <div v-if="testLoading" class="test-loading">
            <UIcon name="i-lucide-loader-circle" class="size-10 animate-spin" />
            <span>{{ t('models.testing') }}</span>
          </div>
          <div v-else-if="testResult" class="test-result-body">
            <div class="result-icon" :class="testResult.success ? 'success' : 'error'">
              <UIcon
                :name="testResult.success ? 'i-lucide-check-circle' : 'i-lucide-alert-circle'"
                class="size-12"
              />
            </div>
            <p class="result-message">{{ testResult.message }}</p>
            <p v-if="testResult.latency_ms" class="result-latency">
              {{ t('models.latency', { ms: testResult.latency_ms }) }}
            </p>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="modal-actions">
          <div class="modal-actions__right">
            <CfButton tone="primary" icon="i-lucide-plug-zap" @click="reTest">{{ t('models.retest') }}</CfButton>
          </div>
        </div>
      </template>
    </CfModal>

    <CfConfirmModal
      v-model:open="deleteVisible"
      :message="t('models.deleteText', { name: deleting?.name ?? '' })"
      :loading="deletingLoading"
      @confirm="confirmDelete"
    />
    <CfConfirmModal
      v-model:open="catalogDeleteVisible"
      :message="t('models.catalogDeleteConfirm', { name: catalogDeleting?.label || catalogDeleting?.value || '' })"
      :loading="catalogDeletingLoading"
      @confirm="confirmCatalogDelete"
    />
  </div>
</template>

<script setup lang="ts">
import {
  useProviders,
  matchProviderByBaseURL,
  providerLabel,
  getProviderMetaMap,
  isWebFetchOnlyProvider,
  isFetchToolOnly,
  type AIProvider,
  type ProviderPreset,
  type ProviderMeta,
  type CreateProviderInput,
  type UpdateProviderInput,
  type TestResult,
  type CatalogModelItem,
} from '@/composables/useProviders'
import { openAIPath } from '@/utils/openaiUrl'
import {
  clearMaskOnFocus,
  payloadApiKeyForUpdate,
  restoreMaskOnBlur,
  savedApiKeyMask as maskSavedApiKey,
} from '@/utils/apiKeyMask'
import type { ViewMode } from '@/components/CfViewModeToggle.vue'

definePageMeta({ layout: 'default' })

const toast = useToast()
const { t, d } = useLocale()
const { user } = useAuth()
const { hasPermission, PERM } = usePermission()
const { list, listPresets, create, update, remove, setDefault, test, listCatalog, addCatalog, deleteCatalog } = useProviders()
const catalogRows = ref<CatalogModelItem[]>([])

const loading = ref(false)
const submitting = ref(false)
const providers = ref<AIProvider[]>([])
const presetList = ref<ProviderPreset[]>([])
const isAdmin = computed(() => user.value?.role === 'admin')

/** 添加模型时不展示 Firecrawl；抓取 Key 在工具页配置。 */
const formPresetList = computed(() => {
  return presetList.value.filter(p => p.id !== 'firecrawl' || form.provider === 'firecrawl')
})

function hasCap(p: AIProvider, cap: string) {
  const caps = p.capabilities?.length ? p.capabilities : ['chat']
  return caps.includes(cap)
}

function capLabel(cap: string) {
  const map: Record<string, string> = {
    chat: t('models.capChat'),
    vision: t('models.capVision'),
    embedding: t('models.capEmbed'),
    rerank: t('models.capRerank'),
    asr: t('models.capAsr'),
    web_fetch: t('models.capWebFetch'),
  }
  return map[cap] || cap
}

function formatCapLabels(caps?: string[]) {
  const list = caps?.length ? caps : ['chat']
  return list.map(capLabel).join(' · ')
}

function canWrite(p: AIProvider) {
  return p.can_write === true
}

function clampPriority(n: number) {
  const v = Number.isFinite(n) ? Math.round(n) : 0
  if (v < 0) return 0
  if (v > 10) return 10
  return v
}

/** 卡片大字已经是厂商官方名时，不再重复第二行小字。 */
function showVendorSubtitle(p: AIProvider) {
  const vendor = (getProviderMeta(p.provider)?.label || p.provider || '').trim()
  return !!vendor && vendor !== (p.name || '').trim()
}

const modelProviders = computed(() => providers.value.filter(p => !isFetchToolOnly(p)))

function isChatDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default : !!p.is_preferred_chat
}

function isEmbedDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default_embedding : !!p.is_preferred_embedding
}

function isRerankDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default_rerank : !!p.is_preferred_rerank
}

function isVisionDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default_vision : !!p.is_preferred_vision
}

function isAsrDefault(p: AIProvider) {
  return isAdmin.value ? !!p.is_default_asr : !!p.is_preferred_asr
}

function defaultChatTip(p: AIProvider) {
  if (isChatDefault(p)) return t('models.defaultChatOn')
  return isAdmin.value ? t('models.setDefaultChat') : t('models.setMyDefaultChat')
}

function defaultEmbedTip(p: AIProvider) {
  if (isEmbedDefault(p)) return t('models.defaultEmbedOn')
  return isAdmin.value ? t('models.setDefaultEmbed') : t('models.setMyDefaultEmbed')
}

type DefaultPurpose = 'chat' | 'embedding' | 'rerank' | 'vision' | 'asr'

type DefaultPickerItem = {
  label: string
  value: string
  model: string
  hover: string
}

/** 该能力实际会用到的模型名；没有单独字段时回退对话模型。 */
function purposeModel(p: AIProvider, purpose: DefaultPurpose) {
  if (purpose === 'embedding') return (p.embedding_model || p.default_model || '').trim() || '—'
  if (purpose === 'rerank') return (p.rerank_model || p.default_model || '').trim() || '—'
  if (purpose === 'vision') return (p.vision_model || p.default_model || '').trim() || '—'
  if (purpose === 'asr') return (p.asr_model || p.default_model || '').trim() || '—'
  return (p.default_model || '').trim() || '—'
}

function defaultPickerItem(p: AIProvider, purpose: DefaultPurpose): DefaultPickerItem {
  const model = purposeModel(p, purpose)
  const vendor = providerLabel(p.provider) || p.provider
  return {
    label: `${vendor} · ${model}`,
    value: p.id,
    model,
    hover: `${vendor} ${model}`.trim(),
  }
}

const chatDefaultItems = computed(() =>
  modelProviders.value
    .filter(p => hasCap(p, 'chat') && p.is_enabled)
    .map(p => defaultPickerItem(p, 'chat')),
)

const embedDefaultItems = computed(() =>
  modelProviders.value
    .filter(p => hasCap(p, 'embedding') && p.is_enabled)
    .map(p => defaultPickerItem(p, 'embedding')),
)

const selectedChatDefaultId = computed(() => {
  const hit = modelProviders.value.find(p => isChatDefault(p))
  return hit?.id || ''
})

const selectedEmbedDefaultId = computed(() => {
  const hit = modelProviders.value.find(p => isEmbedDefault(p))
  return hit?.id || ''
})

const rerankDefaultItems = computed(() =>
  modelProviders.value
    .filter(p => hasCap(p, 'rerank') && p.is_enabled)
    .map(p => defaultPickerItem(p, 'rerank')),
)

const visionDefaultItems = computed(() =>
  modelProviders.value
    .filter(p => hasCap(p, 'vision') && p.is_enabled)
    .map(p => defaultPickerItem(p, 'vision')),
)

const asrDefaultItems = computed(() =>
  modelProviders.value
    .filter(p => hasCap(p, 'asr') && p.is_enabled)
    .map(p => defaultPickerItem(p, 'asr')),
)

const selectedRerankDefaultId = computed(() => modelProviders.value.find(p => isRerankDefault(p))?.id || '')
const selectedVisionDefaultId = computed(() => modelProviders.value.find(p => isVisionDefault(p))?.id || '')
const selectedAsrDefaultId = computed(() => modelProviders.value.find(p => isAsrDefault(p))?.id || '')

function defaultSlotMeta(items: DefaultPickerItem[], selectedId: string) {
  const hit = items.find(item => item.value === selectedId)
  return {
    hoverTitle: hit?.hover || '',
    closedModel: hit?.model || '',
  }
}

const defaultGroups = computed(() => [
  {
    key: 'chat',
    title: t('models.capGroupChat'),
    slots: [
      {
        purpose: 'chat' as DefaultPurpose,
        label: t('models.activeChat'),
        items: chatDefaultItems.value,
        selectedId: selectedChatDefaultId.value,
        emptyHint: t('models.needEnableChat'),
        ...defaultSlotMeta(chatDefaultItems.value, selectedChatDefaultId.value),
      },
      {
        purpose: 'vision' as DefaultPurpose,
        label: t('models.activeVision'),
        items: visionDefaultItems.value,
        selectedId: selectedVisionDefaultId.value,
        emptyHint: t('models.needEnableVision'),
        ...defaultSlotMeta(visionDefaultItems.value, selectedVisionDefaultId.value),
      },
    ],
  },
  {
    key: 'retrieve',
    title: t('models.capGroupRetrieve'),
    slots: [
      {
        purpose: 'embedding' as DefaultPurpose,
        label: t('models.activeEmbed'),
        items: embedDefaultItems.value,
        selectedId: selectedEmbedDefaultId.value,
        emptyHint: t('models.needEnableEmbed'),
        ...defaultSlotMeta(embedDefaultItems.value, selectedEmbedDefaultId.value),
      },
      {
        purpose: 'rerank' as DefaultPurpose,
        label: t('models.activeRerank'),
        items: rerankDefaultItems.value,
        selectedId: selectedRerankDefaultId.value,
        emptyHint: t('models.needEnableRerank'),
        ...defaultSlotMeta(rerankDefaultItems.value, selectedRerankDefaultId.value),
      },
    ],
  },
  {
    key: 'speech',
    title: t('models.capGroupSpeech'),
    slots: [
      {
        purpose: 'asr' as DefaultPurpose,
        label: t('models.activeAsr'),
        items: asrDefaultItems.value,
        selectedId: selectedAsrDefaultId.value,
        emptyHint: t('models.needEnableAsr'),
        ...defaultSlotMeta(asrDefaultItems.value, selectedAsrDefaultId.value),
      },
    ],
  },
])

function defaultClosedLabel(
  slot: { items: DefaultPickerItem[]; closedModel?: string; emptyHint: string },
  modelValue: unknown,
) {
  const id = typeof modelValue === 'string' ? modelValue : ''
  if (!id) return slot.items.length ? t('models.defaultUnset') : slot.emptyHint
  const hit = slot.items.find(item => item.value === id)
  return hit?.model || slot.closedModel || '—'
}

async function onPickDefault(purpose: DefaultPurpose, id: string | undefined | null) {
  const current = defaultGroups.value.flatMap(g => g.slots).find(s => s.purpose === purpose)?.selectedId
  if (!id || id === current) return
  await handleSetDefault(id, purpose)
}

const dialogVisible = ref(false)
const dialogMode = ref<'create' | 'view' | 'edit'>('create')
const editingId = ref('')
const viewingProvider = ref<AIProvider | null>(null)

const viewMode = ref<ViewMode>('card')

const dialogTitle = computed(() => {
  if (dialogMode.value === 'create') return t('models.createTitle')
  if (dialogMode.value === 'view') return t('models.viewTitle')
  return t('models.editTitle')
})

const dialogDescription = computed(() => {
  if (dialogMode.value === 'create') return t('models.createDesc')
  if (dialogMode.value === 'view') return t('models.viewDesc')
  return t('models.editDesc')
})

const deleteVisible = ref(false)
const deletingLoading = ref(false)
const deleting = ref<AIProvider | null>(null)
const catalogDeleteVisible = ref(false)
const catalogDeletingLoading = ref(false)
const catalogDeleting = ref<{ id?: string; label?: string; value?: string } | null>(null)

const settingDefaultId = ref('')
const testModalVisible = ref(false)
const testLoading = ref(false)
const testResult = ref<TestResult | null>(null)
const testingProviderId = ref('')

const form = reactive({
  provider: '',
  name: '',
  api_key: '',
  base_url: '',
  default_model: '',
  chat_models: [] as string[],
  embedding_model: '',
  rerank_model: '',
  vision_model: '',
  asr_model: '',
  capabilities: ['chat'] as string[],
  extra_headers_raw: '',
  priority: 0,
  is_public: false,
})
const savedApiKeyMask = ref('')

const errors = reactive({
  provider: '',
  name: '',
  api_key: '',
})

function getProviderMeta(key: string): ProviderMeta | undefined {
  return getProviderMetaMap()[key]
}

type ConnKind = 'ok' | 'fail' | 'testing' | 'untested'

/** 连接检测展示：未测过写「未测试」；测过写「测试通过 / 测试失败」 */
function connectionKind(p: AIProvider): ConnKind {
  if (p.status === 'testing') return 'testing'
  if (p.status === 'error') return 'fail'
  if (p.last_test_at) return 'ok'
  return 'untested'
}

function connectionLabel(p: AIProvider): string {
  const kind = connectionKind(p)
  if (kind === 'ok') return t('models.connOk')
  if (kind === 'fail') return t('models.connFail')
  if (kind === 'testing') return t('models.connTesting')
  return t('models.connUntested')
}

function connectionTitle(p: AIProvider): string | undefined {
  if (p.status === 'error' && p.last_error) return p.last_error
  if (!p.last_test_at) return t('models.connUntestedHint')
  return undefined
}

function maskApiKey(key?: string) {
  if (!key) return '—'
  if (/[*•]/.test(key)) return key
  if (key.length <= 8) return '••••••••'
  return `${key.slice(0, 3)}••••${key.slice(-4)}`
}

function formatExtraHeaders(headers: Record<string, any> | null) {
  if (!headers) return '—'
  try {
    return JSON.stringify(headers, null, 2)
  } catch {
    return String(headers)
  }
}

const cardVendorLabel = computed(() => providerLabel(form.provider))
const previewDisplayName = computed(() => {
  if (form.provider === 'custom') return form.name.trim() || t('models.cardPreviewName')
  return cardVendorLabel.value || form.name.trim() || t('models.cardPreviewName')
})
const urlVendor = computed(() => matchProviderByBaseURL(form.base_url))
const urlVendorLabel = computed(() => providerLabel(urlVendor.value))
const vendorMismatch = computed(() => !!urlVendor.value && !!form.provider && urlVendor.value !== form.provider)

function fillSuggestionsIfEmpty(_key: string) {
  // 模型名单改由数据库维护，选厂商时不再预填模型名。
}

const capabilitiesHintText = computed(() => {
  if (form.provider === 'jina') return t('models.capabilitiesJinaHint')
  return t('models.capabilitiesHint')
})

const vendorHelpText = computed(() => {
  if (form.provider === 'custom') return `${t('models.presetHint')} ${t('models.customHint')}`
  return t('models.presetHint')
})

const chatModelHelpText = computed(() => {
  if (form.provider === 'deepseek') return t('models.deepseekHint')
  if (form.provider === 'zhipu') return t('models.zhipuHint')
  return ''
})

const chatModelsHelpText = computed(() => {
  const extra = chatModelHelpText.value
  return extra ? `${t('models.chatModelsHint')} ${extra}` : t('models.chatModelsHint')
})

const mergeLegacyChatCatalog = ref(false)

function uniqueModelIds(ids: Array<string | undefined | null>) {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of ids) {
    const id = (raw || '').trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

function providerChatModels(p: AIProvider) {
  const stored = uniqueModelIds(p.chat_models || [])
  if (stored.length) return uniqueModelIds([p.default_model, ...stored])
  return uniqueModelIds([p.default_model])
}

function chatModelsTitle(p: AIProvider) {
  const ids = providerChatModels(p)
  return ids.length ? ids.join('、') : '—'
}

function chatModelsLabel(p: AIProvider) {
  const ids = providerChatModels(p)
  if (!ids.length) return '—'
  if (ids.length === 1) return ids[0]
  return t('models.chatModelsMore', { name: p.default_model || ids[0], n: ids.length })
}

const defaultChatSelectItems = computed(() =>
  form.chat_models.map(id => ({ label: id, value: id })),
)

function catalogSelectItems(capability: string) {
  const items = catalogRows.value
    .filter(r => r.capability === capability)
    .map(r => ({ id: r.id, label: r.label || r.model_id, value: r.model_id }))
  if (capability === 'chat') {
    for (const id of form.chat_models) {
      if (!items.some(item => item.value === id)) {
        items.push({ id: '', label: id, value: id })
      }
    }
  }
  return items
}

function catalogDocUrl(capability: string) {
  const meta = getProviderMeta(form.provider)
  return meta?.catalogUrls?.[capability] || meta?.docURL || ''
}

async function refreshCatalog() {
  if (!form.provider) {
    catalogRows.value = []
    return
  }
  const res = await listCatalog(form.provider)
  catalogRows.value = res.data || []
  if (mergeLegacyChatCatalog.value) {
    form.chat_models = uniqueModelIds([
      ...form.chat_models,
      ...catalogSelectItems('chat').map(item => item.value),
    ])
    mergeLegacyChatCatalog.value = false
  }
}

async function addCatalogModel(capability: string, modelId: string) {
  if (!form.provider || !modelId.trim()) return
  const res = await addCatalog({ vendor: form.provider, capability, model_id: modelId.trim() })
  if (res.error) {
    toast.add({ title: res.error || t('models.catalogAddFail'), color: 'error' })
    return
  }
  await refreshCatalog()
}

async function addChatCatalogModel(modelId: string) {
  const id = modelId.trim()
  if (!id) return
  await addCatalogModel('chat', id)
  form.chat_models = uniqueModelIds([...form.chat_models, id])
  if (!form.default_model.trim()) form.default_model = id
}

function askRemoveCatalogModel(item: { id?: string; label?: string; value?: string }) {
  if (!item.id) return
  catalogDeleting.value = item
  catalogDeleteVisible.value = true
}

async function confirmCatalogDelete() {
  const item = catalogDeleting.value
  if (!item?.id) return
  catalogDeletingLoading.value = true
  try {
    const res = await deleteCatalog(item.id)
    if (res.error) {
      toast.add({ title: res.error || t('models.catalogDeleteFail'), color: 'error' })
      return
    }
    catalogDeleteVisible.value = false
    const removed = item.value || item.label || ''
    catalogDeleting.value = null
    if (removed) {
      form.chat_models = form.chat_models.filter(id => id !== removed)
    }
    await refreshCatalog()
  } finally {
    catalogDeletingLoading.value = false
  }
}

const endpointRows = computed(() => {
  const base = form.base_url
  const rows: Array<{ key: string; label: string; method: string; url: string }> = []
  if (form.capabilities.includes('chat') || form.capabilities.includes('vision')) {
    rows.push({ key: 'chat', label: t('models.capChat'), method: 'POST', url: openAIPath(base, 'chat/completions') })
  }
  if (form.capabilities.includes('embedding')) {
    rows.push({ key: 'embedding', label: t('models.capEmbed'), method: 'POST', url: openAIPath(base, 'embeddings') })
  }
  if (form.capabilities.includes('rerank')) {
    rows.push({ key: 'rerank', label: t('models.capRerank'), method: 'POST', url: openAIPath(base, 'rerank') })
  }
  if (form.capabilities.includes('asr')) {
    rows.push({ key: 'asr', label: t('models.capAsr'), method: 'POST', url: openAIPath(base, 'audio/transcriptions') })
  }
  return rows
})

/** 点厂商模版：预填地址和推荐模型（不等于已开通）。地址、模型名之后仍可改。 */
function selectProvider(key: string) {
  form.provider = key
  if (key !== 'custom') {
    form.name = providerLabel(key) || key
  } else if (dialogMode.value === 'create') {
    form.name = ''
  }
  const meta = getProviderMeta(key)
  if (meta?.defaultBaseURL) {
    form.base_url = meta.defaultBaseURL
  }
  if (isWebFetchOnlyProvider(key)) {
    form.capabilities = ['chat']
    form.default_model = ''
    form.embedding_model = ''
    form.rerank_model = ''
  } else if (key === 'jina' && dialogMode.value === 'create') {
    form.capabilities = ['embedding', 'rerank']
    form.default_model = ''
    form.embedding_model = ''
    form.rerank_model = ''
  } else if (dialogMode.value === 'create') {
    const caps = (presetList.value.find(p => p.id === key)?.default_capabilities || []).filter(c => c !== 'web_fetch')
    if (caps.length) {
      form.capabilities = [...caps]
    } else if (form.capabilities.includes('web_fetch') && form.capabilities.length === 1) {
      form.capabilities = ['chat']
    }
  }
  if (dialogMode.value === 'create') {
    form.chat_models = []
    form.default_model = ''
    mergeLegacyChatCatalog.value = false
  }
  errors.provider = ''
  void refreshCatalog()
}

watch(() => form.chat_models.slice(), (ids) => {
  if (!form.capabilities.includes('chat')) return
  if (form.default_model && ids.includes(form.default_model)) return
  form.default_model = ids[0] || ''
})

/** 还没选厂商时，按地址自动对上（例如贴了智谱地址就选智谱）。已选手动点选优先。 */
function onBaseUrlInput(value?: string) {
  const matched = matchProviderByBaseURL(value ?? form.base_url)
  if (!matched || form.provider) return
  form.provider = matched
  if (matched !== 'custom') form.name = providerLabel(matched) || matched
  fillSuggestionsIfEmpty(matched)
  errors.provider = ''
}

/** 地址和当前厂商不一致时，只改卡片小字，保留已经填好的地址和模型名。 */
function adoptUrlVendor() {
  const key = matchProviderByBaseURL(form.base_url)
  if (!key) return
  form.provider = key
  if (key !== 'custom') form.name = providerLabel(key) || key
  fillSuggestionsIfEmpty(key)
  errors.provider = ''
}

function validate() {
  errors.provider = form.provider ? '' : t('models.needType')
  if (form.provider && form.provider !== 'custom') {
    form.name = providerLabel(form.provider) || form.provider
  }
  if (form.provider === 'custom' && !form.name.trim()) {
    errors.name = t('models.needName')
  } else if (form.provider === 'custom' && [...form.name.trim()].length > 100) {
    errors.name = t('models.nameTooLong')
  } else {
    errors.name = ''
  }
  if (dialogMode.value === 'create') {
    errors.api_key = form.api_key.trim() ? '' : t('models.needKey')
  } else {
    errors.api_key = ''
  }
  if (form.capabilities.includes('chat') && !form.chat_models.length) {
    toast.add({ title: t('models.needChatModels'), color: 'error' })
    return false
  }
  const missing =
    (form.capabilities.includes('chat') && !form.default_model.trim()) ||
    (form.capabilities.includes('embedding') && !form.embedding_model.trim()) ||
    (form.capabilities.includes('rerank') && !form.rerank_model.trim()) ||
    (form.capabilities.includes('asr') && !form.asr_model.trim())
  if (missing) {
    toast.add({ title: t('models.needModelName'), color: 'error' })
    return false
  }
  return !errors.provider && !errors.name && !errors.api_key
}

function onApiKeyFocus() {
  if (dialogMode.value !== 'edit') return
  form.api_key = clearMaskOnFocus(form.api_key, savedApiKeyMask.value)
}

function onApiKeyBlur() {
  if (dialogMode.value !== 'edit') return
  form.api_key = restoreMaskOnBlur(form.api_key, savedApiKeyMask.value)
}

function fillFormFromProvider(p: AIProvider) {
  form.provider = p.provider
  form.name = p.name
  savedApiKeyMask.value = maskSavedApiKey(p.api_key)
  form.api_key = savedApiKeyMask.value
  form.base_url = p.base_url || ''
  form.default_model = p.default_model || ''
  form.chat_models = uniqueModelIds([p.default_model, ...(p.chat_models || [])])
  mergeLegacyChatCatalog.value = !(p.chat_models && p.chat_models.length)
  // 旧数据还没写下可用名单时，打开编辑会把该厂商对话名单勾上，避免聊天里突然少模型。
  form.embedding_model = p.embedding_model || ''
  form.rerank_model = p.rerank_model || ''
  form.vision_model = p.vision_model || ''
  form.asr_model = p.asr_model || ''
  form.capabilities = p.capabilities?.length ? [...p.capabilities] : ['chat']
  form.capabilities = form.capabilities.filter(c => c !== 'web_fetch')
  if (!form.capabilities.length) form.capabilities = ['chat']
  form.priority = clampPriority(p.priority)
  form.is_public = p.scope === 'public'
  if (p.extra_headers) {
    try {
      form.extra_headers_raw = JSON.stringify(p.extra_headers, null, 2)
    } catch {
      form.extra_headers_raw = ''
    }
  } else {
    form.extra_headers_raw = ''
  }
  errors.provider = ''
  errors.name = ''
  errors.api_key = ''
  void refreshCatalog()
}

const handleCreate = () => {
  dialogMode.value = 'create'
  editingId.value = ''
  viewingProvider.value = null
  resetForm()
  dialogVisible.value = true
}

const handleView = (p: AIProvider) => {
  dialogMode.value = 'view'
  viewingProvider.value = p
  editingId.value = p.id
  fillFormFromProvider(p)
  dialogVisible.value = true
}

const handleEdit = (p: AIProvider) => {
  if (!canWrite(p)) {
    handleView(p)
    return
  }
  dialogMode.value = 'edit'
  viewingProvider.value = p
  editingId.value = p.id
  fillFormFromProvider(p)
  dialogVisible.value = true
}

const enterEditFromView = () => {
  if (!viewingProvider.value || !canWrite(viewingProvider.value)) return
  dialogMode.value = 'edit'
  fillFormFromProvider(viewingProvider.value)
}

const askDelete = (p: AIProvider) => {
  deleting.value = p
  deleteVisible.value = true
}

const confirmDelete = async () => {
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
  } finally {
    deletingLoading.value = false
  }
}

const handleToggleEnable = async (p: AIProvider) => {
  if (!canWrite(p)) return
  const newEnabled = !p.is_enabled
  const input: UpdateProviderInput = { is_enabled: newEnabled }
  const res = await update(p.id, input)
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: newEnabled ? t('models.enabledToast') : t('models.disabledToast'), color: 'success' })
  await fetchAll()
}

const handleSetDefault = async (id: string, purpose: DefaultPurpose = 'chat') => {
  const row = providers.value.find(p => p.id === id)
  const already =
    !!row &&
    ((purpose === 'chat' && isChatDefault(row)) ||
      (purpose === 'embedding' && isEmbedDefault(row)) ||
      (purpose === 'rerank' && isRerankDefault(row)) ||
      (purpose === 'vision' && isVisionDefault(row)) ||
      (purpose === 'asr' && isAsrDefault(row)))
  if (already) {
    toast.add({ title: t('models.alreadyDefaultGeneric'), color: 'neutral' })
    return
  }
  settingDefaultId.value = id + ':' + purpose
  try {
    const personal = !isAdmin.value
    const res = await setDefault(id, purpose, { personal })
    if (res.error) {
      toast.add({ title: res.error, color: 'error' })
      return
    }
    toast.add({ title: t(personal ? 'models.myDefaultGenericToast' : 'models.defaultGenericToast'), color: 'success' })
    await fetchAll()
  } finally {
    settingDefaultId.value = ''
  }
}

function patchProviderTestState(id: string, patch: Partial<AIProvider>) {
  const idx = providers.value.findIndex(p => p.id === id)
  if (idx >= 0) providers.value[idx] = { ...providers.value[idx], ...patch }
  if (viewingProvider.value?.id === id) {
    viewingProvider.value = { ...viewingProvider.value, ...patch }
  }
}

async function refreshProvidersQuiet() {
  const listRes = await list()
  if (listRes.error) return
  providers.value = listRes.data || []
  if (viewingProvider.value) {
    viewingProvider.value = providers.value.find(p => p.id === viewingProvider.value!.id) || viewingProvider.value
  }
}

const handleTest = async (id: string) => {
  testingProviderId.value = id
  testLoading.value = true
  patchProviderTestState(id, { status: 'testing' })
  if (!testModalVisible.value) testResult.value = null
  const res = await test(id)
  testLoading.value = false
  const result: TestResult = res.error
    ? { success: false, message: res.error, latency_ms: 0 }
    : (res.data || { success: false, message: t('models.testFail'), latency_ms: 0 })
  testResult.value = result
  const tested: Partial<AIProvider> = {
    status: result.success ? 'active' : 'error',
    last_test_at: new Date().toISOString(),
    last_error: result.success ? '' : result.message,
  }
  patchProviderTestState(id, tested)
  await refreshProvidersQuiet()
  const latest = providers.value.find(p => p.id === id)
  const expected = result.success ? 'ok' : 'fail'
  if (!latest || connectionKind(latest) !== expected) {
    patchProviderTestState(id, tested)
  }
  if (result.success) {
    testModalVisible.value = false
    toast.add({
      title: result.latency_ms ? t('models.testOkMs', { ms: result.latency_ms }) : t('models.testOk'),
      color: 'success',
    })
    return
  }
  testModalVisible.value = true
}

const reTest = async () => {
  if (testingProviderId.value) {
    await handleTest(testingProviderId.value)
  }
}

const handleSubmit = async () => {
  if (!validate()) return
  form.priority = clampPriority(form.priority)

  submitting.value = true
  try {
    let extraHeaders: Record<string, any> | undefined
    if (form.extra_headers_raw.trim()) {
      try {
        extraHeaders = JSON.parse(form.extra_headers_raw)
      } catch {
        toast.add({ title: t('models.headersBad'), color: 'error' })
        return
      }
    }

    const scope = isAdmin.value && form.is_public ? 'public' as const : 'private' as const

    if (dialogMode.value === 'edit') {
      const input: UpdateProviderInput = {
        name: form.name,
        provider: form.provider,
        base_url: form.base_url,
        api_key: payloadApiKeyForUpdate(form.api_key, savedApiKeyMask.value),
        default_model: form.default_model,
        chat_models: form.capabilities.includes('chat') ? uniqueModelIds([form.default_model, ...form.chat_models]) : [],
        embedding_model: form.embedding_model,
        rerank_model: form.rerank_model,
        vision_model: form.vision_model,
        asr_model: form.asr_model,
        capabilities: form.capabilities.filter(c => c !== 'web_fetch'),
        extra_headers: extraHeaders,
        priority: form.priority,
      }
      if (isAdmin.value) input.scope = scope
      const res = await update(editingId.value, input)
      if (res.error) {
        toast.add({ title: res.error, color: 'error' })
        return
      }
      toast.add({ title: t('common.saveOk'), color: 'success' })
    } else {
      const input: CreateProviderInput = {
        provider: form.provider,
        name: form.name,
        api_key: form.api_key,
        base_url: form.base_url,
        default_model: form.default_model,
        chat_models: form.capabilities.includes('chat') ? uniqueModelIds([form.default_model, ...form.chat_models]) : [],
        embedding_model: form.embedding_model,
        rerank_model: form.rerank_model,
        vision_model: form.vision_model,
        asr_model: form.asr_model,
        capabilities: form.capabilities.filter(c => c !== 'web_fetch'),
        extra_headers: extraHeaders,
        priority: form.priority,
        scope,
      }
      const res = await create(input)
      if (res.error) {
        toast.add({ title: res.error, color: 'error' })
        return
      }
      toast.add({ title: t('models.addOk'), color: 'success' })
    }
    dialogVisible.value = false
    await fetchAll()
  } catch {
    toast.add({ title: dialogMode.value === 'edit' ? t('common.saveFail') : t('models.addFail'), color: 'error' })
  } finally {
    submitting.value = false
  }
}

const resetForm = () => {
  form.provider = ''
  form.name = ''
  form.api_key = ''
  savedApiKeyMask.value = ''
  form.base_url = ''
  form.default_model = ''
  form.chat_models = []
  mergeLegacyChatCatalog.value = false
  form.embedding_model = ''
  form.rerank_model = ''
  form.vision_model = ''
  form.asr_model = ''
  form.capabilities = ['chat']
  form.extra_headers_raw = ''
  form.priority = 0
  form.is_public = false
  errors.provider = ''
  errors.name = ''
  errors.api_key = ''
  catalogRows.value = []
}

const fetchAll = async () => {
  loading.value = true
  try {
    const [listRes, presetRes] = await Promise.all([list(), listPresets()])
    if (listRes.error) {
      toast.add({ title: listRes.error, color: 'error' })
      return
    }
    providers.value = listRes.data || []
    if (presetRes.error) {
      toast.add({ title: presetRes.error, color: 'warning' })
      presetList.value = [{
        id: 'custom',
        label: '自定义兼容',
        icon: '✏️',
        color: '#475569',
        default_base_url: '',
        doc_url: '',
      }]
    } else {
      presetList.value = presetRes.data || []
    }
  } catch {
    toast.add({ title: t('models.listFail'), color: 'error' })
  } finally {
    loading.value = false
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
  gap: 8px;
  flex-shrink: 0;
}

.list-count {
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
  letter-spacing: 0.01em;
}

.list-hint {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
  opacity: 0.85;
}

.provider-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}

.provider-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid var(--cf-line);
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
  min-width: 0;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
}

.provider-card:hover {
  border-color: color-mix(in oklab, var(--cf-accent) 35%, var(--cf-line));
  transform: translateY(-1px);
}

.provider-card:focus-visible {
  outline: 2px solid var(--cf-accent);
  outline-offset: 2px;
}

.list-row {
  cursor: pointer;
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
  font-size: 22px;
  flex-shrink: 0;
}

.detail-hero-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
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
  font-size: 0.85rem;
  color: var(--cf-ink-soft);
}

.detail-hero-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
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

.detail-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.82rem;
}

.detail-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: color-mix(in oklab, var(--cf-ink) 4%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.78rem;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--cf-ink);
}

.detail-error {
  color: var(--cf-danger);
  font-size: 0.85rem;
  line-height: 1.45;
}

.provider-type-grid.is-locked .provider-type-option.disabled {
  opacity: 0.35;
  pointer-events: none;
}

.provider-type-grid.is-locked .provider-type-option:not(.active) {
  cursor: default;
}

.provider-card.is-enabled {
  border-color: color-mix(in oklab, var(--cf-accent) 28%, var(--cf-line));
}

.provider-card.is-default {
  box-shadow: inset 3px 0 0 var(--cf-accent);
}

.provider-card.is-error {
  border-color: color-mix(in oklab, var(--cf-danger) 35%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-danger) 4%, var(--cf-nav-surface, var(--cf-bg-elevated)));
}

.provider-card-top {
  min-width: 0;
}

.provider-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.provider-card-meta .model-code {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.provider-card-url {
  font-size: 0.72rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.provider-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--cf-line);
}

.cap-groups {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.cap-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  padding: 6px 8px;
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  min-width: 0;
}

.cap-group-title {
  margin-bottom: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--cf-ink-soft);
  white-space: nowrap;
}

.cap-row,
.cap-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.scope-toggle {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding-top: 4px;
}
.cap-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}

.models-section {
  margin-bottom: 22px;
}

.models-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.models-section-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 650;
  color: var(--cf-ink, inherit);
  line-height: 1.3;
}

.models-section-count {
  margin-left: 8px;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--cf-ink-soft);
}

.models-section-desc {
  margin: 4px 0 0;
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
  line-height: 1.45;
}

.default-pickers {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 0;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid var(--cf-line);
  background: var(--cf-bg-muted, var(--cf-bg));
}

.default-groups {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  align-items: stretch;
}

.default-group {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid color-mix(in oklab, var(--cf-ink) 16%, transparent);
  border-radius: 10px;
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
  box-shadow: 0 1px 2px color-mix(in oklab, var(--cf-ink) 6%, transparent);
}

.default-group-title {
  padding: 8px 12px;
  border-bottom: 1px solid color-mix(in oklab, var(--cf-accent) 22%, var(--cf-line));
  background: var(--cf-accent-soft, color-mix(in oklab, var(--cf-accent) 14%, var(--cf-nav-surface, var(--cf-bg-elevated))));
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--cf-ink, inherit);
  white-space: nowrap;
}

.default-group-body {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  column-gap: 8px;
  row-gap: 6px;
  align-items: center;
  align-content: start;
  flex: 1;
  padding: 8px 10px 10px;
}

.default-picker {
  display: contents;
}

.default-picker-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.default-picker-label {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--cf-accent-ink, var(--cf-accent));
  white-space: nowrap;
}

.default-picker-select-wrap,
.default-picker-select {
  width: 100%;
  min-width: 0;
}

.default-picker :deep(.default-picker-select),
.default-picker :deep(button.default-picker-select) {
  width: 100%;
}

.default-picker-hint {
  margin: 0;
  font-size: 0.8rem;
  color: var(--cf-ink-soft);
}

:deep(.default-affordance--on) {
  color: #ca8a04;
  background: color-mix(in oklab, #ca8a04 14%, transparent);
}

@media (max-width: 1100px) {
  .default-groups {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .default-groups {
    grid-template-columns: 1fr;
  }
  .default-picker-select-wrap,
  .default-picker-select {
    min-width: 0;
  }
}

.no-active-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  margin-bottom: 14px;
  border-radius: 8px;
  border: 1px dashed var(--cf-line);
  color: var(--cf-ink-soft);
  font-size: 0.875rem;
}

.provider-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.provider-icon {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  flex-shrink: 0;
}

.provider-cell-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.provider-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.provider-name {
  font-weight: 600;
  color: var(--cf-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.provider-type {
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.model-code {
  font-size: 0.8rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: var(--cf-ink);
  background: transparent;
}

.url-cell {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-btns {
  display: flex;
  align-items: center;
  gap: 2px;
}

.actions-col {
  width: 168px;
}

.row-default td:first-child {
  box-shadow: inset 3px 0 0 var(--cf-accent);
}

.row-error td {
  background: color-mix(in oklab, var(--cf-danger) 4%, transparent);
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.8rem;
  white-space: nowrap;
}

.status-badge .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.status-badge.ok { color: #16a34a; }
.status-badge.ok .dot { background: #16a34a; }
.status-badge.fail { color: #dc2626; }
.status-badge.fail .dot { background: #dc2626; }
.status-badge.testing { color: #ca8a04; }
.status-badge.testing .dot { background: #ca8a04; }
.status-badge.untested { color: var(--cf-ink-soft); }
.status-badge.untested .dot { background: var(--cf-ink-soft); opacity: 0.55; }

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

.vendor-preview .provider-name {
  font-size: 0.875rem;
  line-height: 1.2;
}

.vendor-preview .provider-type {
  line-height: 1.2;
  flex-shrink: 0;
}

.vendor-preview.is-empty {
  font-size: 12px;
  color: var(--cf-ink-soft);
  padding: 3px 8px;
}

.vendor-preview-kicker {
  font-size: 11px;
  color: var(--cf-ink-soft);
  margin-bottom: 0;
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

.suggest-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 8px;
}

.suggest-chips-label {
  width: 100%;
  font-size: 11px;
  color: var(--cf-ink-soft);
}

.suggest-chip {
  border: 1px solid var(--cf-line);
  background: color-mix(in srgb, var(--cf-panel, #fff) 88%, transparent);
  color: var(--cf-ink);
  font-size: 11px;
  line-height: 1.3;
  padding: 4px 8px;
  border-radius: 8px;
  cursor: pointer;
}

.suggest-chip:hover {
  border-color: color-mix(in srgb, var(--cf-accent) 45%, var(--cf-line));
}

.suggest-chip.active {
  border-color: var(--cf-accent);
  background: color-mix(in srgb, var(--cf-accent) 12%, transparent);
}

.endpoint-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.endpoint-list li {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  align-items: center;
  min-height: 32px;
  min-width: 0;
}
.endpoint-cap {
  flex-shrink: 0;
  min-width: 4.5em;
  color: var(--cf-ink-soft);
  font-size: 12px;
}
.endpoint-list code {
  font-size: 12px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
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

.field > :not(.field__label) {
  grid-column: 2;
  min-width: 0;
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

.form-grid.cf-form-inline .field.field--priority:not(.field--row):not(.field--compact):not(.field--stack),
.field.field--priority {
  align-items: center;
}

.cf-form-inline .field.field--priority:not(.field--row):not(.field--compact):not(.field--stack) > .priority-input,
.cf-form-inline .field.field--priority:not(.field--row):not(.field--compact):not(.field--stack) > :nth-child(2) {
  grid-column: 2;
  justify-self: start;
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

  .field--priority > .field__hint {
    grid-column: 1;
  }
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
}

.delete-text {
  margin: 0;
  color: var(--cf-ink-soft);
  line-height: 1.5;
}

.test-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 16px 0;
}

.test-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: var(--cf-ink-soft);
}

.test-result-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.result-icon.success { color: #16a34a; }
.result-icon.error { color: #dc2626; }

.result-message {
  margin: 0;
  font-size: 14px;
  color: var(--cf-ink);
}

.result-latency {
  margin: 0;
  font-size: 13px;
  color: var(--cf-ink-soft);
}

@media (max-width: 640px) {
  .provider-grid {
    grid-template-columns: 1fr;
  }

  .field,
  .form-grid.cf-form-inline .field.field--priority:not(.field--row):not(.field--compact):not(.field--stack),
  .form-grid.cf-form-inline .field:not(.field--row):not(.field--compact):not(.field--stack) {
    grid-template-columns: 1fr;
  }

  .cf-form-inline .field.field--priority:not(.field--row):not(.field--compact):not(.field--stack) > .field__hint {
    grid-column: 1;
  }

  .field > :not(.field__label),
  .field__label,
  .form-grid.cf-form-inline .field:not(.field--row):not(.field--compact):not(.field--stack) > :not(.field__label),
  .form-grid.cf-form-inline .field:not(.field--row):not(.field--compact):not(.field--stack) > .field__label {
    grid-column: 1;
    grid-row: auto;
    padding-top: 0;
    text-align: left;
    justify-content: flex-start;
  }

  .provider-type-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cap-groups {
    grid-template-columns: 1fr;
  }

  .url-cell {
    max-width: 120px;
  }

  .endpoint-list li {
    flex-wrap: wrap;
  }

  .endpoint-list code {
    white-space: normal;
    word-break: break-all;
  }
}

@media (min-width: 1100px) {
  .provider-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (min-width: 1400px) {
  .provider-grid {
    grid-template-columns: repeat(5, 1fr);
  }
}
</style>
