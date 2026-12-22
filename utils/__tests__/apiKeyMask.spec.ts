import { describe, expect, it } from 'vitest'
import {
  apiKeyLooksUnchanged,
  clearMaskOnFocus,
  payloadApiKeyForUpdate,
  restoreMaskOnBlur,
  savedApiKeyMask,
} from '../apiKeyMask'

describe('apiKeyMask', () => {
  it('treats empty and masked values as unchanged', () => {
    expect(savedApiKeyMask(' abcd***wxyz ')).toBe('abcd***wxyz')
    expect(apiKeyLooksUnchanged('', 'abcd***wxyz')).toBe(true)
    expect(apiKeyLooksUnchanged('abcd***wxyz', 'abcd***wxyz')).toBe(true)
    expect(apiKeyLooksUnchanged('***')).toBe(true)
    expect(apiKeyLooksUnchanged('••••••••')).toBe(true)
    expect(apiKeyLooksUnchanged('sk-new-key', 'abcd***wxyz')).toBe(false)
  })

  it('omits unchanged keys from the update payload', () => {
    expect(payloadApiKeyForUpdate('abcd***wxyz', 'abcd***wxyz')).toBeUndefined()
    expect(payloadApiKeyForUpdate('', 'abcd***wxyz')).toBeUndefined()
    expect(payloadApiKeyForUpdate('***')).toBeUndefined()
    expect(payloadApiKeyForUpdate(' sk-new-key ', 'abcd***wxyz')).toBe('sk-new-key')
  })

  it('clears mask on focus and restores it when left empty', () => {
    expect(clearMaskOnFocus('abcd***wxyz', 'abcd***wxyz')).toBe('')
    expect(clearMaskOnFocus('sk-typing', 'abcd***wxyz')).toBe('sk-typing')
    expect(restoreMaskOnBlur('', 'abcd***wxyz')).toBe('abcd***wxyz')
    expect(restoreMaskOnBlur('sk-new', 'abcd***wxyz')).toBe('sk-new')
  })
})
