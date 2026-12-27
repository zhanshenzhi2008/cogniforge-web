/** 知识库压缩包导入：只认 zip，解开后的文件仍走现有类型。 */

export function isZipFile(file?: { name?: string } | null) {
  return !!file?.name && file.name.toLowerCase().endsWith('.zip')
}

export type ArchiveUploadPayload = {
  kind?: string
  imported?: number
  skipped?: Array<{ name?: string; reason?: string }>
  documents?: unknown[]
}

export function isArchiveUploadResult(data: unknown): data is ArchiveUploadPayload {
  if (!data || typeof data !== 'object') return false
  const row = data as ArchiveUploadPayload
  return row.kind === 'archive' && typeof row.imported === 'number'
}

export function archiveImportedCount(data: unknown) {
  if (!isArchiveUploadResult(data)) return 1
  return Math.max(0, data.imported || 0)
}

export function archiveSkippedCount(data: unknown) {
  if (!isArchiveUploadResult(data) || !Array.isArray(data.skipped)) return 0
  return data.skipped.length
}
