import { describe, it, expect } from 'vitest'
import { muskingumRoute, checkVolumeConservation, routeRiverReach } from '@/core/muskingum'
import type { RiverReach } from '@/core/types'

describe('马斯京根河道演算', () => {
  it('出流非负', () => {
    const inflow = [0, 10, 50, 100, 150, 100, 50, 20, 10, 0]
    const result = muskingumRoute(inflow, { k: 2, x: 0.25, timestep: 1 })
    expect(result.outflow.every(v => v >= 0)).toBe(true)
  })

  it('水量平衡校验', () => {
    const inflow = [0, 10, 50, 100, 150, 100, 50, 20, 10, 0]
    const result = muskingumRoute(inflow, { k: 2, x: 0.25, timestep: 1 })
    const balance = checkVolumeConservation(inflow, result.outflow, result.storage, 1)
    const relativeError = Math.abs(balance.error) / Math.max(balance.totalInflow, 1)
    expect(relativeError).toBeLessThan(0.05)
  })

  it('洪峰衰减', () => {
    const inflow = [0, 10, 50, 100, 150, 100, 50, 20, 10, 0]
    const result = muskingumRoute(inflow, { k: 3, x: 0.25, timestep: 1 })
    const peakIn = Math.max(...inflow)
    const peakOut = Math.max(...result.outflow)
    expect(peakOut).toBeLessThanOrEqual(peakIn * 1.01)
  })

  it('峰现滞后', () => {
    const inflow = [0, 10, 50, 100, 150, 100, 50, 20, 10, 0]
    const result = muskingumRoute(inflow, { k: 3, x: 0.25, timestep: 1 })
    let peakInIdx = 0
    let peakOutIdx = 0
    for (let i = 0; i < inflow.length; i++) {
      if (inflow[i] > inflow[peakInIdx]) peakInIdx = i
    }
    for (let i = 0; i < result.outflow.length; i++) {
      if (result.outflow[i] > result.outflow[peakOutIdx]) peakOutIdx = i
    }
    expect(peakOutIdx).toBeGreaterThanOrEqual(peakInIdx)
  })

  it('零入流出流为零', () => {
    const inflow = [0, 0, 0, 0, 0]
    const result = muskingumRoute(inflow, { k: 2, x: 0.25, timestep: 1 })
    expect(result.outflow.every(v => Math.abs(v) < 0.001)).toBe(true)
  })

  it('恒定入流渐趋稳定', () => {
    const inflow = new Array(30).fill(100)
    const result = muskingumRoute(inflow, { k: 2, x: 0.25, timestep: 1 })
    const lastOutflow = result.outflow[result.outflow.length - 1]
    expect(Math.abs(lastOutflow - 100) / 100).toBeLessThan(0.05)
  })

  it('routeRiverReach 接口正常', () => {
    const inflow = [0, 10, 50, 100, 150, 100, 50, 20, 10, 0]
    const reach: RiverReach = {
      id: 'R1',
      name: '测试河道',
      fromNode: 'N1',
      toNode: 'N2',
      length: 10,
      k: 2,
      x: 0.25,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
    }
    const result = routeRiverReach(reach, inflow, 1)
    expect(result.outflow.every(v => v >= 0)).toBe(true)
    expect(result.outflow.some(v => v > 0)).toBe(true)
  })
})
