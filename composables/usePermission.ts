/** 权限码与后端目录一致。角色页勾选仍从 /permissions 拉清单，这里只给按钮和菜单做检查。 */
export const PERM = {
  settingsView: 'settings:view',
  monitorView: 'monitor:view',
  knowledgeCreate: 'knowledge:create',
  knowledgeEdit: 'knowledge:edit',
  knowledgeDelete: 'knowledge:delete',
  documentUpload: 'document:upload',
  workflowCreate: 'workflow:create',
  workflowEdit: 'workflow:edit',
  workflowExecute: 'workflow:execute',
  agentCreate: 'agent:create',
  agentEdit: 'agent:edit',
  agentDelete: 'agent:delete',
  multiagentCreate: 'multiagent:create',
  multiagentEdit: 'multiagent:edit',
  multiagentDelete: 'multiagent:delete',
  multiagentExecute: 'multiagent:execute',
  providerView: 'provider:view',
  providerEdit: 'provider:edit',
  toolView: 'tool:view',
  toolEdit: 'tool:edit',
  datasourceView: 'datasource:view',
  datasourceEdit: 'datasource:edit',
  nl2sqlQuery: 'nl2sql:query',
} as const

export type PermissionCode = typeof PERM[keyof typeof PERM]

export function usePermission() {
  const { user } = useAuth()

  const hasPermission = (code: PermissionCode | string) => {
    const current = user.value
    if (!current) return false
    if (current.role === 'admin') return true
    // 旧登录态还没有权限列表时，先保持原来的普通用户能力，等 /auth/me 刷新。
    if (!Array.isArray(current.permissions)) return current.role !== 'admin'
    return current.permissions.includes(code)
  }

  return { hasPermission, PERM }
}
