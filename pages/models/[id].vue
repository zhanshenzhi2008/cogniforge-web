<template>
  <div class="cf-page">
    <CfBreadcrumb :items="crumbs" />
    <h1 class="sr-only">{{ t('models.editTitle') }}</h1>

    <CfLoadingState v-if="editor.loading" />
    <template v-else>
      <CfProviderForm :editor="editor" />
      <CfConfirmModal
        v-model:open="editor.catalogDeleteVisible"
        :message="t('models.rosterDeleteConfirm', { name: editor.catalogDeleting?.label || editor.catalogDeleting?.value || '' })"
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
