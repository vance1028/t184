import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const usePlayerStore = defineStore('player', () => {
  const currentTime = ref(0)
  const isPlaying = ref(false)
  const playbackSpeed = ref(1)
  const selectedSubbasinId = ref<string | null>(null)
  const selectedRiverId = ref<string | null>(null)
  const selectedDepressionId = ref<string | null>(null)

  const speedOptions = [1, 2, 5, 10, 20, 30, 60]

  function play() {
    isPlaying.value = true
  }

  function pause() {
    isPlaying.value = false
  }

  function togglePlay() {
    isPlaying.value = !isPlaying.value
  }

  function setTime(time: number) {
    currentTime.value = Math.max(0, time)
  }

  function reset() {
    currentTime.value = 0
    isPlaying.value = false
  }

  function setSpeed(speed: number) {
    playbackSpeed.value = speed
  }

  function selectSubbasin(id: string | null) {
    selectedSubbasinId.value = id
    selectedRiverId.value = null
    selectedDepressionId.value = null
  }

  function selectRiver(id: string | null) {
    selectedRiverId.value = id
    selectedSubbasinId.value = null
    selectedDepressionId.value = null
  }

  function selectDepression(id: string | null) {
    selectedDepressionId.value = id
    selectedSubbasinId.value = null
    selectedRiverId.value = null
  }

  const hasSelection = computed(() => {
    return selectedSubbasinId.value || selectedRiverId.value || selectedDepressionId.value
  })

  return {
    currentTime,
    isPlaying,
    playbackSpeed,
    speedOptions,
    selectedSubbasinId,
    selectedRiverId,
    selectedDepressionId,
    hasSelection,
    play,
    pause,
    togglePlay,
    setTime,
    reset,
    setSpeed,
    selectSubbasin,
    selectRiver,
    selectDepression,
  }
})
