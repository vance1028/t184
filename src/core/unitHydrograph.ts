export interface UnitHydrographParams {
  peakTime: number
  peakDischarge: number
  baseTime: number
}

export function generateNashUnitHydrograph(
  n: number,
  k: number,
  timestep: number,
  totalTime: number
): number[] {
  const numSteps = Math.ceil(totalTime / timestep)
  const uh: number[] = []

  for (let i = 0; i < numSteps; i++) {
    const t = i * timestep
    if (t <= 0) {
      uh.push(0)
    } else {
      const u = (1 / gamma(n)) * Math.pow(t / k, n - 1) * Math.exp(-t / k) / k
      uh.push(u)
    }
  }

  let sum = 0
  for (let i = 0; i < uh.length; i++) {
    sum += uh[i] * timestep
  }
  for (let i = 0; i < uh.length; i++) {
    uh[i] = uh[i] / sum
  }

  return uh
}

function gamma(n: number): number {
  if (n < 1) return gamma(n + 1) / n
  if (n === 1) return 1
  if (n === 2) return 1
  if (n === 3) return 2
  if (n === 4) return 6
  return (n - 1) * gamma(n - 1)
}

export function generateTriangularUnitHydrograph(
  peakTime: number,
  baseTime: number,
  timestep: number
): number[] {
  const numSteps = Math.ceil(baseTime / timestep)
  const uh: number[] = []
  const peakStep = Math.round(peakTime / timestep)

  for (let i = 0; i < numSteps; i++) {
    if (i <= peakStep) {
      uh.push(i / peakStep)
    } else {
      uh.push(Math.max(0, (numSteps - 1 - i) / (numSteps - 1 - peakStep)))
    }
  }

  let sum = 0
  for (let i = 0; i < uh.length; i++) {
    sum += uh[i] * timestep
  }
  for (let i = 0; i < uh.length; i++) {
    uh[i] = uh[i] / sum
  }

  return uh
}

export function convolve(netRain: number[], unitHydrograph: number[]): number[] {
  const resultLen = netRain.length + unitHydrograph.length - 1
  const result: number[] = new Array(resultLen).fill(0)

  for (let i = 0; i < netRain.length; i++) {
    if (netRain[i] === 0) continue
    for (let j = 0; j < unitHydrograph.length; j++) {
      result[i + j] += netRain[i] * unitHydrograph[j]
    }
  }

  return result
}

export function applyUnitHydrograph(
  netRain: number[],
  params: UnitHydrographParams,
  timestep: number
): number[] {
  const uh = generateTriangularUnitHydrograph(
    params.peakTime,
    params.baseTime,
    timestep
  )
  return convolve(netRain, uh).slice(0, netRain.length)
}
