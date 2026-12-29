/**
 * Agent types and API composable
 */

import { useApi } from './useApi'
import { downloadAuthedFile } from '../utils/downloadFile'

export interface Agent {
  id: string
  user_id: string
  name: string
  description: string
  model: string
  system_prompt: string
  prompt_id?: string // 绑定提示词资产（优先于内联 system_prompt）
  opening_message?: string
  suggested_prompts?: string[]
  rag_kb_ids?: string[]
  allow_attachments?: boolean
  tools: string[] // MCP Server ID 列表
  skill_id?: string // 阶段十五：从 SKILL 创建
  memory_type: string
  memory_turns: number
  input_filter: boolean
  output_filter: boolean
  status: 'active' | 'disabled'
  version?: number
  metadata: Record<string, any>
  created_at: string
  updated_at: string
}

export interface AgentVersionSnap {
  id: string
  agent_id: string
  version: number
  config: string
  note?: string
  created_at: string
}

export interface CreateAgentInput {
  name: string
  description?: string
  model: string
  system_prompt?: string
  prompt_id?: string
  opening_message?: string
  suggested_prompts?: string[]
  rag_kb_ids?: string[]
  allow_attachments?: boolean
  tools?: string[]
  skill_id?: string
  mcp_servers?: string[]
  /** classic | agentic */
  rag_mode?: string
  enable_code_sandbox?: boolean
}

export interface AgentImportResult {
  agent: Agent
  warnings?: string[]
}

export interface UpdateAgentInput {
  name?: string
  description?: string
  model?: string
  system_prompt?: string
  prompt_id?: string | null
  opening_message?: string
  suggested_prompts?: string[]
  rag_kb_ids?: string[]
  allow_attachments?: boolean
  tools?: string[]
  skill_id?: string
  mcp_servers?: string[]
  status?: string
  /** classic | agentic */
  rag_mode?: string
  enable_code_sandbox?: boolean
}

export const useAgents = () => {
  const api = useApi()

  const list = async (): Promise<{ data?: Agent[]; error?: string }> => {
    try {
      const res = await api.get<Agent[]>('/api/v1/agents')
      if (res.error) return { error: res.error }
      return { data: res.data || [] }
    } catch (err: any) {
      return { error: err.message || '获取 Agent 列表失败' }
    }
  }

  const get = async (id: string): Promise<{ data?: Agent; error?: string }> => {
    try {
      const res = await api.get<Agent>(`/api/v1/agents/${id}`)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '获取 Agent 详情失败' }
    }
  }

  const create = async (input: CreateAgentInput): Promise<{ data?: Agent; error?: string }> => {
    try {
      const res = await api.post<Agent>('/api/v1/agents', input)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '创建 Agent 失败' }
    }
  }

  const update = async (id: string, input: UpdateAgentInput): Promise<{ data?: Agent; error?: string }> => {
    try {
      const res = await api.put<Agent>(`/api/v1/agents/${id}`, input)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '更新 Agent 失败' }
    }
  }

  const remove = async (id: string): Promise<{ error?: string }> => {
    try {
      const res = await api.del(`/api/v1/agents/${id}`)
      if (res.error) return { error: res.error }
      return {}
    } catch (err: any) {
      return { error: err.message || '删除 Agent 失败' }
    }
  }

  const listVersions = async (id: string): Promise<{ data?: AgentVersionSnap[]; error?: string }> => {
    try {
      const res = await api.get<AgentVersionSnap[]>(`/api/v1/agents/${id}/versions`)
      if (res.error) return { error: res.error }
      return { data: res.data || [] }
    } catch (err: any) {
      return { error: err.message || '获取版本失败' }
    }
  }

  const rollbackVersion = async (id: string, version: number): Promise<{ data?: Agent; error?: string }> => {
    try {
      const res = await api.post<Agent>(`/api/v1/agents/${id}/versions/${version}/rollback`, {})
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '回滚失败' }
    }
  }

  const duplicate = async (id: string): Promise<{ data?: Agent; error?: string }> => {
    try {
      const res = await api.post<Agent>(`/api/v1/agents/${encodeURIComponent(id)}/duplicate`, {})
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '复制智能体失败' }
    }
  }

  const download = async (agent: Agent): Promise<{ error?: string }> => {
    const name = `${agent.name || agent.id}.cfagent.zip`
    return downloadAuthedFile(`/api/v1/agents/${encodeURIComponent(agent.id)}/download`, name)
  }

  const importFile = async (file: File): Promise<{ data?: AgentImportResult; error?: string }> => {
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await api.upload<AgentImportResult>('/api/v1/agents/import', formData)
      if (res.error) return { error: res.error }
      return { data: res.data }
    } catch (err: any) {
      return { error: err.message || '导入智能体失败' }
    }
  }

  return {
    list,
    get,
    create,
    update,
    remove,
    listVersions,
    rollbackVersion,
    download,
    importFile,
    duplicate,
  }
}
