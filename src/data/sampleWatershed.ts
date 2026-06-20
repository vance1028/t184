import type { Watershed } from '../core/types'

function generateRainfall(duration: number, timestep: number, peakIntensity: number, peakPosition: number = 0.4): number[] {
  const n = Math.ceil(duration / timestep)
  const hyetograph: number[] = []
  const peakTime = duration * peakPosition
  const sigma = duration * 0.15

  for (let i = 0; i < n; i++) {
    const t = i * timestep
    const value = peakIntensity * Math.exp(-Math.pow(t - peakTime, 2) / (2 * sigma * sigma))
    hyetograph.push(Math.max(0, value))
  }

  return hyetograph
}

export const sampleWatershed: Watershed = {
  subbasins: [
    {
      id: 'S1',
      name: '子流域 1',
      area: 12.5,
      initialLoss: 15,
      infiltrationRate: 3.5,
      recessionCoeff: 3,
      x: 120,
      y: 150,
      radius: 55,
      downstreamRiverId: 'R1',
    },
    {
      id: 'S2',
      name: '子流域 2',
      area: 18.2,
      initialLoss: 12,
      infiltrationRate: 4.0,
      recessionCoeff: 3.5,
      x: 120,
      y: 380,
      radius: 62,
      downstreamRiverId: 'R2',
    },
    {
      id: 'S3',
      name: '子流域 3',
      area: 8.7,
      initialLoss: 18,
      infiltrationRate: 3.0,
      recessionCoeff: 2.5,
      x: 280,
      y: 90,
      radius: 48,
      downstreamRiverId: 'R2',
    },
    {
      id: 'S4',
      name: '子流域 4',
      area: 15.3,
      initialLoss: 14,
      infiltrationRate: 3.8,
      recessionCoeff: 3.2,
      x: 450,
      y: 400,
      radius: 58,
      downstreamRiverId: 'R3',
    },
    {
      id: 'S5',
      name: '子流域 5',
      area: 22.1,
      initialLoss: 10,
      infiltrationRate: 4.5,
      recessionCoeff: 4.0,
      x: 550,
      y: 150,
      radius: 68,
      downstreamRiverId: 'R4',
    },
  ],

  riverReaches: [
    {
      id: 'R1',
      name: '河道 1',
      length: 5.2,
      k: 1.5,
      x: 0.25,
      fromX: 180,
      fromY: 180,
      toX: 350,
      toY: 260,
      fromNode: 'N1',
      toNode: 'N3',
    },
    {
      id: 'R2',
      name: '河道 2',
      length: 6.8,
      k: 2.0,
      x: 0.3,
      fromX: 180,
      fromY: 340,
      toX: 350,
      toY: 260,
      fromNode: 'N2',
      toNode: 'N3',
    },
    {
      id: 'R3',
      name: '河道 3',
      length: 7.5,
      k: 2.2,
      x: 0.28,
      fromX: 350,
      fromY: 260,
      toX: 520,
      toY: 300,
      fromNode: 'N3',
      toNode: 'N4',
    },
    {
      id: 'R4',
      name: '总出口河道',
      length: 8.0,
      k: 2.5,
      x: 0.2,
      fromX: 520,
      fromY: 300,
      toX: 680,
      toY: 260,
      fromNode: 'N4',
      toNode: 'OUTLET',
    },
  ],

  depressions: [
    {
      id: 'D1',
      name: '低洼蓄水区 A',
      elevationStorage: [
        { elev: 50, storage: 0 },
        { elev: 51, storage: 100000 },
        { elev: 52, storage: 300000 },
        { elev: 53, storage: 600000 },
        { elev: 54, storage: 1000000 },
        { elev: 55, storage: 1500000 },
      ],
      dischargeCoeff: 8,
      riverReachId: 'R4',
      positionOnReach: 0.5,
      x: 600,
      y: 280,
      radius: 40,
    },
  ],

  outletRiverId: 'R4',

  rainfall: {
    duration: 24,
    timestep: 0.5,
    hyetograph: generateRainfall(24, 0.5, 25, 0.4),
  },
}

export function createRainfallHyetograph(
  duration: number,
  timestep: number,
  peakIntensity: number,
  peakPosition: number = 0.4
): number[] {
  return generateRainfall(duration, timestep, peakIntensity, peakPosition)
}
