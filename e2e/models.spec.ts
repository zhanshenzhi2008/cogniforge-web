import { test, expect, type Page, type Route } from '@playwright/test'
import { mockBackend, ok, seedLoggedIn } from './helpers'

const jinaPreset = {
  id: 'jina',
  label: 'Jina',
  icon: '📖',
  color: '#0d9488',
  default_base_url: 'https://api.jina.ai/v1',
  doc_url: 'https://jina.ai',
  host_includes: ['api.jina.ai', 'r.jina.ai'],
  default_capabilities: ['embedding', 'rerank'],
  catalog_urls: {
    embedding: 'https://jina.ai/embeddings/',
    rerank: 'https://jina.ai/reranker/',
  },
}

const firecrawlPreset = {
  id: 'firecrawl',
  label: 'Firecrawl',
  icon: '🔥',
  color: '#ea580c',
  default_base_url: 'https://api.firecrawl.dev',
  doc_url: 'https://docs.firecrawl.dev',
  default_capabilities: ['web_fetch'],
}

async function mockModelsAPI(page: Page) {
  const catalog: Array<{ id: string; vendor: string; capability: string; model_id: string; label: string }> = []

  await page.route(/\/api\/v1\/(providers|provider-presets|provider-model-catalog)/, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()

    if (method === 'GET' && path.endsWith('/api/v1/providers')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok([])) })
      return
    }
    if (method === 'GET' && path.endsWith('/api/v1/provider-presets')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok([jinaPreset, firecrawlPreset, {
          id: 'custom', label: '自定义兼容', icon: '✏️', color: '#475569', default_base_url: '', doc_url: '',
        }])),
      })
      return
    }
    if (method === 'GET' && path.endsWith('/api/v1/provider-model-catalog')) {
      const vendor = url.searchParams.get('vendor') || ''
      const rows = vendor ? catalog.filter(r => r.vendor === vendor) : catalog
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok(rows)) })
      return
    }
    if (method === 'POST' && path.endsWith('/api/v1/provider-model-catalog')) {
      const body = req.postDataJSON() as { vendor: string; capability: string; model_id: string }
      const row = {
        id: `c-${catalog.length + 1}`,
        vendor: body.vendor,
        capability: body.capability,
        model_id: body.model_id,
        label: body.model_id,
      }
      catalog.push(row)
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok(row)) })
      return
    }
    await route.fallback()
  })
}

test.describe('models form', () => {
  test.beforeEach(async ({ page }) => {
    await mockBackend(page)
    await mockModelsAPI(page)
    await seedLoggedIn(page)
  })

  test('Jina model form shows endpoints and hides web fetch', async ({ page }) => {
    await page.goto('/models')
    await page.getByRole('button', { name: '添加供应商' }).first().click()
    await page.getByText('Jina', { exact: true }).click()

    const form = page.locator('#provider-form')
    await expect(form.getByText('网页抓取')).toHaveCount(0)
    await expect(form.getByText('https://api.jina.ai/v1/embeddings')).toBeVisible()
    await expect(form.getByText('https://api.jina.ai/v1/rerank')).toBeVisible()
    await expect(form.getByRole('link', { name: '打开官网查看模型名' }).first()).toHaveAttribute('href', 'https://jina.ai/embeddings/')

    await form.getByPlaceholder('输入官网模型名后添加').first().fill('jina-embeddings-v3')
    await form.getByRole('button', { name: '添加' }).first().click()
    await expect(form.getByText('jina-embeddings-v3')).toBeVisible()
  })

  test('tool form can pick Jina Reader or Firecrawl', async ({ page }) => {
    await page.goto('/models')
    await page.getByRole('button', { name: '添加抓取工具' }).click()
    await expect(page.getByText('Jina', { exact: true })).toBeVisible()
    await expect(page.getByText('Firecrawl', { exact: true })).toBeVisible()
    await page.getByText('Jina', { exact: true }).click()
    await expect(page.getByPlaceholder('默认：https://api.jina.ai/v1')).toHaveValue('https://r.jina.ai')
    await expect(page.getByText('https://r.jina.ai/https://example.com')).toBeVisible()
  })
})
