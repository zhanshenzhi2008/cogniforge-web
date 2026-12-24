<template>
  <nav class="cf-breadcrumb" :aria-label="t('common.breadcrumb')">
    <ol class="cf-breadcrumb__list">
      <li
        v-for="(item, index) in items"
        :key="`${item.label}-${index}`"
        class="cf-breadcrumb__item"
      >
        <NuxtLink
          v-if="item.to && index < items.length - 1"
          :to="item.to"
          class="cf-breadcrumb__link"
        >
          {{ item.label }}
        </NuxtLink>
        <span
          v-else
          class="cf-breadcrumb__current"
          :aria-current="index === items.length - 1 ? 'page' : undefined"
        >
          {{ item.label }}
        </span>
        <span
          v-if="index < items.length - 1"
          class="cf-breadcrumb__sep"
          aria-hidden="true"
        >/</span>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
export type CfBreadcrumbItem = {
  label: string
  to?: string
}

defineProps<{
  items: CfBreadcrumbItem[]
}>()

const { t } = useLocale()
</script>

<style scoped>
.cf-breadcrumb {
  margin: 0 0 10px;
}

.cf-breadcrumb__list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cf-breadcrumb__item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.cf-breadcrumb__link {
  color: var(--cf-accent-ink, var(--cf-accent));
  font-size: 0.8125rem;
  font-weight: 600;
  text-decoration: none;
}

.cf-breadcrumb__link:hover {
  text-decoration: underline;
}

.cf-breadcrumb__current {
  color: var(--cf-ink-soft);
  font-size: 0.8125rem;
}

.cf-breadcrumb__sep {
  color: var(--cf-ink-soft);
  font-size: 0.8125rem;
}
</style>
