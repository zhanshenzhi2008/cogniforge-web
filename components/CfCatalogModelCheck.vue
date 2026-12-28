<template>
  <div class="catalog-model-check">
    <div class="catalog-model-check__box">
      <div v-if="items.length" class="catalog-model-check__search">
        <UInput
          v-model="searchTerm"
          class="w-full"
          :placeholder="searchPh"
          :disabled="disabled"
          icon="i-lucide-search"
        />
      </div>
      <p v-if="!items.length" class="catalog-model-check__empty">{{ emptyPh }}</p>
      <p v-else-if="!filteredItems.length" class="catalog-model-check__empty">{{ searchEmpty }}</p>
      <ul v-else class="catalog-model-check__list">
        <li v-for="item in filteredItems" :key="item.value" class="catalog-model-check__row">
          <label class="catalog-model-check__pick">
            <input
              type="checkbox"
              :checked="selected.has(item.value)"
              :disabled="disabled"
              @change="toggle(item.value)"
            >
            <span>{{ item.label }}</span>
          </label>
          <button
            v-if="item.id"
            type="button"
            class="catalog-model-check__del"
            :aria-label="deleteLabel"
            :disabled="disabled"
            @click.prevent="emit('remove', item)"
          >
            <UIcon name="i-lucide-trash-2" class="size-3.5" />
          </button>
        </li>
      </ul>
      <div class="catalog-model-check__add-wrap">
        <button
          v-if="!adding"
          type="button"
          class="catalog-model-check__new"
          :disabled="disabled"
          @click="startAdd"
        >
          {{ newLabel }}
        </button>
        <div v-else class="catalog-model-check__add">
          <UInput
            ref="draftInput"
            v-model="draft"
            class="w-full"
            :placeholder="addPh"
            :disabled="disabled"
            @keydown.enter.prevent="addDraft"
          />
          <CfButton
            tone="secondary"
            :disabled="disabled || !draft.trim()"
            @click="addDraft"
          >
            {{ addLabel }}
          </CfButton>
        </div>
      </div>
    </div>
    <a
      v-if="docUrl"
      class="catalog-model-check__link"
      :href="docUrl"
      :aria-label="linkLabel"
      :title="linkLabel"
      target="_blank"
      rel="noopener noreferrer"
    >
      <UIcon name="i-lucide-external-link" class="size-3.5" />
    </a>
  </div>
</template>

<script setup lang="ts">
import { catalogFuzzyFilter } from '~/utils/catalogFuzzy'
import type { CatalogSelectItem } from '~/components/CfCatalogModelSelect.vue'

const props = withDefaults(defineProps<{
  modelValue: string[]
  items: CatalogSelectItem[]
  disabled?: boolean
  docUrl?: string
  emptyPh?: string
  addPh?: string
  addLabel?: string
  newLabel?: string
  deleteLabel?: string
  linkLabel?: string
  searchPh?: string
  searchEmpty?: string
}>(), {
  disabled: false,
  docUrl: '',
  emptyPh: '请添加模型',
  addPh: '',
  addLabel: '',
  newLabel: '+新增',
  deleteLabel: '从名单删除',
  linkLabel: '',
  searchPh: '输入关键字筛选',
  searchEmpty: '没有匹配的模型名',
})

const emit = defineEmits<{
  'update:modelValue': [value: string[]]
  add: [value: string]
  remove: [item: CatalogSelectItem]
}>()

const adding = ref(false)
const draft = ref('')
const searchTerm = ref('')
const draftInput = ref<{ inputRef?: HTMLInputElement } | null>(null)

const selected = computed(() => new Set((props.modelValue || []).map(v => v.trim()).filter(Boolean)))

const filteredItems = computed(() =>
  catalogFuzzyFilter(props.items, searchTerm.value, item => `${item.label} ${item.value}`),
)

function toggle(value: string) {
  const next = [...selected.value]
  const idx = next.indexOf(value)
  if (idx >= 0) next.splice(idx, 1)
  else next.push(value)
  emit('update:modelValue', next)
}

async function startAdd() {
  adding.value = true
  await nextTick()
  const el = draftInput.value as unknown as { $el?: HTMLElement } | null
  const input = el?.$el?.querySelector?.('input')
  input?.focus()
}

function addDraft() {
  const value = draft.value.trim()
  if (!value) return
  emit('add', value)
  draft.value = ''
  adding.value = false
}
</script>

<style scoped>
.catalog-model-check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
}
.catalog-model-check__box {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  background: var(--cf-surface, transparent);
}
.catalog-model-check__search {
  padding: 8px 8px 0;
}
.catalog-model-check__empty {
  margin: 0;
  padding: 10px 12px;
  color: var(--cf-ink-soft);
  font-size: 0.875rem;
}
.catalog-model-check__list {
  list-style: none;
  margin: 0;
  padding: 6px;
  max-height: 220px;
  overflow: auto;
}
.catalog-model-check__row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 6px;
}
.catalog-model-check__row:hover {
  background: color-mix(in srgb, var(--cf-accent) 8%, transparent);
}
.catalog-model-check__pick {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  cursor: pointer;
  font-size: 0.875rem;
}
.catalog-model-check__pick span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.catalog-model-check__add-wrap {
  padding: 6px;
  border-top: 1px solid var(--cf-line);
}
.catalog-model-check__new {
  width: 100%;
  border: 0;
  background: transparent;
  padding: 6px 8px;
  text-align: left;
  color: var(--cf-accent);
  font-size: 0.875rem;
  cursor: pointer;
  border-radius: 6px;
}
.catalog-model-check__new:hover {
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
}
.catalog-model-check__add {
  display: flex;
  gap: 8px;
  align-items: center;
}
.catalog-model-check__del {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--cf-ink-soft);
  cursor: pointer;
}
.catalog-model-check__del:hover {
  color: var(--cf-danger);
  background: color-mix(in srgb, var(--cf-danger) 10%, transparent);
}
.catalog-model-check__link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: none;
  margin-top: 4px;
  border-radius: 6px;
  color: var(--cf-ink-soft);
}
.catalog-model-check__link:hover {
  color: var(--cf-accent);
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
}
</style>
