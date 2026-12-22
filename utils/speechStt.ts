/** 浏览器 SpeechRecognition 语音输入（无云 ASR）。 */

export type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null
  onerror: ((ev: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

export type SpeechRecognitionEventLike = {
  resultIndex: number
  results: ArrayLike<{
    isFinal: boolean
    0: { transcript: string }
  }>
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
}

export function speechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false
  const w = window as SpeechWindow
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition)
}

export function createSpeechRecognition(): SpeechRecognitionLike | null {
  if (!speechRecognitionSupported()) return null
  const w = window as SpeechWindow
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
  if (!Ctor) return null
  return new Ctor()
}

export type SttHandlers = {
  onFinal?: (text: string) => void
  onInterim?: (text: string) => void
  onEnd?: () => void
  onError?: (code: string) => void
}

/** 启动一次听写；调用返回的 stop() 结束。silenceMs 在停顿后自动结束本轮。 */
export function startSpeechDictation(
  opts: { lang?: string; continuous?: boolean; silenceMs?: number } & SttHandlers,
): { stop: () => void } | null {
  const rec = createSpeechRecognition()
  if (!rec) return null

  let stopped = false
  let silenceTimer: ReturnType<typeof setTimeout> | null = null
  rec.lang = opts.lang || 'zh-CN'
  rec.continuous = opts.continuous !== false
  rec.interimResults = true

  const clearSilence = () => {
    if (silenceTimer) {
      clearTimeout(silenceTimer)
      silenceTimer = null
    }
  }

  const armSilence = () => {
    if (!opts.silenceMs || stopped) return
    clearSilence()
    silenceTimer = setTimeout(() => {
      silenceTimer = null
      if (stopped) return
      try {
        rec.stop()
      } catch {
        opts.onEnd?.()
      }
    }, opts.silenceMs)
  }

  rec.onresult = (ev) => {
    let interim = ''
    let finals = ''
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const row = ev.results[i]
      const t = row?.[0]?.transcript || ''
      if (row.isFinal) finals += t
      else interim += t
    }
    if (finals) opts.onFinal?.(finals)
    if (interim) opts.onInterim?.(interim)
    if (finals || interim) armSilence()
  }

  rec.onerror = (ev) => {
    clearSilence()
    opts.onError?.(ev.error || 'unknown')
  }

  rec.onend = () => {
    clearSilence()
    opts.onEnd?.()
  }

  try {
    rec.start()
  } catch {
    opts.onError?.('start_failed')
    return null
  }

  return {
    stop: () => {
      stopped = true
      clearSilence()
      try {
        rec.onresult = null
        rec.onerror = null
        rec.onend = null
        rec.stop()
      } catch {
        try {
          rec.abort()
        } catch {
          /* ignore */
        }
      }
    },
  }
}
