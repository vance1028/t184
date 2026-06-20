import type { RainfallEvent, Subbasin } from './types'

export interface RunoffParams {
  initialLoss: number
  infiltrationRate: number
}

export function computeNetRainfall(
  rainfall: RainfallEvent,
  params: RunoffParams
): number[] {
  const { hyetograph, timestep } = rainfall
  const { initialLoss, infiltrationRate } = params

  const netRain: number[] = []
  let remainingInitialLoss = initialLoss
  let _cumulativeInfiltration = 0

  for (let i = 0; i < hyetograph.length; i++) {
    const rainIntensity = hyetograph[i]
    const rainDepth = rainIntensity * timestep

    let net = 0

    if (remainingInitialLoss > 0) {
      if (rainDepth <= remainingInitialLoss) {
        remainingInitialLoss -= rainDepth
        net = 0
      } else {
        const excessAfterInitial = rainDepth - remainingInitialLoss
        remainingInitialLoss = 0
        const infiltration = Math.min(infiltrationRate * timestep, excessAfterInitial)
        net = excessAfterInitial - infiltration
        _cumulativeInfiltration += infiltration
      }
    } else {
      const infiltration = Math.min(infiltrationRate * timestep, rainDepth)
      net = rainDepth - infiltration
      _cumulativeInfiltration += infiltration
    }

    netRain.push(Math.max(0, net))
  }

  return netRain
}

export function netRainToRunoff(
  netRain: number[],
  area: number,
  timestep: number
): number[] {
  const conversion = area * 1000 / (timestep * 3600)
  return netRain.map((r) => r * conversion)
}

export function computeSubbasinRunoff(
  subbasin: Subbasin,
  rainfall: RainfallEvent
): { netRain: number[]; outflow: number[] } {
  const params: RunoffParams = {
    initialLoss: subbasin.initialLoss,
    infiltrationRate: subbasin.infiltrationRate,
  }

  const netRain = computeNetRainfall(rainfall, params)
  const directRunoff = netRainToRunoff(netRain, subbasin.area, rainfall.timestep)

  const outflow = applyRecession(directRunoff, subbasin.recessionCoeff, rainfall.timestep)

  return { netRain, outflow }
}

function applyRecession(runoff: number[], recessionCoeff: number, timestep: number): number[] {
  const result: number[] = []
  let base = 0
  const k = Math.exp(-timestep / recessionCoeff)

  for (let i = 0; i < runoff.length; i++) {
    base = base * k + runoff[i]
    result.push(base)
  }

  return result
}
