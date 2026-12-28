export interface SkillReference {
  type: 'url' | 'file' | 'text'
  title: string
  content?: string
  url?: string
  path?: string
}

export function parseSkillReferences(refs: Array<SkillReference | string> | undefined): SkillReference[] {
  if (!refs?.length) return []
  const out: SkillReference[] = []
  for (const raw of refs) {
    if (typeof raw !== 'string') {
      out.push(raw)
      continue
    }
    try {
      const parsed = JSON.parse(raw) as SkillReference
      if (parsed && typeof parsed === 'object') out.push(parsed)
    } catch {
      out.push({ type: 'text', title: raw, content: raw })
    }
  }
  return out
}
