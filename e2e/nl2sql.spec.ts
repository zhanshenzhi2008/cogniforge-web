import { test, expect, type Page, type Route } from '@playwright/test'
import { mockBackend, ok, seedLoggedIn } from './helpers'

async function mockNl2sqlAPI(page: Page) {
  const sources = [
    {
      id: 'ds-1',
      name: '订单库',
      host: 'db.example.com',
      port: 5432,
      database: 'shop',
      username: 'reader',
      password: 'r***r',
      ssl_mode: 'disable',
      table_count: 1,
      schema: {
        tables: [
          {
            schema: 'public',
            name: 'orders',
            columns: [{ name: 'id', type: 'integer', nullable: false, pk: true }],
          },
        ],
      },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ]

  await page.route(/\/api\/v1\/datasources/, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(ok(sources)),
    })
  })

  await page.route(/\/api\/v1\/nl2sql\/ask/, async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(ok({
        sql: 'SELECT count(*) FROM orders LIMIT 200',
        explanation: '统计订单数',
        retried: false,
        checks: ['只读查询', '单条语句', '表名白名单', '行数上限', '敏感列脱敏'],
        result: { columns: ['count'], rows: [[3]], count: 1 },
      })),
    })
  })
}

test.describe('nl2sql e2e', () => {
  test('datasources page lists a source', async ({ page }) => {
    await mockBackend(page)
    await mockNl2sqlAPI(page)
    await seedLoggedIn(page)
    await page.goto('/datasources')
    await expect(page.getByRole('heading', { name: '数据源' })).toBeVisible()
    await expect(page.getByText('订单库')).toBeVisible()
  })

  test('ask-data page can ask and show SQL plus table', async ({ page }) => {
    await mockBackend(page)
    await mockNl2sqlAPI(page)
    await seedLoggedIn(page)
    await page.goto('/nl2sql')
    await expect(page.getByRole('heading', { name: '问数' })).toBeVisible()
    await expect(page.getByText('public.orders')).toBeVisible()
    await page.getByPlaceholder('例如：统计每个用户近 7 天的订单数').fill('一共有多少订单')
    await page.getByRole('button', { name: '提问' }).click()
    await expect(page.getByText('SELECT count(*) FROM orders LIMIT 200')).toBeVisible()
    await expect(page.getByText('统计订单数')).toBeVisible()
    await expect(page.getByText('已检查')).toBeVisible()
    await expect(page.getByText('3')).toBeVisible()
  })
})
