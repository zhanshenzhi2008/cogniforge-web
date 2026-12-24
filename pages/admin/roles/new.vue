<template>
  <div class="cf-page">
    <CfBreadcrumb :items="crumbs" />
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('roles.createTitle') }}</h1>
        <p class="cf-page-sub">{{ t('roles.sub') }}</p>
      </div>
    </div>

    <CfLoadingState v-if="loading" />
    <CfRoleForm
      v-else
      :form="form"
      :permissions="permissions"
      :errors="errors"
      :editing="false"
      :system-role="false"
      :submitting="submitting"
      @submit="submit"
      @cancel="cancel"
    />
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'default',
  requiresAuth: true,
})

const { t } = useLocale()
const {
  loading,
  submitting,
  permissions,
  form,
  errors,
  loadCreate,
  submit,
  cancel,
} = useRoleForm(false)

const crumbs = computed(() => [
  { label: t('roles.title'), to: '/admin/roles' },
  { label: t('roles.createTitle') },
])

onMounted(() => {
  loadCreate()
})
</script>
