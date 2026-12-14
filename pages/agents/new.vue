<template>
  <div class="cf-page cf-page--flush">
    <AgentStudio mode="create" />
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: 'default',
})
</script>

<style scoped>
.cf-page--flush {
  padding-top: 8px;
  padding-bottom: 12px;
}
</style>
