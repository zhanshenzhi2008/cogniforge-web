<template>
  <div class="cf-page nl2sql-page">
    <div class="cf-page-header">
      <div class="cf-page-heading">
        <h1 class="cf-page-title">{{ t('nl2sql.title') }}</h1>
        <p class="cf-page-sub">{{ t('nl2sql.sub') }}</p>
      </div>
      <div class="header-actions">
        <CfButton tone="secondary" icon="i-lucide-database" @click="navigateTo('/datasources')">
          {{ t('nl2sql.manageDs') }}
        </CfButton>
        <CfButton
          v-if="current"
          tone="secondary"
          icon="i-lucide-refresh-cw"
          :loading="syncing"
          @click="syncCurrent"
        >
          {{ t('ds.sync') }}
        </CfButton>
      </div>
    </div>

    <CfLoadingState v-if="loading" />
    <CfEmptyState
      v-else-if="sources.length === 0"
      icon="i-lucide-database"
      :message="t('nl2sql.needDs')"
    >
      <CfButton tone="primary" icon="i-lucide-plus" @click="navigateTo('/datasources')">
        {{ t('ds.new') }}
      </CfButton>
    </CfEmptyState>

    <div v-else class="nl2sql-layout">
      <aside class="nl2sql-schema cf-surface">
        <div class="nl2sql-schema__head">
          <CfSelect
            v-model="selectedId"
            :items="sourceItems"
            :placeholder="t('nl2sql.pickDs')"
          />
        </div>
        <p v-if="current" class="nl2sql-schema__meta">
          {{ t('ds.tables', { n: tables.length }) }}
        </p>
        <div v-if="tables.length === 0" class="nl2sql-schema__empty">
          {{ t('nl2sql.noSchema') }}
        </div>
        <details v-for="table in tables" :key="`${table.schema}.${table.name}`" class="schema-table">
          <summary>
            <span>{{ table.schema }}.{{ table.name }}</span>
            <small v-if="table.comment">{{ table.comment }}</small>
          </summary>
          <ul>
            <li v-for="col in table.columns" :key="col.name">
              <code>{{ col.name }}</code>
              <span>{{ col.type }}</span>
              <em v-if="col.pk">PK</em>
            </li>
          </ul>
        </details>
      </aside>

      <section class="nl2sql-main">
        <form class="nl2sql-ask cf-surface" @submit.prevent="runAsk">
          <UTextarea
            v-model="question"
            :rows="3"
            autoresize
            :placeholder="t('nl2sql.questionPh')"
          />
          <div class="nl2sql-ask__bar">
            <span class="cf-muted">{{ t('nl2sql.readonlyHint') }}</span>
            <CfButton
              type="submit"
              tone="primary"
              icon="i-lucide-sparkles"
              :loading="asking"
              :disabled="!selectedId || !question.trim()"
            >
              {{ t('nl2sql.ask') }}
            </CfButton>
          </div>
        </form>

        <div v-if="answer" class="nl2sql-answer">
          <div v-if="answer.explanation" class="cf-surface nl2sql-block">
            <h2>{{ t('nl2sql.explain') }}</h2>
            <p>{{ answer.explanation }}</p>
          </div>
          <div class="cf-surface nl2sql-block">
            <div class="nl2sql-block__head">
              <h2>SQL</h2>
              <CfButton tone="icon" icon="i-lucide-copy" :tip="t('common.copy')" @click="copySql" />
            </div>
            <pre class="nl2sql-sql">{{ answer.sql }}</pre>
            <p v-if="answer.retried" class="cf-muted">{{ t('nl2sql.retried') }}</p>
            <p v-if="answer.checks?.length" class="cf-muted">{{ t('nl2sql.checks') }}：{{ answer.checks.join('、') }}</p>
          </div>
          <div class="cf-surface nl2sql-block">
            <h2>{{ t('nl2sql.result', { n: answer.result?.count || 0 }) }}</h2>
            <p v-if="answer.masked_columns?.length" class="cf-muted">
              {{ t('nl2sql.masked', { cols: answer.masked_columns.join('、') }) }}
            </p>
            <div v-if="!answer.result || answer.result.columns.length === 0" class="cf-muted">
              {{ t('nl2sql.noRows') }}
            </div>
            <div v-else class="cf-table-wrap">
              <table class="cf-data-table">
                <thead>
                  <tr>
                    <th v-for="col in answer.result.columns" :key="col">{{ col }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, idx) in answer.result.rows" :key="idx">
                    <td v-for="(cell, cidx) in row" :key="cidx">{{ formatCell(cell) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { AskResult, Datasource, SchemaTable } from '@/composables/useDatasources'

definePageMeta({ layout: 'default' })

const { t } = useLocale()
const toast = useToast()
const api = useDatasources()

const loading = ref(true)
const sources = ref<Datasource[]>([])
const selectedId = ref('')
const question = ref('')
const asking = ref(false)
const syncing = ref(false)
const answer = ref<AskResult | null>(null)

const sourceItems = computed(() =>
  sources.value.map(item => ({ label: item.name, value: item.id })),
)

const current = computed(() => sources.value.find(item => item.id === selectedId.value) || null)

const tables = computed<SchemaTable[]>(() => current.value?.schema?.tables || [])

async function load() {
  loading.value = true
  const res = await api.list()
  loading.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  sources.value = res.data || []
  if (!selectedId.value && sources.value[0]) {
    selectedId.value = sources.value[0].id
  }
}

async function syncCurrent() {
  if (!selectedId.value) return
  syncing.value = true
  const res = await api.sync(selectedId.value)
  syncing.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  toast.add({ title: t('ds.synced', { n: res.data?.table_count || 0 }), color: 'success' })
  await load()
}

async function runAsk() {
  if (!selectedId.value || !question.value.trim()) return
  asking.value = true
  const res = await api.ask(selectedId.value, question.value.trim())
  asking.value = false
  if (res.error) {
    toast.add({ title: res.error, color: 'error' })
    return
  }
  answer.value = res.data || null
  if (res.data?.error) {
    toast.add({ title: res.data.error, color: 'error' })
  }
}

async function copySql() {
  if (!answer.value?.sql) return
  await navigator.clipboard.writeText(answer.value.sql)
  toast.add({ title: t('common.copy'), color: 'success' })
}

function formatCell(cell: unknown) {
  if (cell === null || cell === undefined) return '—'
  if (typeof cell === 'object') return JSON.stringify(cell)
  return String(cell)
}

watch(selectedId, () => {
  answer.value = null
})

onMounted(() => {
  void load()
})
</script>

<style scoped>
.nl2sql-layout {
  display: grid;
  grid-template-columns: minmax(240px, 300px) 1fr;
  gap: 16px;
  align-items: start;
}
.nl2sql-schema {
  padding: 12px;
  max-height: calc(100vh - 180px);
  overflow: auto;
}
.nl2sql-schema__head {
  margin-bottom: 8px;
}
.nl2sql-schema__meta,
.nl2sql-schema__empty {
  color: var(--ui-text-muted);
  font-size: 13px;
  margin: 0 0 8px;
}
.schema-table {
  border-top: 1px solid var(--ui-border);
  padding: 8px 0;
}
.schema-table summary {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.schema-table small {
  color: var(--ui-text-muted);
}
.schema-table ul {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
}
.schema-table li {
  display: flex;
  gap: 8px;
  font-size: 12px;
  padding: 2px 0;
}
.schema-table em {
  font-style: normal;
  color: var(--ui-primary);
}
.nl2sql-ask {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.nl2sql-ask__bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.nl2sql-answer {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
}
.nl2sql-block {
  padding: 12px;
}
.nl2sql-block h2 {
  font-size: 14px;
  margin: 0 0 8px;
}
.nl2sql-block__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.nl2sql-sql {
  margin: 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #0f172a;
  color: #e2e8f0;
  overflow: auto;
  font-size: 13px;
}
@media (max-width: 900px) {
  .nl2sql-layout {
    grid-template-columns: 1fr;
  }
}
</style>
