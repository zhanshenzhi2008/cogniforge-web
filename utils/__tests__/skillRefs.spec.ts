import { describe, expect, it } from 'vitest'
import { parseSkillReferences } from '../skillRefs'

describe('parseSkillReferences', () => {
  it('reads JSON strings stored by the API', () => {
    const refs = parseSkillReferences([
      '{"type":"file","title":"references/guide.md","path":"references/guide.md","content":"hello"}',
    ])
    expect(refs).toHaveLength(1)
    expect(refs[0].path).toBe('references/guide.md')
    expect(refs[0].content).toBe('hello')
  })
})
