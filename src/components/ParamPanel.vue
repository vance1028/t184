<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import { useWatershedStore } from '@/stores/watershed'
import { useSimulationStore } from '@/stores/simulation'

const watershedStore = useWatershedStore()
const simulationStore = useSimulationStore()

const activeTab = ref<'rainfall' | 'runoff' | 'river' | 'depression'>('rainfall')

let debounceTimer: ReturnType<typeof setTimeout> | null = null

function triggerRecompute() {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    watershedStore.updateRainfall()
    simulationStore.simulate()
  }, 200)
}

watch(
  () => [
    watershedStore.peakRainIntensity,
    watershedStore.rainfallDuration,
    watershedStore.peakRainPosition,
  ],
  () => {
    triggerRecompute()
  }
)

const selectedSubbasinForParam = ref('')
const selectedRiverForParam = ref('')
const selectedDepressionForParam = ref('')

const selectedDepression = computed(() => {
  if (!selectedDepressionForParam.value) return null
  return watershedStore.depressions.find((d) => d.id === selectedDepressionForParam.value) || null
})

function updateSubbasinParam(field: string, value: number) {
  if (!selectedSubbasinForParam.value) return
  watershedStore.updateSubbasin(selectedSubbasinForParam.value, { [field]: value })
  triggerRecompute()
}

function updateRiverParam(field: string, value: number) {
  if (!selectedRiverForParam.value) return
  watershedStore.updateRiverReach(selectedRiverForParam.value, { [field]: value })
  triggerRecompute()
}

function updateDepressionParam(field: string, value: number) {
  if (!selectedDepressionForParam.value) return
  watershedStore.updateDepression(selectedDepressionForParam.value, { [field]: value })
  triggerRecompute()
}

function updateDepressionStoragePoint(idx: number, field: 'elev' | 'storage', value: number) {
  if (!selectedDepressionForParam.value || !selectedDepression.value) return
  const newStorage = [...selectedDepression.value.elevationStorage]
  newStorage[idx] = { ...newStorage[idx], [field]: value }
  watershedStore.updateDepression(selectedDepressionForParam.value, {
    elevationStorage: newStorage,
  })
  triggerRecompute()
}
</script>

<template>
  <div class="param-panel">
    <div class="panel-header">
      <span class="panel-title">参数调节</span>
    </div>

    <div class="tabs">
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'rainfall' }"
        @click="activeTab = 'rainfall'"
      >
        降雨
      </button>
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'runoff' }"
        @click="activeTab = 'runoff'"
      >
        产流
      </button>
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'river' }"
        @click="activeTab = 'river'"
      >
        汇流
      </button>
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'depression' }"
        @click="activeTab = 'depression'"
      >
        低洼
      </button>
    </div>

    <div class="param-content">
      <div
        v-if="activeTab === 'rainfall'"
        class="param-group"
      >
        <div class="param-item">
          <label>峰值雨强</label>
          <div class="param-control">
            <input
              v-model.number="watershedStore.peakRainIntensity"
              type="range"
              min="5"
              max="80"
              step="1"
            >
            <span class="param-value">{{ watershedStore.peakRainIntensity.toFixed(0) }} mm/h</span>
          </div>
        </div>

        <div class="param-item">
          <label>降雨历时</label>
          <div class="param-control">
            <input
              v-model.number="watershedStore.rainfallDuration"
              type="range"
              min="6"
              max="72"
              step="1"
            >
            <span class="param-value">{{ watershedStore.rainfallDuration.toFixed(0) }} h</span>
          </div>
        </div>

        <div class="param-item">
          <label>雨峰位置</label>
          <div class="param-control">
            <input
              v-model.number="watershedStore.peakRainPosition"
              type="range"
              min="0.2"
              max="0.8"
              step="0.05"
            >
            <span class="param-value">{{ (watershedStore.peakRainPosition * 100).toFixed(0) }}%</span>
          </div>
        </div>
      </div>

      <div
        v-if="activeTab === 'runoff'"
        class="param-group"
      >
        <div class="selector-row">
          <label>选择子流域</label>
          <select
            v-model="selectedSubbasinForParam"
            class="select-input"
          >
            <option value="">
              -- 请选择 --
            </option>
            <option
              v-for="s in watershedStore.subbasins"
              :key="s.id"
              :value="s.id"
            >
              {{ s.name }} ({{ s.area.toFixed(1) }} km²)
            </option>
          </select>
        </div>

        <template v-if="selectedSubbasinForParam">
          <div class="param-item">
            <label>初损</label>
            <div class="param-control">
              <input
                type="range"
                :value="watershedStore.subbasins.find(s => s.id === selectedSubbasinForParam)?.initialLoss || 0"
                min="0"
                max="50"
                step="1"
                @input="updateSubbasinParam('initialLoss', Number(($event.target as HTMLInputElement).value))"
              >
              <span class="param-value">
                {{ watershedStore.subbasins.find(s => s.id === selectedSubbasinForParam)?.initialLoss.toFixed(1) }} mm
              </span>
            </div>
          </div>

          <div class="param-item">
            <label>稳渗率</label>
            <div class="param-control">
              <input
                type="range"
                :value="watershedStore.subbasins.find(s => s.id === selectedSubbasinForParam)?.infiltrationRate || 0"
                min="0"
                max="20"
                step="0.5"
                @input="updateSubbasinParam('infiltrationRate', Number(($event.target as HTMLInputElement).value))"
              >
              <span class="param-value">
                {{ watershedStore.subbasins.find(s => s.id === selectedSubbasinForParam)?.infiltrationRate.toFixed(1) }} mm/h
              </span>
            </div>
          </div>

          <div class="param-item">
            <label>退水系数</label>
            <div class="param-control">
              <input
                type="range"
                :value="watershedStore.subbasins.find(s => s.id === selectedSubbasinForParam)?.recessionCoeff || 0"
                min="1"
                max="10"
                step="0.5"
                @input="updateSubbasinParam('recessionCoeff', Number(($event.target as HTMLInputElement).value))"
              >
              <span class="param-value">
                {{ watershedStore.subbasins.find(s => s.id === selectedSubbasinForParam)?.recessionCoeff.toFixed(1) }} h
              </span>
            </div>
          </div>
        </template>

        <p
          v-else
          class="hint-text"
        >
          请先选择一个子流域
        </p>
      </div>

      <div
        v-if="activeTab === 'river'"
        class="param-group"
      >
        <div class="selector-row">
          <label>选择河道</label>
          <select
            v-model="selectedRiverForParam"
            class="select-input"
          >
            <option value="">
              -- 请选择 --
            </option>
            <option
              v-for="r in watershedStore.riverReaches"
              :key="r.id"
              :value="r.id"
            >
              {{ r.name }} ({{ r.length.toFixed(1) }} km)
            </option>
          </select>
        </div>

        <template v-if="selectedRiverForParam">
          <div class="param-item">
            <label>马斯京根 K</label>
            <div class="param-control">
              <input
                type="range"
                :value="watershedStore.riverReaches.find(r => r.id === selectedRiverForParam)?.k || 0"
                min="0.5"
                max="10"
                step="0.5"
                @input="updateRiverParam('k', Number(($event.target as HTMLInputElement).value))"
              >
              <span class="param-value">
                {{ watershedStore.riverReaches.find(r => r.id === selectedRiverForParam)?.k.toFixed(1) }} h
              </span>
            </div>
          </div>

          <div class="param-item">
            <label>马斯京根 x</label>
            <div class="param-control">
              <input
                type="range"
                :value="watershedStore.riverReaches.find(r => r.id === selectedRiverForParam)?.x || 0"
                min="0"
                max="0.5"
                step="0.05"
                @input="updateRiverParam('x', Number(($event.target as HTMLInputElement).value))"
              >
              <span class="param-value">
                {{ watershedStore.riverReaches.find(r => r.id === selectedRiverForParam)?.x.toFixed(2) }}
              </span>
            </div>
          </div>
        </template>

        <p
          v-else
          class="hint-text"
        >
          请先选择一段河道
        </p>
      </div>

      <div
        v-if="activeTab === 'depression'"
        class="param-group"
      >
        <div class="selector-row">
          <label>选择低洼区</label>
          <select
            v-model="selectedDepressionForParam"
            class="select-input"
          >
            <option value="">
              -- 请选择 --
            </option>
            <option
              v-for="d in watershedStore.depressions"
              :key="d.id"
              :value="d.id"
            >
              {{ d.name }}
            </option>
          </select>
        </div>

        <template v-if="selectedDepressionForParam && selectedDepression">
          <div class="param-item">
            <label>泄流系数</label>
            <div class="param-control">
              <input
                type="range"
                :value="selectedDepression.dischargeCoeff"
                min="1"
                max="30"
                step="0.5"
                @input="updateDepressionParam('dischargeCoeff', Number(($event.target as HTMLInputElement).value))"
              >
              <span class="param-value">
                {{ selectedDepression.dischargeCoeff.toFixed(1) }}
              </span>
            </div>
          </div>

          <div class="storage-table-wrapper">
            <label class="table-label">高程-库容关系</label>
            <div class="storage-table">
              <div class="table-header">
                <span>高程 (m)</span>
                <span>库容 (万m³)</span>
              </div>
              <div
                v-for="(point, idx) in selectedDepression.elevationStorage"
                :key="idx"
                class="table-row"
              >
                <div class="table-cell">
                  <input
                    type="number"
                    :value="point.elev"
                    min="0"
                    step="0.5"
                    @input="updateDepressionStoragePoint(idx, 'elev', Number(($event.target as HTMLInputElement).value))"
                  >
                </div>
                <div class="table-cell">
                  <input
                    type="number"
                    :value="point.storage / 10000"
                    min="0"
                    step="1"
                    @input="updateDepressionStoragePoint(idx, 'storage', Number(($event.target as HTMLInputElement).value) * 10000)"
                  >
                </div>
              </div>
            </div>
          </div>
        </template>

        <p
          v-else
          class="hint-text"
        >
          请先选择一个低洼区
        </p>
      </div>
    </div>

    <div class="panel-footer">
      <button
        class="reset-btn"
        @click="watershedStore.resetToSample(); simulationStore.simulate()"
      >
        重置为默认参数
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.param-panel {
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  border-radius: 12px;
  padding: 16px;
  border: 1px solid rgba(59, 130, 246, 0.2);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel-header {
  margin-bottom: 12px;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #e2e8f0;
}

.tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 12px;
  background: rgba(15, 23, 42, 0.6);
  padding: 4px;
  border-radius: 8px;
}

.tab-btn {
  flex: 1;
  padding: 8px 12px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 13px;
  cursor: pointer;
  border-radius: 6px;
  transition: all 0.2s;

  &.active {
    background: #3b82f6;
    color: white;
  }

  &:hover:not(.active) {
    background: rgba(59, 130, 246, 0.2);
    color: #e2e8f0;
  }
}

.param-content {
  flex: 1;
  overflow-y: auto;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(59, 130, 246, 0.3);
    border-radius: 2px;
  }
}

.param-group {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.param-item {
  display: flex;
  flex-direction: column;
  gap: 6px;

  label {
    font-size: 12px;
    color: #94a3b8;
  }
}

.param-control {
  display: flex;
  align-items: center;
  gap: 10px;

  input[type="range"] {
    flex: 1;
    height: 4px;
    border-radius: 2px;
    background: #1e293b;
    outline: none;
    appearance: none;
    cursor: pointer;

    &::-webkit-slider-thumb {
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #3b82f6;
      cursor: pointer;
      border: 2px solid #1e3a5f;
      transition: transform 0.2s;

      &:hover {
        transform: scale(1.2);
      }
    }
  }

  .param-value {
    min-width: 70px;
    text-align: right;
    font-size: 12px;
    color: #e2e8f0;
    font-family: 'JetBrains Mono', monospace;
  }
}

.selector-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.15);

  label {
    font-size: 12px;
    color: #94a3b8;
  }
}

.select-input {
  padding: 8px 10px;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(59, 130, 246, 0.3);
  border-radius: 6px;
  color: #e2e8f0;
  font-size: 13px;
  cursor: pointer;
  outline: none;

  &:focus {
    border-color: #3b82f6;
  }

  option {
    background: #0f172a;
    color: #e2e8f0;
  }
}

.hint-text {
  text-align: center;
  color: #64748b;
  font-size: 13px;
  padding: 20px;
}

.storage-table-wrapper {
  display: flex;
  flex-direction: column;
  gap: 8px;

  .table-label {
    font-size: 12px;
    color: #94a3b8;
  }
}

.storage-table {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 6px;
  border: 1px solid rgba(59, 130, 246, 0.2);
  overflow: hidden;

  .table-header {
    display: flex;
    background: rgba(59, 130, 246, 0.15);
    padding: 8px 12px;
    font-size: 11px;
    font-weight: 600;
    color: #93c5fd;

    span {
      flex: 1;
      text-align: center;
    }
  }

  .table-row {
    display: flex;
    padding: 6px 12px;
    border-top: 1px solid rgba(59, 130, 246, 0.1);

    &:hover {
      background: rgba(59, 130, 246, 0.05);
    }

    .table-cell {
      flex: 1;
      padding: 0 4px;

      input {
        width: 100%;
        padding: 6px 8px;
        background: rgba(15, 23, 42, 0.8);
        border: 1px solid rgba(59, 130, 246, 0.3);
        border-radius: 4px;
        color: #e2e8f0;
        font-size: 12px;
        font-family: 'JetBrains Mono', monospace;
        text-align: center;
        outline: none;
        transition: all 0.2s;

        &:focus {
          border-color: #3b82f6;
          background: rgba(15, 23, 42, 0.95);
        }

        &::-webkit-inner-spin-button,
        &::-webkit-outer-spin-button {
          opacity: 1;
        }
      }
    }
  }
}

.panel-footer {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(148, 163, 184, 0.15);
}

.reset-btn {
  width: 100%;
  padding: 10px;
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid rgba(239, 68, 68, 0.4);
  border-radius: 6px;
  color: #f87171;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: rgba(239, 68, 68, 0.3);
  }
}
</style>
