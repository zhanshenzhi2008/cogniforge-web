import { test, expect, type Page, type Route } from '@playwright/test'
import { mockBackend, ok, seedLoggedIn } from './helpers'

async function mockToolsAPI(page: Page) {
  await page.route(/\/api\/v1\/mcp\/servers/, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()

    if (method === 'GET' && path.endsWith('/api/v1/mcp/servers')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok([
          {
            id: 'fetch',
            user_id: '',
            name: '网页抓取',
            type: 'built-in',
            enabled: true,
            metadata: { description: '平台内置' },
            tool_count: 1,
            created_at: '',
            updated_at: '',
          },
          {
            id: 'mcp-feishu',
            user_id: 'u-e2e',
            name: '飞书文档',
            type: 'http',
            url: 'https://mcp.example.com',
            enabled: true,
            metadata: { description: '外部 MCP' },
            tool_count: 2,
            created_at: '',
            updated_at: '',
          },
        ])),
      })
      return
    }

    await route.fallback()
  })

  await page.route(/\/api\/v1\/(providers|provider-presets)/, async (route: Route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const method = req.method()
    if (method === 'GET' && path.endsWith('/api/v1/providers')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok([])) })
      return
    }
    if (method === 'GET' && path.endsWith('/api/v1/provider-presets')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok([
          { id: 'jina', label: 'Jina', icon: '📖', color: '#0d9488', default_base_url: 'https://api.jina.ai/v1', doc_url: 'https://jina.ai' },
          { id: 'firecrawl', label: 'Firecrawl', icon: '🔥', color: '#ea580c', default_base_url: 'https://api.firecrawl.dev', doc_url: 'https://docs.firecrawl.dev' },
        ])),
      })
      return
    }
    await route.fallback()
  })
}

test.describe('tools page', () => {
  test.beforeEach(async ({ page }) => {
    await mockBackend(page)
    await mockToolsAPI(page)
    await seedLoggedIn(page)
  })

  test('config menu shows 工具 and /tools lists built-in and MCP', async ({ page }) => {
    await page.goto('/tools')
    await expect(page.getByRole('heading', { name: '工具', exact: true })).toBeVisible()
    await expect(page.locator('.filter-chip', { hasText: '内置' })).toBeVisible()
    await expect(page.locator('.filter-chip', { hasText: 'MCP' })).toBeVisible()
    await expect(page.getByText('网页抓取', { exact: true })).toBeVisible()
    await expect(page.getByText('飞书文档')).toBeVisible()

    await page.getByRole('button', { name: '配置' }).click()
    await expect(page.getByRole('menuitem', { name: '工具' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'MCP' })).toHaveCount(0)
  })

  test('legacy /mcp redirects to /tools', async ({ page }) => {
    await page.goto('/mcp')
    await expect(page).toHaveURL(/\/tools$/)
    await expect(page.getByRole('heading', { name: '工具', exact: true })).toBeVisible()
  })

  test('add button opens MCP connection form', async ({ page }) => {
    await page.goto('/tools')
    await page.getByRole('button', { name: '添加 MCP' }).click()
    await expect(page.getByText('接入外部 MCP：填写名称、地址和鉴权。')).toBeVisible()
    await expect(page.getByText('MCP 地址 *')).toBeVisible()
    await expect(page.getByPlaceholder('https://your-mcp.example.com')).toBeVisible()
  })

  test('fetch tools live on tools page and Jina Reader uses r.jina.ai', async ({ page }) => {
    await page.goto('/tools')
    await expect(page.getByRole('heading', { name: /抓取工具/ })).toBeVisible()
    await page.getByRole('button', { name: '添加抓取工具' }).click()
    await expect(page.getByText('Jina', { exact: true })).toBeVisible()
    await expect(page.getByText('Firecrawl', { exact: true })).toBeVisible()
    await page.locator('#fetch-tool-form').getByText('Jina', { exact: true }).click()
    await expect(page.locator('#fetch-tool-form').getByPlaceholder(/默认：/)).toHaveValue('https://r.jina.ai')
    await expect(page.getByText('https://r.jina.ai/https://example.com')).toBeVisible()
  })

  test('edit fetch tool shows saved key mask and save without change omits api_key', async ({ page }) => {
    const saved = {
      id: 'tool-saved',
      name: 'Firecrawl',
      provider: 'firecrawl',
      base_url: 'https://api.firecrawl.dev',
      default_model: '',
      embedding_model: '',
      rerank_model: '',
      capabilities: ['web_fetch'],
      extra_headers: null,
      can_write: true,
      is_enabled: true,
      is_default: false,
      is_default_embedding: false,
      priority: 0,
      status: 'active',
      last_test_at: null,
      last_error: '',
      api_key: 'fcab***wxyz',
      created_at: '',
      updated_at: '',
      scope: 'private',
    }
    const puts: Array<Record<string, unknown>> = []

    await page.route(/\/api\/v1\/providers/, async (route: Route) => {
      const req = route.request()
      const path = new URL(req.url()).pathname
      const method = req.method()
      if (method === 'GET' && path.endsWith('/api/v1/providers')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok([saved])) })
        return
      }
      if (method === 'PUT' && path.endsWith('/api/v1/providers/tool-saved')) {
        puts.push(req.postDataJSON() as Record<string, unknown>)
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok(saved)) })
        return
      }
      await route.fallback()
    })

    await page.goto('/tools')
    await expect(page.getByText('Firecrawl').first()).toBeVisible()
    await page.locator('[aria-labelledby="tools-fetch-title"]').getByRole('button', { name: '编辑' }).click()
    const form = page.locator('#fetch-tool-form')
    await expect(form.locator('input[type="password"]')).toHaveValue('fcab***wxyz')
    await form.locator('input[type="password"]').click()
    await expect(form.locator('input[type="password"]')).toHaveValue('')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect.poll(() => puts.length).toBe(1)
    expect(puts[0].api_key).toBeUndefined()
    expect(JSON.stringify(puts[0])).not.toContain('***')
  })
})
