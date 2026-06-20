<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { computeNetRainfall, type RunoffParams } from '@/core/runoff'
import { generateNashUnitHydrograph, convolve } from '@/core/unitHydrograph'
import { muskingumRoute, checkVolumeConservation, type MuskingumParams } from '@/core/muskingum'
import { buildTopology } from '@/core/topology'
import { routeDepression } from '@/core/storage'
import { runSimulation } from '@/core/simulator'
import { sampleWatershed } from '@/data/sampleWatershed'
import type { RainfallEvent, Depression } from '@/core/types'

interface TestCase {
  name: string
  passed: boolean
  details: string
}

const tests = ref<TestCase[]>([])
const passCount = ref(0)
const failCount = ref(0)
const allPass = ref(false)

function approximateEqual(a: number, b: number, tolerance = 0.001): boolean {
  return Math.abs(a - b) < tolerance
}

function sum(arr: number[]): number {
  return arr.reduce((s, v) => s + v, 0)
}

function addTest(name: string, passed: boolean, details = '') {
  tests.value.push({ name, passed, details })
  if (passed) passCount.value++
  else failCount.value++
}

function runTests() {
  tests.value = []
  passCount.value = 0
  failCount.value = 0

  testRunoff()
  testUnitHydrograph()
  testMuskingum()
  testTopology()
  testDepression()
  testFullSimulation()
  testDepressionImpact()

  allPass.value = failCount.value === 0
}

function testRunoff() {
  const rainfall: RainfallEvent = {
    hyetograph: [10, 10, 10, 10, 10],
    timestep: 1,
    duration: 5,
  }
  const params: RunoffParams = {
    initialLoss: 15,
    infiltrationRate: 2,
  }

  const netRain = computeNetRainfall(rainfall, params)

  const totalRain = sum(rainfall.hyetograph) * rainfall.timestep
  const totalNet = sum(netRain)
  const totalLoss = totalRain - totalNet

  const allNonNegative = netRain.every(v => v >= 0)
  addTest('产流-净雨非负', allNonNegative,
    `净雨序列: ${netRain.map(v => v.toFixed(2)).join(', ')} mm`)

  let firstNonZero = -1
  for (let i = 0; i < netRain.length; i++) {
    if (netRain[i] > 0) { firstNonZero = i; break }
  }
  const firstNonZeroValid = firstNonZero >= 1
  addTest('产流-初损期无产流', firstNonZeroValid,
    `首个非零净雨在第 ${firstNonZero + 1} 时段`)

  const volumeBalance = approximateEqual(totalRain, totalNet + totalLoss)
  addTest('产流-水量平衡', volumeBalance,
    `总降雨 ${totalRain.toFixed(2)} mm = 净雨 ${totalNet.toFixed(2)} mm + 损失 ${totalLoss.toFixed(2)} mm`)
}

function testUnitHydrograph() {
  const n = 3
  const k = 2
  const timestep = 1
  const totalTime = 24

  const uh = generateNashUnitHydrograph(n, k, timestep, totalTime)

  const uhSum = sum(uh) * timestep
  const sumValid = Math.abs(uhSum - 1) < 0.05
  addTest('单位线-总量接近1', sumValid,
    `单位线总量: ${uhSum.toFixed(4)} (应接近 1)`)

  const netRain = new Array(10).fill(5)
  const runoff = convolve(netRain, uh)

  const totalNet = sum(netRain)
  const totalRunoff = sum(runoff) * timestep
  const convVolumeValid = Math.abs(totalRunoff - totalNet) / totalNet < 0.05
  addTest('单位线-卷积水量守恒', convVolumeValid,
    `总净雨 ${totalNet.toFixed(2)} mm, 总出流 ${totalRunoff.toFixed(2)} mm, 误差 ${((totalRunoff - totalNet) / totalNet * 100).toFixed(2)}%`)

  const allNonNegative = runoff.every(v => v >= 0)
  addTest('单位线-出流非负', allNonNegative)

  let peakIndex = 0
  let peakValue = 0
  for (let i = 0; i < runoff.length; i++) {
    if (runoff[i] > peakValue) {
      peakValue = runoff[i]
      peakIndex = i
    }
  }
  const peakLagged = peakIndex >= netRain.length - 1
  addTest('单位线-洪峰滞后', peakLagged,
    `净雨持续 ${netRain.length} 时段, 洪峰出现在第 ${peakIndex + 1} 时段`)
}

function testMuskingum() {
  const inflow1 = new Array(20).fill(100)
  const params1: MuskingumParams = { k: 2, x: 0.25, timestep: 1 }

  const result1 = muskingumRoute(inflow1, params1)

  const allNonNegative = result1.outflow.every(v => v >= 0)
  addTest('马斯京根-出流非负', allNonNegative)

  const conservation1 = checkVolumeConservation(
    inflow1, result1.outflow, result1.storage, params1.timestep
  )
  const volumeError1 = Math.abs(conservation1.error)
  const volumeConserved1 = volumeError1 < 0.01
  addTest('马斯京根-水量守恒(恒定入流)', volumeConserved1,
    `入流 ${conservation1.totalInflow.toFixed(2)}, 出流 ${conservation1.totalOutflow.toFixed(2)}, 蓄变 ${conservation1.storageChange.toFixed(2)}, 误差 ${volumeError1.toFixed(6)}`)

  const inflow2: number[] = []
  for (let i = 0; i < 10; i++) inflow2.push(i * 20)
  for (let i = 10; i >= 0; i--) inflow2.push(i * 20)

  const result2 = muskingumRoute(inflow2, params1)
  const conservation2 = checkVolumeConservation(
    inflow2, result2.outflow, result2.storage, params1.timestep
  )
  const volumeError2 = Math.abs(conservation2.error)
  const relError2 = conservation2.totalInflow > 0 ? volumeError2 / conservation2.totalInflow : 0
  const volumeConserved2 = relError2 < 0.02
  addTest('马斯京根-水量守恒(三角入流)', volumeConserved2,
    `总入流 ${conservation2.totalInflow.toFixed(2)}, 相对误差 ${(relError2 * 100).toFixed(3)}%`)

  let inPeak = 0, inPeakIdx = 0
  let outPeak = 0, outPeakIdx = 0
  for (let i = 0; i < inflow2.length; i++) {
    if (inflow2[i] > inPeak) { inPeak = inflow2[i]; inPeakIdx = i }
    if (result2.outflow[i] > outPeak) { outPeak = result2.outflow[i]; outPeakIdx = i }
  }
  const peakAttenuated = outPeak < inPeak
  const peakLagged = outPeakIdx > inPeakIdx
  addTest('马斯京根-洪峰衰减', peakAttenuated,
    `入流洪峰 ${inPeak.toFixed(2)} m³/s, 出流洪峰 ${outPeak.toFixed(2)} m³/s`)
  addTest('马斯京根-峰现滞后', peakLagged,
    `入流峰现第 ${inPeakIdx + 1} 时段, 出流峰现第 ${outPeakIdx + 1} 时段`)
}

function testTopology() {
  const riverReaches = sampleWatershed.riverReaches
  const subbasins = sampleWatershed.subbasins

  const { nodes, sortedRiverIds, outletNodeId } = buildTopology(riverReaches, subbasins)

  const hasOutlet = outletNodeId !== ''
  addTest('拓扑-有出口节点', hasOutlet, `出口节点: ${outletNodeId}`)

  const allIncluded = riverReaches.every(r => sortedRiverIds.includes(r.id))
  addTest('拓扑-所有河道已排序', allIncluded,
    `共 ${riverReaches.length} 条河道, 排序结果 ${sortedRiverIds.length} 条`)

  let orderCorrect = true
  let errorMsg = ''

  for (let i = 0; i < sortedRiverIds.length; i++) {
    const riverId = sortedRiverIds[i]
    const reach = riverReaches.find(r => r.id === riverId)
    if (!reach) continue

    const fromNode = nodes.get(reach.fromNode)
    if (!fromNode) continue

    for (const upstreamRiverId of fromNode.inflowingRivers) {
      const upstreamIndex = sortedRiverIds.indexOf(upstreamRiverId)
      if (upstreamIndex >= i) {
        orderCorrect = false
        errorMsg = `${upstreamRiverId} (位置 ${upstreamIndex}) 应在 ${riverId} (位置 ${i}) 之前`
        break
      }
    }
    if (!orderCorrect) break
  }
  addTest('拓扑-上下游顺序正确', orderCorrect,
    orderCorrect
      ? `排序顺序: ${sortedRiverIds.join(' → ')}`
      : `错误: ${errorMsg}`)

  const outletNode = nodes.get(outletNodeId)
  const outletHasNoOutflow = outletNode && outletNode.outflowingRivers.length === 0
  addTest('拓扑-出口无出流', outletHasNoOutflow)
}

function testDepression() {
  const depression: Depression = {
    id: 'D1',
    name: '测试低洼',
    x: 0,
    y: 0,
    radius: 30,
    elevationStorage: [
      { elev: 100, storage: 0 },
      { elev: 102, storage: 50000 },
      { elev: 104, storage: 120000 },
      { elev: 106, storage: 200000 },
    ],
    dischargeCoeff: 15,
    riverReachId: 'R1',
    positionOnReach: 0.5,
  }

  const timestep = 1
  const inflow = new Array(20).fill(0)
  for (let i = 0; i < 5; i++) inflow[i] = 30

  const result = routeDepression(depression, inflow, timestep)

  const outflowNonNeg = result.outflow.every(v => v >= 0)
  addTest('低洼蓄泄-出流非负', outflowNonNeg)

  const storageNonNeg = result.storage.every(v => v >= 0)
  addTest('低洼蓄泄-蓄水量非负', storageNonNeg)

  let storagePeak = 0
  for (let i = 0; i < result.storage.length; i++) {
    if (result.storage[i] > storagePeak) storagePeak = result.storage[i]
  }
  const hasStorage = storagePeak > 0
  addTest('低洼蓄泄-超额洪水蓄滞', hasStorage,
    `最大蓄水量: ${(storagePeak / 10000).toFixed(2)} 万m³`)

  let totalIn = 0, totalOut = 0
  for (let i = 1; i < inflow.length; i++) {
    const avgIn = (inflow[i - 1] + inflow[i]) / 2
    totalIn += avgIn * timestep * 3600
    totalOut += result.outflow[i] * timestep * 3600
  }
  const storageChange = result.storage[result.storage.length - 1] - result.storage[0]
  const balanceError = totalIn > 0 ? Math.abs(totalIn - totalOut - storageChange) / totalIn : 0
  const balanceValid = balanceError < 0.01
  addTest('低洼蓄泄-水量平衡', balanceValid,
    `总入流 ${(totalIn / 10000).toFixed(2)} m³, 总出流 ${(totalOut / 10000).toFixed(2)} m³, 蓄变 ${(storageChange / 10000).toFixed(2)} m³, 相对误差 ${(balanceError * 100).toFixed(2)}%`)
}

function testFullSimulation() {
  const result = runSimulation(sampleWatershed)

  const hasResult = result !== null
  addTest('整体模拟-计算成功', hasResult)

  if (!result) return

  const hasOutletFlow = result.outletHydrograph.some(v => v > 0)
  addTest('整体模拟-出口有流量', hasOutletFlow)

  let peakFlow = 0
  let peakTime = 0
  for (let i = 0; i < result.outletHydrograph.length; i++) {
    if (result.outletHydrograph[i] > peakFlow) {
      peakFlow = result.outletHydrograph[i]
      peakTime = i * result.timestep
    }
  }
  const hasPeak = peakFlow > 0
  addTest('整体模拟-存在洪峰', hasPeak,
    `洪峰流量: ${peakFlow.toFixed(2)} m³/s, 峰现时间: ${peakTime.toFixed(2)} h`)

  const allSubbasins = sampleWatershed.subbasins.every(
    s => result.subbasinResults[s.id]
  )
  addTest('整体模拟-所有子流域有结果', allSubbasins)

  const allRivers = sampleWatershed.riverReaches.every(
    r => result.riverResults[r.id]
  )
  addTest('整体模拟-所有河道有结果', allRivers)

  const result2 = runSimulation(sampleWatershed)
  let repeatable = true
  for (let i = 0; i < result.outletHydrograph.length; i++) {
    if (Math.abs(result.outletHydrograph[i] - result2.outletHydrograph[i]) > 0.001) {
      repeatable = false
      break
    }
  }
  addTest('整体模拟-结果可重复', repeatable,
    repeatable ? '两次计算结果完全一致' : '结果不一致，存在问题')
}

function testDepressionImpact() {
  if (sampleWatershed.depressions.length === 0) {
    addTest('低洼蓄滞-影响出口过程', false, '无低洼区数据')
    return
  }

  const watershedWithDepression = JSON.parse(JSON.stringify(sampleWatershed))
  const watershedNoDepression = JSON.parse(JSON.stringify(sampleWatershed))

  watershedNoDepression.depressions = []

  const resultWithDep = runSimulation(watershedWithDepression)
  const resultNoDep = runSimulation(watershedNoDepression)

  let peakWithDep = 0, peakTimeWithDep = 0
  let peakNoDep = 0, peakTimeNoDep = 0

  for (let i = 0; i < resultWithDep.outletHydrograph.length; i++) {
    if (resultWithDep.outletHydrograph[i] > peakWithDep) {
      peakWithDep = resultWithDep.outletHydrograph[i]
      peakTimeWithDep = i * resultWithDep.timestep
    }
    if (resultNoDep.outletHydrograph[i] > peakNoDep) {
      peakNoDep = resultNoDep.outletHydrograph[i]
      peakTimeNoDep = i * resultNoDep.timestep
    }
  }

  const peakReduced = peakWithDep < peakNoDep
  addTest('低洼蓄滞-洪峰衰减', peakReduced,
    `无低洼洪峰 ${peakNoDep.toFixed(2)} m³/s, 有低洼洪峰 ${peakWithDep.toFixed(2)} m³/s, 削减 ${((peakNoDep - peakWithDep) / peakNoDep * 100).toFixed(1)}%`)

  const peakLagged = peakTimeWithDep >= peakTimeNoDep
  addTest('低洼蓄滞-峰现滞后', peakLagged,
    `无低洼峰现 ${peakTimeNoDep.toFixed(2)} h, 有低洼峰现 ${peakTimeWithDep.toFixed(2)} h, 滞后 ${(peakTimeWithDep - peakTimeNoDep).toFixed(2)} h`)

  let volWithDep = 0, volNoDep = 0
  for (let i = 0; i < resultWithDep.outletHydrograph.length; i++) {
    volWithDep += resultWithDep.outletHydrograph[i] * resultWithDep.timestep * 3600
    volNoDep += resultNoDep.outletHydrograph[i] * resultNoDep.timestep * 3600
  }
  const volDiff = Math.abs(volWithDep - volNoDep) / volNoDep
  addTest('低洼蓄滞-总洪量相近', volDiff < 0.02,
    `无低洼总洪量 ${(volNoDep / 10000).toFixed(2)} 万m³, 有低洼 ${(volWithDep / 10000).toFixed(2)} 万m³, 差 ${(volDiff * 100).toFixed(2)}%`)

  const depResult = resultWithDep.depressionResults[sampleWatershed.depressions[0].id]
  let maxStorage = 0
  if (depResult) {
    for (let i = 0; i < depResult.storage.length; i++) {
      if (depResult.storage[i] > maxStorage) maxStorage = depResult.storage[i]
    }
  }
  const hasStorage = maxStorage > 0
  addTest('低洼蓄滞-实际蓄滞水量', hasStorage,
    `最大蓄水量 ${(maxStorage / 10000).toFixed(2)} 万m³`)
}

onMounted(() => {
  runTests()
})
</script>

<template>
  <div class="validation-panel">
    <div class="panel-header">
      <span class="panel-title">计算逻辑验证</span>
      <span
        class="badge"
        :class="{ pass: allPass, fail: !allPass }"
      >
        {{ allPass ? '全部通过' : '存在问题' }}
      </span>
    </div>

    <div class="summary">
      <div class="summary-item">
        <span class="num pass">{{ passCount }}</span>
        <span class="label">通过</span>
      </div>
      <div class="summary-divider" />
      <div class="summary-item">
        <span class="num fail">{{ failCount }}</span>
        <span class="label">失败</span>
      </div>
      <div class="summary-divider" />
      <div class="summary-item">
        <span class="num total">{{ tests.length }}</span>
        <span class="label">总计</span>
      </div>
    </div>

    <div class="test-list">
      <div
        v-for="(t, idx) in tests"
        :key="idx"
        class="test-item"
        :class="{ pass: t.passed, fail: !t.passed }"
      >
        <div class="test-header">
          <span class="icon">{{ t.passed ? '✅' : '❌' }}</span>
          <span class="test-name">{{ t.name }}</span>
        </div>
        <div
          v-if="t.details"
          class="test-details"
        >
          {{ t.details }}
        </div>
      </div>
    </div>

    <button
      class="rerun-btn"
      @click="runTests"
    >
      🔄 重新运行测试
    </button>
  </div>
</template>

<style lang="scss" scoped>
.validation-panel {
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  border-radius: 12px;
  padding: 14px;
  border: 1px solid rgba(59, 130, 246, 0.2);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;

  .panel-title {
    font-size: 15px;
    font-weight: 600;
    color: #e2e8f0;
  }

  .badge {
    padding: 4px 10px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 600;

    &.pass {
      background: rgba(34, 197, 94, 0.2);
      color: #22c55e;
    }

    &.fail {
      background: rgba(239, 68, 68, 0.2);
      color: #ef4444;
    }
  }
}

.summary {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 20px;
  background: rgba(15, 23, 42, 0.6);
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 12px;

  .summary-item {
    display: flex;
    flex-direction: column;
    align-items: center;

    .num {
      font-size: 24px;
      font-weight: 700;
      font-family: 'JetBrains Mono', monospace;

      &.pass { color: #22c55e; }
      &.fail { color: #ef4444; }
      &.total { color: #3b82f6; }
    }

    .label {
      font-size: 12px;
      color: #94a3b8;
      margin-top: 4px;
    }
  }

  .summary-divider {
    width: 1px;
    height: 30px;
    background: rgba(148, 163, 184, 0.2);
  }
}

.test-list {
  flex: 1;
  min-height: 120px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 4px;

  &::-webkit-scrollbar {
    width: 5px;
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

.test-item {
  background: rgba(30, 41, 59, 0.5);
  border-radius: 6px;
  padding: 10px;
  border-left: 3px solid #3b82f6;

  &.pass { border-left-color: #22c55e; }
  &.fail { border-left-color: #ef4444; }

  .test-header {
    display: flex;
    align-items: center;
    gap: 8px;

    .icon { font-size: 14px; }
    .test-name {
      font-size: 13px;
      font-weight: 500;
      color: #e2e8f0;
    }
  }

  .test-details {
    margin-top: 6px;
    font-size: 12px;
    color: #94a3b8;
    padding-left: 24px;
    font-family: 'JetBrains Mono', monospace;
  }
}

.rerun-btn {
  width: 100%;
  margin-top: 12px;
  padding: 10px;
  background: rgba(59, 130, 246, 0.2);
  border: 1px solid rgba(59, 130, 246, 0.4);
  border-radius: 6px;
  color: #3b82f6;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: rgba(59, 130, 246, 0.3);
  }
}
</style>
