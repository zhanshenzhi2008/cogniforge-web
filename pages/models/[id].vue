<template>
  <div class="cf-page">
    <CfBreadcrumb :items="crumbs" />
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('models.editTitle') }}</h1>
        <p class="cf-page-sub">{{ t('models.editDesc') }}</p>
      </div>
    </div>

    <CfLoadingState v-if="editor.loading" />
    <template v-else>
      <CfProviderForm :editor="editor" />
      <CfConfirmModal
        v-model:open="editor.catalogDeleteVisible"
        :message="t('models.catalogDeleteConfirm', { name: editor.catalogDeleting?.label || editor.catalogDeleting?.value || '' })"
        :loading="editor.catalogDeletingLoading"
        @confirm="editor.confirmCatalogDelete"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'default',
  requiresAuth: true,
})

const { t } = useLocale()
const route = useRoute()
const editor = useProviderEditor('edit', String(route.params.id || ''))

const crumbs = computed(() => [
  { label: t('models.title'), to: '/models' },
  { label: t('models.editTitle') },
])

onMounted(() => {
  const id = String(route.params.id || '')
  if (!id || id === 'new') {
    navigateTo('/models/new')
    return
  }
  editor.loadEdit(id)
})
</script>
