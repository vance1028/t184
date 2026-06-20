import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Watershed, Subbasin, RiverReach, Depression } from '@/core/types'
import { sampleWatershed, createRainfallHyetograph } from '@/data/sampleWatershed'

export const useWatershedStore = defineStore('watershed', () => {
  const watershed = ref<Watershed>(JSON.parse(JSON.stringify(sampleWatershed)))

  const subbasins = computed(() => watershed.value.subbasins)
  const riverReaches = computed(() => watershed.value.riverReaches)
  const depressions = computed(() => watershed.value.depressions)
  const rainfall = computed(() => watershed.value.rainfall)
  const outletRiverId = computed(() => watershed.value.outletRiverId)

  const peakRainIntensity = ref(25)
  const rainfallDuration = ref(24)
  const rainfallTimestep = ref(0.5)
  const peakRainPosition = ref(0.4)

  function updateRainfall() {
    watershed.value.rainfall = {
      duration: rainfallDuration.value,
      timestep: rainfallTimestep.value,
      hyetograph: createRainfallHyetograph(
        rainfallDuration.value,
        rainfallTimestep.value,
        peakRainIntensity.value,
        peakRainPosition.value
      ),
    }
  }

  function updateSubbasin(id: string, updates: Partial<Subbasin>) {
    const sub = watershed.value.subbasins.find((s) => s.id === id)
    if (sub) {
      Object.assign(sub, updates)
    }
  }

  function updateRiverReach(id: string, updates: Partial<RiverReach>) {
    const reach = watershed.value.riverReaches.find((r) => r.id === id)
    if (reach) {
      Object.assign(reach, updates)
    }
  }

  function updateDepression(id: string, updates: Partial<Depression>) {
    const dep = watershed.value.depressions.find((d) => d.id === id)
    if (dep) {
      Object.assign(dep, updates)
    }
  }

  function resetToSample() {
    watershed.value = JSON.parse(JSON.stringify(sampleWatershed))
    peakRainIntensity.value = 25
    rainfallDuration.value = 24
    rainfallTimestep.value = 0.5
    peakRainPosition.value = 0.4
  }

  return {
    watershed,
    subbasins,
    riverReaches,
    depressions,
    rainfall,
    outletRiverId,
    peakRainIntensity,
    rainfallDuration,
    rainfallTimestep,
    peakRainPosition,
    updateRainfall,
    updateSubbasin,
    updateRiverReach,
    updateDepression,
    resetToSample,
  }
})
