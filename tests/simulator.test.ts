import { describe, it, expect } from 'vitest'
import { routeDepression } from '@/core/storage'
import { runSimulation } from '@/core/simulator'
import { sampleWatershed } from '@/data/sampleWatershed'
import type { Depression } from '@/core/types'

describe('低洼蓄泄演算', () => {
  it('出流非负', () => {
    const dep: Depression = {
      id: 'D1',
      name: '测试低洼',
      elevationStorage: [
        { elev: 50, storage: 0 },
        { elev: 51, storage: 100000 },
        { elev: 52, storage: 300000 },
        { elev: 53, storage: 600000 },
      ],
      dischargeCoeff: 10,
      riverReachId: 'R1',
      positionOnReach: 0.5,
      x: 0,
      y: 0,
      radius: 0,
    }
    const inflow = [0, 10, 50, 100, 150, 100, 50, 20, 10, 0]
    const result = routeDepression(dep, inflow, 1)
    expect(result.outflow.every(v => v >= 0)).toBe(true)
  })

  it('蓄水量非负', () => {
    const dep: Depression = {
      id: 'D1',
      name: '测试低洼',
      elevationStorage: [
        { elev: 50, storage: 0 },
        { elev: 51, storage: 100000 },
        { elev: 52, storage: 300000 },
      ],
      dischargeCoeff: 10,
      riverReachId: 'R1',
      positionOnReach: 0.5,
      x: 0,
      y: 0,
      radius: 0,
    }
    const inflow = [0, 10, 50, 100, 150, 100, 50, 20, 10, 0]
    const result = routeDepression(dep, inflow, 1)
    expect(result.storage.every(v => v >= 0)).toBe(true)
  })

  it('入流为零无蓄滞', () => {
    const dep: Depression = {
      id: 'D1',
      name: '测试低洼',
      elevationStorage: [
        { elev: 50, storage: 0 },
        { elev: 51, storage: 100000 },
      ],
      dischargeCoeff: 100,
      riverReachId: 'R1',
      positionOnReach: 0.5,
      x: 0,
      y: 0,
      radius: 0,
    }
    const inflow = [0, 0, 0, 0]
    const result = routeDepression(dep, inflow, 1)
    expect(result.storage.every(v => v < 0.1)).toBe(true)
  })

  it('超额洪水被蓄滞', () => {
    const dep: Depression = {
      id: 'D1',
      name: '测试低洼',
      elevationStorage: [
        { elev: 50, storage: 0 },
        { elev: 50.5, storage: 50000 },
        { elev: 51, storage: 150000 },
        { elev: 52, storage: 500000 },
      ],
      dischargeCoeff: 2,
      riverReachId: 'R1',
      positionOnReach: 0.5,
      x: 0,
      y: 0,
      radius: 0,
    }
    const inflow = [0, 0, 100, 100, 100, 100, 0, 0, 0, 0]
    const result = routeDepression(dep, inflow, 1)
    let maxStorage = 0
    for (let i = 0; i < result.storage.length; i++) {
      if (result.storage[i] > maxStorage) maxStorage = result.storage[i]
    }
    expect(maxStorage).toBeGreaterThan(0)
  })
})

describe('整体模拟', () => {
  it('计算成功且有出口流量', () => {
    const result = runSimulation(sampleWatershed)
    expect(result).toBeDefined()
    expect(result.outletHydrograph).toBeDefined()
    expect(result.outletHydrograph.some(v => v > 0)).toBe(true)
  })

  it('所有子流域有结果', () => {
    const result = runSimulation(sampleWatershed)
    for (const sub of sampleWatershed.subbasins) {
      expect(result.subbasinResults[sub.id]).toBeDefined()
    }
  })

  it('所有河道有结果', () => {
    const result = runSimulation(sampleWatershed)
    for (const river of sampleWatershed.riverReaches) {
      expect(result.riverResults[river.id]).toBeDefined()
    }
  })

  it('所有低洼区有结果', () => {
    const result = runSimulation(sampleWatershed)
    for (const dep of sampleWatershed.depressions) {
      expect(result.depressionResults[dep.id]).toBeDefined()
    }
  })

  it('结果可重复', () => {
    const result1 = runSimulation(sampleWatershed)
    const result2 = runSimulation(sampleWatershed)
    expect(result1.outletHydrograph.length).toBe(result2.outletHydrograph.length)
    for (let i = 0; i < result1.outletHydrograph.length; i++) {
      expect(Math.abs(result1.outletHydrograph[i] - result2.outletHydrograph[i])).toBeLessThan(0.001)
    }
  })

  it('低洼蓄滞影响出口过程线', () => {
    const watershedWithDep = JSON.parse(JSON.stringify(sampleWatershed))
    const watershedNoDep = JSON.parse(JSON.stringify(sampleWatershed))
    watershedNoDep.depressions = []

    const resultWithDep = runSimulation(watershedWithDep)
    const resultNoDep = runSimulation(watershedNoDep)

    let peakWithDep = 0, peakNoDep = 0
    for (let i = 0; i < resultWithDep.outletHydrograph.length; i++) {
      peakWithDep = Math.max(peakWithDep, resultWithDep.outletHydrograph[i])
      peakNoDep = Math.max(peakNoDep, resultNoDep.outletHydrograph[i])
    }

    expect(peakWithDep).toBeLessThan(peakNoDep)

    let volWithDep = 0, volNoDep = 0
    for (let i = 0; i < resultWithDep.outletHydrograph.length; i++) {
      volWithDep += resultWithDep.outletHydrograph[i] * resultWithDep.timestep * 3600
      volNoDep += resultNoDep.outletHydrograph[i] * resultNoDep.timestep * 3600
    }
    const volDiff = Math.abs(volWithDep - volNoDep) / volNoDep
    expect(volDiff).toBeLessThan(0.05)
  })

  it('低洼蓄滞洪峰滞后', () => {
    const watershedWithDep = JSON.parse(JSON.stringify(sampleWatershed))
    const watershedNoDep = JSON.parse(JSON.stringify(sampleWatershed))
    watershedNoDep.depressions = []

    const resultWithDep = runSimulation(watershedWithDep)
    const resultNoDep = runSimulation(watershedNoDep)

    let peakWithDep = 0, peakTimeWithDep = 0
    let peakNoDep = 0, peakTimeNoDep = 0
    for (let i = 0; i < resultWithDep.outletHydrograph.length; i++) {
      if (resultWithDep.outletHydrograph[i] > peakWithDep) {
        peakWithDep = resultWithDep.outletHydrograph[i]
        peakTimeWithDep = i * resultWithDep.timestep
      }
      if (resultNoDep.outletHydrograph[i] > peakNoDep) {
        peakNoDep = resultNoDep.outletHydrograph[i]
        peakTimeNoDep = i * resultNoDep.timestep
      }
    }

    expect(peakTimeWithDep).toBeGreaterThanOrEqual(peakTimeNoDep)
  })
})
