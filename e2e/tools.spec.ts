import { test, expect, type Page, type Route } from '@playwright/test'
import { mockBackend, ok, seedLoggedIn } from './helpers'

async function mockToolsAPI(page: Page) {
  const items = [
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
  ]

  await page.route(/\/api\/v1\/mcp\/servers/, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()

    if (method === 'GET' && path.includes('/download')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Content-Disposition': 'attachment; filename="fetch.json"' },
        body: JSON.stringify({ name: '网页抓取', type: 'built-in', auth_header_required: false }),
      })
      return
    }

    if (method === 'GET' && /\/api\/v1\/mcp\/servers\/[^/]+\/tools$/.test(path)) {
      const id = path.split('/').slice(-2, -1)[0]
      const tools = id === 'fetch'
        ? [{
            name: 'fetch-get_page',
            description: '获取指定 URL 的网页内容并提取正文文本',
            server_id: 'fetch',
            server_type: 'built-in',
            input_schema: {
              type: 'object',
              required: ['url'],
              properties: {
                url: { type: 'string', description: '目标网页 URL，必须是 http:// 或 https:// 开头' },
                max_length: { type: 'integer', description: '最大返回字符数，默认 5000', default: 5000 },
              },
            },
          }]
        : []
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(tools)),
      })
      return
    }

    if (method === 'GET' && path.endsWith('/api/v1/mcp/servers')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok(items)),
      })
      return
    }

    if (method === 'POST' && path.endsWith('/api/v1/mcp/servers/import')) {
      items.push({
        id: 'mcp-imported',
        user_id: 'u-e2e',
        name: '飞书文档 (导入)',
        type: 'http',
        url: 'https://mcp.example.com',
        enabled: true,
        metadata: { description: '外部 MCP' },
        tool_count: 0,
        created_at: '',
        updated_at: '',
      })
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok({
          server: items[items.length - 1],
          warnings: ['MCP「飞书文档 (导入)」已导入，请到工具页重新填写密钥'],
        })),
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
    await expect(page.getByRole('button', { name: '下载' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: '导入' })).toBeVisible()

    await page.getByRole('button', { name: '配置', exact: true }).click()
    await expect(page.getByRole('menuitem', { name: '工具' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'MCP' })).toHaveCount(0)
  })

  test('legacy /mcp redirects to /tools', async ({ page }) => {
    await page.goto('/mcp')
    await expect(page).toHaveURL(/\/tools$/)
    await expect(page.getByRole('heading', { name: '工具', exact: true })).toBeVisible()
  })

  test('import button opens MCP JSON import form', async ({ page }) => {
    await page.goto('/tools')
    await page.getByRole('button', { name: '导入' }).click()
    await expect(page.getByText('上传工具页下载的 JSON')).toBeVisible()
    const input = page.locator('input[type="file"]')
    await expect(input).toHaveAttribute('accept', '.json,application/json')
    await input.setInputFiles({
      name: 'feishu.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({
        name: '飞书文档',
        type: 'http',
        url: 'https://mcp.example.com',
        enabled: true,
        auth_header_required: true,
      })),
    })
    await page.getByRole('button', { name: '导入' }).nth(1).click()
    await expect(page.getByText('请到工具页重新填写密钥')).toBeVisible()
    await page.getByRole('button', { name: '取消' }).click()
    await expect(page.getByText('飞书文档 (导入)')).toBeVisible()
  })

  test('add button opens MCP connection form', async ({ page }) => {
    await page.goto('/tools')
    await page.getByRole('button', { name: '添加 MCP' }).click()
    await expect(page.getByText('接入外部 MCP：填写名称、地址和鉴权。')).toBeVisible()
    await expect(page.getByText('MCP 地址 *')).toBeVisible()
    await expect(page.getByPlaceholder('https://your-mcp.example.com')).toBeVisible()
  })

  test('tool detail shows parameter table for built-in fetch', async ({ page }) => {
    await page.goto('/tools')
    await page.getByRole('button', { name: '查看明细' }).first().click()
    await expect(page.getByText('fetch-get_page')).toBeVisible()
    await expect(page.getByRole('cell', { name: 'url', exact: true })).toBeVisible()
    await expect(page.getByText('目标网页 URL，必须是 http:// 或 https:// 开头')).toBeVisible()
    await expect(page.getByText('默认 5000')).toBeVisible()
    await expect(page.getByText('Firecrawl → Jina Reader → 简易抓取')).toBeVisible()
  })

  test('fetch keys are configured on the built-in web fetch tool', async ({ page }) => {
    await page.goto('/tools')
    await expect(page.getByRole('heading', { name: /抓取工具/ })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '添加抓取工具' })).toHaveCount(0)
    await page.getByRole('button', { name: '配置抓取' }).click()
    await expect(page.getByRole('heading', { name: '配置网页抓取' })).toBeVisible()
    await expect(page.getByText('Firecrawl', { exact: true })).toBeVisible()
    await expect(page.getByText('Jina Reader', { exact: true })).toBeVisible()
    await expect(page.locator('#fetch-engine-form').getByPlaceholder(/默认：https:\/\/r\.jina\.ai/)).toHaveValue('https://r.jina.ai')
    await expect(page.getByText('GET https://r.jina.ai/https://example.com')).toBeVisible()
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
    await page.getByRole('button', { name: '配置抓取' }).click()
    const form = page.locator('#fetch-engine-form')
    await expect(form.locator('input[type="password"]').first()).toHaveValue('fcab***wxyz')
    await form.locator('input[type="password"]').first().click()
    await expect(form.locator('input[type="password"]').first()).toHaveValue('')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect.poll(() => puts.length).toBe(1)
    expect(puts[0].api_key).toBeUndefined()
    expect(JSON.stringify(puts[0])).not.toContain('***')
  })
})
