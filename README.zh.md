<div align="center">

# GaitLab

**基于临床与生物力学文献的步态障碍轨迹分析与实时视频追踪模拟器**

[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-3-FF3E00?logo=svelte&logoColor=white)](https://kit.svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Bun](https://img.shields.io/badge/Bun-1.5-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Pose_WASM-0097A7?logo=google&logoColor=white)](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](./LICENSE)

<p>
  <a href="./README.md">English</a> · <a href="./README.ko.md">한국어</a> · <a href="./README.ja.md">日本語</a> · <strong>简体中文</strong>
</p>

<p>
  集 <strong>平地 · 上坡 · 上楼</strong> 前向运动学模拟与<br/>
  <strong>浏览器本地零上传（Zero-Upload）MediaPipe 2D/3D 步态视频分析</strong> 于一体的工作台。
</p>

</div>

---

## Live Demo

### 1. 实时解剖学模拟器（平地 · 上坡 · 上楼）
> 基于 Winter (2009)、Perry & Burnfield (2010)、Lay (2006)、McIntosh (2006)、McFadyen & Winter (1988) 与 Riener (2002) 的前向运动学模型。实时可视化 **骨盆、腰椎/躯干、大腿、髋关节、膝关节与踝关节** 角度、地面反作用力（GRF）矢量、轨迹残影及 Rancho 8相 / McFadyen & Winter 5相周期。

![GaitLab 模拟器演示 — 平地、上坡、上楼](./docs/assets/zh/demo-simulator.gif)

### 2. 真实临床视频 2D/3D 关节点与轨迹实时追踪（Zero-Upload）
> 所有视频推理均在浏览器本地 **MediaPipe Pose WASM** 中完成，不会上传至任何外部服务器。以下演示为 **NIH Clinical Center (FAB Lab)** 公共领域蹲伏步态（Crouch Gait）临床实拍视频的追踪结果。

![GaitLab 真实临床视频追踪演示](./docs/assets/zh/demo-video-tracking.gif)

### 3. 实时步态轨迹环与同步时序波形（`cm` / `°`）
> 在以骨盆为参考的 **足尖/踝关节 2D 轨迹环** 上叠加 **绿色虚线正常目标轨迹与矫正方向箭头（`+cm`, `▲+cm`）**，同步展示上楼 **世界空间高度曲线** 以及包含正常 MTC 参考带（`1.2–2.0 cm`）的 **实时时序波形**。

![GaitLab 实时轨迹环与波形演示](./docs/assets/zh/demo-charts-live.gif)

### 4. 临床三关节运动学 · 足尖离地间隙 (MTC) · 协调环（`0–100% GC`）
> 基于 **Rancho Los Amigos 8相** 对齐的 **髋、膝、踝同步曲线**、`±1SD` 偏离阴影与峰值矫正箭头（`▲+°` / `▼−°`）、**实测 L/R-TO 虚线**、**摆动中期 MTC 周期** 以及 **Hip–Knee 协调环（Cyclogram）**。

![GaitLab 三关节运动学、MTC 与协调环演示](./docs/assets/zh/demo-kinematics-stack.gif)

### 5. 盲法逆向鉴别筛查与正常目标矫正指南
> 在不读取 `presetId` 的前提下，仅凭实测时空与运动学指标盲推 **8 种模式**（正常、帕金森、偏瘫、蹲伏、跨阈、疼痛性、共济失调、肌少症缓行），输出 **Baker (2009) GPS 评分**、**证据指标核查表**、**量化矫正差值（Δ）表与康复建议**。

![GaitLab 逆向鉴别筛查与矫正指南演示](./docs/assets/zh/demo-inference-guide.gif)

---

## 核心功能

- **6 大步态障碍模式与严重程度调节（`25%–100%`）**
  - 正常 (`normal`)、帕金森 (`parkinson`)、偏瘫 (`hemiplegic`)、跨阈/垂足 (`steppage`)、疼痛性 (`antalgic`)、共济失调 (`ataxic`)
- **3 类地形环境模拟**
  - **平地 (`level`)**: Rancho Los Amigos 8相、Winter 正常 `±1SD` 参考带、MTC `1.2–2.0 cm` 基准带
  - **上坡 (`incline`)**: `2°–20°`（`% grade`）坡度实时调节，坡面接触对齐与垂直爬升速度
  - **上楼 (`stairs`)**: `踏步高 14–22 cm` · `踏面深 25–34 cm` 可调，逐级踏面锚定、鼻端高亮、McFadyen & Winter 5相（`WA/PU/FCn/FCl/FP`）
- **实时 5 关节角度与人体节段长度定制**
  - 调整 `身高 (cm)`、`大腿 (cm)`、`小腿 (cm)`、`脚长 (mm)` 时通过倒立摆共振缩放联动步幅、步频与轨迹环
  - 自动防重叠的 **骨盆倾斜 · 腰椎/躯干 · 大腿 · 髋 · 膝 · 踝** 角度弧线与遥测 HUD
- **多角度实拍视频分析（零上传）**
  - `自动` / `侧面` / `正面` / `背面` / `斜向` 视角判定 + MediaPipe 3D `worldLandmarks` 解剖坐标系旋转校正
  - 可选 `Lite` / `Full` / `Heavy` 模型，全帧 `IMAGE` 模式 + `numPoses: 3` 防止多人场景目标跳变
  - 逐帧局部地面/尺度校准与 2 阶零相位巴特沃斯低通滤波（`filtfilt`）
- **盲法逆向鉴别、Baker (2009) GPS 与年龄 × 性别 × BMI 标准化**
  - 集成 **Bohannon (2011)** 年龄×性别步速常模、**Hof (1996)** 无量纲缩放（$Fr, \hat{v}, \hat{s}, \hat{f}$）、**DeVita (2000)** 老龄踝关节推进力衰减、**Öberg/Cho/Kerrigan** 性别差异、**Browning/Messier** 高 BMI 步宽增大与相对膝负荷系数
  - **50 岁以上 AWGS 2019 (`< 1.0 m/s`) / EWGSOP2 (`≤ 0.8 m/s`)** 步速预警与跌倒风险分级
- **正常目标轨迹叠加与量化矫正路线**
  - 运动舞台（模拟器与实拍视频均支持）叠加 **绿色虚线正常目标轨迹** 与相位匹配引导线
  - 轨迹环前伸/抬高矫正箭头（`+cm`, `▲/▼ cm`）与三关节曲线 `±1SD` 偏离阴影
- **30 种语言按需加载与 RTL 支持**
  - `ko · en · ja · zh · zh-TW · es · fr · de · it · pt · ru · ar(RTL) · hi · id · vi · th · tr · pl · nl · sv · uk · cs · ro · hu · el · he(RTL) · da · fi · no · ms`
  - 顶部下拉框即时切换界面、画布坐标轴、关节标签、逆向鉴别报告与矫正指南（支持 `localStorage` 与 `?lang=`）
- **自适应/响应式 UI 与 WCAG 2.1 AA 无障碍支持**
  - `viewport-fit=cover`、安全区适配、`100dvh`、触控端 `44px` 点击目标、`prefers-contrast: more`、`forced-colors: active`、`prefers-reduced-motion`
  - 语义化 `h1 → h2 → h3` 标题层级、跳转正文链接、`:focus-visible` 焦点环、弹窗焦点陷阱与 `Escape` 焦点恢复、LTR/RTL 方向键漫游导航、`aria-live` 实时播报

---

## 临床与生物力学文献依据

所有参考数值、步态分期与常模曲线均源自同行评审论文与经典临床教材。完整列表与 DOI/PMID 请参见 [`docs/README.md`](./docs/README.md)。

| 文档 | 核心内容 | 主要文献 |
| :--- | :--- | :--- |
| [01. 正常步态生物力学](./docs/01-normal-gait-biomechanics.md) | Rancho 8相、Winter 正常角度、MTC、Robinson SI、Zeni HS/TO | Perry & Burnfield (2010), Winter (2009), Zeni (2008), Begg (2007) |
| [02. 步态障碍病理生理](./docs/02-pathological-gait-disorders.md) | 6 种病理步态定量指标与鉴别矩阵 | Pirker (2017), Mirelman (2019), Balaban (2014), Ilg (2020, 2024) |
| [03. 视频姿态验证与数据集](./docs/03-video-pose-validation-and-datasets.md) | 2D/3D 无标记误差基准与公开数据集（GAVD, GAIT-IT） | Kidziński (2020), Stenum (2021), Washabaugh (2022), Uhlrich (2023) |
| [04. 参考文献与 v2 路线图](./docs/04-references-and-clinical-roadmap.md) | 27 篇已核验文献目录与演进路线 | 汇总 |
| [05. 上坡与上楼生物力学](./docs/05-incline-and-stair-biomechanics.md) | 上坡角度适应、上楼 5相（`WA/PU/FCn/FCl/FP`）、踏面鼻端间隙 | Lay (2006), McIntosh (2006), McFadyen & Winter (1988), Riener (2002) |
| [06. 年龄·性别·体型与逆向模型](./docs/06-age-sex-body-gait-variations.md) | 年龄×性别步速、BMI·Hof 无量纲标准化、8 模式逆向筛查与 GPS | Bohannon (2011), DeVita (2000), Cho (2004), Hof (1996), Browning (2007), Baker (2009) |

---

## 快速开始 (Quick Start)

需要 [Bun](https://bun.sh/) 1.2 及以上版本。运行 `bun install` 时，`postinstall` 脚本会自动将 MediaPipe WASM 文件复制到 `static/wasm/`。

```bash
git clone https://github.com/JAICHANGPARK/open-gait-analysis.git
cd open-gait-analysis

bun install          # 安装依赖并自动复制 MediaPipe WASM
bun run dev          # 启动开发服务器 (http://localhost:5173)
```

### 测试 · 静态检查 · 构建

```bash
bun test             # 34 项单元测试（生物力学、3D 多视角、地形、BMI/Hof、30 语言、a11y）
bun run check        # svelte-kit sync && svelte-check (0 errors, 0 warnings)
bun run build        # 生产构建（按语言分包懒加载）
bun run preview      # 本地预览生产构建
```

### 公开步态数据集 (GAVD) 索引查询 CLI

```bash
bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10
```

---

## 项目结构

```text
open-gait-analysis/
├── README.md                      # English（默认）
├── README.ko.md                   # 한국어
├── README.ja.md                   # 日本語
├── README.zh.md                   # 简体中文
├── docs/                          # 临床生物力学文献库与多语言演示 GIF
│   ├── assets/
│   │   ├── en/                    # 英文演示 GIF（5 个）
│   │   ├── ko/                    # 韩文演示 GIF（5 个）
│   │   ├── ja/                    # 日文演示 GIF（5 个）
│   │   └── zh/                    # 简体中文演示 GIF（5 个）
│   └── 01..06-*.md                # 同行评审文献文档
├── scripts/
│   └── fetch_gavd_index.ts        # GAVD 公开数据集 URL 筛选脚本
├── src/
│   ├── lib/
│   │   ├── components/            # 舞台、逆向筛查面板、矫正指南、波形与运动学图表
│   │   ├── gait/                  # 纯 TS 生物力学引擎 + 34 项单元测试
│   │   ├── i18n/                  # 30 语言懒加载 JSON 包与 RTL 支持
│   │   └── ui/a11y.ts             # 焦点陷阱与 LTR/RTL 漫游导航辅助工具
│   └── routes/                    # +page.svelte / layout.css
└── static/samples/                # 开源协议真实步态示例视频（SAR 1:1）
```

---

## 内置示例视频授权

`static/samples/` 中的实拍视频由开放获取/公共领域素材转换为方形像素（`SAR 1:1`）H.264 MP4。完整来源见 [`static/samples/ATTRIBUTION.md`](./static/samples/ATTRIBUTION.md)。

- **`outdoor-multiangle.mp4`** — Wikimedia Commons (*Walking in the sands*, **CC BY 3.0**)
- **`nih-crouch-gait-lr.mp4`**, **`nih-crouch-gait-rl.mp4`** — NIH Clinical Center, Functional & Applied Biomechanics Section (**Public Domain**)
- **`parkinson-outdoor-rear.mp4`**, **`parkinson-acoustic-cue.mp4`** — Wikimedia Commons (*Cueing for Levodopa-Induced Dyskinesias in Parkinson's Disease*, **CC BY 4.0**)
- **`parkinsonism-walker-hallway.mp4`** — *BMC Neurology* (2013, POLG1 帕金森综合征助行器步态, **CC BY 2.0**)
- **`exoskeleton-rehab-gait.mp4`** — Wikimedia Commons (*Exoskeleton testing*, **CC BY 2.0**)

---

## 医疗与合规声明

> **注意**：本软件及其分析结果仅用于 **教学、科研与临床辅助参考**，并非 NMPA / MFDS / FDA 认证医疗器械，也不能替代正式医学诊断。单目视频姿态估计存在透视误差、遮挡与旋转估算局限；在做出临床诊断或治疗决策前，请结合基于反光标记点的 3D 光学动作捕捉与测力台数据进行交叉验证。

## License

源代码以 [MIT License](./LICENSE) 协议开源发布。
