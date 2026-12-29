<template>
  <div class="cf-page">
    <CfBreadcrumb :items="crumbs" />
    <h1 class="sr-only">{{ t('models.createTitle') }}</h1>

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
const editor = useProviderEditor('create')

const crumbs = computed(() => [
  { label: t('models.title'), to: '/models' },
  { label: t('models.createTitle') },
])

onMounted(() => {
  editor.loadCreate()
})
</script>
