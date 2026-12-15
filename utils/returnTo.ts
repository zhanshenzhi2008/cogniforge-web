/**
 * 站内「从哪来回哪去」：只允许本站相对路径，防开放重定向。
 */
export function safeReturnPath(raw: unknown, fallback = '/workflows'): string {
  const s = Array.isArray(raw) ? raw[0] : raw
  if (typeof s !== 'string') return fallback
  const path = s.trim()
  if (!path.startsWith('/') || path.startsWith('//')) return fallback
  if (path.includes('://')) return fallback
  return path
}

/** 打开工作流编辑器时带上返回地址 */
export function workflowEditorHref(workflowId: string, from?: string): string {
  const id = encodeURIComponent(workflowId)
  const ret = from && from.startsWith('/') && !from.startsWith('//')
    ? `?from=${encodeURIComponent(from)}`
    : ''
  return `/workflows/${id}${ret}`
}
