import { describe, it, expect } from 'vitest'
import { computeNetRainfall, computeSubbasinRunoff } from '@/core/runoff'
import type { RainfallEvent, Subbasin } from '@/core/types'

describe('产流计算', () => {
  it('净雨序列全部非负', () => {
    const rainfall: RainfallEvent = {
      hyetograph: [10, 10, 10, 10, 10],
      timestep: 1,
      duration: 5,
    }
    const params = {
      initialLoss: 15,
      infiltrationRate: 2,
    }

    const netRain = computeNetRainfall(rainfall, params)
    expect(netRain.every(v => v >= 0)).toBe(true)
  })

  it('初损期无产流', () => {
    const rainfall: RainfallEvent = {
      hyetograph: [10, 10, 10, 10, 10],
      timestep: 1,
      duration: 5,
    }
    const params = {
      initialLoss: 25,
      infiltrationRate: 2,
    }

    const netRain = computeNetRainfall(rainfall, params)
    const totalRainFirstTwo = rainfall.hyetograph[0] + rainfall.hyetograph[1]
    expect(totalRainFirstTwo).toBeLessThanOrEqual(params.initialLoss)
    expect(netRain[0]).toBeCloseTo(0)
    expect(netRain[1]).toBeCloseTo(0)
  })

  it('水量平衡', () => {
    const rainfall: RainfallEvent = {
      hyetograph: [10, 10, 10, 10, 10],
      timestep: 1,
      duration: 5,
    }
    const params = {
      initialLoss: 15,
      infiltrationRate: 2,
    }

    const netRain = computeNetRainfall(rainfall, params)
    const totalRain = rainfall.hyetograph.reduce((a, b) => a + b, 0) * rainfall.timestep
    const totalNet = netRain.reduce((a, b) => a + b, 0)
    const maxLoss = params.initialLoss + params.infiltrationRate * rainfall.duration
    expect(totalNet).toBeGreaterThanOrEqual(0)
    expect(totalNet).toBeLessThanOrEqual(totalRain)
    expect(totalNet + maxLoss).toBeGreaterThanOrEqual(totalRain)
  })

  it('无降雨时净雨为零', () => {
    const rainfall: RainfallEvent = {
      hyetograph: [0, 0, 0, 0],
      timestep: 1,
      duration: 4,
    }
    const params = {
      initialLoss: 10,
      infiltrationRate: 5,
    }

    const netRain = computeNetRainfall(rainfall, params)
    expect(netRain.every(v => v === 0)).toBe(true)
  })

  it('子流域产流出流非负', () => {
    const subbasin: Subbasin = {
      id: 'S1',
      name: '测试子流域',
      area: 10,
      initialLoss: 15,
      infiltrationRate: 2,
      recessionCoeff: 3,
      nashN: 2,
      nashK: 1.5,
      x: 100,
      y: 100,
      radius: 30,
    }
    const rainfall: RainfallEvent = {
      hyetograph: [10, 15, 20, 15, 10, 5, 0, 0],
      timestep: 1,
      duration: 8,
    }

    const result = computeSubbasinRunoff(subbasin, rainfall)
    expect(result.outflow.every(v => v >= 0)).toBe(true)
    expect(result.outflow.some(v => v > 0)).toBe(true)
  })
})
