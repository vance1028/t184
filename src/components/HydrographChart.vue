<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useSimulationStore } from '@/stores/simulation'
import { usePlayerStore } from '@/stores/player'
import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

const props = defineProps<{
  title?: string
  data: number[]
  color?: string
  timestep?: number
  showTimeMarker?: boolean
}>()

const chartRef = ref<HTMLCanvasElement | null>(null)
let chartInstance: Chart | null = null

const simulationStore = useSimulationStore()
const _playerStore = usePlayerStore()

const chartColor = computed(() => props.color || '#3b82f6')

const labels = computed(() => {
  const dt = props.timestep || simulationStore.timestep
  return props.data.map((_, i) => {
    const time = i * dt
    return time.toFixed(1)
  })
})

function createChart() {
  if (!chartRef.value) return

  if (chartInstance) {
    chartInstance.destroy()
  }

  const ctx = chartRef.value.getContext('2d')
  if (!ctx) return

  const gradient = ctx.createLinearGradient(0, 0, 0, 150)
  gradient.addColorStop(0, chartColor.value + '40')
  gradient.addColorStop(1, chartColor.value + '05')

  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels.value,
      datasets: [
        {
          label: props.title || '流量',
          data: props.data,
          borderColor: chartColor.value,
          backgroundColor: gradient,
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 200,
      },
      interaction: {
        intersect: false,
        mode: 'index',
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: {
            color: 'rgba(148, 163, 184, 0.1)',
          },
          ticks: {
            color: '#94a3b8',
            font: { size: 10 },
          },
          title: {
            display: true,
            text: 'm³/s',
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
          title: {
            display: true,
            text: '时间 (h)',
            color: '#94a3b8',
            font: { size: 10 },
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
          borderColor: chartColor.value,
          borderWidth: 1,
          callbacks: {
            title: (items) => `时间 ${items[0].label} h`,
            label: (item) => `流量: ${(item.raw as number).toFixed(2)} m³/s`,
          },
        },
      },
    },
  })
}

function updateChart() {
  if (!chartInstance) return

  chartInstance.data.labels = labels.value
  chartInstance.data.datasets[0].data = props.data
  chartInstance.update('none')
}

watch(
  () => props.data.slice(),
  () => {
    updateChart()
  },
  { deep: true }
)

onMounted(() => {
  createChart()
})
</script>

<template>
  <div class="chart-container">
    <div class="chart-title">
      {{ title || '流量过程' }}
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
  height: 150px;
  position: relative;
}
</style>
