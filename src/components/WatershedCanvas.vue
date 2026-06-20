<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useWatershedStore } from '@/stores/watershed'
import { useSimulationStore } from '@/stores/simulation'
import { usePlayerStore } from '@/stores/player'
import type { RiverReach } from '@/core/types'

const canvasRef = ref<HTMLCanvasElement | null>(null)
const _containerRef = ref<HTMLDivElement | null>(null)
let ctx: CanvasRenderingContext2D | null = null
let animationId: number | null = null

const watershedStore = useWatershedStore()
const simulationStore = useSimulationStore()
const playerStore = usePlayerStore()

const canvasWidth = 720
const canvasHeight = 520

const colors = {
  subbasin: '#1e3a5f',
  subbasinBorder: '#3b82f6',
  subbasinSelected: '#3b82f6',
  riverLow: '#3b82f6',
  riverMed: '#06b6d4',
  riverHigh: '#f97316',
  riverExtreme: '#ef4444',
  depression: '#0c4a6e',
  depressionBorder: '#0ea5e9',
  outlet: '#22c55e',
  label: '#e2e8f0',
  grid: 'rgba(148, 163, 184, 0.1)',
}

function getRiverColor(flow: number, maxFlow: number): string {
  if (maxFlow === 0) return colors.riverLow
  const ratio = flow / maxFlow
  if (ratio < 0.25) return colors.riverLow
  if (ratio < 0.5) return colors.riverMed
  if (ratio < 0.75) return colors.riverHigh
  return colors.riverExtreme
}

function getRiverWidth(flow: number, maxFlow: number): number {
  if (maxFlow === 0) return 3
  const ratio = Math.min(flow / maxFlow, 1)
  return 3 + ratio * 8
}

const maxRiverFlow = computed(() => {
  if (!simulationStore.result) return 100
  let max = 0
  for (const id in simulationStore.result.riverResults) {
    const r = simulationStore.result.riverResults[id]
    for (let i = 0; i < r.outflow.length; i++) {
      if (r.outflow[i] > max) max = r.outflow[i]
    }
  }
  return max || 100
})

function draw() {
  if (!ctx) return

  ctx.clearRect(0, 0, canvasWidth, canvasHeight)
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)

  drawGrid()
  drawDepressions()
  drawRivers()
  drawSubbasins()
  drawLabels()
}

function drawGrid() {
  if (!ctx) return
  ctx.strokeStyle = colors.grid
  ctx.lineWidth = 1

  const gridSize = 40
  for (let x = 0; x < canvasWidth; x += gridSize) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, canvasHeight)
    ctx.stroke()
  }
  for (let y = 0; y < canvasHeight; y += gridSize) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(canvasWidth, y)
    ctx.stroke()
  }
}

function drawSubbasins() {
  if (!ctx) return

  const currentTime = playerStore.currentTime

  for (const sub of watershedStore.subbasins) {
    const isSelected = playerStore.selectedSubbasinId === sub.id

    const result = simulationStore.getSubbasinResult(sub.id)
    let outflow = 0
    if (result) {
      outflow = simulationStore.getFlowAtTime(result.outflow, currentTime)
    }

    const intensity = Math.min(outflow / 50, 1)

    ctx.beginPath()
    ctx.arc(sub.x, sub.y, sub.radius, 0, Math.PI * 2)

    const gradient = ctx.createRadialGradient(
      sub.x, sub.y, 0,
      sub.x, sub.y, sub.radius
    )

    if (isSelected) {
      gradient.addColorStop(0, '#3b82f6')
      gradient.addColorStop(1, '#1e40af')
    } else {
      const r = Math.floor(30 + intensity * 30)
      const g = Math.floor(58 + intensity * 80)
      const b = Math.floor(95 + intensity * 100)
      gradient.addColorStop(0, `rgb(${r}, ${g}, ${b})`)
      gradient.addColorStop(1, colors.subbasin)
    }

    ctx.fillStyle = gradient
    ctx.fill()

    ctx.strokeStyle = isSelected ? colors.subbasinSelected : colors.subbasinBorder
    ctx.lineWidth = isSelected ? 3 : 2
    ctx.stroke()

    if (result && result.netRain.length > 0) {
      const netRainRate = simulationStore.getFlowAtTime(result.netRain, currentTime)
      if (netRainRate > 0.1) {
        drawRaindrops(sub.x, sub.y, sub.radius, netRainRate)
      }
    }
  }
}

function drawRaindrops(cx: number, cy: number, radius: number, intensity: number) {
  if (!ctx) return
  const count = Math.min(Math.floor(intensity * 3), 15)
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.8)'
  ctx.lineWidth = 1.5

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const r = Math.random() * radius * 0.7
    const x = cx + Math.cos(angle) * r
    const y = cy + Math.sin(angle) * r
    const dropLen = 4 + Math.random() * 6

    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x - 1, y + dropLen)
    ctx.stroke()
  }
}

function drawRivers() {
  if (!ctx) return

  const currentTime = playerStore.currentTime

  for (const reach of watershedStore.riverReaches) {
    const isSelected = playerStore.selectedRiverId === reach.id

    const result = simulationStore.getRiverResult(reach.id)
    let flow = 0
    if (result) {
      flow = simulationStore.getFlowAtTime(result.outflow, currentTime)
    }

    const color = getRiverColor(flow, maxRiverFlow.value)
    const width = getRiverWidth(flow, maxRiverFlow.value)

    ctx.beginPath()
    ctx.moveTo(reach.fromX, reach.fromY)
    ctx.lineTo(reach.toX, reach.toY)
    ctx.strokeStyle = color
    ctx.lineWidth = isSelected ? width + 4 : width
    ctx.lineCap = 'round'
    ctx.stroke()

    if (flow > 1) {
      drawFlowParticles(reach, flow)
    }
  }
}

function drawFlowParticles(reach: RiverReach, flow: number) {
  if (!ctx) return
  const particleCount = Math.min(Math.floor(flow / 10), 8)
  if (particleCount === 0) return

  const time = Date.now() / 1000
  const currentTime = playerStore.currentTime

  for (let i = 0; i < particleCount; i++) {
    const t = ((currentTime * 0.3 + i * 0.37) % 1)

    const x = reach.fromX + (reach.toX - reach.fromX) * t
    const y = reach.fromY + (reach.toY - reach.fromY) * t

    ctx.beginPath()
    ctx.arc(x, y, 2 + Math.sin(time * 3 + i) * 1, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
    ctx.fill()
  }
}

function drawDepressions() {
  if (!ctx) return

  const currentTime = playerStore.currentTime

  for (const dep of watershedStore.depressions) {
    const isSelected = playerStore.selectedDepressionId === dep.id

    const result = simulationStore.getDepressionResult(dep.id)
    let waterLevel = dep.elevationStorage[0].elev
    if (result) {
      const idx = Math.floor(currentTime / simulationStore.timestep)
      const clampedIdx = Math.max(0, Math.min(result.waterLevel.length - 1, idx))
      waterLevel = result.waterLevel[clampedIdx]
    }

    const minElev = dep.elevationStorage[0].elev
    const maxElev = dep.elevationStorage[dep.elevationStorage.length - 1].elev
    const elevRange = maxElev - minElev
    const fillRatio = elevRange > 0 ? Math.max(0, Math.min((waterLevel - minElev) / elevRange, 1)) : 0

    ctx.beginPath()
    ctx.arc(dep.x, dep.y, dep.radius, 0, Math.PI * 2)
    ctx.fillStyle = colors.depression
    ctx.fill()
    ctx.strokeStyle = isSelected ? '#f97316' : colors.depressionBorder
    ctx.lineWidth = isSelected ? 3 : 2
    ctx.stroke()

    if (fillRatio > 0) {
      const fillRadius = dep.radius * (0.3 + fillRatio * 0.65)
      const gradient = ctx.createRadialGradient(
        dep.x, dep.y, 0,
        dep.x, dep.y, fillRadius
      )
      gradient.addColorStop(0, 'rgba(56, 189, 248, 0.6)')
      gradient.addColorStop(0.7, 'rgba(14, 165, 233, 0.4)')
      gradient.addColorStop(1, 'rgba(3, 105, 161, 0.2)')

      ctx.beginPath()
      ctx.arc(dep.x, dep.y, fillRadius, 0, Math.PI * 2)
      ctx.fillStyle = gradient
      ctx.fill()
    }
  }
}

function drawLabels() {
  if (!ctx) return

  ctx.font = '12px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = colors.label

  for (const sub of watershedStore.subbasins) {
    ctx.fillText(sub.name, sub.x, sub.y + 4)
  }

  for (const reach of watershedStore.riverReaches) {
    const midX = (reach.fromX + reach.toX) / 2
    const midY = (reach.fromY + reach.toY) / 2
    ctx.fillText(reach.name, midX, midY - 8)
  }

  for (const dep of watershedStore.depressions) {
    ctx.fillText(dep.name, dep.x, dep.y + dep.radius + 16)
  }

  const outletReach = watershedStore.riverReaches.find(
    (r) => r.id === watershedStore.outletRiverId
  )
  if (outletReach) {
    ctx.fillStyle = colors.outlet
    ctx.font = 'bold 12px sans-serif'
    ctx.fillText('出口', outletReach.toX, outletReach.toY - 12)

    ctx.beginPath()
    ctx.arc(outletReach.toX, outletReach.toY, 6, 0, Math.PI * 2)
    ctx.fillStyle = colors.outlet
    ctx.fill()
  }
}

function handleClick(event: MouseEvent) {
  if (!canvasRef.value) return

  const rect = canvasRef.value.getBoundingClientRect()
  const scaleX = canvasWidth / rect.width
  const scaleY = canvasHeight / rect.height
  const x = (event.clientX - rect.left) * scaleX
  const y = (event.clientY - rect.top) * scaleY

  for (const sub of watershedStore.subbasins) {
    const dx = x - sub.x
    const dy = y - sub.y
    if (dx * dx + dy * dy <= sub.radius * sub.radius) {
      if (playerStore.selectedSubbasinId === sub.id) {
        playerStore.selectSubbasin(null)
      } else {
        playerStore.selectSubbasin(sub.id)
      }
      return
    }
  }

  for (const dep of watershedStore.depressions) {
    const dx = x - dep.x
    const dy = y - dep.y
    if (dx * dx + dy * dy <= dep.radius * dep.radius) {
      if (playerStore.selectedDepressionId === dep.id) {
        playerStore.selectDepression(null)
      } else {
        playerStore.selectDepression(dep.id)
      }
      return
    }
  }

  for (const reach of watershedStore.riverReaches) {
    const dist = pointToLineDistance(x, y, reach.fromX, reach.fromY, reach.toX, reach.toY)
    if (dist < 12) {
      if (playerStore.selectedRiverId === reach.id) {
        playerStore.selectRiver(null)
      } else {
        playerStore.selectRiver(reach.id)
      }
      return
    }
  }

  playerStore.selectSubbasin(null)
  playerStore.selectRiver(null)
  playerStore.selectDepression(null)
}

function pointToLineDistance(
  px: number, py: number,
  x1: number, y1: number,
  x2: number, y2: number
): number {
  const dx = x2 - x1
  const dy = y2 - y1
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(px - x1, py - y1)

  let t = ((px - x1) * dx + (py - y1) * dy) / len2
  t = Math.max(0, Math.min(1, t))

  const nearestX = x1 + t * dx
  const nearestY = y1 + t * dy

  return Math.hypot(px - nearestX, py - nearestY)
}

function animate() {
  draw()
  animationId = requestAnimationFrame(animate)
}

onMounted(() => {
  if (canvasRef.value) {
    const canvas = canvasRef.value
    canvas.width = canvasWidth
    canvas.height = canvasHeight

    ctx = canvas.getContext('2d')
    if (ctx) {
      animate()
    }
  }
})

onUnmounted(() => {
  if (animationId) {
    cancelAnimationFrame(animationId)
  }
})
</script>

<template>
  <div class="watershed-canvas-container">
    <div class="canvas-header">
      <span class="title">流域概化示意图</span>
      <div class="legend">
        <span class="legend-item">
          <span class="dot subbasin" /> 子流域
        </span>
        <span class="legend-item">
          <span class="dot river" /> 河道
        </span>
        <span class="legend-item">
          <span class="dot depression" /> 低洼区
        </span>
      </div>
    </div>
    <div class="canvas-wrapper">
      <canvas
        ref="canvasRef"
        :width="canvasWidth"
        :height="canvasHeight"
        class="watershed-canvas"
        @click="handleClick"
      />
    </div>
    <div class="canvas-footer">
      <span>点击图中元素查看详情</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.watershed-canvas-container {
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  height: 100%;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(59, 130, 246, 0.2);
}

.canvas-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  flex-shrink: 0;

  .title {
    font-size: 15px;
    font-weight: 600;
    color: #e2e8f0;
  }

  .legend {
    display: flex;
    gap: 16px;
    font-size: 12px;
    color: #94a3b8;

    .legend-item {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;

      &.subbasin {
        background: #1e3a5f;
        border: 2px solid #3b82f6;
      }

      &.river {
        background: #3b82f6;
        border-radius: 2px;
        width: 20px;
        height: 4px;
      }

      &.depression {
        background: #0c4a6e;
        border: 2px solid #0ea5e9;
      }
    }
  }
}

.canvas-wrapper {
  flex: 1;
  position: relative;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.watershed-canvas {
  max-width: 100%;
  max-height: 100%;
  border-radius: 8px;
  cursor: pointer;
  display: block;
}

.canvas-footer {
  margin-top: 8px;
  text-align: center;
  font-size: 12px;
  color: #64748b;
  flex-shrink: 0;
}
</style>
