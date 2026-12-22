import { test, expect, type Page } from '@playwright/test'
import { mockBackend, seedLoggedIn } from './helpers'

test.describe('playground quota e2e', () => {
  test.beforeEach(async ({ page }) => {
    await seedLoggedIn(page)
  })

  test('empty composer disables send; typing enables solid primary send', async ({ page }) => {
    await mockBackend(page, { quota: 'ok' })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()

    const send = page.locator('.cf-chat-panel__send')
    await expect(send).toBeVisible()
    await expect(send).toBeDisabled()

    const box = page.getByPlaceholder(/输入消息/)
    await box.fill('你好')
    await expect(send).toBeEnabled()
    await expect(send).toHaveClass(/cf-btn--primary/)
  })

  test('voice button sits left of send; typing keeps send as the last icon', async ({ page }) => {
    await stubSpeechRecognition(page)
    await mockBackend(page, { quota: 'ok' })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()

    const mic = page.getByRole('button', { name: '语音输入' })
    const send = page.locator('.cf-chat-panel__send')
    await expect(mic).toBeVisible()
    await expect(send).toBeVisible()
    const micBox = await mic.boundingBox()
    const sendBox = await send.boundingBox()
    expect(micBox && sendBox).toBeTruthy()
    expect(micBox!.x).toBeLessThan(sendBox!.x)

    await mic.hover()
    await expect(page.locator('[data-slot="content"]').filter({ hasText: '语音输入' })).toBeVisible()

    await page.getByPlaceholder(/输入消息/).fill('你好')
    await expect(send).toBeEnabled()
    const micAfter = await mic.boundingBox()
    const sendAfter = await send.boundingBox()
    expect(micAfter && sendAfter).toBeTruthy()
    expect(micAfter!.x).toBeLessThan(sendAfter!.x)
    await expect(page.getByRole('button', { name: '语音输入' })).toBeVisible()
  })

  test('starting dictation shows stop and cancel; cancel restores the composer', async ({ page }) => {
    await stubSpeechRecognition(page)
    await mockBackend(page, { quota: 'ok' })
    await page.goto('/playground')
    const box = page.getByPlaceholder(/输入消息/)
    await box.fill('原来的字')
    await page.getByRole('button', { name: '语音输入' }).click()
    await expect(page.getByRole('button', { name: '停止听写' })).toBeVisible()
    await expect(page.getByRole('button', { name: '取消听写' })).toBeVisible()
    await expect(page.locator('.cf-chat-panel__send')).toBeVisible()
    await box.fill('原来的字 听写中')
    await page.getByRole('button', { name: '取消听写' }).click()
    await expect(box).toHaveValue('原来的字')
    await expect(page.getByRole('button', { name: '语音输入' })).toBeVisible()
    await expect(page.locator('.cf-chat-panel__send')).toBeVisible()
  })

  test('exhausted quota greys out send and shows used-up placeholder', async ({ page }) => {
    await mockBackend(page, { quota: 'gone' })
    await page.goto('/playground')

    await expect(page.getByPlaceholder('今日额度已用完')).toBeVisible()
    const send = page.locator('.cf-chat-panel__send')
    await expect(send).toBeDisabled()
  })
})

async function stubSpeechRecognition(page: Page) {
  await page.addInitScript(() => {
    class FakeRec {
      lang = 'zh-CN'
      continuous = true
      interimResults = true
      onresult: ((ev: unknown) => void) | null = null
      onerror: ((ev: { error?: string }) => void) | null = null
      onend: (() => void) | null = null
      start() {}
      stop() {
        this.onend?.()
      }
      abort() {
        this.onend?.()
      }
    }
    const w = window as Window & {
      SpeechRecognition?: typeof FakeRec
      webkitSpeechRecognition?: typeof FakeRec
    }
    w.SpeechRecognition = FakeRec
    w.webkitSpeechRecognition = FakeRec
  })
}

