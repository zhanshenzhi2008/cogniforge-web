import { describe, expect, it } from 'vitest'
import { openAIPath } from '../openaiUrl'

describe('openAIPath', () => {
  it('does not double the version suffix', () => {
    expect(openAIPath('https://api.jina.ai/v1', 'rerank')).toBe('https://api.jina.ai/v1/rerank')
    expect(openAIPath('https://api.jina.ai/v1', 'embeddings')).toBe('https://api.jina.ai/v1/embeddings')
  })

  it('adds /v1 when the root has no version', () => {
    expect(openAIPath('https://api.jina.ai', 'rerank')).toBe('https://api.jina.ai/v1/rerank')
  })
})
