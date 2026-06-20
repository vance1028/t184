<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { usePlayerStore } from '@/stores/player'
import { useSimulationStore } from '@/stores/simulation'

const playerStore = usePlayerStore()
const simulationStore = useSimulationStore()

const currentTimeLabel = computed(() => {
  const t = playerStore.currentTime
  const hours = Math.floor(t)
  const minutes = Math.floor((t - hours) * 60)
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
})

const totalTimeLabel = computed(() => {
  const t = simulationStore.totalDuration
  const hours = Math.floor(t)
  const minutes = Math.floor((t - hours) * 60)
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
})

const progressPercent = computed(() => {
  if (simulationStore.totalDuration === 0) return 0
  return (playerStore.currentTime / simulationStore.totalDuration) * 100
})

function handleTimelineInput(event: Event) {
  const target = event.target as HTMLInputElement
  const value = Number(target.value)
  playerStore.setTime(value)
}

let lastTimestamp = 0
let animationId: number | null = null

function gameLoop(timestamp: number) {
  if (lastTimestamp === 0) lastTimestamp = timestamp
  const deltaTime = (timestamp - lastTimestamp) / 1000
  lastTimestamp = timestamp

  if (playerStore.isPlaying && simulationStore.hasResult) {
    const newTime = playerStore.currentTime + deltaTime * playerStore.playbackSpeed
    if (newTime >= simulationStore.totalDuration) {
      playerStore.setTime(simulationStore.totalDuration)
      playerStore.pause()
    } else {
      playerStore.setTime(newTime)
    }
  }

  animationId = requestAnimationFrame(gameLoop)
}

onMounted(() => {
  animationId = requestAnimationFrame(gameLoop)
})

onUnmounted(() => {
  if (animationId) {
    cancelAnimationFrame(animationId)
  }
})
</script>

<template>
  <div class="player-controls">
    <div class="controls-left">
      <button
        class="play-btn"
        @click="playerStore.togglePlay"
      >
        <span v-if="!playerStore.isPlaying">▶</span>
        <span v-else>⏸</span>
      </button>

      <button
        class="reset-btn"
        title="重置"
        @click="playerStore.reset"
      >
        ⏮
      </button>
    </div>

    <div class="timeline-section">
      <div class="time-label start">
        {{ currentTimeLabel }}
      </div>

      <div class="timeline-wrapper">
        <div class="timeline-track">
          <div
            class="timeline-fill"
            :style="{ width: progressPercent + '%' }"
          />
          <input
            type="range"
            :value="playerStore.currentTime"
            :max="simulationStore.totalDuration"
            step="0.1"
            class="timeline-slider"
            @input="handleTimelineInput"
          >
        </div>
      </div>

      <div class="time-label end">
        {{ totalTimeLabel }}
      </div>
    </div>

    <div class="controls-right">
      <div class="speed-control">
        <span class="speed-label">速度</span>
        <div class="speed-buttons">
          <button
            v-for="speed in playerStore.speedOptions"
            :key="speed"
            class="speed-btn"
            :class="{ active: playerStore.playbackSpeed === speed }"
            @click="playerStore.setSpeed(speed)"
          >
            {{ speed }}x
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.player-controls {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 14px 20px;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  border-radius: 12px;
  border: 1px solid rgba(59, 130, 246, 0.2);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

.controls-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.play-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: none;
  background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
  color: white;
  font-size: 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  box-shadow: 0 2px 10px rgba(59, 130, 246, 0.4);

  &:hover {
    transform: scale(1.08);
    box-shadow: 0 4px 15px rgba(59, 130, 246, 0.5);
  }

  &:active {
    transform: scale(0.95);
  }
}

.reset-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 59, 0.6);
  color: #94a3b8;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;

  &:hover {
    border-color: #3b82f6;
    color: #e2e8f0;
    background: rgba(59, 130, 246, 0.2);
  }
}

.timeline-section {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
}

.time-label {
  font-size: 13px;
  font-family: 'JetBrains Mono', monospace;
  color: #e2e8f0;
  min-width: 50px;

  &.end {
    text-align: right;
    color: #64748b;
  }
}

.timeline-wrapper {
  flex: 1;
}

.timeline-track {
  position: relative;
  height: 6px;
  border-radius: 3px;
  background: rgba(30, 41, 59, 0.8);
}

.timeline-fill {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #3b82f6 0%, #06b6d4 100%);
  pointer-events: none;
}

.timeline-slider {
  position: absolute;
  top: 50%;
  left: 0;
  width: 100%;
  transform: translateY(-50%);
  appearance: none;
  background: transparent;
  cursor: pointer;

  &::-webkit-slider-thumb {
    appearance: none;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: white;
    border: 3px solid #3b82f6;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
    transition: transform 0.15s;

    &:hover {
      transform: scale(1.3);
    }
  }

  &::-moz-range-thumb {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: white;
    border: 3px solid #3b82f6;
    cursor: pointer;
  }
}

.controls-right {
  display: flex;
  align-items: center;
}

.speed-control {
  display: flex;
  align-items: center;
  gap: 10px;
}

.speed-label {
  font-size: 12px;
  color: #94a3b8;
}

.speed-buttons {
  display: flex;
  gap: 4px;
  background: rgba(15, 23, 42, 0.6);
  padding: 3px;
  border-radius: 6px;
}

.speed-btn {
  padding: 4px 8px;
  border: none;
  background: transparent;
  color: #64748b;
  font-size: 11px;
  font-weight: 500;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s;

  &.active {
    background: #3b82f6;
    color: white;
  }

  &:hover:not(.active) {
    color: #e2e8f0;
    background: rgba(59, 130, 246, 0.2);
  }
}
</style>
