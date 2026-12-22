/**
 * 工作流节点元信息：图标 / 配色 / 连接点形态。
 * 左侧面板与画布共用；域图标统一取自 constants/icons。
 */

import { CF_ICONS } from '~/constants/icons'

export type WorkflowNodeKind =
  | 'start'
  | 'end'
  | 'llm'
  | 'agent'
  | 'multiagent'
  | 'condition'
  | 'loop'
  | 'http'
  | 'code'
  | 'delay'
  | 'wait'
  | 'search'
  | 'subflow'
  | 'input'
  | 'output'

/** 连接点：配合左→右排版。条件节点上下分叉。 */
export type HandleLayout = 'start' | 'end' | 'io' | 'branch'

export interface WorkflowNodeMeta {
  icon: string
  /** CSS 修饰 class 后缀，如 flow-node-llm */
  tone: string
  handles: HandleLayout
}

export const WORKFLOW_NODE_META: Record<WorkflowNodeKind, WorkflowNodeMeta> = {
  start: { icon: 'i-lucide-play', tone: 'start', handles: 'start' },
  end: { icon: CF_ICONS.workflowEnd, tone: 'end', handles: 'end' },
  llm: { icon: CF_ICONS.llm, tone: 'llm', handles: 'io' },
  agent: { icon: CF_ICONS.agent, tone: 'agent', handles: 'io' },
  multiagent: { icon: CF_ICONS.team, tone: 'multiagent', handles: 'io' },
  condition: { icon: CF_ICONS.workflow, tone: 'condition', handles: 'branch' },
  loop: { icon: 'i-lucide-repeat', tone: 'loop', handles: 'io' },
  http: { icon: 'i-lucide-globe', tone: 'http', handles: 'io' },
  code: { icon: 'i-lucide-code-2', tone: 'code', handles: 'io' },
  delay: { icon: 'i-lucide-timer', tone: 'delay', handles: 'io' },
  wait: { icon: 'i-lucide-pause-circle', tone: 'wait', handles: 'io' },
  search: { icon: CF_ICONS.knowledge, tone: 'search', handles: 'io' },
  subflow: { icon: 'i-lucide-git-branch-plus', tone: 'subflow', handles: 'io' },
  input: { icon: 'i-lucide-download', tone: 'input', handles: 'start' },
  output: { icon: 'i-lucide-upload', tone: 'output', handles: 'end' },
}

export const WORKFLOW_PALETTE_TYPES: WorkflowNodeKind[] = [
  'start',
  'end',
  'llm',
  'agent',
  'multiagent',
  'search',
  'subflow',
  'condition',
  'loop',
  'http',
  'code',
  'delay',
  'wait',
]

/** 画布多智能体节点；旧图 type=team 仍视为同一类 */
export function isMultiAgentNodeType(type: string): boolean {
  return type === 'multiagent' || type === 'team'
}

export function normalizeWorkflowNodeType(type: string): string {
  return type === 'team' ? 'multiagent' : type
}

export function getWorkflowNodeMeta(type: string): WorkflowNodeMeta {
  if (type === 'human_action') {
    return { icon: 'i-lucide-user-check', tone: 'wait', handles: 'io' }
  }
  const kind = normalizeWorkflowNodeType(type)
  return WORKFLOW_NODE_META[kind as WorkflowNodeKind] || {
    icon: CF_ICONS.fallback,
    tone: 'default',
    handles: 'io',
  }
}
