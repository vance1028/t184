import { describe, it, expect } from 'vitest'
import { buildTopology } from '@/core/topology'
import type { RiverReach, Subbasin } from '@/core/types'

describe('河网拓扑排序', () => {
  it('拓扑排序包含所有河道', () => {
    const riverReaches: RiverReach[] = [
      {
        id: 'R1', name: '河道1', fromNode: 'N1', toNode: 'N3',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R2', name: '河道2', fromNode: 'N2', toNode: 'N3',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R3', name: '河道3', fromNode: 'N3', toNode: 'N4',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R4', name: '河道4', fromNode: 'N4', toNode: 'OUTLET',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
    ]
    const subbasins: Subbasin[] = [
      {
        id: 'S1', name: '子流域1', area: 10, outflowNodeId: 'N1',
        initialLoss: 10, infiltrationRate: 2, recessionCoeff: 3,
        nashN: 2, nashK: 1.5, x: 0, y: 0, radius: 20
      },
    ]
    const { sortedRiverIds } = buildTopology(riverReaches, subbasins)
    expect(sortedRiverIds.length).toBe(riverReaches.length)
    for (const reach of riverReaches) {
      expect(sortedRiverIds.includes(reach.id)).toBe(true)
    }
  })

  it('上下游顺序正确', () => {
    const riverReaches: RiverReach[] = [
      {
        id: 'R1', name: '河道1', fromNode: 'N1', toNode: 'N3',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R2', name: '河道2', fromNode: 'N2', toNode: 'N3',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R3', name: '河道3', fromNode: 'N3', toNode: 'N4',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R4', name: '河道4', fromNode: 'N4', toNode: 'OUTLET',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
    ]
    const subbasins: Subbasin[] = []
    const { sortedRiverIds } = buildTopology(riverReaches, subbasins)
    const idxR1 = sortedRiverIds.indexOf('R1')
    const idxR2 = sortedRiverIds.indexOf('R2')
    const idxR3 = sortedRiverIds.indexOf('R3')
    const idxR4 = sortedRiverIds.indexOf('R4')
    expect(idxR1).toBeLessThan(idxR3)
    expect(idxR2).toBeLessThan(idxR3)
    expect(idxR3).toBeLessThan(idxR4)
  })

  it('存在出口节点', () => {
    const riverReaches: RiverReach[] = [
      {
        id: 'R1', name: '河道1', fromNode: 'N1', toNode: 'OUTLET',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
    ]
    const subbasins: Subbasin[] = []
    const { outletNodeId } = buildTopology(riverReaches, subbasins)
    expect(outletNodeId).toBeTruthy()
  })

  it('节点入流正确', () => {
    const riverReaches: RiverReach[] = [
      {
        id: 'R1', name: '河道1', fromNode: 'N1', toNode: 'N3',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R2', name: '河道2', fromNode: 'N2', toNode: 'N3',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
    ]
    const subbasins: Subbasin[] = [
      {
        id: 'S1', name: '子流域1', area: 10, downstreamRiverId: 'R1',
        initialLoss: 10, infiltrationRate: 2, recessionCoeff: 3,
        nashN: 2, nashK: 1.5, x: 0, y: 0, radius: 20
      },
    ]
    const { nodes } = buildTopology(riverReaches, subbasins)
    const n1 = nodes.get('N1')
    const n3 = nodes.get('N3')
    expect(n1?.inflowingSubbasins).toContain('S1')
    expect(n3?.inflowingRivers).toContain('R1')
    expect(n3?.inflowingRivers).toContain('R2')
    expect(n3?.inflowingRivers.length).toBe(2)
  })

  it('单河链顺序正确', () => {
    const riverReaches: RiverReach[] = [
      {
        id: 'R1', name: '河道1', fromNode: 'N1', toNode: 'N2',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R2', name: '河道2', fromNode: 'N2', toNode: 'N3',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
      {
        id: 'R3', name: '河道3', fromNode: 'N3', toNode: 'OUTLET',
        length: 5, k: 2, x: 0.25, x1: 0, y1: 0, x2: 0, y2: 0
      },
    ]
    const subbasins: Subbasin[] = []
    const { sortedRiverIds } = buildTopology(riverReaches, subbasins)
    expect(sortedRiverIds).toEqual(['R1', 'R2', 'R3'])
  })
})
