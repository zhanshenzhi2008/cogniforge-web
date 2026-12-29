/** 顶栏主模块 + 头像里的用量/监控 */

export type NavRole = 'admin' | 'user'

export interface AppNavItem {
  key: string
  to?: string
  roles: NavRole[]
  children?: AppNavItem[]
}

/** 顶栏：控制台 对话 智能体 工作流 知识库 配置▾（多智能体在智能体二级 Tab） */
export const APP_PRIMARY_NAV: AppNavItem[] = [
  { key: 'dashboard', to: '/', roles: ['admin', 'user'] },
  { key: 'playground', to: '/playground', roles: ['admin', 'user'] },
  { key: 'agents', to: '/agents', roles: ['admin', 'user'] },
  { key: 'nl2sql', to: '/nl2sql', roles: ['admin', 'user'] },
  { key: 'workflows', to: '/workflows', roles: ['admin', 'user'] },
  { key: 'knowledge', to: '/knowledge', roles: ['admin', 'user'] },
  {
    key: 'config',
    roles: ['admin', 'user'],
    children: [
      { key: 'models', to: '/models', roles: ['admin', 'user'] },
      { key: 'datasources', to: '/datasources', roles: ['admin', 'user'] },
      { key: 'keys', to: '/keys', roles: ['admin', 'user'] },
      { key: 'tools', to: '/tools', roles: ['admin', 'user'] },
      { key: 'skills', to: '/skills', roles: ['admin', 'user'] },
      { key: 'prompts', to: '/prompts', roles: ['admin', 'user'] },
      { key: 'evals', to: '/evals', roles: ['admin', 'user'] },
    ],
  },
]

/** 头像菜单：用量；监控仅 admin */
export const APP_ACCOUNT_NAV: AppNavItem[] = [
  { key: 'usage', to: '/usage', roles: ['admin', 'user'] },
  { key: 'monitor', to: '/monitor', roles: ['admin', 'user'] },
]

function flattenNav(items: AppNavItem[]): AppNavItem[] {
  const out: AppNavItem[] = []
  for (const item of items) {
    if (item.to) out.push(item)
    if (item.children?.length) out.push(...flattenNav(item.children))
  }
  return out
}

function allowedForRole(item: AppNavItem, role: NavRole): boolean {
  return item.roles.includes(role)
}

export function filterNavItems(items: AppNavItem[], role: string | undefined | null): AppNavItem[] {
  const userRole: NavRole = role === 'admin' ? 'admin' : 'user'
  return items
    .filter(item => allowedForRole(item, userRole))
    .map((item) => {
      if (!item.children?.length) return item
      const children = item.children.filter(child => allowedForRole(child, userRole))
      return { ...item, children }
    })
    .filter(item => item.to || (item.children && item.children.length > 0))
}

export function resolveActiveNavKey(path: string): string {
  // 旧书签 /teams → 仍点亮「智能体」
  if (path === '/teams' || path.startsWith('/teams/')) return 'agents'
  // 旧书签 /mcp → 工具页（跳转前也能点亮配置）
  if (path === '/mcp' || path.startsWith('/mcp/')) return 'tools'
  const all = [...flattenNav(APP_PRIMARY_NAV), ...flattenNav(APP_ACCOUNT_NAV)]
  const match = all.find(item =>
    item.to === '/' ? path === '/' : !!item.to && (path === item.to || path.startsWith(`${item.to}/`)),
  )
  return match?.key ?? ''
}

export function isNavGroupActive(item: AppNavItem, activeKey: string): boolean {
  if (item.key === activeKey) return true
  return !!item.children?.some(child => isNavGroupActive(child, activeKey))
}
