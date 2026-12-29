<template>
  <div class="catalog-model">
    <CfSelect
      :model-value="modelValue"
      :items="items"
      :disabled="disabled"
      :placeholder="items.length ? pickPh : emptyPh"
      :empty-text="emptyText"
      :search-empty="searchEmpty"
      :manage="manage"
      :create-item="manage"
      :add-ph="addPh"
      :add-label="addLabel"
      :new-label="newLabel"
      :delete-label="deleteLabel"
      @update:model-value="(v) => emit('update:modelValue', String(v || ''))"
      @add="(v: string) => emit('add', v)"
      @remove="(item) => emit('remove', item)"
    />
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
export type CatalogSelectItem = { label: string; value: string; id?: string }

withDefaults(defineProps<{
  modelValue: string
  items: CatalogSelectItem[]
  disabled?: boolean
  manage?: boolean
  docUrl?: string
  pickPh?: string
  emptyPh?: string
  emptyText?: string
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
  emptyText: '暂无数据',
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
