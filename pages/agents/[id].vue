<template>
  <div class="cf-page cf-page--flush">
    <div v-if="loading" class="cf-state">
      <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin" />
      <span>{{ t('common.loading') }}</span>
    </div>
    <div v-else-if="!agent" class="cf-state">
      <UIcon :name="CF_ICONS.agentMissing" class="size-8 opacity-50" />
      <p>{{ t('agents.empty') }}</p>
      <CfButton tone="secondary" icon="i-lucide-arrow-left" @click="navigateTo('/agents')">
        {{ t('common.back') }}
      </CfButton>
    </div>
    <template v-else>
      <div v-if="importWarnings.length" class="import-warn">
        <p>{{ t('agents.importWarn') }}</p>
        <ul>
          <li v-for="note in importWarnings" :key="note">{{ note }}</li>
        </ul>
      </div>
      <AgentStudio
        mode="edit"
        :agent-id="agent.id"
        :initial="agent"
        @saved="onSaved"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import type { Agent } from '@/composables/useAgents'
import { CF_ICONS } from '~/constants/icons'

definePageMeta({
  layout: 'default',
})

const route = useRoute()
const toast = useToast()
const { t } = useLocale()
const { get } = useAgents()

const loading = ref(true)
const agent = ref<Agent | null>(null)
const importWarnings = ref<string[]>([])

function onSaved(next: Agent) {
  agent.value = next
}

async function load() {
  loading.value = true
  try {
    const id = String(route.params.id || '')
    if (!id) {
      agent.value = null
      return
    }
    const res = await get(id)
    if (res.error || !res.data) {
      agent.value = null
      if (res.error) toast.add({ title: res.error, color: 'error' })
      return
    }
    agent.value = res.data
    try {
      const raw = sessionStorage.getItem('cf-agent-import-warnings')
      if (raw) {
        const parsed = JSON.parse(raw)
        importWarnings.value = Array.isArray(parsed) ? parsed.map(String) : []
        sessionStorage.removeItem('cf-agent-import-warnings')
      }
    } catch {
      importWarnings.value = []
    }
  } finally {
    loading.value = false
  }
}

watch(
  () => String(route.params.id || ''),
  () => {
    void load()
  },
  { immediate: true },
)
</script>

<style scoped>
.cf-page--flush {
  padding-top: 4px;
  padding-bottom: 8px;
}
.import-warn {
  margin: 8px 16px 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--ui-warning, #d97706) 12%, transparent);
  font-size: 13px;
}
.import-warn p { margin: 0 0 6px; font-weight: 600; }
.import-warn ul { margin: 0; padding-left: 18px; }
</style>
