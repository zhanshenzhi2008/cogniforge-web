<template>
  <UInputMenu
    v-model:open="open"
    v-model:search-term="searchTerm"
    class="cf-select"
    :model-value="innerValue"
    :items="filteredItems"
    value-key="value"
    label-key="label"
    ignore-filter
    :multiple="multiple"
    :clear="clearable"
    :create-item="createItem ? 'always' : false"
    :placeholder="shownPlaceholder"
    :disabled="disabled"
    :open-on-click="true"
    :open-on-focus="true"
    :reset-search-term-on-blur="true"
    @update:model-value="onUpdate"
    @create="onCreate"
    @clear="emit('clear')"
  >
    <template #item-label="{ item }">
      {{ item.shortLabel || item.label }}
    </template>
    <template #create-item-label="{ item }">
      新增「{{ item }}」
    </template>
    <template #empty>
      {{ filterQuery.trim() ? searchEmpty : emptyText }}
    </template>
    <template v-if="manage" #item-trailing="{ item }">
      <button
        v-if="item.id"
        type="button"
        class="cf-select__del"
        :aria-label="deleteLabel"
        :disabled="disabled"
        @pointerdown.prevent.stop
        @mousedown.prevent.stop
        @click.prevent.stop="onRemove(item)"
      >
        <UIcon name="i-lucide-trash-2" class="size-3.5" />
      </button>
    </template>
    <template v-if="$slots.footer || manage" #content-bottom>
      <slot name="footer">
        <div v-if="manage" class="cf-select__footer" @pointerdown.stop>
          <button
            v-if="!adding"
            type="button"
            class="cf-select__new"
            :disabled="disabled"
            @click.stop="startAdd"
          >
            {{ newLabel }}
          </button>
          <div v-else class="cf-select__add catalog-model__add">
            <UInput
              ref="draftInput"
              v-model="draft"
              class="w-full"
              :placeholder="addPh"
              :disabled="disabled"
              @keydown.stop
              @keydown.enter.prevent.stop="addDraft"
            />
            <CfButton
              tone="secondary"
              :disabled="disabled || !draft.trim()"
              @click.stop="addDraft"
            >
              {{ addLabel }}
            </CfButton>
          </div>
        </div>
      </slot>
    </template>
  </UInputMenu>
</template>

<script setup lang="ts">
import { catalogFuzzyFilter } from '~/utils/catalogFuzzy'

export type CfSelectItem = {
  label: string
  value: string
  shortLabel?: string
  id?: string
  type?: 'label' | 'separator'
  disabled?: boolean
}

const props = withDefaults(defineProps<{
  modelValue?: string | string[]
  items?: CfSelectItem[] | CfSelectItem[][]
  multiple?: boolean
  clearable?: boolean
  createItem?: boolean
  disabled?: boolean
  placeholder?: string
  emptyText?: string
  searchEmpty?: string
  manage?: boolean
  addPh?: string
  addLabel?: string
  newLabel?: string
  deleteLabel?: string
}>(), {
  modelValue: '',
  items: () => [],
  multiple: false,
  clearable: false,
  createItem: false,
  disabled: false,
  placeholder: '请选择',
  emptyText: '没有选项',
  searchEmpty: '没有匹配项',
  manage: false,
  addPh: '',
  addLabel: '添加',
  newLabel: '+新增',
  deleteLabel: '删除',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | string[]]
  create: [value: string]
  add: [value: string]
  remove: [item: CfSelectItem]
  clear: []
}>()

const open = ref(false)
const searchTerm = ref('')
const adding = ref(false)
const draft = ref('')
const draftInput = ref<{ inputRef?: HTMLInputElement } | null>(null)

const innerValue = computed(() => {
  if (props.multiple) return Array.isArray(props.modelValue) ? props.modelValue : []
  const value = Array.isArray(props.modelValue) ? props.modelValue[0] : props.modelValue
  return value || undefined
})

const shownPlaceholder = computed(() => {
  if (props.multiple && Array.isArray(props.modelValue) && props.modelValue.length) return ''
  return props.placeholder
})

function isGroupList(items: CfSelectItem[] | CfSelectItem[][]): items is CfSelectItem[][] {
  return items.length > 0 && Array.isArray(items[0])
}

function flattenItems(items: CfSelectItem[] | CfSelectItem[][]) {
  if (isGroupList(items)) return items.flat()
  return items
}

function filterGroup(group: CfSelectItem[], query: string) {
  const labels = group.filter(item => item.type === 'label' || item.type === 'separator')
  const options = group.filter(item => item.type !== 'label' && item.type !== 'separator')
  const hits = catalogFuzzyFilter(options, query, item => `${item.label} ${item.shortLabel || ''} ${item.value}`)
  return hits.length ? [...labels, ...hits] : []
}

const selectedLabel = computed(() => {
  if (props.multiple) return ''
  const value = typeof innerValue.value === 'string' ? innerValue.value : ''
  if (!value) return ''
  const hit = flattenItems(props.items || []).find(item => item.value === value)
  return hit?.label || value
})

/** 打开时输入框会显示当前选中文案，不能把它当成筛选关键字。 */
const filterQuery = computed(() => {
  const query = searchTerm.value
  if (!props.multiple && selectedLabel.value && query === selectedLabel.value) return ''
  return query
})

const filteredItems = computed(() => {
  const query = filterQuery.value
  const source = props.items || []
  if (isGroupList(source)) {
    return source.map(group => filterGroup(group, query)).filter(group => group.some(item => item.type !== 'label' && item.type !== 'separator'))
  }
  return catalogFuzzyFilter(source, query, item => `${item.label} ${item.shortLabel || ''} ${item.value}`)
})

function onUpdate(value: string | string[] | undefined) {
  if (props.multiple) {
    emit('update:modelValue', Array.isArray(value) ? value : [])
    return
  }
  emit('update:modelValue', typeof value === 'string' ? value : '')
}

function onCreate(value: string) {
  const next = value.trim()
  if (!next) return
  emit('create', next)
  emit('add', next)
}

function onRemove(item: CfSelectItem) {
  open.value = false
  emit('remove', item)
}

watch(open, (isOpen) => {
  if (!isOpen) {
    adding.value = false
    draft.value = ''
    searchTerm.value = ''
  }
})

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
  open.value = false
}
</script>

<style scoped>
.cf-select {
  width: 100%;
  min-width: 0;
}
.cf-select__footer {
  padding: 6px;
  border-top: 1px solid var(--cf-line);
}
.cf-select__new {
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
.cf-select__new:hover {
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
}
.cf-select__add {
  display: flex;
  gap: 8px;
  align-items: center;
}
.cf-select__del {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-right: 2px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--cf-ink-soft);
  cursor: pointer;
}
.cf-select__del:hover {
  color: var(--cf-danger);
  background: color-mix(in srgb, var(--cf-danger) 10%, transparent);
}
</style>
