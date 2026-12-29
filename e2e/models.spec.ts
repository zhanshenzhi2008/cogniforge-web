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

async function mockModelsAPI(page: Page, seedProviders: Array<Record<string, unknown>> = []) {
  const catalog: Array<{ id: string; vendor: string; capability: string; model_id: string; label: string }> = []
  const providers = [...seedProviders]
  const puts: Array<Record<string, unknown>> = []

  await page.route(/\/api\/v1\/(providers|provider-presets|provider-model-catalog)/, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const method = req.method()

    if (method === 'GET' && path.endsWith('/api/v1/providers')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok(providers)) })
      return
    }
    if (method === 'PUT' && /\/api\/v1\/providers\/[^/]+$/.test(path)) {
      const body = req.postDataJSON() as Record<string, unknown>
      puts.push(body)
      const id = path.split('/').pop()
      const current = providers.find(p => p.id === id) || {}
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok({ ...current, ...body, api_key: current.api_key })) })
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
    if (method === 'DELETE' && path.includes('/api/v1/provider-model-catalog/')) {
      const id = path.split('/').pop() || ''
      const idx = catalog.findIndex(r => r.id === id)
      if (idx >= 0) catalog.splice(idx, 1)
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok({ ok: true })) })
      return
    }
    await route.fallback()
  })
  return { puts }
}

test.describe('models form', () => {
  test.beforeEach(async ({ page }) => {
    await mockBackend(page)
    await mockModelsAPI(page)
    await seedLoggedIn(page)
  })

  test('Jina model form shows endpoints and hides web fetch', async ({ page }) => {
    await page.goto('/models')
    await expect(page.getByRole('heading', { name: '默认配置' })).toBeVisible({ timeout: 45_000 })
    await expect(page.locator('.default-group')).toHaveCount(3)
    await expect(page.locator('.default-group-title')).toHaveText(['对话与理解', '知识库检索', '语音'])
    await expect(page.locator('.default-group').nth(0).locator('.default-picker-label')).toHaveText(['对话', '视觉'])
    await expect(page.locator('.default-group').nth(1).locator('.default-picker-label')).toHaveText(['向量', 'Rerank'])
    await expect(page.locator('.default-group').nth(2).locator('.default-picker-label')).toHaveText(['语音转写'])
    await expect(page.locator('.default-picker-select')).toHaveCount(5)
    await expect(page.getByRole('button', { name: '添加抓取工具' })).toHaveCount(0)
    await expect(page.locator('.tools-section')).toHaveCount(0)
    await page.getByRole('button', { name: '添加供应商' }).first().click()
    await expect(page).toHaveURL(/\/models\/new/)
    await expect(page.locator('.cf-breadcrumb a')).toHaveText('模型')
    await expect(page.locator('.cf-page-header')).toHaveCount(0)
    await expect(page.getByText('先点厂商')).toHaveCount(0)
    await expect(page.locator('#provider-form')).toBeVisible()
    const sectionTitles = page.locator('#provider-form .form-section__title')
    await expect(sectionTitles).toHaveCount(3)
    await expect(sectionTitles.nth(0)).toHaveText('接入信息')
    await expect(sectionTitles.nth(1)).toContainText('能力与模型')
    await expect(sectionTitles.nth(2)).toHaveText('使用范围')
    await expect(page.getByText('请先选择厂商，再添加模型。')).toBeVisible()
    await expect(page.locator('#provider-form .roster-table')).toHaveCount(0)
    await page.getByText('Jina', { exact: true }).click()

    const form = page.locator('#provider-form')
    await expect(form.getByText('将调用')).toHaveCount(0)
    await expect(form.getByText('网页抓取')).toHaveCount(0)
    await expect(form.locator('.roster-table')).toHaveCount(0)
    await expect(form.getByPlaceholder('输入官网模型名后添加')).toBeVisible()
    await expect(form.getByText('还没有模型。在上面填官网模型名后添加。')).toBeVisible()
    await expect(form.getByText('只填根地址，一般到 /v1。Azure 填到 /openai/v1，Gemini 填到 /v1beta/openai。')).toBeVisible()
    await expect(form.locator('.field__label').filter({ hasText: '厂商' }).locator('.cf-field-help')).toBeVisible()
    await form.locator('.form-section__title').filter({ hasText: '能力与模型' }).locator('.cf-field-help').hover()
    const capTip = page.locator('[data-slot="content"]').filter({ hasText: 'Jina 向量和 Rerank 共用 api.jina.ai' })
    await expect(capTip).toBeVisible()
    await expect(capTip).toContainText('给模型勾上对应能力后，下面会列出实际调用的接口')
    await expect(capTip.locator('[data-slot="text"]')).toHaveCSS('text-overflow', 'clip')
    await page.mouse.move(0, 0)

    await form.getByPlaceholder('输入官网模型名后添加').fill('jina-embeddings-v3')
    await form.getByRole('button', { name: '添加模型' }).click()
    const embedRow = form.locator('.roster-table tbody tr').filter({ hasText: 'jina-embeddings-v3' })
    await expect(embedRow).toBeVisible()
    await expect(embedRow.getByRole('checkbox', { name: '向量' })).toBeChecked()
    await expect(form.getByText('https://api.jina.ai/v1/embeddings')).toBeVisible()
    await expect(form.getByRole('link', { name: '打开官网查看模型名' }).first()).toHaveAttribute('href', 'https://jina.ai')
    await embedRow.getByRole('checkbox', { name: 'Rerank' }).click()
    await expect(form.getByText('https://api.jina.ai/v1/rerank')).toBeVisible()

    await form.getByPlaceholder('输入官网模型名后添加').fill('jina-clip-v2')
    await form.getByRole('button', { name: '添加模型' }).click()
    await expect(form.locator('.roster-table tbody tr')).toHaveCount(2)
    await expect(form.locator('.cap-field-label').filter({ hasText: '向量默认' })).toBeVisible()

    await embedRow.getByRole('button', { name: '删除' }).click()
    const rosterDelete = page.getByRole('dialog', { name: '删除确认' })
    await expect(rosterDelete.getByText('确定删除「jina-embeddings-v3」？以后不用可以关掉启用，不必删掉。')).toBeVisible()
    await rosterDelete.getByRole('button', { name: '取消' }).click()
    await expect(embedRow).toBeVisible()
    await embedRow.getByRole('button', { name: '删除' }).click()
    await rosterDelete.getByRole('button', { name: '删除' }).click()
    await expect(form.locator('.roster-table tbody tr').filter({ hasText: 'jina-embeddings-v3' })).toHaveCount(0)
    await expect(form.locator('.roster-table tbody tr').filter({ hasText: 'jina-clip-v2' })).toBeVisible()
    await page.locator('.cf-breadcrumb a').click()
    await expect(page).toHaveURL(/\/models$/)
  })

  test('default picker is one grouped searchable select', async ({ page }) => {
    await mockModelsAPI(page, [{
      id: 'p-saved',
      name: 'DeepSeek',
      provider: 'deepseek',
      base_url: 'https://api.deepseek.com/v1',
      default_model: 'deepseek-chat',
      chat_models: ['deepseek-chat', 'deepseek-reasoner'],
      embedding_model: '',
      rerank_model: '',
      capabilities: ['chat'],
      extra_headers: null,
      can_write: true,
      is_enabled: true,
      is_default: false,
      is_preferred_chat: true,
      is_default_embedding: false,
      priority: 0,
      status: 'active',
      last_test_at: null,
      last_error: '',
      api_key: 'abcd***wxyz',
      created_at: '',
      updated_at: '',
      scope: 'private',
    }])

    await page.goto('/models')
    const chatDefault = page.locator('.default-picker').first()
    await expect(chatDefault.locator('.default-picker-select')).toHaveCount(1)
    await expect(chatDefault.locator('input')).toHaveValue('DeepSeek / deepseek-chat')
    await chatDefault.locator('input').click()
    await expect(page.getByPlaceholder('输入关键字筛选')).toHaveCount(0)
    await expect(page.getByRole('option', { name: 'deepseek-chat' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'deepseek-reasoner' })).toBeVisible()
    await chatDefault.locator('input').fill('reasoner')
    await expect(page.getByRole('option', { name: 'deepseek-reasoner' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'deepseek-chat' })).toHaveCount(0)
    await chatDefault.locator('input').fill('zzzz-no-match')
    await expect(page.getByText('没有匹配项')).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('edit shows saved key mask and save without change omits api_key', async ({ page }) => {
    const saved = {
      id: 'p-saved',
      name: 'DeepSeek',
      provider: 'deepseek',
      base_url: 'https://api.deepseek.com/v1',
      default_model: 'deepseek-chat',
      embedding_model: '',
      rerank_model: '',
      capabilities: ['chat'],
      extra_headers: null,
      can_write: true,
      is_enabled: true,
      is_default: false,
      is_default_embedding: false,
      priority: 0,
      status: 'active',
      last_test_at: null,
      last_error: '',
      api_key: 'abcd***wxyz',
      created_at: '',
      updated_at: '',
      scope: 'private',
    }
    const { puts } = await mockModelsAPI(page, [saved])

    await page.goto('/models')
    await expect(page.getByText('DeepSeek').first()).toBeVisible()
    await page.getByRole('button', { name: '编辑' }).first().click()
    await expect(page).toHaveURL(/\/models\/p-saved/)
    await expect(page.locator('.cf-breadcrumb a')).toHaveText('模型')
    const form = page.locator('#provider-form')
    await expect(form).toBeVisible()
    await expect(form.locator('.provider-type-option')).toHaveCount(1)
    await expect(form.getByText('编辑时不可更换供应商类型')).toBeVisible()
    await expect(form.getByText('将调用')).toHaveCount(0)
    const chatRow = form.locator('.roster-table tbody tr').filter({ hasText: 'deepseek-chat' })
    await expect(chatRow).toBeVisible()
    await expect(chatRow.getByRole('checkbox', { name: '对话' })).toBeChecked()
    await chatRow.getByRole('checkbox', { name: '对话' }).click()
    await expect(page.getByText('启用中的模型至少勾一项能力', { exact: true })).toBeVisible()
    await expect(chatRow.getByRole('checkbox', { name: '对话' })).toBeChecked()
    await chatRow.getByRole('checkbox', { name: '视觉' }).click()
    await expect(chatRow.getByRole('checkbox', { name: '视觉' })).toBeChecked()
    await form.locator('.form-section__title').filter({ hasText: '能力与模型' }).locator('.cf-field-help').hover()
    const capTip = page.locator('[data-slot="content"]').filter({ hasText: '每个模型名勾选它能做的事' })
    await expect(capTip).toBeVisible()
    await expect(capTip).toContainText('关掉启用后名字还在')
    await expect(capTip.locator('[data-slot="text"]')).toHaveCSS('text-overflow', 'clip')
    const tipBox = await capTip.boundingBox()
    expect(tipBox).toBeTruthy()
    expect(tipBox!.height).toBeGreaterThan(28)
    await page.mouse.move(0, 0)
    await expect(form.locator('input[type="password"]')).toHaveValue('abcd***wxyz')
    await form.locator('input[type="password"]').click()
    await expect(form.locator('input[type="password"]')).toHaveValue('')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect.poll(() => puts.length).toBe(1)
    expect(puts[0].api_key).toBeUndefined()
    expect(JSON.stringify(puts[0])).not.toContain('***')
  })

  test('successful connection test updates card without result modal', async ({ page }) => {
    const saved = {
      id: 'p-test',
      name: 'DeepSeek',
      provider: 'deepseek',
      base_url: 'https://api.deepseek.com/v1',
      default_model: 'deepseek-chat',
      embedding_model: '',
      rerank_model: '',
      capabilities: ['chat'],
      extra_headers: null,
      can_write: true,
      is_enabled: true,
      is_default: false,
      is_default_embedding: false,
      priority: 0,
      status: 'active',
      last_test_at: null,
      last_error: '',
      api_key: 'abcd***wxyz',
      created_at: '',
      updated_at: '',
      scope: 'private',
    }
    await mockModelsAPI(page, [saved])
    await page.route(/\/api\/v1\/providers\/p-test\/test$/, async (route: Route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok({ success: true, message: '连接成功 (HTTP 200)', latency_ms: 42 })),
      })
    })

    await page.goto('/models')
    await expect(page.getByText('DeepSeek').first()).toBeVisible()
    await expect(page.getByText('未测试')).toBeVisible()
    await page.getByRole('button', { name: '测试连接' }).click()
    await expect(page.getByText('连接成功，耗时 42ms', { exact: true })).toBeVisible()
    await expect(page.getByText('连接测试失败')).toHaveCount(0)
    await expect(page.getByText('连接测试结果')).toHaveCount(0)
    await expect(page.locator('.status-badge').filter({ hasText: '测试通过' })).toBeVisible()
    await expect(page.locator('.status-badge').filter({ hasText: '未测试' })).toHaveCount(0)
  })

  test('failed connection test opens modal with reason', async ({ page }) => {
    const saved = {
      id: 'p-fail',
      name: 'DeepSeek',
      provider: 'deepseek',
      base_url: 'https://api.deepseek.com/v1',
      default_model: 'deepseek-chat',
      embedding_model: '',
      rerank_model: '',
      capabilities: ['chat'],
      extra_headers: null,
      can_write: true,
      is_enabled: true,
      is_default: false,
      is_default_embedding: false,
      priority: 0,
      status: 'active',
      last_test_at: null,
      last_error: '',
      api_key: 'abcd***wxyz',
      created_at: '',
      updated_at: '',
      scope: 'private',
    }
    await mockModelsAPI(page, [saved])
    await page.route(/\/api\/v1\/providers\/p-fail\/test$/, async (route: Route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(ok({ success: false, message: 'HTTP 401: invalid api key', latency_ms: 18 })),
      })
    })

    await page.goto('/models')
    await page.getByRole('button', { name: '测试连接' }).click()
    await expect(page.locator('.status-badge').filter({ hasText: '测试失败' })).toBeVisible()
    await expect(page.getByText('连接测试失败')).toBeVisible()
    await expect(page.getByText('HTTP 401: invalid api key')).toBeVisible()
  })

  test('chat models can check more than one and save them', async ({ page }) => {
    const saved = {
      id: 'p-multi',
      name: 'DeepSeek',
      provider: 'deepseek',
      base_url: 'https://api.deepseek.com/v1',
      default_model: 'deepseek-chat',
      chat_models: ['deepseek-chat'],
      embedding_model: '',
      rerank_model: '',
      capabilities: ['chat'],
      extra_headers: null,
      can_write: true,
      is_enabled: true,
      is_default: false,
      is_default_embedding: false,
      priority: 0,
      status: 'active',
      last_test_at: null,
      last_error: '',
      api_key: 'abcd***wxyz',
      created_at: '',
      updated_at: '',
      scope: 'private',
    }
    const { puts } = await mockModelsAPI(page, [saved])

    await page.goto('/models')
    await expect(page.getByText('DeepSeek').first()).toBeVisible()
    await page.getByRole('button', { name: '编辑' }).first().click()
    await expect(page).toHaveURL(/\/models\/p-multi/)
    const form = page.locator('#provider-form')
    await expect(form).toBeVisible()
    await expect(form.locator('.roster-table')).toBeVisible()
    await expect(form.locator('.cap-field-label').filter({ hasText: '对话默认' })).toHaveCount(0)
    await expect(form.locator('.roster-table tbody tr').filter({ hasText: 'deepseek-chat' })).toBeVisible()
    await form.getByPlaceholder('输入官网模型名后添加').fill('deepseek-reasoner')
    await form.getByRole('button', { name: '添加模型' }).click()
    await expect(form.locator('.roster-table tbody tr').filter({ hasText: 'deepseek-reasoner' })).toBeVisible()
    await expect(form.locator('.cap-field-label').filter({ hasText: '对话默认' })).toBeVisible()
    await expect(form.locator('.catalog-model input')).toHaveValue('deepseek-chat')
    const reasonerRow = form.locator('.roster-table tbody tr').filter({ hasText: 'deepseek-reasoner' })
    await reasonerRow.getByRole('checkbox', { name: '启用' }).click()
    await expect(reasonerRow).toHaveClass(/is-off/)
    await expect(form.locator('.cap-field-label').filter({ hasText: '对话默认' })).toHaveCount(0)
    await reasonerRow.getByRole('checkbox', { name: '启用' }).click()
    await expect(form.locator('.cap-field-label').filter({ hasText: '对话默认' })).toBeVisible()
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await expect.poll(() => puts.length).toBe(1)
    expect(puts[0].chat_models).toEqual(expect.arrayContaining(['deepseek-chat', 'deepseek-reasoner']))
    expect(puts[0].default_model).toBe('deepseek-chat')
    expect(puts[0].models).toEqual(expect.arrayContaining([
      expect.objectContaining({ model_id: 'deepseek-chat', enabled: true }),
      expect.objectContaining({ model_id: 'deepseek-reasoner', enabled: true }),
    ]))
  })
})
