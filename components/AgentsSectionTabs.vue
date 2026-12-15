<template>
  <div class="agents-tabs" role="tablist" :aria-label="t('agents.sectionTabsAria')">
    <NuxtLink
      v-for="item in items"
      :key="item.key"
      :to="item.to"
      role="tab"
      class="agents-tabs__item"
      :class="{ 'is-active': item.active }"
      :aria-selected="item.active"
    >
      {{ item.label }}
    </NuxtLink>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const { t } = useLocale()

const items = computed(() => {
  const path = route.path
  return [
    {
      key: 'agents',
      to: '/agents',
      label: t('agents.tabAgents'),
      active: path === '/agents' || path === '/agents/',
    },
    {
      key: 'multi',
      to: '/agents/multi',
      label: t('agents.tabMulti'),
      active: path === '/agents/multi' || path.startsWith('/agents/multi/'),
    },
  ]
})
</script>

<style scoped>
.agents-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin: 0 0 12px;
  padding: 3px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--cf-ink) 6%, transparent);
  border: 1px solid color-mix(in srgb, var(--cf-ink) 8%, transparent);
}

.agents-tabs__item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 0 14px;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--cf-ink-soft);
  text-decoration: none;
  transition: background 0.15s ease, color 0.15s ease;
}

.agents-tabs__item:hover {
  color: var(--cf-ink);
}

.agents-tabs__item.is-active {
  color: var(--cf-ink);
  background: var(--cf-surface-solid, var(--ui-bg, #fff));
  box-shadow: 0 1px 2px color-mix(in srgb, var(--cf-ink) 10%, transparent);
}
</style>
