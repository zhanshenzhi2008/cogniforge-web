import { resolveApiBase } from './apiBase'

function nameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback
  const star = header.match(/filename\*=UTF-8''([^;]+)/i)
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1])
    } catch {
      return fallback
    }
  }
  const plain = header.match(/filename="([^"]+)"/i) || header.match(/filename=([^;]+)/i)
  return plain?.[1]?.trim() || fallback
}

/** 带登录态下载非 JSON 文件 */
export async function downloadAuthedFile(path: string, fileName: string): Promise<{ error?: string }> {
  try {
    const runtime = useRuntimeConfig()
    const base = resolveApiBase(String(runtime.public?.apiBase ?? ''))
    const auth = useAuth()
    const token = auth.getToken()
    const headers: HeadersInit = {}
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await fetch(`${base}${path}`, { method: 'GET', headers })
    if (res.status === 401) {
      auth.redirectToLogin()
      return { error: '未登录' }
    }
    if (!res.ok) {
      let msg = `HTTP ${res.status}`
      try {
        const body = await res.json()
        if (body?.message) msg = body.message
        else if (body?.error) msg = body.error
      } catch {
        /* binary or empty */
      }
      return { error: msg }
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = nameFromDisposition(res.headers.get('Content-Disposition'), fileName)
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    return {}
  } catch (err: any) {
    return { error: err.message || '下载失败' }
  }
}
