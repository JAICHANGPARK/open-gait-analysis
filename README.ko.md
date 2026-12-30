<div align="center">

# GaitLab

**임상·생체역학 문헌 기반 보행 장애 궤적 분석 & 실시간 영상 추적 시뮬레이터**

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
  <a href="./README.md">English</a> · <strong>한국어</strong> · <a href="./README.ja.md">日本語</a> · <a href="./README.zh.md">简体中文</a>
</p>

<p>
  <strong>평지 · 경사 오르기 · 계단 오르기</strong> 전향 기구학 시뮬레이션과<br/>
  <strong>5종 엔진 2D/3D 보행 영상 분석</strong>(MediaPipe Lite/Full/Heavy · RTMW3D-L 133관절 WebGPU/WASM · GVHMR World-Grounded 3D),<br/>
  <strong>인터랙티브 3D 모션 스테이지</strong>, <strong>병원 파일럿 캘리브레이션·리포트 스위트</strong>를 하나의 워크벤치에서 제공합니다.
</p>

</div>

---

## Live Demo

### 홍보 영상 (1080p · 37초)
> 파라메트릭 시뮬레이터, 인터랙티브 3D 계단 스테이지, 무업로드 실제 임상 영상 좌우 분할 뷰(`영상 | 3D 스테이지`), 실시간 궤적 루프·Rancho 3관절 운동학, 블라인드 8패턴 감별 추론, 병원 파일럿 임상 스위트 전체를 한눈에 소개합니다.

**[홍보 영상 보기 / 다운로드 — `promo-gaitlab.mp4` (1920×1080 · 30 fps · 3.9 MB)](./docs/assets/promo-gaitlab.mp4)**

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

### 6. 인터랙티브 3D 모션 스테이지 (`2D ↔ 3D` · 5종 카메라 프리셋 · 계단 지형)
> 무의존성 Canvas 3D 렌더러(`stage3d.ts`)로 360° 드래그 회전 · 휠 줌 · 5종 프리셋(**`3/4 사선`, `측면 90°`, `정면`, `후면`, `탑뷰`**)을 지원하며, 이동형 3D 바닥/계단 그리드, 발바닥 그림자, 수직 MTC 드롭 라인, 3D 녹색 점선 정상 목표 루프를 렌더링합니다.

![GaitLab 인터랙티브 3D 모션 스테이지 데모](./docs/assets/ko/demo-3d-stage.gif)

### 7. 좌/우 분할 뷰 (`영상 분석 | 3D 모션 스테이지`) · RTMW3D-L & 바닥 보정
> **좌측(실제 영상 분석)** 에 `parkinson-outdoor-rear.mp4` (**RTMW3D-L · WebGPU/WASM**) 추적 및 **2점 바닥 실측·수평 기울기 보정**(`3.00 m · -1.7°`)을, **우측(3D 모션 스테이지)** 에 실시간 동기화된 **`3/4 사선`, `측면 90°`, `후면`** 3D 월드 포즈 회전을 나란히 배치해 직관적으로 비교합니다.

![GaitLab 좌/우 분할 뷰 RTMW3D-L 바닥 보정 및 3D 회전 데모](./docs/assets/ko/demo-rtmw3d-calibration.gif)

### 8. 병원 파일럿 임상 스위트 (Perry · Baker MAP · MCID · 스파크라인 · A4 PDF)
> **Perry (1995) 기능적 보행 등급**, **Baker (2009) 6관절 MAP(GVS)** 프로필, **6행 PT 주기별 관절 마일스톤** 및 **전/후 MCID 비교**, **익명 로컬 종단 SVG 추세 스파크라인**, **오프라인 1페이지 A4 인쇄용 임상 PDF 리포트**까지 전 과정을 한 화면에서 확인합니다.

![GaitLab 병원 파일럿 임상 스위트 데모](./docs/assets/ko/demo-clinical-suite.gif)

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
- **5종 엔진 다각도 실제 영상 포즈 파이프라인 (무서버 + 선택형 GVHMR 3D)**
  - 브라우저 로컬 엔진(서버 전송 없음, 영구 Cache API 저장 및 스트리밍 다운로드 진행률 지원): **MediaPipe Pose**(`Lite` / `Full` / `Heavy`, 33관절, 전체 프레임 `IMAGE` 모드 + `numPoses: 3` 대상자 연속성 추적) 및 **RTMW3D-L**(133관절 WholeBody 3D · 발 6점 랜드마크 · ONNX Runtime Web WebGPU/WASM · WebGPU 안전 크롭 및 계층적 해부학 Z깊이 경계)
  - 선택형 **GVHMR 3D** 월드 기준 SMPL(24관절, 오른손계 `Rx(180°)` 변환) — 로컬 FastAPI 브리지(`python-bridge/server.py`), 무료 **Google Colab T4 GPU 노트북**(`python-bridge/GaitLab_GVHMR_Colab.ipynb`), 또는 오프라인 `gvhmr-gaitlab-v1` JSON 직접 임포트 지원
  - `자동` / `측면` / `정면` / `후면` / `사선` 시점 판별, 3D 해부학 좌표계 회전 보정, 프레임별 로컬 지면/스케일 보정, 2차 제로-위상 Butterworth 저역통과 필터(`filtfilt`)
- **인터랙티브 2D / 3D 모션 스테이지**
  - `2D` ↔ `3D` 즉시 전환(`stage3d.ts` 무의존성 Canvas 3D 렌더러), 마우스 드래그 360° 회전 · 휠 줌 · 더블클릭 리셋 · 5종 카메라 프리셋(`3/4`, `Side 90°`, `Front`, `Rear`, `Top`)
  - 깊이 정렬 3D 스켈레톤, 이동형 3D 평지/경사/계단 지형 그리드, 발바닥 그림자 · 수직 MTC 드롭 라인, 3D 궤적 잔상, 3D 녹색 점선 정상 목표 루프 렌더링
- **2점 바닥 실측 캘리브레이션 & 수평선 기울기 보정**
  - 영상 프레임 위 알려진 거리의 바닥 마커 2점(A/B) 클릭으로(`calibration.ts`) 16:9 픽셀 비율 보정이 반영된 실제 `meters/px` 스케일 산출 및 핸드헬드 카메라 롤 수평 보정, 1줄 임상 촬영 가이드 바 제공
- **병원 파일럿 MD / PT 임상 스위트 & 안정화 차트**
  - **Perry (1995) 기능적 보행 등급**(`Household` / `Limited Community` / `Community` / `Full Community`) 및 전체 GPS와 함께 **Baker (2009) 6관절 MAP(GVS)** 막대 프로필 제공
  - **6행 PT 주기별 핵심 관절 마일스톤** 표(IC 무릎, 입각기 최소 무릎, 유각기 최대 무릎, TSt 고관절 신전, 유각기 발목 배굴, PSw 추진력) 및 임상 정상 범위
  - **비측면 신뢰도 가드 & 안전 마스킹**(`evaluateMetricReliability`): 정면/후면/사선 영상에서 경고 배너를 띄우고 저신뢰 단안 시상면 지표를 기본 마스킹(연구자 해제 토글 지원)
  - **원클릭 EMR / SOAP 임상 노트 복사** + **오프라인 1페이지 A4 인쇄용 임상 PDF 리포트**(`printReport.ts`, 3관절 곡선 · Hip–Knee 사이클로그램 · Baker MAP 인라인 벡터 SVG, 무CDN, 임상의 서명란) + **CSV 내보내기**
  - **익명 로컬 종단 세션 기록**(`localStorage`, 보행 속도 · GPS SVG 추세 스파크라인, 전/후 **MCID** 변화량 비교, `gaitlab-research-sessions-v1` 연구용 JSON 내보내기)
  - **안정화 임상 차트**(`chartBounds.ts`): 평균 루프 기반 라이브 위상 마커 및 분위수 경계 동적 축으로 사이클로그램 · 루프/월드/CoM · 3관절 스택 · MTC · 실시간 파형의 경계 이탈 지터 제거
- **역추론 보행 장애 감별 분석 & Baker (2009) `sGPS (6-GVS)` 점수**
  - `presetId`를 참조하지 않고 실측 시공간·운동학 지표만으로 **8개 패턴**과 환측 방향, 근거 지표 체크리스트를 블라인드 역추론
  - **Winter (2009) Table 4.1 14분절 전신 CoM** 및 **뉴턴 2법칙 기반 GRF 추정 벡터(`com_newton_proxy`, 지면반력판 미측정 추정치)** — M자 수직 부하·제동/추진 전단력·CoP 진행과 `sGPS (6-GVS)` · 고관절 기준축 출처 명시 (`kinetics.ts`)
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

[Bun](https://bun.sh/) 1.2 이상이 필요합니다. `bun install` 실행 시 `postinstall` 스크립트가 MediaPipe WASM(`static/wasm/`)과 ONNX Runtime Web WASM/WebGPU 파일(`static/ort/`)을 자동 복사합니다.

```bash
git clone https://github.com/JAICHANGPARK/open-gait-analysis.git
cd open-gait-analysis

bun install          # 의존성 설치 + MediaPipe & ONNX Runtime Web 자동 복사
bun run dev          # 개발 서버 실행 (http://localhost:5173)
```

### Docker 빠른 실행

```bash
docker compose up --build                    # GaitLab 프로덕션 컨테이너 실행 (http://localhost:3000)
docker compose --profile gvhmr up --build    # 선택형 로컬 GVHMR 3D 브리지 포함 (127.0.0.1:8765)
```

> `GAITLAB_PORT` / `GVHMR_PORT` 환경변수로 포트를 변경할 수 있으며, `INSTALL_TORCH=true`로 GVHMR 브리지 이미지에 선택형 PyTorch 의존성을 설치할 수 있습니다.

### 테스트 · 정적 진단 · 빌드

```bash
bun test             # 76개 단위 테스트 (생체역학 · 동역학 추정 · 3D 다각도 · RTMW3D-L · 캘리브레이션 · 임상 스위트 · 차트 · 30개국어 · 접근성)
bun run check        # svelte-kit sync && svelte-check (0 errors, 0 warnings)
bun run build        # 프로덕션 빌드 (@sveltejs/adapter-node, 언어별 지연 청크 분리)
bun run preview      # 빌드 결과 로컬 미리보기
```

### 선택 사항: GVHMR 3D (Colab T4 GPU / 로컬 브리지)

- **무GPU(권장):** Google Colab(T4 GPU)에서 [`python-bridge/GaitLab_GVHMR_Colab.ipynb`](./python-bridge/GaitLab_GVHMR_Colab.ipynb)를 실행해 `gvhmr-gaitlab-v1` JSON을 내보낸 뒤 GaitLab의 `GVHMR 3D` 탭에서 바로 불러옵니다.
- **로컬 FastAPI 브리지:** 설치 및 실행 방법은 [`python-bridge/README.md`](./python-bridge/README.md)를 참고하세요.

```bash
python3 -m unittest python-bridge/test_bridge.py   # Python SMPL 브리지 단위 테스트 (3개)
python3 python-bridge/server.py                    # 로컬 GVHMR 3D 브리지 서버 실행
```

### 공개 보행 장애 데이터셋(GAVD) 인덱스 조회 CLI

```bash
bun run scripts/fetch_gavd_index.ts --pattern parkinsons --limit 10
```

---

## 프로젝트 구조

```text
open-gait-analysis/
├── Dockerfile                     # 멀티스테이지 Bun + adapter-node 프로덕션 이미지
├── docker-compose.yml             # 원커맨드 GaitLab + 선택형 GVHMR 브리지 프로필
├── .dockerignore
├── README.md                      # English (기본)
├── README.ko.md                   # 한국어
├── README.ja.md                   # 日本語
├── README.zh.md                   # 简体中文
├── docs/                          # 임상·생체역학 문헌 지식 베이스 & 언어별 데모 GIF
│   ├── assets/
│   │   ├── promo-gaitlab.mp4      # 1080p 홍보 영상 (37초, 3.9 MB)
│   │   ├── en/                    # 영어 데모 GIF (8개)
│   │   ├── ko/                    # 한국어 데모 GIF (8개)
│   │   ├── ja/                    # 일본어 데모 GIF (8개)
│   │   └── zh/                    # 중국어 데모 GIF (8개)
│   └── 01..06-*.md                # 검증 완료 생체역학 문서
├── python-bridge/                 # 선택형 GVHMR 3D 브리지 & Colab T4 GPU 파이프라인
│   ├── Dockerfile                 # 선택형 GVHMR 브리지 컨테이너 (기본 INSTALL_TORCH=false)
│   ├── GaitLab_GVHMR_Colab.ipynb  # Google Colab T4 GPU 내보내기 노트북 (gvhmr-gaitlab-v1)
│   ├── server.py                  # 로컬 FastAPI GVHMR 브리지 서버
│   ├── smpl_to_gaitlab.py         # 오른손계 Rx(180°) SMPL → GaitLab 변환기
│   ├── export_gvhmr_json.py       # 오프라인 CLI JSON 내보내기
│   ├── test_bridge.py             # Python 브리지 단위 테스트 (3개)
│   └── README.md                  # 브리지 & Colab 실행 가이드
├── scripts/
│   └── fetch_gavd_index.ts        # GAVD 공개 데이터셋 URL 필터 스크립트
├── src/
│   ├── lib/
│   │   ├── components/            # 모션 스테이지, 역추론 패널, 교정 가이드, 지표표, 세션 기록 & 차트
│   │   │   └── ClinicalSessionHistory.svelte # 종단 세션 기록, 스파크라인, MCID & JSON 내보내기
│   │   ├── gait/                  # 순수 생체역학·동역학 엔진 (TS) + 76개 단위 테스트
│   │   │   ├── calibration.ts     # 2점 바닥 실측 캘리브레이션 & 수평선 기울기 보정
│   │   │   ├── chartBounds.ts     # 동적 분위수 축 경계 & 평균 루프 라이브 마커
│   │   │   ├── classifier.ts      # 8패턴 블라인드 역추론 · Baker (2009) GPS/GVS
│   │   │   ├── clinicalReport.ts  # Perry 등급, PT 마일스톤, 신뢰도 가드, MCID & SOAP
│   │   │   ├── exportCsv.ts       # 임상 지표 및 운동학 CSV 내보내기
│   │   │   ├── filter.ts          # 결측 보간 · 2차 제로-위상 Butterworth
│   │   │   ├── guidance.ts        # 정상 보행 목표 궤적 편차(Δ) · 교정 로드맵
│   │   │   ├── gvhmrBridge.ts     # GVHMR 로컬 브리지 클라이언트 & JSON 임포터
│   │   │   ├── kinematics.ts      # HS/TO 검출, MTC, SI, 3D 투영, 임상 요약
│   │   │   ├── kinetics.ts        # Winter 14분절 전신 CoM & 뉴턴 2법칙 GRF 추정
│   │   │   ├── mediapipe.ts       # 브라우저 내 IMAGE 모드 다중 인물 추적
│   │   │   ├── modelStore.ts      # 영구 Cache API 모델 저장소 & 스트리밍 다운로드
│   │   │   ├── normative.ts       # Rancho 8단계 · 계단 5단계 · Bohannon 연령/성별 기준
│   │   │   ├── printReport.ts     # 오프라인 1페이지 A4 인쇄용 임상 PDF 리포트 (인라인 SVG)
│   │   │   ├── rtmw3d.ts          # RTMW3D-L 133관절 ONNX Runtime Web (WebGPU/WASM)
│   │   │   ├── samples.ts         # 번들 임상·다각도 샘플 메타데이터
│   │   │   ├── sessionStore.ts    # 익명 로컬 종단 세션 저장소 (localStorage)
│   │   │   ├── simulator.ts       # 6대 패턴 × 3종 지형 × 분절 길이 시뮬레이터
│   │   │   ├── stage3d.ts         # 무의존성 인터랙티브 Canvas 3D 모션 스테이지
│   │   │   ├── terrain.ts         # 경사·계단 기하학 순수 함수
│   │   │   ├── types.ts           # 공용 생체역학·3D 포즈·임상 타입
│   │   │   ├── viewpoint.ts       # 3D 해부학 삼각좌표계 & 시점 판별
│   │   │   └── gait.test.ts       # 76개 단위 테스트 (생체역학·동역학·3D·임상·다국어·접근성)
│   │   ├── i18n/                  # 30개국어 지연 로딩 JSON 팩 & RTL 지원
│   │   └── ui/
│   │       └── a11y.ts            # 모달 포커스 트랩 & LTR/RTL 로빙 탭인덱스 헬퍼
│   └── routes/
│       ├── +page.svelte           # GaitLab 메인 워크벤치
│       └── layout.css             # 디자인 토큰, WCAG AA 대비, 적응형 CSS
└── static/
    └── samples/                   # 오픈 라이선스 실제 보행 샘플 영상 7종 (SAR 1:1)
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
