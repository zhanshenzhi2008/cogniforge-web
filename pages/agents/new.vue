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
  padding-top: 4px;
  padding-bottom: 8px;
}
</style>
