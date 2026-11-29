/**
 * 工作流画布撤销/重做：按节点+边快照栈。
 * - 结构性改动（增删节点/连线、整理布局、保存节点配置）前 checkpoint
 * - 拖动节点：拖开始时 checkpoint 一次，拖动过程不刷栈
 */

import { computed, ref } from 'vue'

export type WorkflowGraphSnapshot = {
  nodes: unknown[]
  edges: unknown[]
}

const DEFAULT_MAX = 50

export function useWorkflowCanvasHistory(options: {
  getSnapshot: () => WorkflowGraphSnapshot
  applySnapshot: (snap: WorkflowGraphSnapshot) => void
  max?: number
}) {
  const max = options.max ?? DEFAULT_MAX
  const past = ref<string[]>([])
  const future = ref<string[]>([])
  let applying = false
  let dragCheckpointTaken = false

  function serialize(snap: WorkflowGraphSnapshot = options.getSnapshot()) {
    return JSON.stringify(snap)
  }

  function parse(raw: string): WorkflowGraphSnapshot {
    const data = JSON.parse(raw) as WorkflowGraphSnapshot
    return {
      nodes: Array.isArray(data.nodes) ? data.nodes : [],
      edges: Array.isArray(data.edges) ? data.edges : [],
    }
  }

  /** 在改图之前调用：把当前图压入历史 */
  function checkpoint() {
    if (applying) return
    const snap = serialize()
    const last = past.value[past.value.length - 1]
    if (last === snap) return
    past.value.push(snap)
    if (past.value.length > max) {
      past.value.splice(0, past.value.length - max)
    }
    future.value = []
  }

  /** 拖动开始：只记一次 */
  function checkpointDragStart() {
    if (dragCheckpointTaken || applying) return
    checkpoint()
    dragCheckpointTaken = true
  }

  function endDrag() {
    dragCheckpointTaken = false
  }

  function clear() {
    past.value = []
    future.value = []
    dragCheckpointTaken = false
  }

  const canUndo = computed(() => past.value.length > 0)
  const canRedo = computed(() => future.value.length > 0)

  function undo() {
    if (!past.value.length || applying) return false
    const current = serialize()
    const prev = past.value.pop()!
    future.value.push(current)
    applying = true
    try {
      options.applySnapshot(parse(prev))
    } finally {
      applying = false
      dragCheckpointTaken = false
    }
    return true
  }

  function redo() {
    if (!future.value.length || applying) return false
    const current = serialize()
    const next = future.value.pop()!
    past.value.push(current)
    applying = true
    try {
      options.applySnapshot(parse(next))
    } finally {
      applying = false
      dragCheckpointTaken = false
    }
    return true
  }

  return {
    canUndo,
    canRedo,
    checkpoint,
    checkpointDragStart,
    endDrag,
    clear,
    undo,
    redo,
    get isApplying() {
      return applying
    },
  }
}
