import { describe, expect, it } from 'vitest'
import { openAIPath } from '../openaiUrl'

describe('openAIPath', () => {
  it('does not double the version suffix', () => {
    expect(openAIPath('https://api.jina.ai/v1', 'rerank')).toBe('https://api.jina.ai/v1/rerank')
    expect(openAIPath('https://api.jina.ai/v1', 'embeddings')).toBe('https://api.jina.ai/v1/embeddings')
  })

  it('adds /v1 when the root has no version', () => {
    expect(openAIPath('https://api.jina.ai', 'rerank')).toBe('https://api.jina.ai/v1/rerank')
    expect(openAIPath('https://api.anthropic.com', 'models')).toBe('https://api.anthropic.com/v1/models')
  })

  it('uses Gemini OpenAI compatible root', () => {
    expect(openAIPath('https://generativelanguage.googleapis.com/v1beta', 'chat/completions'))
      .toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions')
    expect(openAIPath('https://generativelanguage.googleapis.com/v1beta/openai', 'chat/completions'))
      .toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions')
  })

  it('keeps Azure openai/v1 root', () => {
    expect(openAIPath('https://myres.openai.azure.com/openai/v1', 'chat/completions'))
      .toBe('https://myres.openai.azure.com/openai/v1/chat/completions')
  })
})
