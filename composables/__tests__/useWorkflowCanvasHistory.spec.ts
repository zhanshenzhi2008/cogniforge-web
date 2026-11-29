import { describe, expect, it } from 'vitest'
import { useWorkflowCanvasHistory } from '../useWorkflowCanvasHistory'

describe('useWorkflowCanvasHistory', () => {
  it('undo / redo restores nodes and edges', () => {
    let nodes: unknown[] = [{ id: 'a' }]
    let edges: unknown[] = []
    const hist = useWorkflowCanvasHistory({
      getSnapshot: () => ({ nodes, edges }),
      applySnapshot: (snap) => {
        nodes = snap.nodes as unknown[]
        edges = snap.edges as unknown[]
      },
    })

    hist.checkpoint()
    nodes = [{ id: 'a' }, { id: 'b' }]
    edges = [{ id: 'e1', source: 'a', target: 'b' }]

    expect(hist.canUndo.value).toBe(true)
    expect(hist.undo()).toBe(true)
    expect(nodes).toEqual([{ id: 'a' }])
    expect(edges).toEqual([])

    expect(hist.canRedo.value).toBe(true)
    expect(hist.redo()).toBe(true)
    expect(nodes).toEqual([{ id: 'a' }, { id: 'b' }])
    expect(edges).toEqual([{ id: 'e1', source: 'a', target: 'b' }])
  })

  it('drag start checkpoints only once until endDrag', () => {
    let nodes: unknown[] = [{ id: 'a', position: { x: 0, y: 0 } }]
    const edges: unknown[] = []
    const hist = useWorkflowCanvasHistory({
      getSnapshot: () => ({ nodes, edges }),
      applySnapshot: (snap) => {
        nodes = snap.nodes as unknown[]
      },
    })

    hist.checkpointDragStart()
    nodes = [{ id: 'a', position: { x: 10, y: 0 } }]
    hist.checkpointDragStart()
    nodes = [{ id: 'a', position: { x: 20, y: 0 } }]
    hist.endDrag()

    expect(hist.canUndo.value).toBe(true)
    hist.undo()
    expect(nodes).toEqual([{ id: 'a', position: { x: 0, y: 0 } }])
  })
})
