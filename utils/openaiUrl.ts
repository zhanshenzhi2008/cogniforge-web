/** 与后端 util.OpenAIPath 同一套拼接：根地址已带 /v1、/v4 时只追加 path。 */
export function openAIPath(base: string, path: string): string {
  const trimmed = (base || '').trim().replace(/\/+$/, '')
  const cleanPath = (path || '').trim().replace(/^\/+/, '')
  if (!cleanPath) return trimmed
  if (!trimmed) return `/v1/${cleanPath}`
  if (hasVersionSuffix(trimmed)) return `${trimmed}/${cleanPath}`
  return `${trimmed}/v1/${cleanPath}`
}

function hasVersionSuffix(base: string): boolean {
  const i = base.lastIndexOf('/')
  if (i < 0 || i === base.length - 1) return false
  const seg = base.slice(i + 1)
  if (seg.length < 2 || seg[0] !== 'v') return false
  for (let n = 1; n < seg.length; n++) {
    const c = seg.charCodeAt(n)
    if (c < 48 || c > 57) return false
  }
  return true
}

export function readerFetchURL(base: string, target = 'https://example.com'): string {
  const trimmed = (base || '').trim().replace(/\/+$/, '') || 'https://r.jina.ai'
  return `${trimmed}/${target}`
}
