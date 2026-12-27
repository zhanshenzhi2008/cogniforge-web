import { describe, expect, it } from 'vitest'
import {
  archiveImportedCount,
  archiveSkippedCount,
  isArchiveUploadResult,
  isZipFile,
} from '../kbArchive'

describe('kbArchive', () => {
  it('recognizes zip names', () => {
    expect(isZipFile({ name: 'pack.ZIP' })).toBe(true)
    expect(isZipFile({ name: 'notes.md' })).toBe(false)
  })

  it('reads archive upload results', () => {
    const data = { kind: 'archive', imported: 3, skipped: [{ name: 'a.jpg', reason: 'skip' }] }
    expect(isArchiveUploadResult(data)).toBe(true)
    expect(archiveImportedCount(data)).toBe(3)
    expect(archiveSkippedCount(data)).toBe(1)
    expect(archiveImportedCount({ id: 'doc-1' })).toBe(1)
  })
})
