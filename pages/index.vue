<template>
  <div class="dashboard-page">
    <header class="hero">
      <h1 class="hero-title font-display">
        {{ t('dash.welcome', { name: firstName }) }}
      </h1>
      <p class="hero-sub hero-sub--desktop">
        {{ t('dash.subDesktop') }}
      </p>
      <p class="hero-sub hero-sub--mobile">
        {{ t('dash.subMobile') }}
      </p>
    </header>

    <button
      type="button"
      class="quota-strip cf-surface"
      :class="{ 'is-warn': quotaSnap?.warn, 'is-empty': quotaGone }"
      @click="go('/usage')"
    >
      <span class="quota-strip__label">{{ t('dash.quota.label') }}</span>
      <span class="quota-strip__value font-display">{{ quotaCaption }}</span>
      <UIcon name="i-lucide-chevron-right" class="size-4 quota-strip__chevron" />
    </button>

    <div class="stat-grid">
      <button
        v-for="card in statCards"
        :key="card.key"
        type="button"
        class="stat-card cf-surface"
        @click="go(card.to)"
      >
        <div class="stat-top">
          <span v-if="card.valueSecondary != null" class="stat-value stat-value--pair font-display">
            <span>{{ card.value }}</span>
            <span class="stat-value__sep" aria-hidden="true">/</span>
            <span class="stat-value__secondary">{{ card.valueSecondary }}</span>
          </span>
          <span v-else class="stat-value font-display">{{ card.value }}</span>
          <span class="stat-icon" aria-hidden="true">
            <UIcon :name="card.icon" class="size-5" />
          </span>
        </div>
        <div class="stat-label">{{ card.label }}</div>
        <div class="stat-caption" :class="{ 'is-muted': !card.accent }">
          {{ card.caption }}
        </div>
      </button>
    </div>

    <div class="section-grid">
      <section class="panel panel--steps cf-surface">
        <h2 class="panel-title font-display">{{ t('dash.nextSteps') }}</h2>
        <div class="quick-list">
          <button
            v-for="item in quickActions"
            :key="item.to"
            type="button"
            class="quick-item"
            @click="go(item.to)"
          >
            <span class="quick-icon" aria-hidden="true">
              <UIcon :name="item.icon" class="size-4" />
            </span>
            <span class="quick-text">
              <span class="quick-title">{{ item.title }}</span>
              <span class="quick-desc">{{ item.desc }}</span>
            </span>
            <UIcon name="i-lucide-chevron-right" class="quick-chevron size-4" />
          </button>
        </div>
        <CfButton
          class="cta-btn"
          tone="primary"
          icon="i-lucide-flask-conical"
          block
          @click="go('/playground')"
        >
          {{ t('dash.openPlay') }}
        </CfButton>
      </section>

      <section class="panel panel--activity cf-surface">
        <h2 class="panel-title font-display">{{ t('dash.activity') }}</h2>
        <div class="activity-empty">
          <UIcon name="i-lucide-zap" class="activity-icon size-9" />
          <p class="activity-title">{{ t('dash.activityEmpty') }}</p>
          <p class="activity-hint">{{ t('dash.activityHint') }}</p>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { QuotaSnapshot } from '~/composables/useQuota'
import { CF_ICONS } from '~/constants/icons'

definePageMeta({
  layout: 'default',
})

const { user } = useAuth()
const { t } = useLocale()
const { list: listAgents } = useAgents()
const { list: listTeams } = useTeams()
const { list: listWorkflows } = useWorkflows()
const { listKBs } = useKnowledgeBases()
const { get } = useApi()
const { me: fetchQuota } = useQuota()
const quotaSnap = ref<QuotaSnapshot | null>(null)
const quotaGone = computed(() => quotaExhausted(quotaSnap.value))

const quotaCaption = computed(() => {
  if (quotaSnap.value?.unlimited) return t('dash.quota.unlimited')
  if (quotaGone.value) return t('quota.exhausted')
  if (quotaSnap.value?.warn) return t('dash.quota.warn')
  const limit = quotaSnap.value?.day.requests_limit || 0
  const used = quotaSnap.value?.day.requests_used || 0
  const left = Math.max(0, limit - used)
  return `${t('dash.quota.left', { n: left })} · ${t('dash.quota.of', { n: limit })}`
})

const firstName = computed(() => {
  const name = (user.value?.name || t('dash.guestName')).trim()
  return name.split(/\s+/)[0] || t('dash.guestName')
})

const counts = reactive({
  agents: 0,
  teams: 0,
  flows: 0,
  knowledge: 0,
  keys: 0,
})

const loading = ref(true)

function go(path: string) {
  void navigateTo(path)
}

const statCards = computed(() => [
  {
    key: 'agents',
    label: t('dash.stat.agentsLabel'),
    value: loading.value ? '—' : String(counts.agents),
    valueSecondary: loading.value ? '—' : String(counts.teams),
    caption:
      counts.agents > 0 || counts.teams > 0
        ? t('dash.stat.agentsCaption', { agents: counts.agents, teams: counts.teams })
        : t('dash.stat.firstAgent'),
    accent: counts.agents > 0 || counts.teams > 0,
    icon: CF_ICONS.agent,
    to: '/agents',
  },
  {
    key: 'flows',
    label: t('dash.stat.flows'),
    value: loading.value ? '—' : String(counts.flows),
    valueSecondary: null as string | null,
    caption: counts.flows > 0 ? t('dash.stat.total', { n: counts.flows }) : t('dash.stat.firstFlow'),
    accent: counts.flows > 0,
    icon: CF_ICONS.workflow,
    to: '/workflows',
  },
  {
    key: 'knowledge',
    label: t('dash.stat.knowledge'),
    value: loading.value ? '—' : String(counts.knowledge),
    valueSecondary: null as string | null,
    caption: counts.knowledge > 0 ? t('dash.stat.kbOn') : t('dash.stat.kbOff'),
    accent: counts.knowledge > 0,
    icon: CF_ICONS.knowledge,
    to: '/knowledge',
  },
  {
    key: 'keys',
    label: t('dash.stat.keys'),
    value: loading.value ? '—' : String(counts.keys),
    valueSecondary: null as string | null,
    caption: counts.keys > 0 ? t('dash.stat.total', { n: counts.keys }) : t('dash.stat.firstKey'),
    accent: counts.keys > 0,
    icon: CF_ICONS.key,
    to: '/keys',
  },
])

const quickActions = computed(() => [
  {
    title: t('dash.q.play.title'),
    desc: t('dash.q.play.desc'),
    to: '/playground',
    icon: CF_ICONS.chatQuick,
  },
  {
    title: t('dash.q.flow.title'),
    desc: t('dash.q.flow.desc'),
    to: '/workflows',
    icon: CF_ICONS.workflow,
  },
  {
    title: t('dash.q.kb.title'),
    desc: t('dash.q.kb.desc'),
    to: '/knowledge',
    icon: CF_ICONS.knowledge,
  },
  {
    title: t('dash.q.keys.title'),
    desc: t('dash.q.keys.desc'),
    to: '/keys',
    icon: CF_ICONS.key,
  },
])

async function loadCounts() {
  loading.value = true
  try {
    const [agentsRes, teamsRes, flowsRes, kbRes, keysRes, quotaRes] = await Promise.all([
      listAgents(),
      listTeams(),
      listWorkflows(),
      listKBs(),
      get<{ keys?: unknown[]; data?: unknown[]; total?: number } | unknown[]>('/api/v1/keys'),
      fetchQuota(),
    ])

    if (quotaRes.data) quotaSnap.value = quotaRes.data

    if (!agentsRes.error && Array.isArray(agentsRes.data)) {
      counts.agents = agentsRes.data.length
    }
    if (!teamsRes.error && Array.isArray(teamsRes.data)) {
      counts.teams = teamsRes.data.length
    }
    if (!flowsRes.error && Array.isArray(flowsRes.data)) {
      counts.flows = flowsRes.data.length
    }
    if (!kbRes.error && Array.isArray(kbRes.data)) {
      counts.knowledge = kbRes.data.length
    }

    if (!keysRes.error && keysRes.data) {
      const raw = keysRes.data as any
      if (Array.isArray(raw)) {
        counts.keys = raw.length
      } else if (Array.isArray(raw.keys)) {
        counts.keys = raw.keys.length
      } else if (Array.isArray(raw.data)) {
        counts.keys = raw.data.length
      } else if (typeof raw.total === 'number') {
        counts.keys = raw.total
      }
    }
  } catch {
    // keep zeros — dashboard stays usable
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void loadCounts()
})
</script>

<style scoped>
.dashboard-page {
  width: 100%;
  max-width: var(--cf-content-max);
  margin: 0 auto;
  padding: 36px var(--cf-page-pad) 56px;
  box-sizing: border-box;
}

.hero {
  margin-bottom: 32px;
}

.hero-title {
  margin: 0;
  font-size: clamp(2rem, 4vw, 2.75rem);
  font-weight: 700;
  letter-spacing: -0.035em;
  color: var(--cf-ink);
  line-height: 1.12;
}

.hero-sub {
  margin: 12px 0 0;
  font-size: 1rem;
  color: var(--cf-ink-soft);
  line-height: 1.5;
}

.hero-sub--mobile {
  display: none;
}

.quota-strip {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin: 0 0 16px;
  padding: 14px 16px;
  border-radius: 10px;
  cursor: pointer;
  text-align: left;
  font: inherit;
  color: inherit;
}
.quota-strip:hover {
  border-color: color-mix(in oklab, var(--cf-accent) 40%, var(--cf-line));
}
.quota-strip.is-warn { border-color: #d97706; }
.quota-strip.is-empty { border-color: #dc2626; }
.quota-strip__label { font-size: 0.85rem; color: var(--cf-ink-soft); }
.quota-strip__value { margin-left: auto; font-weight: 600; font-size: 0.95rem; }
.quota-strip__chevron { color: var(--cf-ink-soft); }

.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@media (min-width: 960px) {
  .stat-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }
}

.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 20px 18px 16px;
  border-radius: 10px;
  cursor: pointer;
  text-align: left;
  font: inherit;
  color: inherit;
  transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}

.stat-card:hover {
  transform: translateY(-1px);
  border-color: color-mix(in oklab, var(--cf-accent) 40%, var(--cf-line));
}

.stat-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.stat-value {
  font-size: 2rem;
  font-weight: 700;
  color: var(--cf-ink);
  line-height: 1;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.03em;
}
.stat-value--pair {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}
.stat-value__sep {
  font-size: 1.35rem;
  font-weight: 500;
  color: var(--cf-ink-soft);
  opacity: 0.55;
}
.stat-value__secondary {
  font-size: 1.55rem;
  font-weight: 600;
  color: var(--cf-ink-soft);
}

.stat-icon {
  color: var(--cf-accent);
  margin-top: 2px;
  opacity: 0.95;
}

.stat-label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--cf-ink);
}

.stat-caption {
  margin-top: 2px;
  font-size: 0.78rem;
  color: var(--cf-accent);
}

.stat-caption.is-muted {
  color: var(--cf-ink-soft);
}

.section-grid {
  margin-top: 28px;
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  align-items: stretch;
}

@media (min-width: 900px) {
  .section-grid {
    grid-template-columns: 1fr 1fr;
    gap: 24px;
  }
}

.panel {
  border-radius: 10px;
  padding: 22px 20px 20px;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.panel-title {
  margin: 0 0 8px;
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--cf-ink);
}

.quick-list {
  display: flex;
  flex-direction: column;
  flex: 1;
  margin-top: 4px;
}

.quick-item {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px 2px;
  border: 0;
  border-bottom: 1px solid var(--cf-line);
  border-radius: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font: inherit;
  transition: background 0.12s ease;
}

.quick-item:last-of-type {
  border-bottom: 0;
}

.quick-item:hover {
  background: color-mix(in oklab, var(--cf-accent) 5%, transparent);
}

.quick-icon {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--cf-accent);
  background: transparent;
}

.quick-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.quick-title {
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--cf-ink);
}

.quick-desc {
  font-size: 0.78rem;
  color: var(--cf-ink-soft);
}

.quick-chevron {
  color: color-mix(in oklab, var(--cf-ink-soft) 80%, transparent);
  flex-shrink: 0;
}

.cta-btn {
  margin-top: 16px;
  font-weight: 600;
}

.panel--activity {
  min-height: 340px;
}

.activity-empty {
  flex: 1;
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
  padding: 28px 20px;
  border: 1px dashed color-mix(in oklab, var(--cf-line) 90%, var(--cf-ink-soft));
  border-radius: 8px;
  background: color-mix(in oklab, var(--cf-bg) 35%, transparent);
}

.activity-icon {
  color: var(--cf-accent);
  margin-bottom: 6px;
}

.activity-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--cf-ink);
}

.activity-hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--cf-ink-soft);
  max-width: 260px;
  line-height: 1.45;
}

/* Mobile: match cogniforge-ui-mobile — stats 2×2, next steps, no activity */
@media (max-width: 899px) {
  .dashboard-page {
    padding: 24px var(--cf-page-pad) 40px;
  }

  .hero {
    margin-bottom: 22px;
  }

  .hero-title {
    font-size: clamp(1.85rem, 7vw, 2.2rem);
  }

  .hero-sub--desktop {
    display: none;
  }

  .hero-sub--mobile {
    display: block;
    font-size: 0.95rem;
  }

  .stat-grid {
    gap: 10px;
  }

  .stat-card {
    padding: 16px 14px 14px;
    border-radius: 10px;
  }

  .stat-value {
    font-size: 1.75rem;
  }

  .section-grid {
    margin-top: 26px;
  }

  .panel--steps {
    border: 0;
    background: transparent;
    padding: 0;
  }

  .panel--activity {
    display: none;
  }

  .quick-item {
    padding: 16px 0;
  }

  .cta-btn {
    margin-top: 20px;
    border-radius: 10px;
  }
}
</style>
