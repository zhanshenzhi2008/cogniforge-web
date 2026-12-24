export type RoleFormState = {
  name: string
  code: string
  description: string
  max_security_level: string
  permission_ids: string[]
}

export function useRoleForm(editing: boolean) {
  const toast = useToast()
  const { t } = useLocale()
  const { get, post, put } = useApi()
  const router = useRouter()

  const loading = ref(false)
  const submitting = ref(false)
  const systemRole = ref(false)
  const permissions = ref<Array<{ id: string; name: string; code: string; group?: string }>>([])
  const form = reactive<RoleFormState>({
    name: '',
    code: '',
    description: '',
    max_security_level: '',
    permission_ids: [],
  })
  const errors = reactive({ name: '', code: '' })
  const roleId = ref('')

  const fetchPermissions = async () => {
    const res = await get<any[]>('/api/v1/permissions')
    if (res.error) {
      toast.add({ title: t('roles.permFail'), color: 'error' })
      permissions.value = []
      return
    }
    permissions.value = res.data || []
  }

  const loadRole = async (id: string) => {
    loading.value = true
    try {
      await fetchPermissions()
      const res = await get<any>(`/api/v1/roles/${id}`)
      if (res.error || !res.data) {
        toast.add({ title: res.error || t('roles.loadFail'), color: 'error' })
        await router.push('/admin/roles')
        return
      }
      const row = res.data
      roleId.value = row.id
      form.name = row.name || ''
      form.code = row.code || ''
      form.description = row.description || ''
      form.max_security_level = row.max_security_level || ''
      form.permission_ids = row.permissions?.map((p: any) => p.id) || []
      systemRole.value = !!row.is_system
    } catch {
      toast.add({ title: t('roles.loadFail'), color: 'error' })
      await router.push('/admin/roles')
    } finally {
      loading.value = false
    }
  }

  const loadCreate = async () => {
    loading.value = true
    try {
      await fetchPermissions()
    } finally {
      loading.value = false
    }
  }

  function validate() {
    errors.name = ''
    errors.code = ''
    if (!systemRole.value) {
      if (!form.name.trim()) {
        errors.name = t('roles.needName')
      } else if (form.name.trim().length < 2 || form.name.trim().length > 100) {
        errors.name = t('roles.nameLen')
      }
    }
    if (!editing) {
      if (!form.code.trim()) {
        errors.code = t('roles.needCode')
      } else if (!/^[a-z][a-z0-9_]*$/.test(form.code.trim())) {
        errors.code = t('roles.badCode')
      }
    }
    return !errors.name && !errors.code
  }

  const submit = async () => {
    if (!validate()) return
    submitting.value = true
    try {
      let payload: Record<string, unknown>
      if (systemRole.value) {
        payload = { max_security_level: form.max_security_level || '' }
      } else {
        payload = {
          name: form.name,
          description: form.description,
          max_security_level: form.max_security_level || '',
          permission_ids: form.permission_ids,
        }
        if (!editing) payload.code = form.code
      }
      const res = editing
        ? await put(`/api/v1/roles/${roleId.value}`, payload)
        : await post('/api/v1/roles', payload)
      if (res.error) {
        toast.add({ title: res.error, color: 'error' })
        return
      }
      toast.add({ title: editing ? t('roles.updated') : t('roles.created'), color: 'success' })
      await router.push('/admin/roles')
    } catch (error: any) {
      if (error?.data?.message) {
        toast.add({ title: error.data.message, color: 'error' })
      }
    } finally {
      submitting.value = false
    }
  }

  const cancel = () => router.push('/admin/roles')

  return {
    loading,
    submitting,
    systemRole,
    permissions,
    form,
    errors,
    loadCreate,
    loadRole,
    submit,
    cancel,
  }
}
