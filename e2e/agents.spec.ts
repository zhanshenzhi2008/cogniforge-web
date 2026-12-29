import { test, expect, type Page, type Route } from '@playwright/test'
import { mockBackend, ok, seedLoggedIn } from './helpers'

const agent = {
  id: 'a-pack',
  user_id: 'u-e2e',
  name: '客服助手',
  description: '导入导出样例',
  model: 'deepseek-chat',
  system_prompt: '你是客服',
  tools: ['fetch'],
  memory_type: 'short_term',
  memory_turns: 10,
  input_filter: true,
  output_filter: true,
  status: 'active',
  metadata: {},
  created_at: '2026-12-29T00:00:00Z',
  updated_at: '2026-12-29T00:00:00Z',
}

async function mockAgentsAPI(page: Page) {
  const items = [agent]
  await page.route(/\/api\/v1\/agents/, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()

    if (method === 'GET' && path.includes('/download')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/zip',
        headers: { 'Content-Disposition': 'attachment; filename="agent.cfagent.zip"' },
        body: 'PK',
      })
      return
    }

    if (method === 'GET' && path.endsWith('/api/v1/agents')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(items)),
      })
      return
    }

    if (method === 'POST' && path.endsWith('/duplicate')) {
      items.push({
        ...agent,
        id: 'a-clone',
        name: '客服助手 (副本)',
      })
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(items[items.length - 1])),
      })
      return
    }

    if (method === 'POST' && path.endsWith('/api/v1/agents/import')) {
      items.push({
        ...agent,
        id: 'a-imported',
        name: '导入助手',
      })
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok({
          agent: items[items.length - 1],
          warnings: ['知识库「产品手册」未绑定：本包不含知识库文件，请在工作室重新选择'],
        })),
      })
      return
    }

    if (method === 'GET' && path.endsWith('/api/v1/agents/a-imported')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(items.find(item => item.id === 'a-imported') || agent)),
      })
      return
    }

    await route.fallback()
  })
}

test('agents page can download and import a pack', async ({ page }) => {
  await seedLoggedIn(page)
  await mockBackend(page)
  await mockAgentsAPI(page)
  await page.goto('/agents')
  await expect(page.getByRole('heading', { name: '智能体' })).toBeVisible()
  await expect(page.getByText('客服助手')).toBeVisible()
  await expect(page.getByRole('button', { name: '下载' })).toBeVisible()
  await expect(page.getByRole('button', { name: '复制' })).toBeVisible()
  await page.getByRole('button', { name: '复制' }).click()
  await expect(page.locator('.cf-resource-card__name', { hasText: '客服助手 (副本)' })).toBeVisible()
  await page.getByRole('button', { name: '导入' }).click()
  await expect(page.getByText('包里不含知识库文件和密钥')).toBeVisible()
  const input = page.locator('input[type="file"]')
  await expect(input).toHaveAttribute('accept', '.zip,.cfagent.zip')
})
