import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { SimulationResult } from '@/core/types'
import { runSimulation } from '@/core/simulator'
import { useWatershedStore } from './watershed'

export const useSimulationStore = defineStore('simulation', () => {
  const result = ref<SimulationResult | null>(null)
  const isComputing = ref(false)

  const hasResult = computed(() => result.value !== null)
  const totalTimesteps = computed(() => result.value?.totalTimesteps || 0)
  const timestep = computed(() => result.value?.timestep || 1)
  const totalDuration = computed(() => (result.value?.totalTimesteps || 0) * (result.value?.timestep || 1))
  const peakFlow = computed(() => result.value?.peakFlow || 0)
  const peakTime = computed(() => result.value?.peakTime || 0)
  const totalVolume = computed(() => result.value?.totalVolume || 0)
  const outletHydrograph = computed(() => result.value?.outletHydrograph || [])

  function simulate() {
    const watershedStore = useWatershedStore()
    isComputing.value = true
    try {
      result.value = runSimulation(watershedStore.watershed)
    } finally {
      isComputing.value = false
    }
  }

  function getSubbasinResult(id: string) {
    return result.value?.subbasinResults[id] || null
  }

  function getRiverResult(id: string) {
    return result.value?.riverResults[id] || null
  }

  function getDepressionResult(id: string) {
    return result.value?.depressionResults[id] || null
  }

  function getFlowAtTime(hydrograph: number[], timeHours: number): number {
    if (!result.value || hydrograph.length === 0) return 0
    const dt = result.value.timestep
    const idx = Math.floor(timeHours / dt)
    const clampedIdx = Math.max(0, Math.min(hydrograph.length - 1, idx))
    return hydrograph[clampedIdx]
  }

  return {
    result,
    isComputing,
    hasResult,
    totalTimesteps,
    timestep,
    totalDuration,
    peakFlow,
    peakTime,
    totalVolume,
    outletHydrograph,
    simulate,
    getSubbasinResult,
    getRiverResult,
    getDepressionResult,
    getFlowAtTime,
  }
})
