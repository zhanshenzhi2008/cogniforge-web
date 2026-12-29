import { useApi } from './useApi'

export interface SchemaColumn {
  name: string
  type: string
  nullable: boolean
  comment?: string
  pk?: boolean
}

export interface SchemaFK {
  column: string
  ref_schema: string
  ref_table: string
  ref_column: string
}

export interface SchemaTable {
  schema: string
  name: string
  comment?: string
  columns: SchemaColumn[]
  fks?: SchemaFK[]
}

export interface Datasource {
  id: string
  name: string
  host: string
  port: number
  database: string
  username: string
  password: string
  ssl_mode: string
  schema?: { tables?: SchemaTable[] }
  schema_synced_at?: string
  table_count: number
  created_at: string
  updated_at: string
}

export interface DatasourceInput {
  name: string
  host: string
  port: number
  database: string
  username: string
  password: string
  ssl_mode?: string
}

export interface AskResult {
  sql: string
  explanation: string
  retried: boolean
  result?: {
    columns: string[]
    rows: unknown[][]
    count: number
  }
  model?: string
  error?: string
  checks?: string[]
  masked_columns?: string[]
}

export function useDatasources() {
  const api = useApi()

  const list = async () => {
    const res = await api.get<Datasource[]>('/api/v1/datasources')
    if (res.error) return { error: res.error }
    return { data: res.data || [] }
  }

  const get = async (id: string) => {
    const res = await api.get<Datasource>(`/api/v1/datasources/${id}`)
    if (res.error) return { error: res.error }
    return { data: res.data }
  }

  const create = async (input: DatasourceInput) => {
    const res = await api.post<Datasource>('/api/v1/datasources', input)
    if (res.error) return { error: res.error }
    return { data: res.data }
  }

  const update = async (id: string, input: Partial<DatasourceInput>) => {
    const res = await api.put<Datasource>(`/api/v1/datasources/${id}`, input)
    if (res.error) return { error: res.error }
    return { data: res.data }
  }

  const remove = async (id: string) => {
    const res = await api.del(`/api/v1/datasources/${id}`)
    if (res.error) return { error: res.error }
    return {}
  }

  const testDraft = async (input: Omit<DatasourceInput, 'name'>) => {
    const res = await api.post<{ ok: boolean }>('/api/v1/datasources/test', input)
    if (res.error) return { error: res.error }
    return { data: res.data }
  }

  const testSaved = async (id: string) => {
    const res = await api.post<{ ok: boolean }>(`/api/v1/datasources/${id}/test`)
    if (res.error) return { error: res.error }
    return { data: res.data }
  }

  const sync = async (id: string) => {
    const res = await api.post<Datasource>(`/api/v1/datasources/${id}/sync`)
    if (res.error) return { error: res.error }
    return { data: res.data }
  }

  const ask = async (datasourceId: string, question: string) => {
    const res = await api.post<AskResult>('/api/v1/nl2sql/ask', {
      datasource_id: datasourceId,
      question,
      execute: true,
    })
    if (res.error) return { error: res.error }
    return { data: res.data }
  }

  return { list, get, create, update, remove, testDraft, testSaved, sync, ask }
}
