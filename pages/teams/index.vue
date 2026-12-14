<script setup lang="ts">
definePageMeta({
  layout: 'default',
})

await navigateTo('/agents/multi', { replace: true })
</script>

<template>
  <div class="cf-page">
    <CfLoadingState />
  </div>
</template>
