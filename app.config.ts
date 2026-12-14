export default defineAppConfig({
  ui: {
    colors: {
      primary: 'primary',
      neutral: 'slate',
    },
    // 默认 bg-default / h-6 在半透明主题下会透出渐变；浮层改用不透明 surface
    tooltip: {
      slots: {
        content:
          'flex items-center gap-1 bg-[var(--cf-surface-solid,#fff)] text-[var(--cf-ink)] '
          + 'shadow-md rounded-md ring ring-[var(--cf-line)] h-auto min-h-6 px-2.5 py-1.5 text-xs '
          + 'select-none data-[state=delayed-open]:animate-[scale-in_100ms_ease-out] '
          + 'data-[state=closed]:animate-[scale-out_100ms_ease-in] '
          + 'origin-(--reka-tooltip-content-transform-origin) pointer-events-auto',
      },
    },
  },
})
