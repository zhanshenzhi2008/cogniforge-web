/** 与后端 util.OpenAIPath 同一套拼接：根地址已带 /v1、/v4、/v1beta、/openai 时只追加 path。 */
export function openAIPath(base: string, path: string): string {
  const trimmed = normalizeOpenAIBase(base)
  const cleanPath = (path || '').trim().replace(/^\/+/, '')
  if (!cleanPath) return trimmed
  if (!trimmed) return `/v1/${cleanPath}`
  if (hasOpenAIRootSuffix(trimmed)) return `${trimmed}/${cleanPath}`
  return `${trimmed}/v1/${cleanPath}`
}

function normalizeOpenAIBase(base: string): string {
  const trimmed = (base || '').trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  try {
    const u = new URL(trimmed)
    if (u.hostname.toLowerCase() !== 'generativelanguage.googleapis.com') return trimmed
    const path = u.pathname.replace(/\/+$/, '')
    if (path === '/v1beta' || path === '/v1') {
      u.pathname = `${path}/openai`
      return u.toString().replace(/\/+$/, '')
    }
  } catch {
    return trimmed
  }
  return trimmed
}

function hasOpenAIRootSuffix(base: string): boolean {
  const i = base.lastIndexOf('/')
  if (i < 0 || i === base.length - 1) return false
  const seg = base.slice(i + 1).toLowerCase()
  if (seg === 'openai') return true
  if (seg.length < 2 || seg[0] !== 'v') return false
  let n = 1
  while (n < seg.length && seg[n] >= '0' && seg[n] <= '9') n++
  if (n === 1) return false
  for (; n < seg.length; n++) {
    const c = seg.charCodeAt(n)
    const digit = c >= 48 && c <= 57
    const letter = c >= 97 && c <= 122
    if (!digit && !letter) return false
  }
  return true
}

export function readerFetchURL(base: string, target = 'https://example.com'): string {
  const trimmed = (base || '').trim().replace(/\/+$/, '') || 'https://r.jina.ai'
  return `${trimmed}/${target}`
}
