import type {
  Watershed,
  SimulationResult,
  SubbasinResult,
  RiverResult,
  DepressionResult,
} from './types'
import { computeSubbasinRunoff } from './runoff'
import { routeRiverReach } from './muskingum'
import { routeDepression } from './storage'
import { buildTopology } from './topology'

export function runSimulation(watershed: Watershed): SimulationResult {
  const { subbasins, riverReaches, depressions, rainfall } = watershed
  const timestep = rainfall.timestep
  const totalTimesteps = Math.ceil(rainfall.duration / timestep) + 30

  const subbasinResults: Record<string, SubbasinResult> = {}
  for (const sub of subbasins) {
    const result = computeSubbasinRunoff(sub, rainfall)
    subbasinResults[sub.id] = {
      netRain: padArray(result.netRain, totalTimesteps, 0),
      outflow: padArray(result.outflow, totalTimesteps, 0),
    }
  }

  const { nodes, sortedRiverIds } = buildTopology(riverReaches, subbasins)

  const riverResults: Record<string, RiverResult> = {}
  const depressionResults: Record<string, DepressionResult> = {}

  for (const riverId of sortedRiverIds) {
    const reach = riverReaches.find((r) => r.id === riverId)
    if (!reach) continue

    const inflow = new Array(totalTimesteps).fill(0)

    const fromNode = nodes.get(reach.fromNode)
    if (fromNode) {
      for (const subId of fromNode.inflowingSubbasins) {
        const subResult = subbasinResults[subId]
        if (subResult) {
          for (let t = 0; t < totalTimesteps; t++) {
            inflow[t] += subResult.outflow[t]
          }
        }
      }

      for (const upstreamRiverId of fromNode.inflowingRivers) {
        const upstreamResult = riverResults[upstreamRiverId]
        if (upstreamResult) {
          for (let t = 0; t < totalTimesteps; t++) {
            inflow[t] += upstreamResult.outflow[t]
          }
        }
      }
    }

    const routed = routeRiverReach(reach, inflow, timestep)

    const depressionsOnReach = depressions.filter((d) => d.riverReachId === riverId)
    let currentOutflow = routed.outflow
    const currentStorage = routed.storage

    for (const dep of depressionsOnReach) {
      const depResult = routeDepression(dep, currentOutflow, timestep)

      depressionResults[dep.id] = {
        inflow: currentOutflow.slice(),
        outflow: depResult.outflow,
        waterLevel: depResult.waterLevel,
        storage: depResult.storage,
      }

      currentOutflow = depResult.outflow

      for (let t = 0; t < currentStorage.length; t++) {
        currentStorage[t] += depResult.storage[t]
      }
    }

    riverResults[riverId] = {
      inflow,
      outflow: currentOutflow,
      storage: currentStorage,
    }
  }

  for (const dep of depressions) {
    if (!depressionResults[dep.id]) {
      depressionResults[dep.id] = {
        inflow: new Array(totalTimesteps).fill(0),
        outflow: new Array(totalTimesteps).fill(0),
        waterLevel: new Array(totalTimesteps).fill(dep.elevationStorage[0].elev),
        storage: new Array(totalTimesteps).fill(dep.elevationStorage[0].storage),
      }
    }
  }

  const outletRiver = riverReaches.find((r) => r.id === watershed.outletRiverId)
  let outletHydrograph: number[] = []
  if (outletRiver && riverResults[outletRiver.id]) {
    outletHydrograph = riverResults[outletRiver.id].outflow
  } else {
    outletHydrograph = new Array(totalTimesteps).fill(0)
  }

  let peakFlow = 0
  let peakTime = 0
  let totalVolume = 0

  for (let i = 0; i < outletHydrograph.length; i++) {
    if (outletHydrograph[i] > peakFlow) {
      peakFlow = outletHydrograph[i]
      peakTime = i * timestep
    }
    totalVolume += outletHydrograph[i] * timestep * 3600
  }

  return {
    totalTimesteps,
    timestep,
    subbasinResults,
    riverResults,
    depressionResults,
    outletHydrograph,
    peakFlow,
    peakTime,
    totalVolume,
  }
}

function padArray(arr: number[], length: number, fillValue: number): number[] {
  if (arr.length >= length) return arr.slice(0, length)
  const result = [...arr]
  while (result.length < length) {
    result.push(fillValue)
  }
  return result
}
