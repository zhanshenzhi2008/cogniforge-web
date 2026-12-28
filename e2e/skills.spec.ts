import { test, expect, type Page, type Route } from '@playwright/test'
import { mockBackend, ok, seedLoggedIn } from './helpers'

async function mockSkillsAPI(page: Page) {
  const items = [
    {
      id: 'code_assistant',
      name: '代码助手',
      description: '内置技能',
      icon: '💻',
      instructions: '写代码',
      examples: [],
      references: [],
      constraints: [],
      model: '',
      mcp_servers: [],
      memory_type: 'short_term',
      memory_turns: 10,
      category: 'coding',
      tags: [],
      version: 'v1.0',
      author: '',
      is_built_in: true,
      sort_order: 1,
      usage_count: 0,
      created_at: '',
      updated_at: '',
    },
  ]

  await page.route(/\/api\/v1\/(skills|import\/skills)/, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()

    if (method === 'GET' && path.includes('/download')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/zip',
        headers: { 'Content-Disposition': 'attachment; filename="code-assistant.zip"' },
        body: 'PK',
      })
      return
    }

    if (method === 'GET' && path.endsWith('/api/v1/skills')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(items)),
      })
      return
    }

    if (method === 'POST' && path.endsWith('/api/v1/import/skills/file')) {
      items.push({
        id: 'skill_imported',
        name: 'brand-guidelines',
        description: 'imported',
        icon: '🛠️',
        instructions: 'Use brand.',
        examples: [],
        references: ['{"type":"file","title":"references/voice.md","path":"references/voice.md","content":"voice"}'],
        constraints: [],
        model: '',
        mcp_servers: [],
        memory_type: 'short_term',
        memory_turns: 10,
        category: 'imported',
        tags: [],
        version: '',
        author: 'imported',
        is_built_in: false,
        sort_order: 0,
        usage_count: 0,
        created_at: '',
        updated_at: '',
      })
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok({
          total: 1,
          success: 1,
          failed: 0,
          results: [{ skill: items[items.length - 1], warnings: [] }],
        })),
      })
      return
    }

    await route.fallback()
  })
}

test('skills page lists skills and accepts zip import', async ({ page }) => {
  await seedLoggedIn(page)
  await mockBackend(page)
  await mockSkillsAPI(page)
  await page.goto('/skills')
  await expect(page.getByRole('heading', { name: '技能' })).toBeVisible()
  await expect(page.getByText('代码助手')).toBeVisible()
  await page.getByRole('button', { name: '导入' }).click()
  await expect(page.getByText('支持 .md，或 zip')).toBeVisible()
  const input = page.locator('input[type="file"]')
  await expect(input).toHaveAttribute('accept', '.md,.zip')
  await expect(page.getByRole('button', { name: '下载' })).toBeVisible()
})
