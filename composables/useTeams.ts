/**
 * 多智能体 API（对齐 Go /api/v1/multi-agents）
 */

import { chatAuthHeaders, readChatApiBase } from '~/utils/chatApi'
import { mapChatHttpError } from '~/utils/chatHttpError'
import {
  fetchSse,
  isAbortError,
  parseOpenAISseData,
  SseStreamError,
} from '~/utils/sseStream'
import { useApi } from './useApi'
import { useAuth } from './useAuth'
import { useLocale } from './useLocale'

export type TeamMode = 'pipeline' | 'supervisor' | 'handoff'

export interface AgentTeam {
  id: string
  user_id: string
  name: string
  description: string
  mode: TeamMode
  supervisor_agent_id: string
  member_agent_ids: string[]
  workflow_id?: string
  config?: Record<string, unknown>
  status: string
  created_at: string
  updated_at: string
}

export interface CreateTeamInput {
  name: string
  description?: string
  mode?: TeamMode
  supervisor_agent_id?: string
  member_agent_ids?: string[]
  workflow_id?: string
  config?: Record<string, unknown>
  status?: string
}

export interface UpdateTeamInput {
  name?: string
  description?: string
  mode?: TeamMode
  supervisor_agent_id?: string
  member_agent_ids?: string[]
  workflow_id?: string
  config?: Record<string, unknown>
  status?: string
}

export interface TeamDelegateRecord {
  worker_agent_id: string
  task?: string
  result_summary?: string
  at?: string
}

export interface TeamRunState {
  team_id: string
  active_agent_id: string
  goal?: string
  step_count?: number
  max_depth?: number
  max_steps?: number
  handoff_history?: unknown[]
  delegate_history?: TeamDelegateRecord[]
  scratchpad?: Record<string, unknown>
}

export interface TeamChatResult {
  response?: {
    id?: string
    model?: string
    choices?: Array<{ message?: { role?: string, content?: unknown } }>
  }
  run_state?: TeamRunState
  conversation_id?: string
}

export const useTeams = () => {
  const api = useApi()

  const list = async (): Promise<{ data?: AgentTeam[], error?: string }> => {
    try {
      const res = await api.get<AgentTeam[]>('/api/v1/multi-agents')
      if (res.error) return { error: res.error }
      return { data: res.data || [] }
    }
    catch (err: any) {
      return { error: err.message || '获取小队列表失败' }
    }
  }

  const get = async (id: string): Promise<{ data?: AgentTeam, error?: string }> => {
    try {
      const res = await api.get<AgentTeam>(`/api/v1/multi-agents/${id}`)
      if (res.error) return { error: res.error }
      return { data: res.data }
    }
    catch (err: any) {
      return { error: err.message || '获取小队失败' }
    }
  }

  const create = async (input: CreateTeamInput): Promise<{ data?: AgentTeam, error?: string }> => {
    try {
      const res = await api.post<AgentTeam>('/api/v1/multi-agents', input)
      if (res.error) return { error: res.error }
      return { data: res.data }
    }
    catch (err: any) {
      return { error: err.message || '创建小队失败' }
    }
  }

  const update = async (id: string, input: UpdateTeamInput): Promise<{ data?: AgentTeam, error?: string }> => {
    try {
      const res = await api.put<AgentTeam>(`/api/v1/multi-agents/${id}`, input)
      if (res.error) return { error: res.error }
      return { data: res.data }
    }
    catch (err: any) {
      return { error: err.message || '更新小队失败' }
    }
  }

  const remove = async (id: string): Promise<{ error?: string }> => {
    try {
      const res = await api.del(`/api/v1/multi-agents/${id}`)
      if (res.error) return { error: res.error }
      return {}
    }
    catch (err: any) {
      return { error: err.message || '删除小队失败' }
    }
  }

  const chat = async (
    id: string,
    body: {
      messages: Array<{ role: string, content: string }>
      stream?: boolean
      goal?: string
      run_state?: TeamRunState | null
      conversation_id?: string
    },
  ): Promise<{ data?: TeamChatResult, error?: string }> => {
    try {
      const res = await api.post<TeamChatResult>(`/api/v1/multi-agents/${id}/chat`, body)
      if (res.error) return { error: res.error }
      return { data: res.data }
    }
    catch (err: any) {
      return { error: err.message || '小队对话失败' }
    }
  }

  /** 预览真·逐字 SSE；onChunk(fullText, done)；可选 onProgress；meta 经回调带回 */
  const streamChat = async (
    id: string,
    body: {
      messages: Array<{ role: string, content: string }>
      goal?: string
      run_state?: TeamRunState | null
      conversation_id?: string
    },
    onChunk: (content: string, done: boolean) => void,
    onProgress?: (message: string) => void,
  ): Promise<{ data?: TeamChatResult, error?: string }> => {
    const { t } = useLocale()
    let fullContent = ''
    const meta: TeamChatResult = {}
    try {
      if (!useAuth().getToken()) {
        return { error: t('play.authExpired') }
      }
      await fetchSse(
        `${readChatApiBase()}/api/v1/multi-agents/${id}/chat`,
        {
          method: 'POST',
          headers: chatAuthHeaders(),
          body: JSON.stringify({ ...body, stream: true }),
          connectRetries: 1,
          retryDelayMs: 400,
        },
        {
          onEvent: (ev) => {
            if (ev.event === 'cogniforge.meta') {
              try {
                const parsed = JSON.parse(ev.data) as TeamChatResult
                if (parsed.conversation_id) meta.conversation_id = parsed.conversation_id
                if (parsed.run_state) meta.run_state = parsed.run_state
              } catch {
                /* ignore bad meta */
              }
              return false
            }
            if (ev.event === 'cogniforge.progress') {
              try {
                const parsed = JSON.parse(ev.data) as { message?: string }
                if (parsed.message && onProgress) onProgress(parsed.message)
              } catch {
                /* ignore bad progress */
              }
              return false
            }
            const parsed = parseOpenAISseData(ev.data)
            if (!parsed) return false
            if (parsed.done) return false
            if (parsed.error) {
              onChunk(fullContent || parsed.error, true)
              return true
            }
            if (parsed.delta) {
              fullContent += parsed.delta
              onChunk(fullContent, false)
            }
            return false
          },
        },
      )
      onChunk(fullContent, true)
      meta.response = {
        choices: [{ message: { role: 'assistant', content: fullContent } }],
      }
      return { data: meta }
    }
    catch (err: any) {
      if (isAbortError(err)) {
        onChunk(fullContent, true)
        return { data: { ...meta, response: { choices: [{ message: { role: 'assistant', content: fullContent } }] } } }
      }
      let msg = err?.message || '小队对话失败'
      if (err instanceof SseStreamError && err.kind === 'http') {
        msg = mapChatHttpError(err.status || 0, err.bodyText || '', t)
      }
      onChunk(fullContent, true)
      return { error: msg, data: fullContent ? meta : undefined }
    }
  }

  const run = async (
    id: string,
    body: {
      task: string
      goal?: string
      run_state?: TeamRunState | null
    },
  ): Promise<{ data?: TeamChatResult, error?: string }> => {
    try {
      const res = await api.post<TeamChatResult>(`/api/v1/multi-agents/${id}/run`, body)
      if (res.error) return { error: res.error }
      return { data: res.data }
    }
    catch (err: any) {
      return { error: err.message || '小队任务执行失败' }
    }
  }

  const expandPipeline = async (
    id: string,
    opts?: { layout?: 'parallel' | 'linear' | 'team' },
  ): Promise<{ data?: { team?: AgentTeam, workflow?: { id: string, name?: string } }, error?: string }> => {
    try {
      const res = await api.post<{ team?: AgentTeam, workflow?: { id: string, name?: string } }>(
        `/api/v1/multi-agents/${id}/expand-pipeline`,
        opts?.layout ? { layout: opts.layout } : {},
      )
      if (res.error) return { error: res.error }
      return { data: res.data }
    }
    catch (err: any) {
      return { error: err.message || '生成流水线失败' }
    }
  }

  return { list, get, create, update, remove, chat, streamChat, run, expandPipeline }
}
