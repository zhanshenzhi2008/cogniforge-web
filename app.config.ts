export default defineAppConfig({
  ui: {
    colors: {
      primary: 'primary',
      neutral: 'slate',
    },
    // 浮层跟 cf 主题走，避免 Nuxt 默认白底在墨夜里割裂
    tooltip: {
      slots: {
        content:
          'flex items-center gap-1 bg-[var(--cf-surface-solid,#fff)] text-[var(--cf-ink)] '
          + 'shadow-md rounded-md ring ring-[var(--cf-line)] h-auto min-h-6 max-w-sm px-2.5 py-1.5 text-xs '
          + 'whitespace-normal select-none data-[state=delayed-open]:animate-[scale-in_100ms_ease-out] '
          + 'data-[state=closed]:animate-[scale-out_100ms_ease-in] '
          + 'origin-(--reka-tooltip-content-transform-origin) pointer-events-auto',
        text: 'whitespace-normal overflow-visible text-clip break-words',
      },
    },
    modal: {
      slots: {
        overlay: 'fixed inset-0 bg-[color-mix(in_oklab,var(--cf-ink)_48%,transparent)]',
        content:
          'bg-[var(--cf-surface-solid,#fff)] text-[var(--cf-ink)] divide-y '
          + 'divide-[color-mix(in_oklab,var(--cf-line)_90%,transparent)] flex flex-col focus:outline-none',
        title: 'text-[var(--cf-ink)] font-semibold',
        description: 'mt-1 text-[var(--cf-ink-soft)] text-sm',
      },
    },
    slideover: {
      slots: {
        overlay: 'fixed inset-0 bg-[color-mix(in_oklab,var(--cf-ink)_48%,transparent)]',
        content:
          'fixed bg-[var(--cf-surface-solid,#fff)] text-[var(--cf-ink)] divide-y '
          + 'divide-[color-mix(in_oklab,var(--cf-line)_90%,transparent)] sm:ring ring-[var(--cf-line)] '
          + 'sm:shadow-lg flex flex-col focus:outline-none',
        title: 'text-[var(--cf-ink)] font-semibold',
        description: 'mt-1 text-[var(--cf-ink-soft)] text-sm',
      },
    },
    popover: {
      slots: {
        content:
          'bg-[var(--cf-surface-solid,#fff)] text-[var(--cf-ink)] shadow-lg rounded-md '
          + 'ring ring-[var(--cf-line)] data-[state=open]:animate-[scale-in_100ms_ease-out] '
          + 'data-[state=closed]:animate-[scale-out_100ms_ease-in] '
          + 'origin-(--reka-popover-content-transform-origin) focus:outline-none pointer-events-auto',
      },
    },
  },
})
