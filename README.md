<div align="center">

# GaitLab

**Clinical & Biomechanics Literature-Based Gait Disorder Trajectory Analysis & Real-Time Video Tracking Simulator**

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
  <strong>English</strong> · <a href="./README.ko.md">한국어</a> · <a href="./README.ja.md">日本語</a> · <a href="./README.zh.md">简体中文</a>
</p>

<p>
  Forward-kinematic simulation across <strong>Level Ground · Uphill Incline · Stair Ascent</strong>,<br/>
  <strong>5-engine 2D/3D video gait analysis</strong> (MediaPipe Lite/Full/Heavy · RTMW3D-L 133-pt WebGPU/WASM · GVHMR World-Grounded 3D),<br/>
  an <strong>interactive 3D motion stage</strong>, and a <strong>clinical pilot calibration &amp; reporting suite</strong> in one unified workbench.
</p>

</div>

---

## Live Demo

### Promotional Video (1080p · 37s)
> Full walkthrough covering the parametric simulator, interactive 3D stair stage, zero-upload real clinical video split view (`Video | 3D Stage`), real-time trajectory loops & 3-joint Rancho kinematics, blind 8-pattern differential screening, and the hospital-pilot clinical suite.

**[Watch / Download `promo-gaitlab.mp4` (1920×1080 · 30 fps · 3.9 MB)](./docs/assets/promo-gaitlab.mp4)**

### 1. Real-Time Anatomical Simulator (Level · Incline · Stair Ascent)
> Forward-kinematic model grounded in Winter (2009), Perry & Burnfield (2010), Lay (2006), McIntosh (2006), McFadyen & Winter (1988), and Riener (2002). Visualizes live **pelvis, lumbar, thigh, hip, knee, and ankle** angles, ground reaction force (GRF) vectors, motion trails, and Rancho 8-phase / McFadyen & Winter 5-phase cycles.

![GaitLab Simulator Demo — Level, Incline, Stair Ascent](./docs/assets/en/demo-simulator.gif)

### 2. Real Clinical Video 2D/3D Pose & Trajectory Tracking (Zero-Upload)
> All video inference executes locally inside the browser via **MediaPipe Pose WASM**—no frames ever leave your device. The demo below tracks a real **NIH Clinical Center (FAB Lab)** public-domain crouch gait video.

![GaitLab Real Clinical Video Tracking Demo](./docs/assets/en/demo-video-tracking.gif)

### 3. Live Gait Trajectory Loop & Synchronized Waveforms (`cm` / `°`)
> Real-time pelvis-relative **toe/ankle 2D trajectory loops** with **dashed green normal target overlays and correction arrows (`+cm`, `▲+cm`)**, stair ascent **world-space elevation profiles**, and **synchronized time-series waveforms** including the normal MTC band (`1.2–2.0 cm`).

![GaitLab Live Trajectory Loop and Waveform Demo](./docs/assets/en/demo-charts-live.gif)

### 4. Clinical 3-Joint Kinematics · Toe Clearance (MTC) · Cyclogram (`0–100% GC`)
> Synchronized **hip, knee, and ankle** curves aligned to the **Rancho Los Amigos 8-phase** cycle, `±1SD` deviation shading with peak correction vectors (`▲+°` / `▼−°`), actual **L/R-TO vertical markers**, **mid-swing MTC clearance cycles**, and **Hip–Knee coordination cyclograms**.

![GaitLab 3-Joint Kinematics Stack, MTC and Cyclogram Demo](./docs/assets/en/demo-kinematics-stack.gif)

### 5. Blind Inverse Differential Screening & Normal Target Correction Guide
> Infers **8 gait patterns** (`Normal`, `Parkinsonian`, `Hemiplegic`, `Crouch`, `Steppage`, `Antalgic`, `Ataxic`, `Sarcopenic Slow`) strictly from measured spatiotemporal and kinematic features without reading `presetId`. Reports **Baker (2009) GPS**, explainable **evidence checklists**, **quantified Δ correction targets**, and pattern-specific rehab focus tips.

![GaitLab Inverse Differential Screening and Correction Guide Demo](./docs/assets/en/demo-inference-guide.gif)

### 6. Interactive 3D Motion Stage (`2D ↔ 3D` · 5 Camera Presets · Stair Terrain)
> Zero-dependency Canvas 3D renderer (`stage3d.ts`) supporting 360° drag orbit, wheel zoom, and 5 presets (**`3/4 Iso`, `Side 90°`, `Front`, `Rear`, `Top`**) with moving 3D floor/stair grids, contact shadows, MTC drop lines, and 3D green dashed normal target loops.

![GaitLab Interactive 3D Motion Stage Demo](./docs/assets/en/demo-3d-stage.gif)

### 7. Left/Right Split View (`Video Analysis | 3D Motion Stage`) · RTMW3D-L & Floor Calibration
> Synchronized side-by-side view pairing the **real outdoor rear-view video** (`parkinson-outdoor-rear.mp4`, analyzed locally via **RTMW3D-L · WebGPU/WASM**) on the **left** with the **interactive 3D Motion Stage** on the **right**. Demonstrates **2-point floor distance calibration & horizon de-rotation** (`3.00 m · -1.7°`) alongside live **`3/4 Iso`, `Side 90°`, and `Rear`** 3D camera rotations.

![GaitLab Split View RTMW3D-L Floor Calibration and 3D Orbit Demo](./docs/assets/en/demo-rtmw3d-calibration.gif)

### 8. Hospital-Pilot Clinical Suite (Perry · Baker MAP · MCID · Sparklines · A4 PDF)
> End-to-end clinical documentation workflow: **Perry (1995) Functional Ambulation Tiers**, **Baker (2009) 6-joint MAP (GVS)** profile, **6-row PT Phase-Specific Joint Milestones** with **Pre/Post MCID** comparison, **anonymous local longitudinal SVG trend sparklines**, and a self-contained **offline 1-page A4 printable PDF report**.

![GaitLab Hospital-Pilot Clinical Suite Demo](./docs/assets/en/demo-clinical-suite.gif)

---

## Key Features

- **6 Gait Disorder Patterns with Adjustable Severity (`25%–100%`)**
  - `normal`, `parkinson`, `hemiplegic`, `steppage`, `antalgic`, `ataxic`
- **3 Terrain Environments**
  - **Level (`level`)**: Rancho Los Amigos 8-phase cycle, Winter normative `±1SD` bands, MTC `1.2–2.0 cm` target strip
  - **Uphill Incline (`incline`)**: Live `2°–20°` (`% grade`) slope control with slope-aligned foot contact and vertical climbing speed
  - **Stair Ascent (`stairs`)**: Adjustable `riser 14–22 cm` & `tread 25–34 cm`, step-over-step tread anchoring, illuminated nosings, McFadyen & Winter 5-phase (`WA/PU/FCn/FCl/FP`) cycle
- **Live 5-Joint Angles & Custom Segment Lengths**
  - Adjust `height (cm)`, `thigh (cm)`, `shank (cm)`, and `foot size (mm)` with inverted-pendulum scaling that physically updates stride length, cadence, and trajectory loops
  - Collision-free on-body angle arcs & telemetry HUD for **pelvic tilt, lumbar/trunk lean, thigh, hip, knee, and ankle**
- **5-Engine Multi-Angle Video Pose Pipeline (Zero-Upload + Optional GVHMR 3D)**
  - Browser-local engines (zero server upload) with persistent Cache API storage & streaming download progress: **MediaPipe Pose** (`Lite` / `Full` / `Heavy`, 33-pt, full-frame `IMAGE` mode with `numPoses: 3` subject continuity tracking) and **RTMW3D-L** (133-pt WholeBody 3D with 6 foot landmarks via ONNX Runtime Web WebGPU/WASM, WebGPU safe crop, and hierarchical anatomical Z-depth bounds)
  - Optional **GVHMR 3D** world-grounded SMPL (24-joint, right-handed `Rx(180°)` basis) via local FastAPI bridge (`python-bridge/server.py`), free **Google Colab T4 GPU notebook** (`python-bridge/GaitLab_GVHMR_Colab.ipynb`), or offline `gvhmr-gaitlab-v1` JSON import
  - `Auto` / `Sagittal` / `Frontal` / `Posterior` / `Oblique` viewpoint classification, 3D anatomical basis rotation, per-frame local ground/scale calibration, and 2nd-order zero-phase Butterworth low-pass filtering (`filtfilt`)
- **Interactive 2D / 3D Motion Stage**
  - Switch seamlessly between `2D` and `3D` views (`stage3d.ts` zero-dependency Canvas 3D renderer) with 360° mouse drag orbit, scroll-wheel zoom, double-click reset, and 5 camera presets (`3/4`, `Side 90°`, `Front`, `Rear`, `Top`)
  - Renders depth-sorted 3D skeleton, moving 3D floor/incline/stair terrain grid, foot-to-surface shadows & vertical MTC drop lines, 3D trajectory trails, and 3D green dashed normal target loop
- **2-Point Floor Real-World Calibration & Horizon De-Rotation**
  - Click two known-distance floor markers (A/B) directly on the video frame (`calibration.ts`) to compute real `meters/px` scaling with 16:9 pixel-aspect correction and level tilted handheld camera roll, paired with a 1-line clinical filming guide strip
- **Hospital-Pilot MD / PT Clinical Suite & Stabilized Charts**
  - **Perry (1995) Functional Ambulation Tiers** (`Household` / `Limited Community` / `Community` / `Full Community`) and **Baker (2009) 6-Joint MAP (GVS)** bar profile alongside overall GPS
  - **6-Row PT Phase-Specific Joint Milestones** table (IC Knee, Stance Min Knee, Swing Peak Knee, TSt Hip Ext, Swing Ankle Dorsi, PSw Push-off) with clinical normal ranges
  - **Non-Sagittal Reliability Guard & Safety Masking** (`evaluateMetricReliability`): warns on frontal/posterior/oblique videos and masks low-reliability monocular sagittal values by default (with researcher unmask toggle)
  - **1-Click EMR / SOAP Note Copy** + **Offline 1-Page A4 Printable Clinical PDF Report** (`printReport.ts`, inline vector SVGs for 3-joint curves, Hip–Knee cyclogram, and Baker MAP, zero CDN, clinician signature block) + **CSV Export**
  - **Anonymous Local Longitudinal Session History** (`localStorage`, Speed & GPS SVG trend sparklines, Pre/Post **MCID** delta comparison, and `gaitlab-research-sessions-v1` Research JSON export)
  - **Stabilized Clinical Charts** (`chartBounds.ts`): averaged-loop live phase markers and quantile-bounded dynamic axes eliminating out-of-bounds jitter across Cyclogram, Loop/World/CoM, 3-Joint Stack, MTC, and Live Waveforms
- **Blind Inverse Screening, Baker (2009) `sGPS (6-GVS)` & Age × Sex × BMI Normalization**
  - Infers 8 patterns without referencing `presetId`, identifies affected side, and displays an explainable metric checklist
  - **Winter (2009) Table 4.1 14-segment whole-body CoM** & **Newton 2nd-law estimated GRF vectors (`com_newton_proxy`, non-force-plate)** with M-shaped vertical load, braking/propulsion shear, CoP progression, and transparent `sGPS (6-GVS)` + hip-reference provenance strip (`kinetics.ts`)
  - Integrates **Bohannon (2011)** decade × sex speed norms, **Hof (1996)** dimensionless scaling ($Fr, \hat{v}, \hat{s}, \hat{f}$), **DeVita (2000)** aging push-off attenuation, **Öberg/Cho/Kerrigan** sex differences, and **Browning/Messier** high-BMI step width & estimated relative knee-load factor
  - **AWGS 2019 (`< 1.0 m/s`) / EWGSOP2 (`≤ 0.8 m/s`)** gait-speed alerts for adults aged 50+ and tiered fall-risk flagging
- **Normal Target Trajectory Overlay & Correction Roadmap**
  - Dashed green normal target loop and phase-matched ideal position cue directly on the stage (simulator and real video)
  - Directional correction arrows (`+cm`, `▲/▼ cm`) on trajectory loops and `±1SD` deviation shading (`▲/▼ °`) on the 3-joint stack
  - Quantified delta (`Δ`) correction table and pattern-specific rehabilitation priorities
- **30-Language Lazy-Loaded UI & RTL Support**
  - `ko · en · ja · zh · zh-TW · es · fr · de · it · pt · ru · ar(RTL) · hi · id · vi · th · tr · pl · nl · sv · uk · cs · ro · hu · el · he(RTL) · da · fi · no · ms`
  - Instant header switcher translating UI, canvas axes, on-body joint labels, inverse screening reports, correction guides, and findings (`localStorage` + `?lang=` query support)
- **Adaptive, Responsive UI & WCAG 2.1 AA Accessibility**
  - Safe-area insets (`viewport-fit=cover`), `100dvh` stability, mobile/tablet `44px` coarse-pointer touch targets, `prefers-contrast: more`, `forced-colors: active`, and `prefers-reduced-motion` support
  - Semantic `h1 → h2 → h3` hierarchy, skip-to-content link, `:focus-visible` outlines, modal focus trap with `Escape` restoration, LTR/RTL roving tabindex keyboard navigation, `aria-live` announcements, `scope="col"` table headers, and keyboard-scrubbable timelines & waveform sliders

---

## Clinical & Biomechanics Literature

All normative values, gait phases, and reference curves are sourced from peer-reviewed papers and standard clinical references. See [`docs/README.md`](./docs/README.md) for full details and DOI/PMID lists.

| Document | Summary | Key References |
| :--- | :--- | :--- |
| [01. Normal Gait Biomechanics](./docs/01-normal-gait-biomechanics.md) | Rancho 8-phase cycle, Winter joint norms, MTC, Robinson SI, Zeni HS/TO | Perry & Burnfield (2010), Winter (2009), Zeni (2008), Begg (2007) |
| [02. Pathological Gait Disorders](./docs/02-pathological-gait-disorders.md) | Quantitative signatures & differential matrix for 6 pathological patterns | Pirker (2017), Mirelman (2019), Balaban (2014), Ilg (2020, 2024) |
| [03. Video Pose Validation & Datasets](./docs/03-video-pose-validation-and-datasets.md) | 2D/3D markerless error benchmarks & public datasets (GAVD, GAIT-IT) | Kidziński (2020), Stenum (2021), Washabaugh (2022), Uhlrich (2023) |
| [04. References & v2 Roadmap](./docs/04-references-and-clinical-roadmap.md) | 27 verified references and clinical roadmap | Consolidated |
| [05. Incline & Stair Biomechanics](./docs/05-incline-and-stair-biomechanics.md) | Uphill slope adaptation, 5-phase stair ascent (`WA/PU/FCn/FCl/FP`), nosing clearance | Lay (2006), McIntosh (2006), McFadyen & Winter (1988), Riener (2002) |
| [06. Age, Sex, Body & Inverse Model](./docs/06-age-sex-body-gait-variations.md) | Decade × sex speed, BMI/Hof scaling, sarcopenia cutoffs, 8-pattern screening & GPS | Bohannon (2011), DeVita (2000), Cho (2004), Hof (1996), Browning (2007), Baker (2009) |

---

## Quick Start

Requires [Bun](https://bun.sh/) 1.2+. Running `bun install` automatically copies both MediaPipe WASM (`static/wasm/`) and ONNX Runtime Web WASM/WebGPU binaries (`static/ort/`) via `postinstall`.

```bash
git clone https://github.com/JAICHANGPARK/open-gait-analysis.git
cd open-gait-analysis

bun install          # Install dependencies + copy MediaPipe & ONNX Runtime Web files
bun run dev          # Start dev server (http://localhost:5173)
```

### Docker Quick Start

```bash
docker compose up --build                    # Start GaitLab production container (http://localhost:3000)
docker compose --profile gvhmr up --build    # Include optional local GVHMR 3D bridge (127.0.0.1:8765)
```

> Override ports via `GAITLAB_PORT` / `GVHMR_PORT`, and set `INSTALL_TORCH=true` to install optional PyTorch dependencies inside the GVHMR bridge image.

### Tests, Diagnostics & Build

```bash
bun test             # Run 76 unit tests (biomechanics, kinetics, 3D multi-angle, RTMW3D-L, calibration, clinical suite, charts, i18n, a11y)
bun run check        # svelte-kit sync && svelte-check (0 errors, 0 warnings)
bun run build        # Production build with lazy locale chunks (@sveltejs/adapter-node)
bun run preview      # Preview production build locally
```

### Optional: GVHMR 3D (Colab T4 GPU / Local Bridge)

- **Zero-GPU (Recommended):** Open [`python-bridge/GaitLab_GVHMR_Colab.ipynb`](./python-bridge/GaitLab_GVHMR_Colab.ipynb) in Google Colab (T4 GPU), export `gvhmr-gaitlab-v1` JSON, and load it directly in GaitLab's `GVHMR 3D` tab.
- **Local FastAPI Bridge:** See [`python-bridge/README.md`](./python-bridge/README.md) for setup.

```bash
python3 -m unittest python-bridge/test_bridge.py   # Run 3 Python SMPL bridge unit tests
python3 python-bridge/server.py                    # Start local GVHMR 3D bridge server
```

### Public Dataset Index CLI (GAVD)

```bash
bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10
```

---

## Project Structure

```text
open-gait-analysis/
├── Dockerfile                     # Multi-stage Bun + adapter-node production image
├── docker-compose.yml             # One-command GaitLab + optional GVHMR bridge profile
├── .dockerignore
├── README.md                      # English (default)
├── README.ko.md                   # Korean
├── README.ja.md                   # Japanese
├── README.zh.md                   # Simplified Chinese
├── docs/                          # Clinical literature base & localized demo GIFs
│   ├── assets/
│   │   ├── promo-gaitlab.mp4      # 1080p promotional walkthrough video (37s, 3.9 MB)
│   │   ├── en/                    # English demo GIFs (8 files)
│   │   ├── ko/                    # Korean demo GIFs (8 files)
│   │   ├── ja/                    # Japanese demo GIFs (8 files)
│   │   └── zh/                    # Simplified Chinese demo GIFs (8 files)
│   └── 01..06-*.md                # Peer-reviewed biomechanics documentation
├── python-bridge/                 # Optional GVHMR 3D bridge & Colab T4 GPU pipeline
│   ├── Dockerfile                 # Optional GVHMR bridge container (INSTALL_TORCH=false default)
│   ├── GaitLab_GVHMR_Colab.ipynb  # Google Colab T4 GPU exporter (gvhmr-gaitlab-v1)
│   ├── server.py                  # Local FastAPI GVHMR bridge server
│   ├── smpl_to_gaitlab.py         # Right-handed Rx(180°) SMPL → GaitLab converter
│   ├── export_gvhmr_json.py       # Offline CLI JSON exporter
│   ├── test_bridge.py             # Python bridge unit tests (3 tests)
│   └── README.md                  # Bridge & Colab setup guide
├── scripts/
│   └── fetch_gavd_index.ts        # GAVD public dataset URL filter CLI
├── src/
│   ├── lib/
│   │   ├── components/            # Motion stage, inference panel, correction guide, metrics, session history & charts
│   │   │   └── ClinicalSessionHistory.svelte # Longitudinal history, sparklines, MCID & JSON export
│   │   ├── gait/                  # Pure TS biomechanics & kinetics engine + 76 unit tests
│   │   │   ├── calibration.ts     # 2-point floor distance calibration & horizon de-rotation
│   │   │   ├── chartBounds.ts     # Dynamic quantile axis bounds & averaged-loop markers
│   │   │   ├── classifier.ts      # 8-pattern blind inverse inference & Baker (2009) GPS/GVS
│   │   │   ├── clinicalReport.ts  # Perry tiers, PT milestones, reliability guard, MCID & SOAP
│   │   │   ├── exportCsv.ts       # Clinical metrics & kinematics CSV exporter
│   │   │   ├── filter.ts          # Gap interpolation & 2nd-order zero-phase Butterworth
│   │   │   ├── guidance.ts        # Normal target trajectory deltas (Δ) & rehab tips
│   │   │   ├── gvhmrBridge.ts     # GVHMR local bridge client & JSON importer
│   │   │   ├── kinematics.ts      # HS/TO events, MTC, SI, 3D projection, findings
│   │   │   ├── kinetics.ts        # Winter 14-segment CoM & Newton 2nd-law GRF proxy
│   │   │   ├── mediapipe.ts       # In-browser IMAGE-mode multi-person tracking
│   │   │   ├── modelStore.ts      # Persistent Cache API model store & streaming download
│   │   │   ├── normative.ts       # Rancho 8-phase, stair 5-phase, Bohannon norms
│   │   │   ├── printReport.ts     # Offline 1-page A4 printable clinical PDF report (inline SVG)
│   │   │   ├── rtmw3d.ts          # RTMW3D-L 133-pt ONNX Runtime Web (WebGPU/WASM)
│   │   │   ├── samples.ts         # Bundled clinical & multi-angle sample metadata
│   │   │   ├── sessionStore.ts    # Anonymous local longitudinal session store (localStorage)
│   │   │   ├── simulator.ts       # 6 patterns × 3 terrains × segment length model
│   │   │   ├── stage3d.ts         # Zero-dependency interactive Canvas 3D motion stage
│   │   │   ├── terrain.ts         # Incline & stair geometry utilities
│   │   │   ├── types.ts           # Shared biomechanics, 3D pose & clinical types
│   │   │   ├── viewpoint.ts       # 3D anatomical basis & viewpoint classification
│   │   │   └── gait.test.ts       # 76 unit tests (biomechanics, kinetics, 3D, clinical, i18n, a11y)
│   │   ├── i18n/                  # 30-language lazy-loaded JSON packs & RTL handling
│   │   └── ui/
│   │       └── a11y.ts            # Focus trap & LTR/RTL roving tabindex helpers
│   └── routes/
│       ├── +page.svelte           # GaitLab main workbench
│       └── layout.css             # Design tokens, WCAG AA contrast, adaptive CSS
└── static/
    └── samples/                   # 7 open-license sample gait videos (SAR 1:1)
```

---

## Bundled Sample Video Attribution

Real sample videos in `static/samples/` are transcoded from open-access / public-domain sources to square-pixel (`SAR 1:1`) H.264 MP4. See [`static/samples/ATTRIBUTION.md`](./static/samples/ATTRIBUTION.md) for full details.

- **`outdoor-multiangle.mp4`** — Wikimedia Commons (*Walking in the sands*, **CC BY 3.0**)
- **`nih-crouch-gait-lr.mp4`**, **`nih-crouch-gait-rl.mp4`** — NIH Clinical Center, Functional & Applied Biomechanics Section (**Public Domain**)
- **`parkinson-outdoor-rear.mp4`**, **`parkinson-acoustic-cue.mp4`** — Wikimedia Commons (*Cueing for Levodopa-Induced Dyskinesias in Parkinson's Disease*, **CC BY 4.0**)
- **`parkinsonism-walker-hallway.mp4`** — *BMC Neurology* (2013, POLG1-related parkinsonism with walker, **CC BY 2.0**)
- **`exoskeleton-rehab-gait.mp4`** — Wikimedia Commons (*Exoskeleton testing*, **CC BY 2.0**)

---

## Medical & Regulatory Disclaimer

> **Notice**: This software and its outputs are intended strictly as an **educational, research, and clinical-decision-support simulator**. It is **not** an MFDS/FDA-cleared medical device and does not replace formal medical diagnosis. Monocular video pose estimation carries inherent perspective, occlusion, and rotation-estimation limits; clinical diagnosis and treatment decisions must be cross-validated with marker-based 3D optical motion capture and force-plate measurements.

## License

Released under the [MIT License](./LICENSE).
