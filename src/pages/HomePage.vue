<script setup lang="ts">
import { onMounted } from 'vue'
import { useSimulationStore } from '@/stores/simulation'
import { useWatershedStore } from '@/stores/watershed'
import WatershedCanvas from '@/components/WatershedCanvas.vue'
import ChartPanel from '@/components/ChartPanel.vue'
import ParamPanel from '@/components/ParamPanel.vue'
import PlayerControls from '@/components/PlayerControls.vue'
import ValidationPanel from '@/components/ValidationPanel.vue'

const simulationStore = useSimulationStore()
const watershedStore = useWatershedStore()

onMounted(() => {
  watershedStore.updateRainfall()
  simulationStore.simulate()
})
</script>

<template>
  <div class="home-page">
    <header class="app-header">
      <div class="header-left">
        <h1 class="app-title">
          🌊 小流域防洪推演系统
        </h1>
        <span class="app-subtitle">Watershed Flood Simulation</span>
      </div>
      <div class="header-right">
        <span class="version-tag">v1.0.0</span>
      </div>
    </header>

    <main class="main-content">
      <section class="left-section">
        <div class="left-top">
          <WatershedCanvas />
        </div>
        <div class="left-bottom">
          <ValidationPanel />
        </div>
      </section>

      <section class="center-section">
        <ChartPanel />
      </section>

      <section class="right-section">
        <ParamPanel />
      </section>
    </main>

    <footer class="app-footer">
      <PlayerControls />
    </footer>
  </div>
</template>

<style lang="scss" scoped>
.home-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  width: 100vw;
  background: #020617;
  overflow-x: hidden;
  overflow-y: auto;
}

.app-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 24px;
  background: linear-gradient(90deg, #0f172a 0%, #1e293b 50%, #0f172a 100%);
  border-bottom: 1px solid rgba(59, 130, 246, 0.3);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);

  .header-left {
    display: flex;
    align-items: baseline;
    gap: 12px;
  }

  .app-title {
    font-size: 20px;
    font-weight: 700;
    color: #f1f5f9;
    margin: 0;
    background: linear-gradient(90deg, #60a5fa 0%, #22d3ee 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .app-subtitle {
    font-size: 12px;
    color: #64748b;
    letter-spacing: 1px;
  }

  .version-tag {
    font-size: 11px;
    color: #64748b;
    padding: 4px 10px;
    background: rgba(15, 23, 42, 0.8);
    border: 1px solid rgba(100, 116, 139, 0.3);
    border-radius: 20px;
  }
}

.main-content {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(380px, 1fr) minmax(420px, 1fr) 340px;
  gap: 14px;
  padding: 14px;
  min-height: 0;
  align-items: start;
}

.left-section {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: calc(100vh - 120px);
  min-height: 600px;

  .left-top {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .left-bottom {
    flex-shrink: 0;
    max-height: 45%;
    min-height: 260px;
    display: flex;
    flex-direction: column;
  }
}

.center-section {
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: calc(100vh - 120px);
  min-height: 600px;
}

.right-section {
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: calc(100vh - 120px);
  min-height: 600px;
}

.app-footer {
  flex-shrink: 0;
  padding: 0 14px 14px 14px;
}

@media (max-width: 1200px) {
  .main-content {
    grid-template-columns: 1fr 1fr;
  }

  .right-section {
    grid-column: 1 / -1;
    height: auto;
    min-height: 500px;
  }
}

@media (max-width: 800px) {
  .main-content {
    grid-template-columns: 1fr;
  }

  .center-section,
  .left-section {
    height: auto;
    min-height: 500px;
  }
}
</style>
