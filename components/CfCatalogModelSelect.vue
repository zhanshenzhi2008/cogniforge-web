<template>
  <div class="catalog-model">
    <USelectMenu
      v-model:open="open"
      v-model:search-term="searchTerm"
      class="w-full"
      :model-value="modelValue || undefined"
      :items="filteredItems"
      value-key="value"
      ignore-filter
      :search-input="{ placeholder: searchPh, icon: 'i-lucide-search' }"
      :placeholder="items.length ? pickPh : emptyPh"
      :disabled="disabled"
      :ui="{ itemTrailingIcon: 'hidden' }"
      @update:model-value="(v: string | undefined) => emit('update:modelValue', v || '')"
    >
      <template #default>
        <span v-if="modelValue">{{ modelValue }}</span>
        <span v-else class="catalog-model__placeholder">{{ items.length ? pickPh : emptyPh }}</span>
      </template>
      <template #empty>
        {{ searchTerm.trim() ? searchEmpty : emptyPh }}
      </template>
      <template #item-trailing="{ item }">
        <button
          v-if="manage && item.id"
          type="button"
          class="catalog-model__del"
          :aria-label="deleteLabel"
          :disabled="disabled"
          @pointerdown.prevent.stop
          @mousedown.prevent.stop
          @click.prevent.stop="askRemove(item)"
        >
          <UIcon name="i-lucide-trash-2" class="size-3.5" />
        </button>
      </template>
      <template v-if="manage" #content-bottom>
        <div class="catalog-model__menu-add" @pointerdown.stop>
          <button
            v-if="!adding"
            type="button"
            class="catalog-model__new"
            :disabled="disabled"
            @click.stop="startAdd"
          >
            {{ newLabel }}
          </button>
          <div v-else class="catalog-model__add">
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
      </template>
    </USelectMenu>
    <a
      v-if="docUrl"
      class="catalog-model__link"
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

export type CatalogSelectItem = { label: string; value: string; id?: string }

const props = withDefaults(defineProps<{
  modelValue: string
  items: CatalogSelectItem[]
  disabled?: boolean
  manage?: boolean
  docUrl?: string
  pickPh?: string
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
  manage: true,
  docUrl: '',
  pickPh: '请选择模型',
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
  'update:modelValue': [value: string]
  add: [value: string]
  remove: [item: CatalogSelectItem]
}>()

const open = ref(false)
const adding = ref(false)
const draft = ref('')
const searchTerm = ref('')
const draftInput = ref<{ inputRef?: HTMLInputElement } | null>(null)

const selectItems = computed(() => [...props.items])

const filteredItems = computed(() =>
  catalogFuzzyFilter(selectItems.value, searchTerm.value, item => `${item.label} ${item.value}`),
)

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

function askRemove(item: CatalogSelectItem) {
  open.value = false
  emit('remove', item)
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
.catalog-model {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.catalog-model > :first-child {
  flex: 1;
  min-width: 0;
}
.catalog-model__placeholder {
  color: var(--cf-ink-soft);
}
.catalog-model__menu-add {
  padding: 6px;
  border-top: 1px solid var(--cf-line);
}
.catalog-model__new {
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
.catalog-model__new:hover {
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
}
.catalog-model__add {
  display: flex;
  gap: 8px;
  align-items: center;
}
.catalog-model__del {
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
.catalog-model__del:hover {
  color: var(--cf-danger);
  background: color-mix(in srgb, var(--cf-danger) 10%, transparent);
}
.catalog-model__link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: none;
  border-radius: 6px;
  color: var(--cf-ink-soft);
}
.catalog-model__link:hover {
  color: var(--cf-accent);
  background: color-mix(in srgb, var(--cf-accent) 10%, transparent);
}
</style>
