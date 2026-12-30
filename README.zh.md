<div align="center">

# GaitLab

**基于临床与生物力学文献的步态障碍轨迹分析与实时视频追踪模拟器**

[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-3-FF3E00?logo=svelte&logoColor=white)](https://kit.svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Bun](https://img.shields.io/badge/Bun-1.5-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Pose_WASM-0097A7?logo=google&logoColor=white)](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
[![ONNX Runtime Web](https://img.shields.io/badge/ONNX_Runtime_Web-RTMW3D--L_WebGPU-005CED?logo=onnx&logoColor=white)](https://onnxruntime.ai/)
[![GVHMR 3D](https://img.shields.io/badge/GVHMR-World_3D_Bridge-1E293B)](./python-bridge/README.md)
[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/JAICHANGPARK/open-gait-analysis/blob/main/python-bridge/GaitLab_GVHMR_Colab.ipynb)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](./LICENSE)

<p>
  <a href="./README.md">English</a> · <a href="./README.ko.md">한국어</a> · <a href="./README.ja.md">日本語</a> · <strong>简体中文</strong>
</p>

<p>
  集 <strong>平地 · 上坡 · 上楼</strong> 前向运动学模拟、<br/>
  <strong>5 引擎 2D/3D 步态视频分析</strong>（MediaPipe Lite/Full/Heavy · RTMW3D-L 133点 WebGPU/WASM · GVHMR World-Grounded 3D）、<br/>
  <strong>交互式 3D 运动舞台</strong> 与 <strong>临床试点标定及报告套件</strong> 于一体的工作台。
</p>

</div>

---

## Live Demo

### 宣传视频（1080p · 37秒）
> 完整展示参数化步态模拟器、交互式 3D 楼梯舞台、零上传真实临床视频左右分屏（`视频 | 3D 舞台`）、实时轨迹环与 Rancho 三关节运动学、盲测 8 模式鉴别筛查以及医院试点临床套件。

**[观看 / 下载宣传视频 — `promo-gaitlab.mp4` (1920×1080 · 30 fps · 3.9 MB)](./docs/assets/promo-gaitlab.mp4)**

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

### 6. 交互式 3D 运动舞台（`2D ↔ 3D` · 5 种视角预设 · 楼梯地形）
> 零依赖 Canvas 3D 渲染器（`stage3d.ts`），支持 360° 拖拽旋转、滚轮缩放与 5 种预设（**`3/4`, `Side 90°`, `Front`, `Rear`, `Top`**），渲染动态 3D 地面/楼梯网格、足部投影阴影、垂直 MTC 落线与 3D 绿色虚线正常目标环。

![GaitLab 交互式 3D 运动舞台演示](./docs/assets/zh/demo-3d-stage.gif)

### 7. 左右分屏视图（`视频分析 | 3D 运动舞台`）· RTMW3D-L 与地面标定
> **左侧（视频分析）** 展示 `parkinson-outdoor-rear.mp4`（**RTMW3D-L · WebGPU/WASM**）追踪与 **两点地面真实尺度标定及水平校正**（`3.00 m · -1.7°`），**右侧（3D 运动舞台）** 同步展示可切换 **`3/4`, `Side 90°`, `Rear`** 视角的 3D 世界姿态，方便左右直观对照。

![GaitLab 左右分屏 RTMW3D-L 地面标定与 3D 旋转演示](./docs/assets/zh/demo-rtmw3d-calibration.gif)

### 8. 医院试点临床套件（Perry · Baker MAP · MCID · 迷你趋势图 · A4 PDF）
> 端到端临床文档流程：**Perry (1995) 功能性步行分级**、**Baker (2009) 6 关节 MAP（GVS）**、**6 行 PT 分期关键关节里程碑**及 **前后 MCID 对比**、**匿名本地纵向 SVG 趋势迷你图** 与 **离线单页 A4 可打印临床 PDF 报告**。

![GaitLab 医院试点临床套件演示](./docs/assets/zh/demo-clinical-suite.gif)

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
- **5 引擎多角度实拍视频姿态管线（零上传 + 可选 GVHMR 3D）**
  - 浏览器本地引擎（无服务器上传，支持 Cache API 持久化存储与流式下载进度）：**MediaPipe Pose**（`Lite` / `Full` / `Heavy`，33 点，全帧 `IMAGE` 模式 + `numPoses: 3` 多人防跳变追踪）与 **RTMW3D-L**（133 点 WholeBody 3D · 6 个足部关键点 · ONNX Runtime Web WebGPU/WASM · WebGPU 安全裁剪与分层解剖 Z 深度边界）
  - 可选 **GVHMR 3D** 世界坐标系 SMPL（24 关节，右手系 `Rx(180°)` 转换）：支持本地 FastAPI 桥接（`python-bridge/server.py`）、免费 **Google Colab T4 GPU 笔记本**（`python-bridge/GaitLab_GVHMR_Colab.ipynb`）或离线 `gvhmr-gaitlab-v1` JSON 导入
  - `自动` / `侧面` / `正面` / `背面` / `斜向` 视角判定、3D 解剖坐标系旋转校正、逐帧局部地面/尺度校准与 2 阶零相位巴特沃斯低通滤波（`filtfilt`）
- **交互式 2D / 3D 运动舞台**
  - `2D` 与 `3D` 视图无缝切换（`stage3d.ts` 零依赖 Canvas 3D 渲染器），支持 360° 鼠标拖拽旋转、滚轮缩放、双击复位及 5 种视角预设（`3/4`, `Side 90°`, `Front`, `Rear`, `Top`）
  - 渲染深度排序 3D 骨架、动态 3D 平地/上坡/上楼网格、足部投影阴影与垂直 MTC 落线、3D 轨迹残影及 3D 绿色虚线正常目标环
- **两点地面真实尺度标定与地平线水平校正**
  - 在视频帧上点击两个已知距离的地面标记点（A/B，`calibration.ts`），计算含 16:9 像素宽高比校正的真实 `meters/px` 尺度并矫正手持拍摄滚转角倾斜，配套单行临床拍摄指引栏
- **医院试点 MD / PT 临床套件与稳健图表**
  - **Perry (1995) 功能性步行分级**（`Household` / `Limited Community` / `Community` / `Full Community`）以及与总 GPS 并列展示的 **Baker (2009) 6 关节 MAP（GVS）** 柱状剖面
  - **6 行 PT 分期关键关节里程碑表**（IC 膝、支撑最小膝、摆动峰值膝、TSt 髋伸展、摆动踝背屈、PSw 蹬离）及临床参考区间
  - **非矢状面可靠度守护与安全遮蔽**（`evaluateMetricReliability`）：对正面/背面/斜向视频发出警示，默认遮蔽低可靠度单目矢状面指标（支持研究人员切换解除）
  - **一键 EMR / SOAP 病历文本复制** + **离线单页 A4 可打印临床 PDF 报告**（`printReport.ts`，内联矢量 SVG 绘制三关节曲线、Hip–Knee 协调环与 Baker MAP，零 CDN，含医生签名栏）+ **CSV 导出**
  - **匿名本地纵向会话记录**（`localStorage`，步速与 GPS SVG 趋势迷你图，前后 **MCID** 变化对比，及 `gaitlab-research-sessions-v1` 科研 JSON 导出）
  - **稳健临床图表**（`chartBounds.ts`）：基于平均循环的实时相位标记与分位数动态坐标轴，消除协调环、轨迹环/世界/CoM、三关节堆叠、MTC 及实时波形的越界抖动
- **盲法逆向鉴别、Baker (2009) `sGPS (6-GVS)` 与年龄 × 性别 × BMI 标准化**
  - 集成 **Winter (2009) Table 4.1 14 节段全身 CoM** 与 **牛顿第二定律 GRF 估算矢量（`com_newton_proxy`，非测力台实测）**，并在界面与报告中透明标注 `sGPS (6-GVS)` 与髋关节参考基准（`kinetics.ts`）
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

需要 [Bun](https://bun.sh/) 1.2 及以上版本。运行 `bun install` 时，`postinstall` 脚本会自动将 MediaPipe WASM（`static/wasm/`）和 ONNX Runtime Web WASM/WebGPU 文件（`static/ort/`）复制到本地。

```bash
git clone https://github.com/JAICHANGPARK/open-gait-analysis.git
cd open-gait-analysis

bun install          # 安装依赖并自动复制 MediaPipe 与 ONNX Runtime Web
bun run dev          # 启动开发服务器 (http://localhost:5173)
```

### Docker 快速启动

```bash
docker compose up --build                    # 启动 GaitLab 生产容器 (http://localhost:3000)
docker compose --profile gvhmr up --build    # 同时启动可选本地 GVHMR 3D 桥接 (127.0.0.1:8765)
```

> 可通过 `GAITLAB_PORT` / `GVHMR_PORT` 自定义端口，并设置 `INSTALL_TORCH=true` 在 GVHMR 桥接镜像中安装可选 PyTorch 依赖。

### 测试 · 静态检查 · 构建

```bash
bun test             # 76 项单元测试（生物力学、动力学估算、3D 多视角、RTMW3D-L、标定、临床套件、图表、30 语言、a11y）
bun run check        # svelte-kit sync && svelte-check (0 errors, 0 warnings)
bun run build        # 生产构建（@sveltejs/adapter-node，按语言分包懒加载）
bun run preview      # 本地预览生产构建
```

### 可选：GVHMR 3D（Colab T4 GPU / 本地桥接）

- **零 GPU（推荐）：** 在 Google Colab（T4 GPU）中打开 [`python-bridge/GaitLab_GVHMR_Colab.ipynb`](./python-bridge/GaitLab_GVHMR_Colab.ipynb)，导出 `gvhmr-gaitlab-v1` JSON 后直接导入 GaitLab 的 `GVHMR 3D` 标签页。
- **本地 FastAPI 桥接：** 安装与运行说明请参见 [`python-bridge/README.md`](./python-bridge/README.md)。

```bash
python3 -m unittest python-bridge/test_bridge.py   # 运行 3 项 Python SMPL 桥接单元测试
python3 python-bridge/server.py                    # 启动本地 GVHMR 3D 桥接服务
```

### 公开步态数据集 (GAVD) 索引查询 CLI

```bash
bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10
```

---

## 项目结构

```text
open-gait-analysis/
├── Dockerfile                     # 多阶段 Bun + adapter-node 生产镜像
├── docker-compose.yml             # 一键启动 GaitLab + 可选 GVHMR 桥接 Profile
├── .dockerignore
├── README.md                      # English（默认）
├── README.ko.md                   # 한국어
├── README.ja.md                   # 日本語
├── README.zh.md                   # 简体中文
├── docs/                          # 临床生物力学文献库与多语言演示 GIF
│   ├── assets/
│   │   ├── promo-gaitlab.mp4      # 1080p 宣传视频（37秒，3.9 MB）
│   │   ├── en/                    # 英文演示 GIF（8 个）
│   │   ├── ko/                    # 韩文演示 GIF（8 个）
│   │   ├── ja/                    # 日文演示 GIF（8 个）
│   │   └── zh/                    # 简体中文演示 GIF（8 个）
│   └── 01..06-*.md                # 同行评审文献文档
├── python-bridge/                 # 可选 GVHMR 3D 桥接与 Colab T4 GPU 管线
│   ├── Dockerfile                 # 可选 GVHMR 桥接容器（默认 INSTALL_TORCH=false）
│   ├── GaitLab_GVHMR_Colab.ipynb  # Google Colab T4 GPU 导出笔记本 (gvhmr-gaitlab-v1)
│   ├── server.py                  # 本地 FastAPI GVHMR 桥接服务
│   ├── smpl_to_gaitlab.py         # 右手系 Rx(180°) SMPL → GaitLab 转换器
│   ├── export_gvhmr_json.py       # 离线 CLI JSON 导出工具
│   ├── test_bridge.py             # Python 桥接单元测试（3 项）
│   └── README.md                  # 桥接与 Colab 配置指南
├── scripts/
│   └── fetch_gavd_index.ts        # GAVD 公开数据集 URL 筛选脚本
├── src/
│   ├── lib/
│   │   ├── components/            # 舞台、逆向筛查面板、矫正指南、指标表、会话历史与图表
│   │   │   └── ClinicalSessionHistory.svelte # 纵向历史、迷你图、MCID 与 JSON 导出
│   │   ├── gait/                  # 纯 TS 生物力学引擎（calibration / chartBounds / clinicalReport / kinetics / rtmw3d / stage3d / printReport / sessionStore / gvhmrBridge 等）+ 76 项测试
│   │   ├── i18n/                  # 30 语言懒加载 JSON 包与 RTL 支持
│   │   └── ui/a11y.ts             # 焦点陷阱与 LTR/RTL 漫游导航辅助工具
│   └── routes/                    # +page.svelte / layout.css
└── static/samples/                # 7 个开源协议真实步态示例视频（SAR 1:1）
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
