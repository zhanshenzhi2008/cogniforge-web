/** 编辑回显用的脱敏 Key。接口本来就不会把明文送回来。 */
export function savedApiKeyMask(apiKey?: string | null): string {
  return (apiKey || '').trim()
}

/** 空、原脱敏值、或带 *** / • 的值，都表示这次没有换 Key。 */
export function apiKeyLooksUnchanged(value: string, savedMask = ''): boolean {
  const s = value.trim()
  if (!s) return true
  if (savedMask && s === savedMask.trim()) return true
  if (s.includes('***') || s.includes('•')) return true
  return false
}

export function payloadApiKeyForUpdate(value: string, savedMask = ''): string | undefined {
  if (apiKeyLooksUnchanged(value, savedMask)) return undefined
  return value.trim()
}

export function clearMaskOnFocus(value: string, savedMask: string): string {
  if (savedMask && apiKeyLooksUnchanged(value, savedMask)) return ''
  return value
}

export function restoreMaskOnBlur(value: string, savedMask: string): string {
  if (!value.trim() && savedMask) return savedMask
  return value
}
