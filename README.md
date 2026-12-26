<div align="center">

# GaitLab

**Clinical & Biomechanics Literature-Based Gait Disorder Trajectory Analysis & Real-Time Video Tracking Simulator**

[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-3-FF3E00?logo=svelte&logoColor=white)](https://kit.svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Bun](https://img.shields.io/badge/Bun-1.5-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Pose_WASM-0097A7?logo=google&logoColor=white)](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](./LICENSE)

<p>
  <strong>English</strong> · <a href="./README.ko.md">한국어</a> · <a href="./README.ja.md">日本語</a> · <a href="./README.zh.md">简体中文</a>
</p>

<p>
  Forward-kinematic simulation across <strong>Level Ground · Uphill Incline · Stair Ascent</strong> and<br/>
  <strong>Zero-Upload, in-browser MediaPipe 2D/3D clinical video gait analysis</strong> in one unified workbench.
</p>

</div>

---

## Live Demo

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
- **Multi-Angle Real Video Analysis (Zero-Upload)**
  - `Auto` / `Sagittal` / `Frontal` / `Posterior` / `Oblique` viewpoint detection + MediaPipe 3D `worldLandmarks` anatomical frame rotation
  - Selectable `Lite` / `Full` / `Heavy` models, full-frame `IMAGE` mode with `numPoses: 3` subject continuity tracking to avoid multi-person ID jumps
  - Per-frame local ground/scale calibration and 2nd-order zero-phase Butterworth low-pass filtering (`filtfilt`)
- **Blind Inverse Screening, Baker (2009) GPS & Age × Sex × BMI Normalization**
  - Screens 8 patterns without referencing `presetId`, identifies affected side, and displays an explainable metric checklist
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

Requires [Bun](https://bun.sh/) 1.2+. Running `bun install` automatically copies MediaPipe WASM runtime files into `static/wasm/` via `postinstall`.

```bash
git clone https://github.com/JAICHANGPARK/open-gait-analysis.git
cd open-gait-analysis

bun install          # Install dependencies + copy MediaPipe WASM files
bun run dev          # Start dev server (http://localhost:5173)
```

### Tests, Diagnostics & Build

```bash
bun test             # Run 34 unit tests (biomechanics, 3D multi-angle, terrain, BMI/Hof, i18n, a11y)
bun run check        # svelte-kit sync && svelte-check (0 errors, 0 warnings)
bun run build        # Production build with lazy locale chunks
bun run preview      # Preview production build locally
```

### Public Dataset Index CLI (GAVD)

```bash
bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10
```

---

## Project Structure

```text
open-gait-analysis/
├── README.md                      # English (default)
├── README.ko.md                   # Korean
├── README.ja.md                   # Japanese
├── README.zh.md                   # Simplified Chinese
├── docs/                          # Clinical literature base & localized demo GIFs
│   ├── assets/
│   │   ├── en/                    # English demo GIFs (5 files)
│   │   ├── ko/                    # Korean demo GIFs (5 files)
│   │   ├── ja/                    # Japanese demo GIFs (5 files)
│   │   └── zh/                    # Simplified Chinese demo GIFs (5 files)
│   └── 01..06-*.md                # Peer-reviewed biomechanics documentation
├── scripts/
│   └── fetch_gavd_index.ts        # GAVD public dataset URL filter CLI
├── src/
│   ├── lib/
│   │   ├── components/            # Motion stage, inference panel, correction guide, charts
│   │   ├── gait/                  # Pure TS biomechanics engine + 34 unit tests
│   │   │   ├── classifier.ts      # 8-pattern blind inverse inference & Baker (2009) GPS/GVS
│   │   │   ├── filter.ts          # Gap interpolation & 2nd-order zero-phase Butterworth
│   │   │   ├── guidance.ts        # Normal target trajectory deltas (Δ) & rehab tips
│   │   │   ├── kinematics.ts      # HS/TO events, MTC, SI, 3D projection, findings
│   │   │   ├── mediapipe.ts       # In-browser IMAGE-mode multi-person tracking
│   │   │   ├── normative.ts       # Rancho 8-phase, stair 5-phase, Bohannon norms
│   │   │   ├── samples.ts         # Bundled clinical & multi-angle sample metadata
│   │   │   ├── simulator.ts       # 6 patterns × 3 terrains × segment length model
│   │   │   ├── terrain.ts         # Incline & stair geometry utilities
│   │   │   ├── viewpoint.ts       # 3D anatomical basis & viewpoint classification
│   │   │   └── gait.test.ts       # Biomechanics, i18n (30 locales), and a11y unit tests
│   │   ├── i18n/                  # 30-language lazy-loaded JSON packs & RTL handling
│   │   └── ui/
│   │       └── a11y.ts            # Focus trap & LTR/RTL roving tabindex helpers
│   └── routes/
│       ├── +page.svelte           # GaitLab main workbench
│       └── layout.css             # Design tokens, WCAG AA contrast, adaptive CSS
└── static/
    └── samples/                   # Open-license sample gait videos (SAR 1:1)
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
