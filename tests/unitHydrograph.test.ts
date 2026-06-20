import { describe, it, expect } from 'vitest'
import { generateNashUnitHydrograph, convolve } from '@/core/unitHydrograph'

describe('单位线汇流', () => {
  it('纳希单位线总量接近1', () => {
    const uh = generateNashUnitHydrograph(2, 1.5, 1, 20)
    const sum = uh.reduce((a, b) => a + b, 0) * 1
    expect(Math.abs(sum - 1)).toBeLessThan(0.05)
  })

  it('单位线全部非负', () => {
    const uh = generateNashUnitHydrograph(2, 1.5, 1, 20)
    expect(uh.every(v => v >= 0)).toBe(true)
  })

  it('单位线单峰分布', () => {
    const uh = generateNashUnitHydrograph(2, 1.5, 1, 20)
    let peakIdx = 0
    for (let i = 1; i < uh.length; i++) {
      if (uh[i] > uh[peakIdx]) peakIdx = i
    }
    for (let i = 0; i < peakIdx; i++) {
      expect(uh[i + 1]).toBeGreaterThanOrEqual(uh[i] - 0.001)
    }
    for (let i = peakIdx; i < uh.length - 1; i++) {
      expect(uh[i + 1]).toBeLessThanOrEqual(uh[i] + 0.001)
    }
  })

  it('卷积水量守恒', () => {
    const netRain = [0, 5, 10, 5, 0]
    const uh = generateNashUnitHydrograph(2, 1, 1, 10)
    const outflow = convolve(netRain, uh)
    const totalRain = netRain.reduce((a, b) => a + b, 0)
    const totalOut = outflow.reduce((a, b) => a + b, 0) * 1
    expect(Math.abs(totalRain - totalOut) / totalRain).toBeLessThan(0.05)
  })

  it('卷积出流非负', () => {
    const netRain = [0, 5, 10, 5, 0]
    const uh = generateNashUnitHydrograph(2, 1, 1, 10)
    const outflow = convolve(netRain, uh)
    expect(outflow.every(v => v >= 0)).toBe(true)
  })

  it('洪峰滞后于净雨峰值', () => {
    const netRain = [0, 5, 10, 5, 0, 0, 0, 0]
    const uh = generateNashUnitHydrograph(3, 1.5, 1, 15)
    const outflow = convolve(netRain, uh)
    let rainPeakIdx = 0
    let flowPeakIdx = 0
    for (let i = 0; i < netRain.length; i++) {
      if (netRain[i] > netRain[rainPeakIdx]) rainPeakIdx = i
    }
    for (let i = 0; i < outflow.length; i++) {
      if (outflow[i] > outflow[flowPeakIdx]) flowPeakIdx = i
    }
    expect(flowPeakIdx).toBeGreaterThanOrEqual(rainPeakIdx)
  })

  it('零净雨出流为零', () => {
    const netRain = [0, 0, 0, 0]
    const uh = generateNashUnitHydrograph(2, 1, 1, 10)
    const outflow = convolve(netRain, uh)
    expect(outflow.every(v => v === 0)).toBe(true)
  })
})
