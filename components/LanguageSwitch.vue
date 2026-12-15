<template>
  <UDropdownMenu :items="menuItems">
    <UButton
      color="neutral"
      variant="ghost"
      size="sm"
      class="cf-icon-btn lang-switch"
      :aria-label="t('locale.switch')"
    >
      <span class="lang-switch__pair" aria-hidden="true">
        <span class="lang-switch__glyph" :class="{ 'is-active': locale === 'zh-CN' }">文</span>
        <span class="lang-switch__sep">/</span>
        <span class="lang-switch__glyph" :class="{ 'is-active': locale === 'en-US' }">A</span>
      </span>
    </UButton>
  </UDropdownMenu>
</template>

<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

const { locale, locales, t, setLocale } = useLocale()
const toast = useToast()

const menuItems = computed<DropdownMenuItem[]>(() =>
  locales.map((item) => ({
    label: item.nativeLabel,
    type: 'checkbox' as const,
    checked: locale.value === item.code,
    onSelect: (e: Event) => {
      e.preventDefault()
      setLocale(item.code)
      toast.add({ title: t('locale.changed'), color: 'success' })
    },
  })),
)
</script>

<style scoped>
.lang-switch__pair {
  display: inline-flex;
  align-items: baseline;
  gap: 0.12rem;
  min-width: 1.75rem;
  justify-content: center;
  line-height: 1;
  font-weight: 600;
  letter-spacing: 0.02em;
  user-select: none;
}

.lang-switch__glyph {
  font-size: 0.78rem;
  color: var(--cf-ink-soft);
  opacity: 0.45;
  transition: color 0.15s ease, opacity 0.15s ease;
}

.lang-switch__glyph.is-active {
  color: var(--cf-accent);
  opacity: 1;
}

.lang-switch__sep {
  font-size: 0.65rem;
  color: var(--cf-ink-soft);
  opacity: 0.35;
  font-weight: 500;
}
</style>
