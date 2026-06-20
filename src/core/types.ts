export interface Subbasin {
  id: string
  name: string
  area: number
  initialLoss: number
  infiltrationRate: number
  recessionCoeff: number
  x: number
  y: number
  radius: number
  downstreamRiverId: string
}

export interface RiverReach {
  id: string
  name: string
  length: number
  k: number
  x: number
  fromX: number
  fromY: number
  toX: number
  toY: number
  fromNode: string
  toNode: string
}

export interface Depression {
  id: string
  name: string
  elevationStorage: Array<{ elev: number; storage: number }>
  dischargeCoeff: number
  riverReachId: string
  positionOnReach: number
  x: number
  y: number
  radius: number
}

export interface RainfallEvent {
  duration: number
  timestep: number
  hyetograph: number[]
}

export interface SubbasinResult {
  netRain: number[]
  outflow: number[]
}

export interface RiverResult {
  inflow: number[]
  outflow: number[]
  storage: number[]
}

export interface DepressionResult {
  inflow: number[]
  outflow: number[]
  waterLevel: number[]
  storage: number[]
}

export interface SimulationResult {
  totalTimesteps: number
  timestep: number
  subbasinResults: Record<string, SubbasinResult>
  riverResults: Record<string, RiverResult>
  depressionResults: Record<string, DepressionResult>
  outletHydrograph: number[]
  peakFlow: number
  peakTime: number
  totalVolume: number
}

export interface Watershed {
  subbasins: Subbasin[]
  riverReaches: RiverReach[]
  depressions: Depression[]
  outletRiverId: string
  rainfall: RainfallEvent
}
