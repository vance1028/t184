<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useWatershedStore } from '@/stores/watershed'
import { usePlayerStore } from '@/stores/player'
import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

const chartRef = ref<HTMLCanvasElement | null>(null)
let chartInstance: Chart | null = null

const watershedStore = useWatershedStore()
const playerStore = usePlayerStore()

const rainfallData = computed(() => {
  const hyeto = watershedStore.rainfall.hyetograph
  const labels = hyeto.map((_, i) => {
    const time = i * watershedStore.rainfall.timestep
    return time.toFixed(1)
  })
  return { labels, data: hyeto }
})

function createChart() {
  if (!chartRef.value) return

  if (chartInstance) {
    chartInstance.destroy()
  }

  const ctx = chartRef.value.getContext('2d')
  if (!ctx) return

  chartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: rainfallData.value.labels,
      datasets: [
        {
          label: '雨强 (mm/h)',
          data: rainfallData.value.data,
          backgroundColor: 'rgba(59, 130, 246, 0.6)',
          borderColor: '#3b82f6',
          borderWidth: 1,
          barThickness: 'flex',
          maxBarThickness: 8,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 300,
      },
      scales: {
        y: {
          beginAtZero: true,
          reverse: true,
          position: 'right',
          grid: {
            color: 'rgba(148, 163, 184, 0.1)',
          },
          ticks: {
            color: '#94a3b8',
            font: { size: 10 },
          },
          title: {
            display: true,
            text: 'mm/h',
            color: '#94a3b8',
            font: { size: 10 },
          },
        },
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: '#94a3b8',
            font: { size: 9 },
            maxTicksLimit: 12,
          },
        },
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          titleColor: '#e2e8f0',
          bodyColor: '#e2e8f0',
          borderColor: '#3b82f6',
          borderWidth: 1,
          callbacks: {
            title: (items) => `时间 ${items[0].label} h`,
            label: (item) => `雨强: ${(item.raw as number).toFixed(2)} mm/h`,
          },
        },
      },
    },
  })
}

function updateChart() {
  if (!chartInstance) return
  chartInstance.data.labels = rainfallData.value.labels
  chartInstance.data.datasets[0].data = rainfallData.value.data
  chartInstance.update('none')
}

function addTimeMarker() {
  if (!chartInstance) return
  const currentTime = playerStore.currentTime
  const timestep = watershedStore.rainfall.timestep
  const idx = Math.floor(currentTime / timestep)

  if (chartInstance.data.datasets.length > 1) {
    chartInstance.data.datasets.pop()
  }

  const markerData = rainfallData.value.data.map((_, i) => (i === idx ? 0 : null))

  chartInstance.data.datasets.push({
    type: 'line',
    label: '当前时间',
    data: markerData,
    borderColor: '#f97316',
    borderWidth: 2,
    pointRadius: 0,
    pointHoverRadius: 0,
  })

  chartInstance.update('none')
}

watch(
  () => watershedStore.rainfall.hyetograph.slice(),
  () => {
    updateChart()
  },
  { deep: true }
)

watch(
  () => playerStore.currentTime,
  () => {
    addTimeMarker()
  }
)

onMounted(() => {
  createChart()
  addTimeMarker()
})
</script>

<template>
  <div class="chart-container">
    <div class="chart-title">
      降雨过程
    </div>
    <div class="chart-wrapper">
      <canvas ref="chartRef" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chart-container {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 8px;
  padding: 12px;
  border: 1px solid rgba(59, 130, 246, 0.2);
}

.chart-title {
  font-size: 13px;
  font-weight: 600;
  color: #e2e8f0;
  margin-bottom: 8px;
}

.chart-wrapper {
  height: 120px;
  position: relative;
}
</style>
