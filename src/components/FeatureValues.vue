<script setup lang="ts">
import { computed } from 'vue'
import { useSimulationStore } from '@/stores/simulation'

const simulationStore = useSimulationStore()

const features = computed(() => {
  return [
    {
      label: '洪峰流量',
      value: simulationStore.peakFlow.toFixed(2),
      unit: 'm³/s',
      color: '#f97316',
    },
    {
      label: '峰现时间',
      value: simulationStore.peakTime.toFixed(2),
      unit: 'h',
      color: '#3b82f6',
    },
    {
      label: '洪水总量',
      value: (simulationStore.totalVolume / 10000).toFixed(2),
      unit: '万m³',
      color: '#06b6d4',
    },
  ]
})
</script>

<template>
  <div class="feature-values">
    <div class="values-title">
      洪水特征值
    </div>
    <div class="values-grid">
      <div
        v-for="(f, idx) in features"
        :key="idx"
        class="value-card"
        :style="{ '--accent-color': f.color }"
      >
        <div class="value-label">
          {{ f.label }}
        </div>
        <div class="value-number">
          {{ f.value }}
        </div>
        <div class="value-unit">
          {{ f.unit }}
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.feature-values {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 8px;
  padding: 12px;
  border: 1px solid rgba(59, 130, 246, 0.2);
}

.values-title {
  font-size: 13px;
  font-weight: 600;
  color: #e2e8f0;
  margin-bottom: 10px;
}

.values-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.value-card {
  background: rgba(30, 41, 59, 0.8);
  border-radius: 6px;
  padding: 10px 8px;
  text-align: center;
  border-left: 3px solid var(--accent-color);
  transition: transform 0.2s;

  &:hover {
    transform: translateY(-2px);
  }

  .value-label {
    font-size: 11px;
    color: #94a3b8;
    margin-bottom: 4px;
  }

  .value-number {
    font-size: 18px;
    font-weight: 700;
    color: var(--accent-color);
    font-family: 'JetBrains Mono', monospace;
  }

  .value-unit {
    font-size: 10px;
    color: #64748b;
    margin-top: 2px;
  }
}
</style>
