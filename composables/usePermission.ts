export function usePermission() {
  const { user } = useAuth()

  const hasPermission = (code: string) => {
    const current = user.value
    if (!current) return false
    if (current.role === 'admin') return true
    // 旧登录态还没有权限列表时，先保持原来的普通用户能力，等 /auth/me 刷新。
    if (!Array.isArray(current.permissions)) return current.role !== 'admin'
    return current.permissions.includes(code)
  }

  return { hasPermission }
}
