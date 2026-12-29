import { test, expect, type Page } from '@playwright/test'
import { mockBackend, seedLoggedIn } from './helpers'

test.describe('playground quota e2e', () => {
  test.beforeEach(async ({ page }) => {
    await seedLoggedIn(page)
  })

  test('empty composer shows voice chat; typing enables solid primary send', async ({ page }) => {
    await stubSpeech(page)
    await mockBackend(page, { quota: 'ok' })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()

    const voice = page.getByRole('button', { name: '语音聊天' })
    await expect(voice).toBeVisible()
    await expect(page.locator('.cf-chat-panel__send')).toHaveCount(0)

    const box = page.getByPlaceholder(/输入消息/)
    await box.fill('你好')
    const send = page.locator('.cf-chat-panel__send')
    await expect(send).toBeVisible()
    await expect(send).toBeEnabled()
    await expect(send).toHaveClass(/cf-btn--primary/)
    await expect(voice).toHaveCount(0)
  })

  test('voice button sits left of voice chat; typing keeps send as the last icon', async ({ page }) => {
    await stubSpeech(page)
    await mockBackend(page, { quota: 'ok' })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()

    const mic = page.getByRole('button', { name: '语音输入' })
    const voice = page.getByRole('button', { name: '语音聊天' })
    await expect(mic).toBeVisible()
    await expect(voice).toBeVisible()
    const micBox = await mic.boundingBox()
    const voiceBox = await voice.boundingBox()
    expect(micBox && voiceBox).toBeTruthy()
    expect(micBox!.x).toBeLessThan(voiceBox!.x)

    await mic.hover()
    await expect(page.locator('[data-slot="content"]').filter({ hasText: '语音输入' })).toBeVisible()
    await page.getByPlaceholder(/输入消息/).hover()
    await voice.hover()
    await expect(page.locator('[data-slot="content"]').filter({ hasText: '语音聊天' })).toBeVisible()

    await page.getByPlaceholder(/输入消息/).fill('你好')
    const send = page.locator('.cf-chat-panel__send')
    await expect(send).toBeEnabled()
    const micAfter = await mic.boundingBox()
    const sendAfter = await send.boundingBox()
    expect(micAfter && sendAfter).toBeTruthy()
    expect(micAfter!.x).toBeLessThan(sendAfter!.x)
    await expect(page.getByRole('button', { name: '语音输入' })).toBeVisible()
  })

  test('starting dictation shows stop and cancel; cancel restores the composer', async ({ page }) => {
    await stubSpeech(page)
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

  test('short user bubble stays about one line tall', async ({ page }) => {
    await mockBackend(page, { quota: 'ok' })
    await page.route(/\/api\/v1\/conversations(\?|$)/, async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback()
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 2000,
          message: '成功',
          data: [{
            id: 'c-short',
            title: '短句',
            agent_id: '',
            model: 'deepseek-chat',
            pinned: false,
            created_at: '2026-12-22T00:00:00Z',
            updated_at: '2026-12-22T00:00:00Z',
          }],
        }),
      })
    })
    await page.route(/\/api\/v1\/conversations\/c-short$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 2000,
          message: '成功',
          data: {
            id: 'c-short',
            title: '短句',
            agent_id: '',
            model: 'deepseek-chat',
            pinned: false,
            user_id: 'u-e2e',
            created_at: '2026-12-22T00:00:00Z',
            updated_at: '2026-12-22T00:00:00Z',
            messages: [{
              id: 'm-short',
              role: 'user',
              content: '介绍一下你自己',
              time: '2026-12-22T06:00:00Z',
            }],
          },
        }),
      })
    })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()
    await page.getByText('短句').click()
    const bubble = page.locator('[data-slot="content"]').filter({ hasText: '介绍一下你自己' })
    await expect(bubble).toBeVisible()
    const box = await bubble.boundingBox()
    expect(box).toBeTruthy()
    expect(box!.height).toBeLessThan(52)
    expect(box!.width).toBeLessThan(220)
  })

  test('assistant actions sit in one left row; user actions stay on the right', async ({ page }) => {
    await mockBackend(page, { quota: 'ok' })
    await page.route(/\/api\/v1\/conversations(\?|$)/, async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback()
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 2000,
          message: '成功',
          data: [{
            id: 'c-roles',
            title: '角色',
            agent_id: '',
            model: 'deepseek-chat',
            pinned: false,
            created_at: '2026-12-22T00:00:00Z',
            updated_at: '2026-12-22T00:00:00Z',
          }],
        }),
      })
    })
    await page.route(/\/api\/v1\/conversations\/c-roles$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 2000,
          message: '成功',
          data: {
            id: 'c-roles',
            title: '角色',
            agent_id: '',
            model: 'deepseek-chat',
            pinned: false,
            user_id: 'u-e2e',
            created_at: '2026-12-22T00:00:00Z',
            updated_at: '2026-12-22T00:00:00Z',
            messages: [
              { id: 'm-user', role: 'user', content: '介绍一下你自己', time: '2026-12-22T06:00:00Z' },
              { id: 'm-ai', role: 'assistant', content: '我是助手，可以帮你写代码。', time: '2026-12-22T06:00:01Z' },
            ],
          },
        }),
      })
    })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()
    await page.getByText('角色').click()
    const assistant = page.locator('article[data-role="assistant"]')
    await expect(assistant).toBeVisible()
    await assistant.hover()
    const toolbar = assistant.locator('.cf-chat-panel__msg-toolbar')
    await expect(toolbar).toBeVisible()
    await expect(toolbar).toHaveCSS('opacity', '1')
    const copy = toolbar.getByRole('button', { name: '复制' })
    const speak = toolbar.getByRole('button', { name: '朗读' })
    await expect(copy).toBeVisible()
    await expect(speak).toBeVisible()
    const copyBox = await copy.boundingBox()
    const speakBox = await speak.boundingBox()
    const toolbarBox = await toolbar.boundingBox()
    const assistantBox = await assistant.boundingBox()
    expect(copyBox && speakBox && toolbarBox && assistantBox).toBeTruthy()
    expect(Math.abs(copyBox!.y - speakBox!.y)).toBeLessThan(6)
    expect(speakBox!.x).toBeGreaterThan(copyBox!.x)
    expect(toolbarBox!.x).toBeLessThan(assistantBox!.x + 80)

    const user = page.locator('article[data-role="user"]')
    await user.hover()
    const userToolbar = user.locator('.cf-chat-panel__msg-toolbar')
    await expect(userToolbar).toHaveCSS('opacity', '1')
    const userBox = await user.boundingBox()
    const userToolbarBox = await userToolbar.boundingBox()
    expect(userBox && userToolbarBox).toBeTruthy()
    expect(userToolbarBox!.x + userToolbarBox!.width).toBeGreaterThan(userBox!.x + userBox!.width - 80)
  })

  test('exhausted quota greys out send and shows used-up placeholder', async ({ page }) => {
    await stubSpeech(page)
    await mockBackend(page, { quota: 'gone' })
    await page.goto('/playground')

    await expect(page.getByPlaceholder('今日额度已用完')).toBeVisible()
    const voice = page.getByRole('button', { name: '语音聊天' })
    await expect(voice).toBeDisabled()
  })

  test('voice chat sends after speech and speaks the reply', async ({ page }) => {
    await stubSpeech(page)
    await mockBackend(page, { quota: 'ok' })
    await page.route(/\/api\/v1\/chat\/stream/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: 'data: {"choices":[{"delta":{"content":"我是助手。"}}]}\n\ndata: [DONE]\n\n',
      })
    })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()
    await page.getByRole('button', { name: '语音聊天' }).click()
    await expect(page.getByRole('button', { name: '取消语音聊天' })).toBeVisible()
    await expect(page.getByText('正在听，说完会自动发送')).toBeVisible()
    await page.evaluate(() => {
      const rec = (window as Window & { __cfRec?: { onresult?: (ev: unknown) => void } }).__cfRec
      rec?.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: '你好助手' } }],
      })
    })
    await expect(page.getByText('你好助手')).toBeVisible()
    await expect(page.getByText('我是助手。')).toBeVisible({ timeout: 10_000 })
    await expect.poll(async () => page.evaluate(() => (window as Window & { __cfSpoken?: string }).__cfSpoken || '')).toContain('我是助手')
    await page.getByRole('button', { name: '取消语音聊天' }).click()
    await expect(page.getByRole('button', { name: '语音聊天' })).toBeVisible()
  })

  test('voice chat listens again after a failed reply', async ({ page }) => {
    await stubSpeech(page)
    await mockBackend(page, { quota: 'ok' })
    await page.route(/\/api\/v1\/chat\/stream/, async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ code: 5000, message: 'boom' }),
      })
    })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()
    await page.getByRole('button', { name: '语音聊天' }).click()
    await expect(page.getByText('正在听，说完会自动发送')).toBeVisible()
    await page.evaluate(() => {
      const rec = (window as Window & { __cfRec?: { onresult?: (ev: unknown) => void } }).__cfRec
      rec?.onresult?.({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: '你好助手' } }],
      })
    })
    await expect(page.getByText('你好助手')).toBeVisible()
    await expect(page.getByText('正在听，说完会自动发送')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('button', { name: '取消语音聊天' })).toBeVisible()
  })
})

async function stubSpeech(page: Page) {
  await page.addInitScript(() => {
    class FakeRec {
      lang = 'zh-CN'
      continuous = true
      interimResults = true
      onresult: ((ev: unknown) => void) | null = null
      onerror: ((ev: { error?: string }) => void) | null = null
      onend: (() => void) | null = null
      start() {
        ;(window as Window & { __cfRec?: FakeRec }).__cfRec = this
      }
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
      speechSynthesis?: SpeechSynthesis
      __cfSpoken?: string
    }
    w.SpeechRecognition = FakeRec
    w.webkitSpeechRecognition = FakeRec
    w.__cfSpoken = ''
    const synth = {
      speaking: false,
      pending: false,
      paused: false,
      speak(utter: SpeechSynthesisUtterance) {
        w.__cfSpoken = String(utter?.text || '')
        queueMicrotask(() => utter.onend?.(new Event('end') as SpeechSynthesisEvent))
      },
      cancel() {},
      pause() {},
      resume() {},
      getVoices() { return [] },
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() { return false },
      onvoiceschanged: null,
    }
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth })
  })
}

test.describe('playground composer model', () => {
  test('model picker sits left of attach image; edit opens params; topbar has no 参数', async ({ page }) => {
    await seedLoggedIn(page)
    await mockBackend(page, { quota: 'ok' })
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()

    await expect(page.getByRole('button', { name: '参数', exact: true })).toHaveCount(0)

    await expect(page.locator('.composer-kind-select')).toContainText('Ask')
    const model = page.locator('.composer-model-select')
    const image = page.getByRole('button', { name: '添加图片' })
    await expect(model).toBeVisible()
    await expect(model).toContainText('deepseek-chat')
    await expect(page.locator('.composer-agent-select')).toHaveCount(0)
    await expect(page.locator('.composer-model-select .composer-model-edit')).toHaveCount(0)
    await expect(image).toBeVisible()

    const modelBox = await model.boundingBox()
    const imageBox = await image.boundingBox()
    expect(modelBox && imageBox).toBeTruthy()
    expect(modelBox!.x + modelBox!.width).toBeLessThan(imageBox!.x)

    await model.click()
    const selected = page.getByRole('option', { name: 'deepseek-chat' })
    await expect(selected).toBeVisible()
    const itemEdit = selected.locator('.composer-model-edit')
    const check = selected.locator('[data-slot="itemTrailingIcon"]')
    await expect(itemEdit).toHaveCSS('opacity', '0')
    await expect(check).toBeVisible()
    await expect(selected).toContainText('deepseek-chat')
    const itemLabel = selected.locator('[data-slot="itemLabel"]')
    const truncated = await itemLabel.evaluate((el) => el.scrollWidth > el.clientWidth + 1)
    expect(truncated).toBeFalsy()

    await selected.hover()
    await expect(itemEdit).toHaveCSS('opacity', '1')
    await expect(check).toHaveCSS('visibility', 'hidden')
    const itemEditBox = await itemEdit.boundingBox()
    expect(itemEditBox).toBeTruthy()
    expect(itemEditBox!.width).toBeLessThan(16)

    await itemEdit.click()
    await expect(page.getByRole('heading', { name: '对话参数' })).toBeVisible()
  })
})

const e2eAgent = {
  id: 'a-web',
  user_id: 'u-e2e',
  name: '网络搜索',
  description: '',
  model: 'deepseek-chat',
  system_prompt: '',
  tools: [],
  memory_type: 'none',
  memory_turns: 0,
  input_filter: false,
  output_filter: false,
  status: 'active',
  metadata: {},
  created_at: '2026-12-29T00:00:00Z',
  updated_at: '2026-12-29T00:00:00Z',
}

async function mockPlaygroundAgent(page: Page) {
  await page.route(/\/api\/v1\/agents(\?|$)/, async (route) => {
    if (route.request().method() !== 'GET') {
      await route.fallback()
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 2000, message: '成功', data: [e2eAgent] }),
    })
  })
  await page.route(/\/api\/v1\/agents\/a-web$/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 2000, message: '成功', data: e2eAgent }),
    })
  })
}

test.describe('playground studio back', () => {
  test('picking an agent in params does not show back to studio', async ({ page }) => {
    await seedLoggedIn(page)
    await mockBackend(page, { quota: 'ok' })
    await mockPlaygroundAgent(page)
    await page.goto('/playground')
    await expect(page.getByText('AI 对话')).toBeVisible()
    await expect(page.getByRole('button', { name: '返回工作室' })).toHaveCount(0)

    const model = page.locator('.composer-model-select')
    await model.click()
    const selected = page.getByRole('option', { name: 'deepseek-chat' })
    await selected.hover()
    await selected.locator('.composer-model-edit').click()
    await expect(page.getByRole('heading', { name: '对话参数' })).toBeVisible()

    await page.getByRole('combobox').filter({ hasText: '不选择 Agent' }).click()
    await page.getByRole('option', { name: '网络搜索' }).click()
    await expect(page.locator('.agent-chip')).toContainText('网络搜索')
    await expect(page.locator('.composer-kind-select')).toContainText('Agent')
    await expect(page.getByRole('button', { name: '返回工作室' })).toHaveCount(0)
  })

  test('opening playground from studio shows back to studio', async ({ page }) => {
    await seedLoggedIn(page)
    await mockBackend(page, { quota: 'ok' })
    await mockPlaygroundAgent(page)
    await page.goto('/playground?agent=a-web')
    await expect(page.locator('.agent-chip')).toContainText('网络搜索')
    await expect(page.locator('.composer-kind-select')).toContainText('Agent')
    await expect(page.locator('.composer-agent-select')).toContainText('网络搜索')
    await expect(page.getByRole('button', { name: '返回工作室' })).toBeVisible()
  })
})

test.describe('playground ask agent composer', () => {
  test('Ask is default; Agent switches the second picker to agents', async ({ page }) => {
    await seedLoggedIn(page)
    await mockBackend(page, { quota: 'ok' })
    await mockPlaygroundAgent(page)
    await page.goto('/playground')
    await expect(page.locator('.composer-kind-select')).toContainText('Ask')
    await expect(page.locator('.composer-model-select')).toContainText('deepseek-chat')

    await page.locator('.composer-kind-select').click()
    await page.getByRole('option', { name: 'Agent' }).click()
    await expect(page.locator('.composer-kind-select')).toContainText('Agent')
    await expect(page.locator('.composer-model-select')).toHaveCount(0)
    await expect(page.locator('.composer-agent-select')).toBeVisible()

    await page.locator('.composer-agent-select').click()
    const agentOption = page.getByRole('option', { name: '网络搜索' })
    await expect(agentOption).toBeVisible()
    await agentOption.hover()
    await agentOption.locator('.composer-model-edit').click()
    await expect(page.getByRole('heading', { name: '对话参数' })).toBeVisible()
  })

  test('closed agent name shows at most 8 characters', async ({ page }) => {
    await seedLoggedIn(page)
    await mockBackend(page, { quota: 'ok' })
    const longAgent = { ...e2eAgent, id: 'a-long', name: '一二三四五六七八九十' }
    await page.route(/\/api\/v1\/agents(\?|$)/, async (route) => {
      if (route.request().method() !== 'GET') {
        await route.fallback()
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: 2000, message: '成功', data: [longAgent] }),
      })
    })
    await page.route(/\/api\/v1\/agents\/a-long$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: 2000, message: '成功', data: longAgent }),
      })
    })
    await page.goto('/playground')
    await page.locator('.composer-kind-select').click()
    await page.getByRole('option', { name: 'Agent' }).click()
    await page.locator('.composer-agent-select').click()
    await expect(page.getByRole('option', { name: '一二三四五六七八九十' })).toBeVisible()
    await page.getByRole('option', { name: '一二三四五六七八九十' }).click()
    await expect(page.locator('.composer-agent-select')).toContainText('一二三四五六七八')
    await expect(page.locator('.composer-agent-select')).not.toContainText('九十')
  })
})

