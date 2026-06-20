import type { RiverReach, Subbasin } from './types'

export interface TopologyNode {
  id: string
  type: 'river' | 'junction' | 'outlet'
  riverId?: string
  inflowingRivers: string[]
  outflowingRivers: string[]
  inflowingSubbasins: string[]
}

export function buildTopology(
  riverReaches: RiverReach[],
  subbasins: Subbasin[]
): {
  nodes: Map<string, TopologyNode>
  sortedRiverIds: string[]
  outletNodeId: string
} {
  const nodes = new Map<string, TopologyNode>()

  for (const reach of riverReaches) {
    if (!nodes.has(reach.fromNode)) {
      nodes.set(reach.fromNode, {
        id: reach.fromNode,
        type: 'junction',
        inflowingRivers: [],
        outflowingRivers: [],
        inflowingSubbasins: [],
      })
    }
    if (!nodes.has(reach.toNode)) {
      nodes.set(reach.toNode, {
        id: reach.toNode,
        type: 'junction',
        inflowingRivers: [],
        outflowingRivers: [],
        inflowingSubbasins: [],
      })
    }

    const fromNode = nodes.get(reach.fromNode)!
    fromNode.outflowingRivers.push(reach.id)

    const toNode = nodes.get(reach.toNode)!
    toNode.inflowingRivers.push(reach.id)
  }

  for (const sub of subbasins) {
    const reach = riverReaches.find((r) => r.id === sub.downstreamRiverId)
    if (reach) {
      const fromNode = nodes.get(reach.fromNode)
      if (fromNode) {
        fromNode.inflowingSubbasins.push(sub.id)
      }
    }
  }

  let outletNodeId = ''
  for (const [id, node] of nodes) {
    if (node.outflowingRivers.length === 0) {
      node.type = 'outlet'
      outletNodeId = id
    } else if (node.inflowingRivers.length === 0 && node.outflowingRivers.length > 0) {
      node.type = 'junction'
    }
  }

  const sortedRiverIds = topologicalSortRivers(riverReaches, nodes)

  return { nodes, sortedRiverIds, outletNodeId }
}

function topologicalSortRivers(
  riverReaches: RiverReach[],
  nodes: Map<string, TopologyNode>
): string[] {
  const inDegree = new Map<string, number>()
  const adjacency = new Map<string, string[]>()

  for (const reach of riverReaches) {
    inDegree.set(reach.id, 0)
    adjacency.set(reach.id, [])
  }

  for (const reach of riverReaches) {
    const toNode = nodes.get(reach.toNode)
    if (toNode) {
      for (const downstreamRiverId of toNode.outflowingRivers) {
        adjacency.get(reach.id)!.push(downstreamRiverId)
        inDegree.set(downstreamRiverId, (inDegree.get(downstreamRiverId) || 0) + 1)
      }
    }
  }

  const queue: string[] = []
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id)
  }

  const result: string[] = []
  while (queue.length > 0) {
    const current = queue.shift()!
    result.push(current)

    const neighbors = adjacency.get(current) || []
    for (const neighbor of neighbors) {
      const deg = (inDegree.get(neighbor) || 0) - 1
      inDegree.set(neighbor, deg)
      if (deg === 0) queue.push(neighbor)
    }
  }

  return result
}

export function getUpstreamRivers(
  riverId: string,
  riverReaches: RiverReach[],
  nodes: Map<string, TopologyNode>
): string[] {
  const result: string[] = []
  const visited = new Set<string>()

  function dfs(rid: string) {
    if (visited.has(rid)) return
    visited.add(rid)

    const reach = riverReaches.find((r) => r.id === rid)
    if (!reach) return

    const fromNode = nodes.get(reach.fromNode)
    if (!fromNode) return

    for (const upstreamRiverId of fromNode.inflowingRivers) {
      result.push(upstreamRiverId)
      dfs(upstreamRiverId)
    }
  }

  dfs(riverId)
  return result
}
