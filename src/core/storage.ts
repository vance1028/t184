import type { Depression } from './types'

export interface StorageRoutingParams {
  elevationStorage: Array<{ elev: number; storage: number }>
  dischargeCoeff: number
}

export function interpolateStorage(
  storage: number,
  elevationStorage: Array<{ elev: number; storage: number }>
): number {
  if (elevationStorage.length === 0) return 0

  if (storage <= elevationStorage[0].storage) {
    return elevationStorage[0].elev
  }

  if (storage >= elevationStorage[elevationStorage.length - 1].storage) {
    return elevationStorage[elevationStorage.length - 1].elev
  }

  for (let i = 1; i < elevationStorage.length; i++) {
    const s0 = elevationStorage[i - 1].storage
    const s1 = elevationStorage[i].storage
    const e0 = elevationStorage[i - 1].elev
    const e1 = elevationStorage[i].elev

    if (storage >= s0 && storage <= s1) {
      const ratio = (storage - s0) / (s1 - s0)
      return e0 + ratio * (e1 - e0)
    }
  }

  return elevationStorage[elevationStorage.length - 1].elev
}

export function interpolateStorageFromElev(
  elev: number,
  elevationStorage: Array<{ elev: number; storage: number }>
): number {
  if (elevationStorage.length === 0) return 0

  if (elev <= elevationStorage[0].elev) {
    return elevationStorage[0].storage
  }

  if (elev >= elevationStorage[elevationStorage.length - 1].elev) {
    return elevationStorage[elevationStorage.length - 1].storage
  }

  for (let i = 1; i < elevationStorage.length; i++) {
    const e0 = elevationStorage[i - 1].elev
    const e1 = elevationStorage[i].elev
    const s0 = elevationStorage[i - 1].storage
    const s1 = elevationStorage[i].storage

    if (elev >= e0 && elev <= e1) {
      const ratio = (elev - e0) / (e1 - e0)
      return s0 + ratio * (s1 - s0)
    }
  }

  return elevationStorage[elevationStorage.length - 1].storage
}

export function computeDischarge(
  waterLevel: number,
  crestElevation: number,
  dischargeCoeff: number
): number {
  if (waterLevel <= crestElevation) return 0
  const head = waterLevel - crestElevation
  return dischargeCoeff * Math.pow(head, 1.5)
}

export function storageRoute(
  inflow: number[],
  params: StorageRoutingParams,
  timestep: number,
  crestElevation: number
): {
  outflow: number[]
  waterLevel: number[]
  storage: number[]
} {
  const { elevationStorage, dischargeCoeff } = params
  const n = inflow.length

  const outflow: number[] = new Array(n).fill(0)
  const waterLevel: number[] = new Array(n).fill(0)
  const storage: number[] = new Array(n).fill(0)

  if (n === 0) return { outflow, waterLevel, storage }

  const initialElev = elevationStorage[0].elev
  const initialStorage = elevationStorage[0].storage
  storage[0] = initialStorage
  waterLevel[0] = initialElev
  outflow[0] = 0

  const dt = timestep * 3600
  const elevMin = elevationStorage[0].elev
  const elevMax = elevationStorage[elevationStorage.length - 1].elev

  function storageFromElev(z: number): number {
    return interpolateStorageFromElev(z, elevationStorage)
  }

  function dischargeFromElev(z: number): number {
    return computeDischarge(z, crestElevation, dischargeCoeff)
  }

  function dQdZ(z: number): number {
    if (z <= crestElevation) return 0
    const head = z - crestElevation
    return dischargeCoeff * 1.5 * Math.pow(head, 0.5)
  }

  function dSdZ(z: number): number {
    if (elevationStorage.length < 2) return 0
    if (z <= elevMin) z = elevMin + 0.001
    if (z >= elevMax) z = elevMax - 0.001

    for (let i = 1; i < elevationStorage.length; i++) {
      const e0 = elevationStorage[i - 1].elev
      const e1 = elevationStorage[i].elev
      const s0 = elevationStorage[i - 1].storage
      const s1 = elevationStorage[i].storage
      if (z >= e0 && z <= e1) {
        return (s1 - s0) / (e1 - e0)
      }
    }
    const last = elevationStorage[elevationStorage.length - 1]
    const prev = elevationStorage[elevationStorage.length - 2]
    return (last.storage - prev.storage) / (last.elev - prev.elev)
  }

  for (let i = 1; i < n; i++) {
    const avgInflow = (inflow[i - 1] + inflow[i]) / 2
    const prevStorage = storage[i - 1]
    const prevWaterLevel = waterLevel[i - 1]

    const rhs = prevStorage + avgInflow * dt

    let zGuess = Math.max(prevWaterLevel, elevMin + 0.01)
    let converged = false

    for (let iter = 0; iter < 30; iter++) {
      const s = storageFromElev(zGuess)
      const q = dischargeFromElev(zGuess)
      const f = s + q * dt - rhs

      const dS = dSdZ(zGuess)
      const dQ = dQdZ(zGuess)
      const df = dS + dQ * dt

      if (Math.abs(df) < 1e-10) break

      let zNew = zGuess - f / df

      if (zNew < elevMin) zNew = elevMin
      if (zNew > elevMax * 2) zNew = elevMax * 2

      if (Math.abs(zNew - zGuess) < 1e-6) {
        zGuess = zNew
        converged = true
        break
      }
      zGuess = zNew
    }

    if (!converged) {
      zGuess = Math.max(prevWaterLevel, elevMin + 0.01)
      let lowZ = elevMin
      let highZ = elevMax * 2

      for (let iter = 0; iter < 50; iter++) {
        const midZ = (lowZ + highZ) / 2
        const sMid = storageFromElev(midZ)
        const qMid = dischargeFromElev(midZ)
        const fMid = sMid + qMid * dt - rhs

        if (Math.abs(fMid) < 1e-6) {
          zGuess = midZ
          break
        }

        if (fMid > 0) {
          highZ = midZ
        } else {
          lowZ = midZ
        }
        zGuess = (lowZ + highZ) / 2
      }
    }

    waterLevel[i] = zGuess
    storage[i] = storageFromElev(zGuess)
    outflow[i] = dischargeFromElev(zGuess)
  }

  return { outflow, waterLevel, storage }
}

export function routeDepression(
  depression: Depression,
  inflow: number[],
  timestep: number
): {
  outflow: number[]
  waterLevel: number[]
  storage: number[]
} {
  const params: StorageRoutingParams = {
    elevationStorage: depression.elevationStorage,
    dischargeCoeff: depression.dischargeCoeff,
  }

  const crestElevation = depression.elevationStorage[0].elev

  return storageRoute(inflow, params, timestep, crestElevation)
}

export function computeInundationArea(
  waterLevel: number,
  elevationStorage: Array<{ elev: number; storage: number }>
): number {
  if (elevationStorage.length < 2) return 0

  const maxElev = elevationStorage[elevationStorage.length - 1].elev
  const minElev = elevationStorage[0].elev

  if (waterLevel <= minElev) return 0
  const elev = Math.min(waterLevel, maxElev)

  const ratio = (elev - minElev) / (maxElev - minElev)
  return ratio
}
