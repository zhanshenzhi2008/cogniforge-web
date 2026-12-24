<template>
  <form id="role-form" class="role-form form-grid cf-form-inline" @submit.prevent="emit('submit')">
    <div class="field">
      <label class="field__label">{{ t('roles.name') }}</label>
      <UInput
        :model-value="form.name"
        class="w-full"
        :placeholder="t('roles.namePh')"
        :disabled="systemRole"
        @update:model-value="onName"
      />
      <p v-if="errors.name" class="field__error">{{ errors.name }}</p>
    </div>

    <div class="field">
      <label class="field__label">{{ t('roles.code') }}</label>
      <UInput
        :model-value="form.code"
        class="w-full"
        :placeholder="t('roles.codePh')"
        :disabled="editing"
        @update:model-value="onCode"
      />
      <p class="field__hint">{{ t('roles.codeHint') }}</p>
      <p v-if="errors.code" class="field__error">{{ errors.code }}</p>
    </div>

    <div class="field">
      <label class="field__label">{{ t('common.description') }}</label>
      <UTextarea
        :model-value="form.description"
        class="w-full"
        :rows="3"
        :placeholder="t('roles.descPh')"
        :disabled="systemRole"
        @update:model-value="form.description = String($event || '')"
      />
    </div>

    <div v-if="showSecurityLevel" class="field">
      <label class="field__label">{{ t('roles.clearance') }}</label>
      <USelect
        v-model="form.max_security_level"
        class="w-full"
        :items="clearanceOptions"
        value-key="value"
      />
      <p class="field__hint">{{ t('roles.clearanceHint') }}</p>
    </div>

    <div v-if="!systemRole" class="field field--perms">
      <label class="field__label">{{ t('roles.perms') }}</label>
      <div class="perm-groups">
        <details
          v-for="group in groupedPermissions"
          :key="group.name"
          class="perm-group"
          open
        >
          <summary class="perm-group__title">{{ group.name }}</summary>
          <div class="perm-grid">
            <UCheckbox
              v-for="perm in group.permissions"
              :key="perm.id"
              v-model="form.permission_ids"
              :value="perm.id"
              :label="perm.name"
            />
          </div>
        </details>
      </div>
    </div>
    <p v-else class="field__hint">{{ t('roles.systemClearanceOnly') }}</p>

    <div class="role-form__actions">
      <CfButton tone="secondary" icon="i-lucide-x" type="button" @click="emit('cancel')">
        {{ t('common.cancel') }}
      </CfButton>
      <CfButton
        form="role-form"
        type="submit"
        tone="primary"
        :icon="editing ? 'i-lucide-check' : 'i-lucide-plus'"
        :loading="submitting"
      >
        {{ editing ? t('common.save') : t('common.create') }}
      </CfButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import type { RoleFormState } from '~/composables/useRoleForm'

const props = defineProps<{
  form: RoleFormState
  permissions: Array<{ id: string; name: string; code: string; group?: string }>
  errors: { name: string; code: string }
  editing: boolean
  systemRole: boolean
  submitting: boolean
}>()

const emit = defineEmits<{
  submit: []
  cancel: []
}>()

const { t } = useLocale()
const { showSecurityLevel } = useSecurityFeatures()

const clearanceOptions = computed(() => [
  { label: t('roles.clearanceUnlimited'), value: '' },
  { label: t('kb.security.public'), value: 'public' },
  { label: t('kb.security.internal'), value: 'internal' },
  { label: t('kb.security.confidential'), value: 'confidential' },
  { label: t('kb.security.secret'), value: 'secret' },
])

const groupedPermissions = computed(() => {
  const groups: Record<string, Array<{ id: string; name: string }>> = {}
  props.permissions.forEach((perm) => {
    const groupName = perm.group || t('roles.otherGroup')
    if (!groups[groupName]) groups[groupName] = []
    groups[groupName].push({
      id: perm.id,
      name: `${perm.name} (${perm.code})`,
    })
  })
  return Object.entries(groups).map(([name, permissions]) => ({ name, permissions }))
})

function onName(value: string | number) {
  props.form.name = String(value || '')
  props.errors.name = ''
}

function onCode(value: string | number) {
  props.form.code = String(value || '')
  props.errors.code = ''
}
</script>

<style scoped>
.role-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--cf-line);
  border-radius: 10px;
  background: var(--cf-nav-surface, var(--cf-bg-elevated));
}

.field {
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr);
  column-gap: 12px;
  row-gap: 6px;
  align-items: start;
}

.field > :not(.field__label) {
  grid-column: 2;
  min-width: 0;
}

.field__label {
  grid-column: 1;
  grid-row: 1;
  padding-top: 7px;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.3;
  color: var(--cf-ink);
}

.field__hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-ink-soft);
}

.field__error {
  margin: 0;
  font-size: 0.75rem;
  color: var(--cf-danger);
}

.perm-groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}

.perm-group {
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  padding: 8px 12px;
}

.perm-group__title {
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--cf-ink);
  list-style: none;
}

.perm-group__title::-webkit-details-marker {
  display: none;
}

.perm-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  margin-top: 10px;
}

.role-form__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 640px) {
  .field {
    grid-template-columns: 1fr;
  }

  .field > :not(.field__label) {
    grid-column: 1;
  }
}
</style>
