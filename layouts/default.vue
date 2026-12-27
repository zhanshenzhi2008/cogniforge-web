<template>
  <div class="app-shell min-h-screen" :data-nav-style="navStyle">
    <UHeader
      :toggle="false"
      class="cf-header"
    >
      <template #left>
        <LayoutBrandMark />
      </template>

      <nav class="cf-nav" aria-label="Primary">
        <template v-for="item in desktopNavItems" :key="item.key">
          <UDropdownMenu
            v-if="item.children?.length"
            :items="item.menuItems"
          >
            <button
              type="button"
              class="cf-nav__link cf-nav__link--menu"
              :class="{ 'is-active': item.active }"
            >
              {{ item.label }}
              <UIcon name="i-lucide-chevron-down" class="cf-nav__chevron size-3.5" />
            </button>
          </UDropdownMenu>
          <NuxtLink
            v-else
            :to="item.to"
            class="cf-nav__link"
            :class="{ 'is-active': item.active }"
          >
            {{ item.label }}
          </NuxtLink>
        </template>
      </nav>

      <template #right>
        <LanguageSwitch />

        <UDropdownMenu :items="chromeMenuItems">
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-palette"
            size="sm"
            :aria-label="t('nav.themeAndNav')"
            class="cf-icon-btn"
          />
        </UDropdownMenu>

        <UDropdownMenu :items="userMenuItems">
          <button type="button" class="cf-user-chip" :title="userChipTitle">
            <UAvatar
              :src="user?.avatar_url || undefined"
              :alt="displayName"
              :text="userInitials"
              size="sm"
              class="cf-user-avatar"
            />
            <span class="cf-user-meta">
              <span class="cf-user-name">{{ displayName }}</span>
            </span>
            <UIcon name="i-lucide-chevron-down" class="cf-user-chevron size-3.5" />
          </button>
        </UDropdownMenu>

        <div class="lg:hidden">
          <CfButton
            tone="icon"
            icon="i-lucide-menu"
            :tip="t('nav.openMenu')"
            @click="mobileOpen = true"
          />
        </div>
      </template>
    </UHeader>

    <USlideover
      v-model:open="mobileOpen"
      :title="t('nav.mobile')"
      side="right"
      :ui="{ content: 'max-w-[17.5rem] w-full sm:max-w-xs' }"
    >
      <template #body>
        <div class="mobile-nav">
          <p class="mobile-nav__label">{{ t('nav.sectionMain') }}</p>
          <nav class="mobile-nav__list" aria-label="Mobile primary">
            <NuxtLink
              v-for="item in mobileNavItems"
              :key="item.key"
              :to="item.to"
              class="mobile-nav__link"
              :class="{ 'is-active': item.active }"
              @click="mobileOpen = false"
            >
              {{ item.label }}
            </NuxtLink>
          </nav>
          <p class="mobile-nav__label">{{ t('nav.sectionAccount') }}</p>
          <nav class="mobile-nav__list mobile-nav__list--account" aria-label="Account">
            <NuxtLink
              v-for="item in mobileAccountLinks"
              :key="item.to"
              :to="item.to"
              class="mobile-nav__link"
              :class="{ 'is-active': route.path === item.to || route.path.startsWith(`${item.to}/`) }"
              @click="mobileOpen = false"
            >
              {{ item.label }}
            </NuxtLink>
          </nav>
        </div>
      </template>
    </USlideover>

    <UMain class="app-shell__main">
      <slot />
    </UMain>
  </div>
</template>

<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import {
  APP_ACCOUNT_NAV,
  APP_PRIMARY_NAV,
  filterNavItems,
  isNavGroupActive,
  resolveActiveNavKey,
} from '~/constants/nav'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { user, clearAuth } = useAuth()
const { theme, themes, setTheme } = useTheme()
const { navStyle, navStyles, setNavStyle, init: initNavStyle } = useNavStyle()
const { t, applyFromSettings } = useLocale()

onMounted(async () => {
  initNavStyle()
  try {
    const { fetchUser, isLoggedIn } = useAuth()
    if (isLoggedIn()) await fetchUser()
  } catch {
    // keep local session if /auth/me is unavailable
  }
  try {
    const { get } = useApi()
    const res = await get<{ language?: string }>('/api/v1/settings')
    if (res.data?.language) applyFromSettings(res.data.language)
  } catch {
    // keep local/browser locale
  }
})

const mobileOpen = ref(false)

const { hasPermission, PERM } = usePermission()

const visibleNav = computed(() => {
  return filterNavItems(APP_PRIMARY_NAV, user.value?.role)
    .map((item) => {
      if (!item.children?.length) return item
      const children = item.children.filter((child) => {
        if (child.key === 'models') return hasPermission(PERM.providerView) || hasPermission(PERM.providerEdit)
        if (child.key === 'tools') return hasPermission(PERM.toolView) || hasPermission(PERM.toolEdit)
        return true
      })
      return { ...item, children }
    })
    .filter(item => item.to || (item.children && item.children.length > 0))
})
const activeKey = computed(() => resolveActiveNavKey(route.path))

const displayName = computed(() => user.value?.name || t('nav.userFallback'))
const userEmail = computed(() => (user.value?.email || '').trim())
const userChipTitle = computed(() => {
  if (userEmail.value) return `${displayName.value} · ${userEmail.value}`
  return displayName.value
})
const userInitials = computed(() => {
  const name = displayName.value.trim()
  if (!name) return '?'
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
})

type DesktopNavRow = {
  key: string
  label: string
  to?: string
  active: boolean
  children?: { key: string; to: string }[]
  menuItems?: DropdownMenuItem[][]
}

const desktopNavItems = computed<DesktopNavRow[]>(() =>
  visibleNav.value.map((item) => {
    const children = (item.children || [])
      .filter((child): child is typeof child & { to: string } => !!child.to)
    return {
      key: item.key,
      label: t(`nav.${item.key}`),
      to: item.to,
      active: isNavGroupActive(item, activeKey.value),
      children,
      menuItems: children.length
        ? [children.map(child => ({
            label: t(`nav.${child.key}`),
            to: child.to,
          }))]
        : undefined,
    }
  }),
)

const mobileNavItems = computed(() => {
  const rows: { key: string; label: string; to: string; active: boolean }[] = []
  for (const item of visibleNav.value) {
    if (item.to) {
      rows.push({
        key: item.key,
        label: t(`nav.${item.key}`),
        to: item.to,
        active: activeKey.value === item.key,
      })
    }
    for (const child of item.children || []) {
      if (!child.to) continue
      rows.push({
        key: child.key,
        label: t(`nav.${child.key}`),
        to: child.to,
        active: activeKey.value === child.key,
      })
    }
  }
  return rows
})

const accountNavItems = computed(() =>
  filterNavItems(APP_ACCOUNT_NAV, user.value?.role).filter((item) => {
    if (item.key === 'monitor') return hasPermission(PERM.monitorView)
    return true
  }),
)

const mobileAccountLinks = computed(() => {
  const items = [
    { label: t('nav.settings'), to: '/settings' },
    ...accountNavItems.value
      .filter((item): item is typeof item & { to: string } => !!item.to)
      .map(item => ({ label: t(`nav.${item.key}`), to: item.to })),
  ]
  if (user.value?.role === 'admin') {
    items.push(
      { label: t('nav.users'), to: '/admin/users' },
      { label: t('nav.roles'), to: '/admin/roles' },
      { label: t('nav.quota'), to: '/admin/quota' },
    )
  }
  return items
})

const chromeMenuItems = computed<DropdownMenuItem[][]>(() => [
  themes.map((item) => ({
    label: t(`theme.${item.id}.label`),
    description: t(`theme.${item.id}.desc`),
    type: 'checkbox' as const,
    checked: theme.value === item.id,
    onSelect: (e: Event) => {
      e.preventDefault()
      setTheme(item.id)
    },
  })),
  navStyles.map((item) => ({
    label: t(`navStyle.${item.id}.label`),
    description: t(`navStyle.${item.id}.desc`),
    type: 'checkbox' as const,
    checked: navStyle.value === item.id,
    onSelect: (e: Event) => {
      e.preventDefault()
      setNavStyle(item.id)
      toast.add({
        title: item.id === 'island' ? t('navStyle.switchedIsland') : t('navStyle.switchedEditorial'),
        color: 'success',
      })
    },
  })),
])

const userMenuItems = computed<DropdownMenuItem[][]>(() => {
  const isAdmin = user.value?.role === 'admin'
  const canMonitor = hasPermission(PERM.monitorView)
  const identity: DropdownMenuItem[] = [
    {
      label: displayName.value,
      description: userEmail.value || undefined,
      disabled: true,
    },
  ]
  const primary: DropdownMenuItem[] = [
    {
      label: t('nav.settings'),
      icon: 'i-lucide-settings',
      to: '/settings',
    },
    {
      label: t('nav.usage'),
      icon: 'i-lucide-chart-column',
      to: '/usage',
    },
  ]

  const extra: DropdownMenuItem[] = []
  if (canMonitor) {
    extra.push({
      label: t('nav.monitor'),
      icon: 'i-lucide-activity',
      to: '/monitor',
    })
  }
  if (isAdmin) {
    extra.push(
      {
        label: t('nav.users'),
        icon: 'i-lucide-users',
        to: '/admin/users',
      },
      {
        label: t('nav.roles'),
        icon: 'i-lucide-shield-check',
        to: '/admin/roles',
      },
      {
        label: t('nav.quota'),
        icon: 'i-lucide-gauge',
        to: '/admin/quota',
      },
    )
  }

  const logout: DropdownMenuItem[] = [
    {
      label: t('nav.logout'),
      icon: 'i-lucide-log-out',
      onSelect: async () => {
        try {
          const { post } = useApi()
          await post('/api/v1/auth/logout')
        } catch {
          // 即使 API 失败也清除本地状态
        } finally {
          clearAuth()
          toast.add({ title: t('nav.loggedOut'), color: 'success' })
          await router.push('/login')
        }
      },
    },
  ]

  return extra.length ? [identity, primary, extra, logout] : [identity, primary, logout]
})
</script>

<style scoped>
/* -------------------------------------------------------------------------- */
/* Shared                                                                     */
/* -------------------------------------------------------------------------- */
.cf-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: transparent;
}

.app-shell {
  background: transparent;
  --ui-header-height: 3.25rem;
}

.app-shell[data-nav-style='island'] {
  --ui-header-height: 3.5rem;
}

.cf-header :deep([data-slot='left']) {
  flex: 0 0 auto;
}

.cf-header :deep([data-slot='center']) {
  flex: 1 1 auto;
  justify-content: center;
  min-width: 0;
}

.cf-header :deep([data-slot='container']) {
  max-width: none !important;
  width: 100%;
}

.cf-header :deep([data-slot='right']) {
  flex: 0 0 auto;
  align-items: center;
  gap: 0.25rem;
  margin-left: auto;
}

.cf-header :deep(.cf-icon-btn) {
  height: 2rem;
  min-width: 2rem;
  justify-content: center;
}

.cf-nav {
  display: none;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  flex-wrap: nowrap;
}

@media (min-width: 1024px) {
  .cf-nav {
    display: flex;
  }
}

.cf-nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.15rem;
  padding: 0.35rem 0.55rem;
  font-size: 0.8125rem;
  font-weight: 500;
  letter-spacing: 0.01em;
  color: var(--cf-ink-soft);
  text-decoration: none;
  transition: color 0.15s ease, background 0.15s ease;
  white-space: nowrap;
}

button.cf-nav__link {
  border: 0;
  background: transparent;
  cursor: pointer;
  font: inherit;
}

.cf-nav__chevron {
  opacity: 0.7;
}

.cf-nav__link:hover {
  color: var(--cf-ink);
}

.cf-icon-btn {
  color: var(--cf-ink-soft);
}

.cf-user-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  height: 2rem;
  padding: 0 0.4rem 0 0.15rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  cursor: pointer;
  font: inherit;
  color: var(--cf-ink);
  transition: background 0.15s ease;
}

.cf-user-chip:hover {
  background: color-mix(in oklab, var(--cf-accent) 8%, transparent);
}

.cf-user-avatar {
  --ui-avatar-bg: color-mix(in oklab, var(--cf-accent) 18%, transparent);
  --ui-avatar-color: var(--cf-accent-ink);
  width: 1.65rem;
  height: 1.65rem;
}

.cf-user-meta {
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 7.5rem;
  line-height: 1.15;
}

.cf-user-name {
  font-size: 0.8125rem;
  font-weight: 500;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cf-user-chevron {
  color: var(--cf-ink-soft);
}

.app-shell__main {
  min-height: calc(100vh - 3.25rem);
  background: transparent;
}

.mobile-nav {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0 0 0.25rem;
}

.mobile-nav__label {
  margin: 0.15rem 0 0;
  padding: 0 0.15rem;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--cf-ink-soft);
  opacity: 0.75;
}

.mobile-nav__list {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
}

.mobile-nav__list--account {
  grid-template-columns: 1fr 1fr;
}

.mobile-nav__link {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 2.25rem;
  padding: 0.4rem 0.5rem;
  font-size: 0.8125rem;
  font-weight: 550;
  line-height: 1.2;
  text-align: center;
  color: var(--cf-ink-soft);
  text-decoration: none;
  border-radius: 0.55rem;
  border: 1px solid color-mix(in oklab, var(--cf-line) 80%, transparent);
  background: color-mix(in oklab, var(--cf-nav-surface, var(--ui-bg)) 55%, transparent);
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.mobile-nav__link:hover {
  color: var(--cf-ink);
  border-color: color-mix(in oklab, var(--cf-accent) 35%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-accent) 8%, transparent);
}

.mobile-nav__link.is-active {
  color: var(--cf-accent-ink);
  font-weight: 650;
  border-color: color-mix(in oklab, var(--cf-accent) 45%, var(--cf-line));
  background: color-mix(in oklab, var(--cf-accent) 16%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--cf-accent) 20%, transparent);
}

@media (max-width: 640px) {
  .cf-user-meta,
  .cf-user-chevron {
    display: none;
  }

  .cf-user-chip {
    padding: 0.15rem;
  }
}

/* -------------------------------------------------------------------------- */
/* A — 安静编辑室（默认）                                                      */
/* -------------------------------------------------------------------------- */
.app-shell[data-nav-style='editorial'] .cf-header :deep(header[data-slot='root']) {
  height: 3.25rem;
  background: color-mix(in oklab, var(--cf-nav-surface) 38%, transparent);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-bottom: 1px solid color-mix(in oklab, var(--cf-line) 55%, transparent);
  box-shadow: none;
  color: var(--cf-ink);
}

.app-shell[data-nav-style='editorial'] .cf-header :deep([data-slot='container']) {
  max-width: none !important;
  width: 100%;
  padding-inline: var(--cf-page-pad);
  gap: 1.25rem;
}

.app-shell[data-nav-style='editorial'] .cf-nav__link {
  color: var(--cf-ink-soft);
}

.app-shell[data-nav-style='editorial'] .cf-nav__link::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0.22rem;
  width: 0.72rem;
  height: 2px;
  border-radius: 999px;
  background: var(--cf-accent);
  transform: translateX(-50%) scaleX(0);
  transform-origin: center;
  transition: transform 0.18s ease;
}

.app-shell[data-nav-style='editorial'] .cf-nav__link:hover {
  color: var(--cf-ink);
}

.app-shell[data-nav-style='editorial'] .cf-nav__link.is-active {
  color: var(--cf-accent);
  font-weight: 600;
}

.app-shell[data-nav-style='editorial'] .cf-nav__link.is-active::after {
  transform: translateX(-50%) scaleX(1);
}

/* -------------------------------------------------------------------------- */
/* B — 悬浮岛                                                                  */
/* -------------------------------------------------------------------------- */
.app-shell[data-nav-style='island'] .cf-header :deep(header[data-slot='root']) {
  height: auto;
  min-height: 3.5rem;
  padding: 0.4rem 0.75rem 0.25rem;
  background: transparent;
  border-bottom: 0;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  color: var(--cf-ink);
}

.app-shell[data-nav-style='island'] .cf-header :deep([data-slot='container']) {
  max-width: none !important;
  width: calc(100% - 1.5rem);
  height: 2.85rem;
  padding-inline: var(--cf-page-pad);
  gap: 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--cf-line);
  background: var(--cf-nav-surface);
  color: var(--cf-ink);
  box-shadow: var(--cf-nav-shadow);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  transition: box-shadow 0.2s ease, transform 0.2s ease;
}

.app-shell[data-nav-style='island'] .cf-header :deep([data-slot='container']:hover) {
  box-shadow: var(--cf-nav-shadow);
}

.app-shell[data-nav-style='island'] .cf-nav {
  gap: 0.2rem;
}

.app-shell[data-nav-style='island'] .cf-nav__link {
  padding: 0.4rem 0.75rem;
  border-radius: 999px;
  color: var(--cf-ink-soft);
}

.app-shell[data-nav-style='island'] .cf-nav__link::after {
  display: none;
}

.app-shell[data-nav-style='island'] .cf-nav__link:hover {
  background: color-mix(in oklab, var(--cf-accent) 14%, transparent);
  color: var(--cf-ink);
}

.app-shell[data-nav-style='island'] .cf-nav__link.is-active {
  background: var(--cf-accent-soft);
  color: var(--cf-accent);
  font-weight: 600;
}

.app-shell[data-nav-style='island'] .cf-user-chip {
  color: var(--cf-ink);
}

.app-shell[data-nav-style='island'] .cf-user-chip:hover {
  background: color-mix(in oklab, var(--cf-accent) 14%, transparent);
}

.app-shell[data-nav-style='island'] .cf-icon-btn {
  color: var(--cf-ink-soft);
}

@media (max-width: 1023px) {
  .app-shell[data-nav-style='island'] .cf-header :deep([data-slot='container']) {
    border-radius: 1.1rem;
    height: 3.15rem;
  }
}
</style>
