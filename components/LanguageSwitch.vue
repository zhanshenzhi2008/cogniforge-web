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
.lang-switch {
  /* 避免父级 ghost 文字色盖过选中态 */
  color: var(--cf-ink-soft);
  height: 2rem;
}

.lang-switch__pair {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  min-width: 2.1rem;
  justify-content: center;
  line-height: 1;
  letter-spacing: 0.02em;
  user-select: none;
}

.lang-switch__glyph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.15em;
  height: 1.25em;
  padding: 0 0.18em;
  border-radius: 4px;
  font-size: 0.72rem;
  font-weight: 650;
  color: color-mix(in oklab, var(--cf-ink-soft) 70%, transparent);
  background: transparent;
  transition: color 0.15s ease, background 0.15s ease;
}

.lang-switch__glyph.is-active {
  color: var(--cf-on-accent);
  background: var(--cf-accent);
  font-weight: 750;
}

.lang-switch__sep {
  font-size: 0.62rem;
  color: color-mix(in oklab, var(--cf-ink-soft) 45%, transparent);
  font-weight: 500;
}
</style>
