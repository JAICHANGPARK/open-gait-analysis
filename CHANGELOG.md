# Changelog

All notable changes to **GaitLab** (`open-gait-analysis`) are documented in this file.

## [1.0.0] — 2026-12-30

First stable open-source release of **GaitLab**, a clinical and biomechanics literature-based gait disorder simulator and real-time 2D/3D video trajectory analysis workbench built with Svelte 5, SvelteKit 3, TypeScript, Tailwind CSS v4, and Bun.

### Highlights
- **Parametric Forward-Kinematic Simulator**: 6 gait disorder patterns (`normal`, `parkinson`, `hemiplegic`, `steppage`, `antalgic`, `ataxic`) with adjustable severity (`25%–100%`), 3 terrain environments (`level`, `incline 2°–20°`, `stairs` with adjustable riser/tread), custom segment lengths (`height`, `thigh`, `shank`, `foot size`), and Rancho Los Amigos 8-phase / McFadyen & Winter 5-phase cycles.
- **5-Engine Multi-Angle Video Pose Pipeline (Zero-Upload + Optional GVHMR 3D)**:
  - Browser-local **MediaPipe Pose** (`Lite` / `Full` / `Heavy`, 33-pt, multi-person continuity tracking) with persistent Cache API storage.
  - Browser-local **RTMW3D-L** (133-pt WholeBody 3D with 6 foot landmarks via ONNX Runtime Web WebGPU/WASM).
  - Optional **GVHMR 3D** world-grounded SMPL bridge (`python-bridge/server.py`, hardened localhost-only CORS, upload size limits, safe `torch.load` defaults), free Google Colab T4 GPU notebook, and offline `gvhmr-gaitlab-v1` JSON import.
  - Hampel despiking, transient 3D limb-swap repair, 2nd-order zero-phase Butterworth filtering (low-FPS aware), non-square video `xAspect` correction, rotation-invariant 3D hinge knee flexion, per-landmark spike-resistant 3D floor baselines, FPS-aware mid-swing MTC with visibility guard, and steady-state turn gating.
- **Interactive 2D / Split / 3D Motion Stage**: Zero-dependency Canvas 3D renderer (`stage3d.ts`) with 360° drag orbit, wheel zoom, 5 camera presets, synchronized side-by-side Split View (`Video Analysis | 3D Motion Stage`), 2-point floor calibration & horizon de-rotation, and green dashed normal target loops.
- **Biomechanics & Kinetics Rigor (`kinetics.ts`)**:
  - **Winter (2009) Table 4.1 14-segment mass-weighted whole-body CoM** (mass fractions summing strictly to `1.000`).
  - **Newton 2nd-law estimated GRF vectors (`com_newton_proxy`)**: vertical M-shaped double-peak load (`BW`), smooth double-support load sharing, speed/slope-scaled AP braking & propulsion shear, CoP progression, and physics-scaled 2D/3D arrows clearly marked as non-force-plate estimates.
  - **Transparent provenance**: explicit `sGPS (6-GVS)` sagittal subset labeling (distinct from Baker 2009's full 9-variable 3D GPS), dual hip-reference tracking (`trunk_relative` / `trunk_monocular` + `leftHipPelvic` / `rightHipPelvic`), and provenance strip across UI, EMR/SOAP notes, and A4 PDF reports.
- **Clinical Decision-Support & Hospital-Pilot Suite**:
  - Blind 8-pattern differential screening, Baker (2009) `sGPS` / 6-joint MAP (GVS), Bohannon (2011) decade × sex speed norms, Hof (1996) dimensionless Froude scaling, AWGS 2019 / EWGSOP2 sarcopenia alerts, and BMI-scaled load metrics.
  - Perry (1995) functional ambulation tiers, 6-row PT phase-specific milestones, non-sagittal reliability guard, Pre/Post MCID delta comparison, anonymous local longitudinal SVG trend sparklines, EMR/SOAP copy, CSV export, and self-contained offline 1-page A4 printable PDF report (`printReport.ts`).
- **30-Language i18n, RTL & Accessibility**: Lazy-loaded locale packs across 30 languages (including `ar` and `he` RTL), adaptive responsive layout (`44px` touch targets, safe-area insets), and WCAG 2.1 AA keyboard/focus/contrast compliance.
- **Docker Containerization & Media**:
  - Production `@sveltejs/adapter-node` build (`precompress: false` for fast ~1.6s builds), multi-stage non-root `Dockerfile`, `docker-compose.yml` (`gaitlab` + optional `--profile gvhmr` bridge), `.dockerignore`, and `python-bridge/Dockerfile`.
  - 1080p promotional walkthrough video (`docs/assets/promo-gaitlab.mp4`, 36.7s, `H.264 yuv420p` + `AAC`, 3.9 MB) and 4-language READMEs (`en`, `ko`, `ja`, `zh`) with localized demo GIFs.

### Verification
- `svelte-check`: `0 errors, 0 warnings`
- `bun test`: `76 pass, 0 fail` (including 30-locale key parity and zero-Hangul check)
- `python3 -m unittest python-bridge/test_bridge.py`: `3/3 OK`
- `docker compose config` & `docker compose --profile gvhmr config`: valid
- Bundled `bun build/index.js` HTTP smoke test: `/` `200`, WASM/ORT `200`, MP4 Range `206`

> **Medical Disclaimer**: GaitLab is an educational, research, and clinical-decision-support simulator — **not** an MFDS/FDA-cleared medical device and not a replacement for formal medical diagnosis, optical 3D motion capture, or force-plate kinetics.
