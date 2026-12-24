<template>
  <div class="cf-page">
    <CfBreadcrumb :items="crumbs" />
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('roles.editTitle') }}</h1>
        <p class="cf-page-sub">{{ t('roles.sub') }}</p>
      </div>
    </div>

    <CfLoadingState v-if="loading" />
    <CfRoleForm
      v-else
      :form="form"
      :permissions="permissions"
      :errors="errors"
      :editing="true"
      :system-role="systemRole"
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
const route = useRoute()
const {
  loading,
  submitting,
  systemRole,
  permissions,
  form,
  errors,
  loadRole,
  submit,
  cancel,
} = useRoleForm(true)

const crumbs = computed(() => [
  { label: t('roles.title'), to: '/admin/roles' },
  { label: t('roles.editTitle') },
])

onMounted(() => {
  const id = String(route.params.id || '')
  if (!id || id === 'new') {
    navigateTo('/admin/roles/new')
    return
  }
  loadRole(id)
})
</script>
