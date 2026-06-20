## 1. 架构设计

```mermaid
graph TB
    subgraph "表现层 (Vue3 Components)"
        A1["流域示意图 (Canvas)"]
        A2["图表区 (Charts)"]
        A3["参数控制面板"]
        A4["播放控制栏"]
    end

    subgraph "状态管理层 (Pinia)"
        B1["流域数据 Store"]
        B2["计算结果 Store"]
        B3["播放状态 Store"]
    end

    subgraph "计算内核 (Pure Functions)"
        C1["产流模块\n(初损+下渗)"]
        C2["单位线汇流模块"]
        C3["马斯京根演算模块"]
        C4["低洼蓄泄模块"]
        C5["河网拓扑调度"]
    end

    subgraph "数据层"
        D1["示例流域数据"]
        D2["类型定义"]
    end

    A1 --> B2
    A2 --> B2
    A3 --> B1
    A4 --> B3
    B1 --> C5
    C5 --> C1
    C5 --> C2
    C5 --> C3
    C5 --> C4
    C5 --> B2
    D1 --> B1
    D2 --> C1
    D2 --> C2
```

## 2. 技术选型

- **前端框架**：Vue 3 + TypeScript + Composition API
- **构建工具**：Vite 5.x
- **状态管理**：Pinia
- **图表库**：Chart.js（轻量、易于定制）
- **样式方案**：SCSS + CSS 变量
- **Canvas 渲染**：原生 Canvas 2D API
- **开发服务器端口**：7768

## 3. 目录结构

```
src/
├── core/                     # 计算内核（纯逻辑，与UI无关）
│   ├── types.ts              # 类型定义
│   ├── runoff.ts             # 产流计算（初损+下渗）
│   ├── unitHydrograph.ts     # 单位线汇流
│   ├── muskingum.ts          # 马斯京根河道演算
│   ├── storage.ts            # 低洼区蓄泄
│   ├── topology.ts           # 河网拓扑排序
│   └── simulator.ts          # 总调度入口
├── data/
│   └── sampleWatershed.ts    # 示例流域数据
├── stores/
│   ├── watershed.ts          # 流域参数 store
│   ├── simulation.ts         # 计算结果 store
│   └── player.ts             # 播放控制 store
├── components/
│   ├── WatershedCanvas.vue   # 流域示意图 Canvas
│   ├── ChartPanel.vue        # 图表面板
│   ├── RainfallChart.vue     # 降雨柱状图
│   ├── HydrographChart.vue   # 洪水过程线图
│   ├── ParamPanel.vue        # 参数控制面板
│   ├── PlayerControls.vue    # 播放控制栏
│   └── FeatureValues.vue     # 特征值展示
├── App.vue
└── main.ts
```

## 4. 计算内核模块设计

### 4.1 产流模块 (runoff.ts)

**输入**：降雨过程线、初损、下渗参数
**输出**：净雨过程线

**算法**：
- 初损法：降雨初期填洼、截留等初损，扣完后才开始产流
- 下渗法：霍顿下渗公式或简化的指数下渗，逐时段扣损
- 时段单位：小时，支持自定义时段长

### 4.2 单位线汇流模块 (unitHydrograph.ts)

**输入**：净雨过程、单位线（时段单位线）
**输出**：子流域出流过程

**算法**：
- 瞬时单位线转换为时段单位线
- 净雨乘单位线线性叠加（卷积）
- 支持纳希瞬时单位线生成

### 4.3 马斯京根演算模块 (muskingum.ts)

**输入**：入流过程、K值、x值、时段长
**输出**：出流过程

**算法**：
- 马斯京根流量演算法：O(t) = C1·I(t) + C2·I(t-1) + C3·O(t-1)
- 验证洪量守恒（考虑河槽蓄量变化）

### 4.4 低洼蓄泄模块 (storage.ts)

**输入**：入流过程、水位-库容曲线、泄流曲线
**输出**：出流过程、水位过程、蓄量过程

**算法**：
- 水量平衡：入流 - 出流 = 蓄量变化
- 由蓄量查水位，由水位查出流能力
- 试算法求解

### 4.5 河网拓扑调度 (topology.ts + simulator.ts)

**功能**：
- 建立子流域-河道拓扑关系
- 拓扑排序（上游先算，下游后算）
- 汇合点流量叠加
- 逐段推进马斯京根演算
- 低洼区位置插入蓄泄计算

## 5. 数据模型

### 5.1 核心类型定义

```typescript
// 子流域
interface Subbasin {
  id: string;
  name: string;
  area: number;          // km²
  cn: number;            // SCS-CN 或自定义产流参数
  initialLoss: number;   // 初损 mm
  infiltrationRate: number; // 稳渗率 mm/h
  x: number; y: number;  // 示意图位置
  downstreamRiver: string; // 汇入的河道
}

// 河道段
interface RiverReach {
  id: string;
  name: string;
  length: number;        // km
  k: number;             // 马斯京根 K (h)
  x: number;             // 马斯京根 x
  fromNode: string;      // 起点
  toNode: string;        // 终点
  fromX: number; fromY: number;
  toX: number; toY: number;
}

// 低洼蓄水区
interface Depression {
  id: string;
  name: string;
  elevationStorage: Array<{elev: number; storage: number}>; // 水位-库容
  dischargeCapacity: number; // 最大下泄能力 m³/s
  riverReachId: string;  // 所在河道
  x: number; y: number;  // 示意图位置
  radius: number;
}

// 降雨过程
interface RainfallEvent {
  duration: number;      // 总时长 h
  timestep: number;      // 时段长 h
  hyetograph: number[];  // 雨强序列 mm/h
}

// 计算结果
interface SimulationResult {
  totalTimesteps: number;
  subbasinResults: Record<string, {netRain: number[]; outflow: number[]}>;
  riverResults: Record<string, {inflow: number[]; outflow: number[]; storage: number[]}>;
  depressionResults: Record<string, {inflow: number[]; outflow: number[]; waterLevel: number[]; storage: number[]}>;
  outletHydrograph: number[];
  peakFlow: number;
  peakTime: number;
  totalVolume: number;
}
```

### 5.2 拓扑结构

- 子流域 → 河道段（汇入关系）
- 河道段 → 下游河道段（串联关系）
- 低洼区 → 河道段（位置关系）
- 出口节点：最下游河道段终点

## 6. 性能与可验证性

### 6.1 计算验证

- 恒定净雨输入 → 验证单位线汇流形状合理
- 马斯京根演算 → 验证洪量守恒（入流总量 = 出流总量 + 河槽蓄量增量）
- 拓扑排序 → 验证上游计算完才计算下游
- 重复计算 → 同一输入结果完全一致

### 6.2 性能优化

- 计算在内核中纯函数执行，避免频繁响应式更新
- 参数变化后防抖重算（200ms）
- 动画基于 requestAnimationFrame，与计算解耦
- 大计算量时可考虑 Web Worker（初期不实现，预留接口）
