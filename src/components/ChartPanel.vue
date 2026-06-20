<script setup lang="ts">
import { computed } from 'vue'
import { useSimulationStore } from '@/stores/simulation'
import { usePlayerStore } from '@/stores/player'
import { useWatershedStore } from '@/stores/watershed'
import RainfallChart from './RainfallChart.vue'
import HydrographChart from './HydrographChart.vue'
import FeatureValues from './FeatureValues.vue'

const simulationStore = useSimulationStore()
const playerStore = usePlayerStore()
const watershedStore = useWatershedStore()

const selectedSubbasin = computed(() => {
  if (!playerStore.selectedSubbasinId) return null
  return watershedStore.subbasins.find((s) => s.id === playerStore.selectedSubbasinId) || null
})

const selectedRiver = computed(() => {
  if (!playerStore.selectedRiverId) return null
  return watershedStore.riverReaches.find((r) => r.id === playerStore.selectedRiverId) || null
})

const selectedDepression = computed(() => {
  if (!playerStore.selectedDepressionId) return null
  return watershedStore.depressions.find((d) => d.id === playerStore.selectedDepressionId) || null
})

const subbasinOutflow = computed(() => {
  if (!playerStore.selectedSubbasinId) return []
  const result = simulationStore.getSubbasinResult(playerStore.selectedSubbasinId)
  return result?.outflow || []
})

const subbasinNetRain = computed(() => {
  if (!playerStore.selectedSubbasinId) return []
  const result = simulationStore.getSubbasinResult(playerStore.selectedSubbasinId)
  return result?.netRain || []
})

const riverInflow = computed(() => {
  if (!playerStore.selectedRiverId) return []
  const result = simulationStore.getRiverResult(playerStore.selectedRiverId)
  return result?.inflow || []
})

const riverOutflow = computed(() => {
  if (!playerStore.selectedRiverId) return []
  const result = simulationStore.getRiverResult(playerStore.selectedRiverId)
  return result?.outflow || []
})

const depressionStorage = computed(() => {
  if (!playerStore.selectedDepressionId) return []
  const result = simulationStore.getDepressionResult(playerStore.selectedDepressionId)
  return result?.storage.map((s) => s / 10000) || []
})

const depressionOutflow = computed(() => {
  if (!playerStore.selectedDepressionId) return []
  const result = simulationStore.getDepressionResult(playerStore.selectedDepressionId)
  return result?.outflow || []
})

const _depressionWaterLevel = computed(() => {
  if (!playerStore.selectedDepressionId) return []
  const result = simulationStore.getDepressionResult(playerStore.selectedDepressionId)
  return result?.waterLevel || []
})
</script>

<template>
  <div class="chart-panel">
    <div class="panel-header">
      <span class="panel-title">结果分析</span>
    </div>

    <div class="charts-container">
      <FeatureValues />

      <RainfallChart />

      <HydrographChart
        title="出口洪水过程线"
        :data="simulationStore.outletHydrograph"
        color="#f97316"
      />

      <div
        v-if="selectedSubbasin"
        class="selection-panel"
      >
        <div class="selection-title">
          <span class="dot subbasin" />
          {{ selectedSubbasin.name }}
        </div>
        <HydrographChart
          title="净雨过程 (mm/h)"
          :data="subbasinNetRain"
          color="#06b6d4"
        />
        <HydrographChart
          title="出流过程 (m³/s)"
          :data="subbasinOutflow"
          color="#3b82f6"
        />
      </div>

      <div
        v-if="selectedRiver"
        class="selection-panel"
      >
        <div class="selection-title">
          <span class="dot river" />
          {{ selectedRiver.name }}
        </div>
        <HydrographChart
          title="入流过程 (m³/s)"
          :data="riverInflow"
          color="#8b5cf6"
        />
        <HydrographChart
          title="出流过程 (m³/s)"
          :data="riverOutflow"
          color="#3b82f6"
        />
      </div>

      <div
        v-if="selectedDepression"
        class="selection-panel"
      >
        <div class="selection-title">
          <span class="dot depression" />
          {{ selectedDepression.name }}
        </div>
        <HydrographChart
          title="蓄水量 (万m³)"
          :data="depressionStorage"
          color="#0ea5e9"
        />
        <HydrographChart
          title="下泄流量 (m³/s)"
          :data="depressionOutflow"
          color="#22c55e"
        />
      </div>

      <div
        v-if="!playerStore.hasSelection"
        class="hint"
      >
        <p>💡 点击左侧示意图中的子流域、河道或低洼区，查看详细过程线</p>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chart-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  border-radius: 12px;
  padding: 16px;
  border: 1px solid rgba(59, 130, 246, 0.2);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

.panel-header {
  margin-bottom: 12px;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #e2e8f0;
}

.charts-container {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-right: 4px;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-track {
    background: rgba(30, 41, 59, 0.5);
    border-radius: 3px;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(59, 130, 246, 0.5);
    border-radius: 3px;
  }
}

.selection-panel {
  background: rgba(59, 130, 246, 0.1);
  border-radius: 8px;
  padding: 10px;
  border: 1px solid rgba(59, 130, 246, 0.3);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.selection-title {
  font-size: 13px;
  font-weight: 600;
  color: #e2e8f0;
  display: flex;
  align-items: center;
  gap: 8px;

  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;

    &.subbasin {
      background: #1e3a5f;
      border: 2px solid #3b82f6;
    }

    &.river {
      background: #3b82f6;
      border-radius: 2px;
      width: 16px;
      height: 4px;
    }

    &.depression {
      background: #0c4a6e;
      border: 2px solid #0ea5e9;
    }
  }
}

.hint {
  text-align: center;
  color: #64748b;
  font-size: 13px;
  padding: 20px;
  background: rgba(15, 23, 42, 0.4);
  border-radius: 8px;
  border: 1px dashed rgba(100, 116, 139, 0.3);
}
</style>
