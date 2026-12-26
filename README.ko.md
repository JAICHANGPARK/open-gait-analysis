<div align="center">

# GaitLab

**임상·생체역학 문헌 기반 보행 장애 궤적 분석 & 실시간 영상 추적 시뮬레이터**

[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-3-FF3E00?logo=svelte&logoColor=white)](https://kit.svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Bun](https://img.shields.io/badge/Bun-1.5-000000?logo=bun&logoColor=white)](https://bun.sh/)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Pose_WASM-0097A7?logo=google&logoColor=white)](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](./LICENSE)

<p>
  <a href="./README.md">English</a> · <strong>한국어</strong> · <a href="./README.ja.md">日本語</a> · <a href="./README.zh.md">简体中文</a>
</p>

<p>
  <strong>평지 · 경사 오르기 · 계단 오르기</strong> 전향 기구학 시뮬레이션과<br/>
  <strong>브라우저 내 무서버(Zero-Upload) MediaPipe 2D/3D 보행 영상 분석</strong>을 하나의 워크벤치에서 제공합니다.
</p>

</div>

---

## Live Demo

### 1. 실시간 해부학 시뮬레이터 (평지 · 경사 오르기 · 계단 오르기)
> Winter(2009) · Perry & Burnfield(2010) · Lay(2006) · McIntosh(2006) · McFadyen & Winter(1988) · Riener(2002) 기반 전향 기구학 모델. **골반·허리·허벅지·고관절·무릎·발목** 실시간 각도와 지면반력(GRF) 벡터, 궤적 잔상, Rancho 8단계 / McFadyen & Winter 5단계 주기를 즉시 시각화합니다.

![GaitLab 시뮬레이터 데모 — 평지, 경사 오르기, 계단 오르기](./docs/assets/ko/demo-simulator.gif)

### 2. 실제 임상 영상 2D/3D 관절·궤적 실시간 추적 (Zero-Upload)
> 모든 영상 분석은 브라우저 내 **MediaPipe Pose WASM**에서 로컬 처리되며 외부 서버로 전송되지 않습니다. 아래 데모는 **NIH Clinical Center (FAB Lab)** 공개 도메인 웅크림 보행(Crouch Gait) 실제 임상 영상의 추적 결과입니다.

![GaitLab 실제 임상 영상 추적 데모](./docs/assets/ko/demo-video-tracking.gif)

### 3. 실시간 보행 궤적 루프 · 시계열 파형 (`cm` / `°`)
> 골반 기준 **발끝·발목 2D 궤적 루프** 위 **녹색 점선 정상 목표 궤적과 교정 방향 화살표(`+cm`, `▲+cm`)**, 계단 오르기 **공간 이동 고도 프로파일**, 그리고 **실시간 시계열 파형(MTC 정상 띠 포함)**이 프레임 단위로 동기화됩니다.

![GaitLab 실시간 궤적 루프 및 파형 데모](./docs/assets/ko/demo-charts-live.gif)

### 4. 임상 3관절 운동학 · 발끝 여유고(MTC) · 사이클로그램 (`0–100% GC`)
> **Rancho Los Amigos 8단계** 기준 **고관절·무릎·발목 동기화 곡선**, `±1SD` 이탈 음영 및 피크 교정 화살표(`▲+°` / `▼−°`), **실제 L/R-TO 점선**, **중간 유각기 MTC 주기**, **Hip–Knee 협응 루프(Cyclogram)**로 정상·파킨슨·편마비·계족 보행을 한눈에 비교합니다.

![GaitLab 3관절 운동학 · MTC · 사이클로그램 데모](./docs/assets/ko/demo-kinematics-stack.gif)

### 5. 블라인드 역추론 감별 분석 · 정상 목표 교정 가이드
> `presetId`를 참조하지 않고 실측 시공간·운동학 지표만으로 **8개 패턴**(`정상`, `파킨슨`, `편마비`, `웅크림`, `계족`, `진통성`, `실조성`, `근감소증성 서행`)을 역추론하고, **Baker (2009) GPS 점수**, **근거 지표 체크리스트**, **정량적 교정 변화량(Δ) 표 및 재활 포인트**를 제시합니다.

![GaitLab 역추론 감별 분석 및 교정 가이드 데모](./docs/assets/ko/demo-inference-guide.gif)

---

## 주요 기능

- **6대 보행 장애 패턴 + 중증도 조절 (`25%–100%`)**
  - 정상 보행 (`normal`), 파킨슨 보행 (`parkinson`), 편마비 보행 (`hemiplegic`), 계족 보행 (`steppage`), 진통성 보행 (`antalgic`), 실조성 보행 (`ataxic`)
- **3종 지형 환경 시뮬레이션**
  - **평지 (`level`)**: Rancho Los Amigos 8단계, Winter 정상 곡선(`±1SD`), MTC `1.2–2.0 cm` 기준선
  - **경사 오르기 (`incline`)**: `2°–20°` 경사각(`% grade`) 실시간 조절, 경사면 정렬 접촉·수직 등반 속도
  - **계단 오르기 (`stairs`)**: `단높이 14–22 cm` · `디딤판 25–34 cm` 조절, Step-over-Step 디딤판 앵커링, 청색 노징(nosing) 강조, McFadyen & Winter 5단계(`WA/PU/FCn/FCl/FP`) 전환
- **실시간 5관절 각도 & 인체 분절 길이 커스터마이징**
  - `신장(cm)`, `허벅지(cm)`, `종아리(cm)`, `발 사이즈(mm)` 조절 시 역진자 공진 주기 스케일링으로 보폭·케이던스·궤적 루프가 물리적으로 연동
  - **골반 경사 · 허리/체간 · 허벅지 · 고관절 · 무릎 · 발목** 실시간 온바디 호(arc) 및 텔레메트리 HUD (자동 충돌 방지)
- **다각도 실제 영상 업로드 분석 (서버 전송 없음)**
  - `자동` / `측면` / `정면` / `후면` / `사선` 시점 판별 + MediaPipe 3D `worldLandmarks` 해부학 좌표계 회전 보정
  - `Lite` / `Full` / `Heavy` 모델 선택, 전체 프레임 `IMAGE` 모드 + `numPoses: 3` 해부학적 비율 검증 및 대상자 연속성 추적으로 다중 인물 점프 방지
  - 프레임별 로컬 지면/스케일 보정으로 복도 원근 이동 오차 최소화, 2차 제로-위상 Butterworth 저역통과 필터(`filtfilt`)
- **역추론 보행 장애 감별 분석 & Baker (2009) GPS 점수**
  - `presetId`를 참조하지 않고 실측 시공간·운동학 지표만으로 **8개 패턴**과 환측 방향, 근거 지표 체크리스트를 블라인드 역추론
  - **나이 · 성별 · 체중(BMI)** 입력 기반 **Bohannon (2011)** 정상 보행 속도 · **Hof (1996) 무차원 정규화($Fr, \hat{v}, \hat{s}, \hat{f}$)** · **DeVita (2000)** 노화 발목 추진력 감소 · **Öberg/Cho/Kerrigan** 성별 골반·케이던스 차이 · **Browning/Messier** 고BMI 보간 폭 확대 및 추정 상대 슬관절 부하 지수 실시간 적용
  - **50세 이상 AWGS 2019 (`< 1.0 m/s`) / EWGSOP2 (`≤ 0.8 m/s`)** 경계 알림, 낙상 위험도 계층화
- **정상 보행 목표 궤적 오버레이 & 정량적 교정 가이드**
  - 모션 스테이지(시뮬레이터 · 실제 영상 모두 지원) 위 **녹색 점선 정상 목표 궤적** 및 현재 주기 이상적 위치 연결선(`정상 목표` 토글)
  - 발·골반 궤적 루프의 **전방 도달(`+cm`) / 발끝 높이(`▲/▼ cm`) 교정 화살표** 및 3관절 운동학 차트의 **`±1SD` 이탈 음영 · 피크 교정 화살표(`▲/▼ °`)**
  - 현재 보행 → 정상 보행 도달을 위한 **정량적 변화량(Δ) 교정 표** 및 질환 패턴별 재활 포인트
- **30개 국어 다국어 UI & RTL 지원 (Lazy-Loaded Locale Packs)**
  - `ko · en · ja · zh · zh-TW · es · fr · de · it · pt · ru · ar(RTL) · hi · id · vi · th · tr · pl · nl · sv · uk · cs · ro · hu · el · he(RTL) · da · fi · no · ms`
  - 상단 헤더 언어 선택기로 UI, 캔버스 축·온바디 관절 각도, 역추론 감별 리포트, 정상 목표 교정 가이드, 임상 관찰 요약을 즉시 전환하며, 언어별 JSON 팩을 지연 로딩해 초기 번들을 최소화합니다 (`localStorage` 및 `?lang=` 쿼리 지원)
- **Adaptive / Responsive UI & WCAG 2.1 AA 접근성**
  - `viewport-fit=cover`, 안전 영역 인셋, `100dvh` 레이아웃, 터치 기기 `44px` 타깃 확대, `prefers-contrast: more` · `forced-colors: active` · `prefers-reduced-motion` 대응
  - `h1 → h2 → h3` 헤딩 계층, 본문 건너뛰기(Skip Link), `:focus-visible` 포커스 링, 모달 포커스 트랩 및 `Escape` 복원, LTR/RTL 로빙 탭인덱스 화살표 이동, `aria-live` 상태 안내, `scope="col"` 테이블 헤더, 키보드 슬라이더 탐색

---

## 임상 · 생체역학 문헌 근거

수치, 단계 분류, 정상 참조 곡선은 모두 동료 심사(Peer-reviewed) 논문 및 표준 임상 교과서를 근거로 작성했습니다. 상세 정리 및 DOI/PMID 목록은 [`docs/README.md`](./docs/README.md)에서 확인할 수 있습니다.

| 문서 | 핵심 내용 | 주요 문헌 |
| :--- | :--- | :--- |
| [01. 정상 보행 생체역학](./docs/01-normal-gait-biomechanics.md) | Rancho 8단계, Winter 정상 각도, MTC, Robinson SI, Zeni HS/TO | Perry & Burnfield (2010), Winter (2009), Zeni (2008), Begg (2007) |
| [02. 보행 장애 병태생리](./docs/02-pathological-gait-disorders.md) | 6대 병적 보행 정량 지표 및 감별 진단 매트릭스 | Pirker (2017), Mirelman (2019), Balaban (2014), Ilg (2020, 2024) |
| [03. 영상 포즈 검증 · 데이터셋](./docs/03-video-pose-validation-and-datasets.md) | 2D/3D 마커리스 오차 기준, 공개 데이터셋(GAVD, GAIT-IT) | Kidziński (2020), Stenum (2021), Washabaugh (2022), Uhlrich (2023) |
| [04. 참고 문헌 · v2 로드맵](./docs/04-references-and-clinical-roadmap.md) | 검증 완료 27편 서지 테이블 및 임상 확장 로드맵 | 전체 통합 |
| [05. 경사 · 계단 오르기 생체역학](./docs/05-incline-and-stair-biomechanics.md) | 오르막 각도 적응, 계단 5단계(`WA/PU/FCn/FCl/FP`), 노징 통과 | Lay (2006), McIntosh (2006), McFadyen & Winter (1988), Riener (2002) |
| [06. 나이 · 성별 · 신체 조건 & 역추론 모델](./docs/06-age-sex-body-gait-variations.md) | 연령×성별 속도, BMI·Hof 무차원 정규화, 근감소증 기준, 8패턴 역추론·GPS | Bohannon (2011), DeVita (2000), Cho (2004), Hof (1996), Browning (2007), Baker (2009) |

---

## 빠른 시작 (Quick Start)

[Bun](https://bun.sh/) 1.2 이상이 필요합니다. `bun install` 실행 시 `postinstall` 스크립트가 MediaPipe WASM 런타임 파일을 `static/wasm/`으로 자동 복사합니다.

```bash
git clone https://github.com/JAICHANGPARK/open-gait-analysis.git
cd open-gait-analysis

bun install          # 의존성 설치 + MediaPipe WASM 자동 복사
bun run dev          # 개발 서버 실행 (http://localhost:5173)
```

### 테스트 · 정적 진단 · 빌드

```bash
bun test             # 생체역학 · 다각도 3D · 지형 · BMI/Hof · 30개국어 · 접근성 34개 테스트
bun run check        # svelte-kit sync && svelte-check (0 errors, 0 warnings)
bun run build        # 프로덕션 빌드 (언어별 지연 청크 분리)
bun run preview      # 빌드 결과 로컬 미리보기
```

### 공개 보행 장애 데이터셋(GAVD) 인덱스 조회 CLI

```bash
bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10
```

---

## 프로젝트 구조

```text
open-gait-analysis/
├── README.md                      # English (기본)
├── README.ko.md                   # 한국어
├── README.ja.md                   # 日本語
├── README.zh.md                   # 简体中文
├── docs/                          # 임상·생체역학 문헌 지식 베이스 & 언어별 데모 GIF
│   ├── assets/
│   │   ├── en/                    # 영어 데모 GIF (5개)
│   │   ├── ko/                    # 한국어 데모 GIF (5개)
│   │   ├── ja/                    # 일본어 데모 GIF (5개)
│   │   └── zh/                    # 중국어 데모 GIF (5개)
│   └── 01..06-*.md                # 검증 완료 생체역학 문서
├── scripts/
│   └── fetch_gavd_index.ts        # GAVD 공개 데이터셋 URL 필터 스크립트
├── src/
│   ├── lib/
│   │   ├── components/            # 모션 스테이지, 역추론 패널, 교정 가이드, 3관절 스택 등
│   │   ├── gait/                  # 순수 생체역학 엔진 (TS) + 34개 단위 테스트
│   │   │   ├── classifier.ts      # 8패턴 블라인드 역추론 · Baker (2009) GPS/GVS
│   │   │   ├── filter.ts          # 결측 보간 · 2차 제로-위상 Butterworth
│   │   │   ├── guidance.ts        # 정상 보행 목표 궤적 편차(Δ) · 교정 로드맵
│   │   │   ├── kinematics.ts      # HS/TO 검출, MTC, SI, 3D 투영, 임상 요약
│   │   │   ├── mediapipe.ts       # 브라우저 내 IMAGE 모드 다중 인물 추적
│   │   │   ├── normative.ts       # Rancho 8단계 · 계단 5단계 · Bohannon 연령/성별 기준
│   │   │   ├── samples.ts         # 번들 임상·다각도 샘플 메타데이터
│   │   │   ├── simulator.ts       # 6대 패턴 × 3종 지형 × 분절 길이 시뮬레이터
│   │   │   ├── terrain.ts         # 경사·계단 기하학 순수 함수
│   │   │   ├── viewpoint.ts       # 3D 해부학 삼각좌표계 & 시점 판별
│   │   │   └── gait.test.ts       # 생체역학·다국어·접근성 단위 테스트
│   │   ├── i18n/                  # 30개국어 지연 로딩 JSON 팩 & RTL 지원
│   │   └── ui/
│   │       └── a11y.ts            # 모달 포커스 트랩 & LTR/RTL 로빙 탭인덱스 헬퍼
│   └── routes/
│       ├── +page.svelte           # GaitLab 메인 워크벤치
│       └── layout.css             # 디자인 토큰, WCAG AA 대비, 적응형 CSS
└── static/
    └── samples/                   # 오픈 라이선스 실제 보행 샘플 영상 (SAR 1:1)
```

---

## 번들 샘플 영상 라이선스

`static/samples/`의 실제 촬영 영상은 오픈 액세스 / 퍼블릭 도메인 출처를 정방형 픽셀(`SAR 1:1`) H.264 MP4로 변환해 포함했습니다. 상세 출처는 [`static/samples/ATTRIBUTION.md`](./static/samples/ATTRIBUTION.md)에서 확인할 수 있습니다.

- **`outdoor-multiangle.mp4`** — Wikimedia Commons (*Walking in the sands*, **CC BY 3.0**)
- **`nih-crouch-gait-lr.mp4`**, **`nih-crouch-gait-rl.mp4`** — NIH Clinical Center, Functional & Applied Biomechanics Section (**Public Domain**)
- **`parkinson-outdoor-rear.mp4`**, **`parkinson-acoustic-cue.mp4`** — Wikimedia Commons (*Cueing for Levodopa-Induced Dyskinesias in Parkinson's Disease*, **CC BY 4.0**)
- **`parkinsonism-walker-hallway.mp4`** — *BMC Neurology* (2013, POLG1 파킨슨증 워커 보행, **CC BY 2.0**)
- **`exoskeleton-rehab-gait.mp4`** — Wikimedia Commons (*Exoskeleton testing*, **CC BY 2.0**)

---

## 의료 · 규제 유의사항

> **주의**: 본 소프트웨어와 분석 결과는 **교육 · 연구 · 임상 보조 참고용 시뮬레이터**이며, 식약처(MFDS)/FDA 인허가 의료기기 또는 확정 의학적 진단을 대체하지 않습니다. 단일 카메라 기반 포즈 추정에는 원근 오차·가림·회전 추정 한계가 존재하므로, 실제 환자 진단·치료 결정 전에는 마커 기반 3D 광학 모션캡처 및 지면반력판(Force Plate) 데이터와의 교차 검증이 필요합니다.

## License

소스 코드는 [MIT License](./LICENSE)로 배포됩니다.
