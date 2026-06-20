import type { RiverReach } from './types'

export interface MuskingumParams {
  k: number
  x: number
  timestep: number
}

export function computeMuskingumCoefficients(params: MuskingumParams): {
  c1: number
  c2: number
  c3: number
} {
  const { k, x, timestep } = params
  const denominator = k * (1 - x) + timestep / 2

  const c1 = (timestep / 2 - k * x) / denominator
  const c2 = (timestep / 2 + k * x) / denominator
  const c3 = (k * (1 - x) - timestep / 2) / denominator

  return { c1, c2, c3 }
}

export function muskingumRoute(
  inflow: number[],
  params: MuskingumParams
): { outflow: number[]; storage: number[] } {
  const { k, x, timestep } = params
  const { c1, c2, c3 } = computeMuskingumCoefficients(params)

  const n = inflow.length
  const outflow: number[] = new Array(n).fill(0)
  const storage: number[] = new Array(n).fill(0)

  if (n === 0) return { outflow, storage }

  outflow[0] = inflow[0]
  storage[0] = k * (x * inflow[0] + (1 - x) * outflow[0])

  for (let i = 1; i < n; i++) {
    outflow[i] = c1 * inflow[i] + c2 * inflow[i - 1] + c3 * outflow[i - 1]
    if (outflow[i] < 0) outflow[i] = 0
    storage[i] = k * (x * inflow[i] + (1 - x) * outflow[i])
  }

  return { outflow, storage }
}

export function routeRiverReach(
  reach: RiverReach,
  inflow: number[],
  timestep: number
): { outflow: number[]; storage: number[] } {
  const params: MuskingumParams = {
    k: reach.k,
    x: reach.x,
    timestep,
  }
  return muskingumRoute(inflow, params)
}

export function checkVolumeConservation(
  inflow: number[],
  outflow: number[],
  storage: number[],
  timestep: number
): {
  totalInflow: number
  totalOutflow: number
  storageChange: number
  error: number
} {
  const totalInflow = sum(inflow) * timestep
  const totalOutflow = sum(outflow) * timestep
  const storageChange = storage[storage.length - 1] - storage[0]
  const error = totalInflow - totalOutflow - storageChange

  return { totalInflow, totalOutflow, storageChange, error }
}

function sum(arr: number[]): number {
  let s = 0
  for (let i = 0; i < arr.length; i++) {
    s += arr[i]
  }
  return s
}
