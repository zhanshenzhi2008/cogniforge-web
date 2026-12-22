/** 模型名模糊匹配：大小写、包含、跳字，并忽略常见分隔符。 */

const SEP = /[\s._\-/]+/g

export function catalogFuzzyNormalize(value: string): string {
  return value.trim().toLowerCase().replace(SEP, '')
}

function isSubsequence(needle: string, haystack: string): boolean {
  if (!needle) return true
  let i = 0
  for (const ch of haystack) {
    if (ch === needle[i]) i += 1
    if (i === needle.length) return true
  }
  return false
}

/** 越小越靠前。未命中返回 null。 */
export function catalogFuzzyScore(query: string, label: string): number | null {
  const rawQuery = query.trim().toLowerCase()
  if (!rawQuery) return 0

  const rawLabel = label.trim().toLowerCase()
  if (!rawLabel) return null
  if (rawLabel === rawQuery) return 0
  if (rawLabel.startsWith(rawQuery)) return 1
  if (rawLabel.includes(rawQuery)) return 2

  const tokens = rawQuery.split(/\s+/).filter(Boolean)
  if (tokens.length > 1 && tokens.every(token => rawLabel.includes(token))) return 3

  const q = catalogFuzzyNormalize(rawQuery)
  const hay = catalogFuzzyNormalize(rawLabel)
  if (!q) return 0
  if (hay === q) return 4
  if (hay.startsWith(q)) return 5
  if (hay.includes(q)) return 6
  if (q.length >= 2 && isSubsequence(q, hay)) return 7
  return null
}

export function catalogFuzzyMatch(query: string, label: string): boolean {
  return catalogFuzzyScore(query, label) !== null
}

export function catalogFuzzyFilter<T>(
  items: T[],
  query: string,
  textOf: (item: T) => string,
): T[] {
  const q = query.trim()
  if (!q) return items

  return items
    .map((item, index) => ({ item, index, score: catalogFuzzyScore(q, textOf(item)) }))
    .filter((row): row is { item: T; index: number; score: number } => row.score !== null)
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(row => row.item)
}
