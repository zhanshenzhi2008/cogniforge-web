import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { speechRecognitionSupported, startSpeechDictation } from '../speechStt'

describe('speechStt', () => {
  const original = globalThis.window

  beforeEach(() => {
    vi.stubGlobal('window', {
      ...original,
      SpeechRecognition: undefined,
      webkitSpeechRecognition: undefined,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reports unsupported without API', () => {
    expect(speechRecognitionSupported()).toBe(false)
    expect(startSpeechDictation({})).toBeNull()
  })

  it('starts when constructor exists', () => {
    const start = vi.fn()
    const stop = vi.fn()
    class FakeRec {
      lang = ''
      continuous = false
      interimResults = false
      onresult = null
      onerror = null
      onend = null
      start = start
      stop = stop
      abort = vi.fn()
    }
    vi.stubGlobal('window', {
      SpeechRecognition: FakeRec,
    })
    const handle = startSpeechDictation({ lang: 'en-US' })
    expect(handle).not.toBeNull()
    expect(start).toHaveBeenCalled()
    handle?.stop()
    expect(stop).toHaveBeenCalled()
  })

  it('ends the turn after silence when silenceMs is set', async () => {
    vi.useFakeTimers()
    const start = vi.fn()
    const stop = vi.fn()
    let rec: {
      onresult: ((ev: unknown) => void) | null
      onend: (() => void) | null
    } | null = null
    class FakeRec {
      lang = ''
      continuous = false
      interimResults = false
      onresult = null
      onerror = null
      onend = null
      start = start
      stop = () => {
        stop()
        this.onend?.()
      }
      abort = vi.fn()
      constructor() {
        rec = this
      }
    }
    vi.stubGlobal('window', {
      SpeechRecognition: FakeRec,
    })
    const onFinal = vi.fn()
    const onEnd = vi.fn()
    startSpeechDictation({ silenceMs: 1200, onFinal, onEnd })
    rec?.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript: '你好' } }],
    })
    expect(onFinal).toHaveBeenCalledWith('你好')
    expect(stop).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1200)
    expect(stop).toHaveBeenCalled()
    expect(onEnd).toHaveBeenCalled()
    vi.useRealTimers()
  })
})
