import { test, expect, type Page, type Route } from '@playwright/test'
import { mockBackend, ok, seedLoggedIn } from './helpers'

const roleRow = {
  id: 'role-editor',
  name: '编辑',
  code: 'editor',
  description: '可以改知识库',
  is_system: false,
  is_default: false,
  max_security_level: '',
  permissions: [{ id: 'p-kb-create', name: '创建知识库', code: 'knowledge:create' }],
  created_at: '2026-12-24T00:00:00Z',
  updated_at: '2026-12-24T00:00:00Z',
}

const permissions = [
  { id: 'p-kb-create', name: '创建知识库', code: 'knowledge:create', group: '知识库' },
  { id: 'p-wf-edit', name: '编辑工作流', code: 'workflow:edit', group: '工作流' },
  { id: 'p-user-view', name: '查看用户', code: 'user:view', group: '用户管理' },
]

async function mockRolesAPI(page: Page) {
  await page.route(/\/api\/v1\/(roles|permissions)/, async (route: Route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const method = req.method()

    if (method === 'GET' && path.endsWith('/api/v1/roles')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok([roleRow])) })
      return
    }
    if (method === 'GET' && path.endsWith('/api/v1/permissions')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok(permissions)) })
      return
    }
    if (method === 'GET' && /\/api\/v1\/roles\/[^/]+$/.test(path)) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok(roleRow)) })
      return
    }
    if (method === 'POST' && path.endsWith('/api/v1/roles')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok(roleRow)) })
      return
    }
    if (method === 'PUT' && /\/api\/v1\/roles\/[^/]+$/.test(path)) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok(roleRow)) })
      return
    }
    await route.fallback()
  })

  await page.route('**/api/v1/auth/me', async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(ok({
        id: 'u-e2e',
        email: 'e2e@example.com',
        name: 'E2E User',
        role: 'admin',
      })),
    })
  })
}

test.describe('roles form pages', () => {
  test.beforeEach(async ({ page }) => {
    await seedLoggedIn(page, { role: 'admin' })
    await mockBackend(page)
    await mockRolesAPI(page)
  })

  test('new role opens a full page with breadcrumb, not a modal', async ({ page }) => {
    await page.goto('/admin/roles')
    await expect(page.getByRole('heading', { name: '角色' })).toBeVisible()
    await page.getByRole('button', { name: '新建角色' }).click()

    await expect(page).toHaveURL(/\/admin\/roles\/new$/)
    await expect(page.locator('.cf-modal')).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: '面包屑' })).toBeVisible()
    await expect(page.getByRole('link', { name: '角色' })).toBeVisible()
    await expect(page.getByText('权限配置')).toBeVisible()
    await expect(page.getByText('创建知识库 (knowledge:create)')).toBeVisible()

    await page.getByRole('link', { name: '角色' }).click()
    await expect(page).toHaveURL(/\/admin\/roles$/)
    await expect(page.getByRole('heading', { name: '角色' })).toBeVisible()
  })

  test('edit role opens a full page with breadcrumb, not a modal', async ({ page }) => {
    await page.goto('/admin/roles')
    await expect(page.getByText('编辑', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: '编辑' }).first().click()

    await expect(page).toHaveURL(/\/admin\/roles\/role-editor$/)
    await expect(page.locator('.cf-modal')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: '编辑角色' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: '面包屑' })).toBeVisible()
    await expect(page.locator('input').first()).toHaveValue('编辑')

    await page.getByRole('button', { name: '取消' }).click()
    await expect(page).toHaveURL(/\/admin\/roles$/)
  })
})
