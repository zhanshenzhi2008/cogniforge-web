<template>
  <div class="catalog-model">
    <USelect
      class="w-full"
      :model-value="modelValue || undefined"
      :items="selectItems"
      value-key="value"
      :placeholder="items.length ? pickPh : emptyPh"
      :disabled="disabled"
      @update:model-value="(v: string | undefined) => emit('update:modelValue', v || '')"
    />
    <div class="catalog-model__add">
      <UInput
        v-model="draft"
        class="w-full"
        :placeholder="addPh"
        :disabled="disabled"
        @keydown.enter.prevent="addDraft"
      />
      <CfButton tone="secondary" :disabled="disabled || !draft.trim()" @click="addDraft">
        {{ addLabel }}
      </CfButton>
    </div>
    <p class="field__hint">
      <span>{{ hint }}</span>
      <a
        v-if="docUrl"
        class="catalog-model__link"
        :href="docUrl"
        target="_blank"
        rel="noopener noreferrer"
      >{{ linkLabel }}</a>
    </p>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  modelValue: string
  items: Array<{ label: string; value: string }>
  disabled?: boolean
  docUrl?: string
  pickPh?: string
  emptyPh?: string
  addPh?: string
  addLabel?: string
  hint?: string
  linkLabel?: string
}>(), {
  disabled: false,
  docUrl: '',
  pickPh: '',
  emptyPh: '',
  addPh: '',
  addLabel: '',
  hint: '',
  linkLabel: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  add: [value: string]
}>()

const draft = ref('')

const selectItems = computed(() => {
  const list = [...props.items]
  const current = (props.modelValue || '').trim()
  if (current && !list.some(i => i.value === current)) {
    list.unshift({ label: current, value: current })
  }
  return list
})

function addDraft() {
  const value = draft.value.trim()
  if (!value) return
  emit('add', value)
  emit('update:modelValue', value)
  draft.value = ''
}
</script>

<style scoped>
.catalog-model {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}
.catalog-model__add {
  display: flex;
  gap: 8px;
  align-items: center;
}
.catalog-model__link {
  margin-left: 6px;
}
</style>
