# 05. 경사 오르기(Uphill/Incline) 및 계단 오르기(Stair Ascent) 생체역학

본 문서는 **GaitLab**에 구현된 경사 오르기(`incline`) 및 계단 오르기(`stairs`) 시뮬레이션 모델의 동료 심사(Peer-reviewed) 문헌 근거, 단계 분류, 시상면 정상 관절 각도 및 병적 보행 적응 양상을 정리합니다.

---

## 1. 경사 오르기 (Uphill / Incline Walking)

### 1.1 주요 참고 문헌
* **Lay AN, Hass CJ, Gregor RJ (2006)** — *The effects of sloped surfaces on locomotion: A kinematic and kinetic analysis*, **Journal of Biomechanics**, 39(9):1621–1628.
  DOI: `10.1016/j.jbiomech.2005.05.005` · PMID: `15990102`
  (경사 `-39%`, `-15%`, `0%`, `+15%`, `+39%` 분석; 오르막에서 고관절 신전 모멘트 증가가 두드러지며 평지와 구별되는 신경운동 전략을 사용함)
* **McIntosh AS, Beatty KT, Dwan LN, Vickers DR (2006)** — *Gait dynamics on an inclined walkway*, **Journal of Biomechanics**, 39(13):2491–2502.
  DOI: `10.1016/j.jbiomech.2005.07.025` · PMID: `16169000`
  (경사 `0°`, `5°`, `8°`, `10°` 분석; 경사각 증가에 따라 초기 접지 시 고관절 굴곡·무릎 굴곡·발목 배측굴곡 및 체간 전방 숙임이 점진적으로 증가함)
* **Leroux A, Fung J, Barbeau H (2002)** — *Postural adaptation to walking on inclined surfaces: I. Normal strategies*, **Gait & Posture**, 15(1):64–74.
  DOI: `10.1016/s0966-6362(01)00181-3` · PMID: `11809582`
  (오르막 보행 시 무게중심 전방 이동을 위한 체간 및 골반 전방 기울임 전략 보고)

### 1.2 경사각별 시상면 변화 요약 (`10°` / `17.6%` 기준)

| 지표 | 평지 (`0°`) | 경사 `10°` 오르기 | 임상적 의의 |
| :--- | :---: | :---: | :--- |
| 초기 접지(IC) 고관절 굴곡 | ~28–30° | **~44–46°** (`+16.5°`) | 발을 높은 지면 위로 끌어올리기 위한 선행 굴곡 |
| 초기 접지(IC) 무릎 굴곡 | ~4–6° | **~21–23°** (`+17.5°`) | 경사면 충돌 흡수 및 신전근 추진 대비 |
| 입각기 발목 최대 배측굴곡 | ~10° | **~17–18°** (`+8.0°`) | 경사면 기울기에 따른 정강이 전방 진행 |
| 체간 전방 숙임 | ~3.3° | **~10.8–11.5°** | 무게중심(CoM) 전방 정렬 및 미끄럼 방지 |
| 입각기 비율 | ~60–62% | **~62–65%** | 추진 에너지 생성 시간 확보 |

---

## 2. 계단 오르기 (Stair Ascent)

### 2.1 주요 참고 문헌
* **McFadyen BJ, Winter DA (1988)** — *An integrated biomechanical analysis of normal stair ascent and descent*, **Journal of Biomechanics**, 21(9):733–744.
  DOI: `10.1016/0021-9290(88)90282-5` · PMID: `3182877`
  (계단 오르기 5단계 분류 및 단높이 `22 cm`/디딤판 `28 cm` 기준 입각기 `64%` / 유각기 `36%` 표준 모델 제시)
* **Riener R, Rabuffetti M, Frigo C (2002)** — *Stair ascent and descent at different inclinations*, **Gait & Posture**, 15(1):32–44.
  DOI: `10.1016/s0966-6362(01)00162-x` · PMID: `11809579`
  (계단 경사 `24°`, `30°`, `42°` 비교; 경사와 무관하게 계단 오르기는 **전족부 착지(forefoot strike)**로 시작됨)
* **Protopapadaki A, Drechsler WI, Cramp MC, Coutts FJ, Scott OM (2007)** — *Hip, knee, ankle kinematics and kinetics during stair ascent and descent in healthy young individuals*, **Clinical Biomechanics**, 22(2):203–210.
  DOI: `10.1016/j.clinbiomech.2006.09.010` · PMID: `17126461`
  (성인 건강한 대상자의 계단 오르기 고관절·무릎·발목 관절 각도 및 모멘트 참조값)

### 2.2 McFadyen & Winter (1988) 계단 오르기 5단계

| 약어 | 영문 / 국문 명칭 | 구간 (% GC) | 핵심 생체역학 기전 |
| :---: | :--- | :---: | :--- |
| `WA` | Weight Acceptance (체중 수용) | `0–14%` | 전족부(forefoot) 착지, 대퇴사두근 편심성 제어 |
| `PU` | Pull-Up (끌어올림) | `14–32%` | 무릎·고관절 신전근 구심성 수축으로 신체 수직 상승 |
| `FCn` | Forward Continuance (전방 진행) | `32–64%` | 지지발 위로 신체 전진, 후반부 강력한 저측굴곡 추진 |
| `FCl` | Foot Clearance (발 여유 통과) | `64–75%` | 계단 모서리(nosing) 통과를 위한 과대 고관절·무릎 굴곡 |
| `FP` | Foot Placement (발 착지 준비) | `75–100%` | 상단 디딤판 착지를 위한 하지 감속 및 전족부 배치 |

### 2.3 표준 계단(`17.5 cm × 28 cm`, `32°`) 정상 시상면 각도

| 관절 | IC (`0%`) | Pull-Up / MSt | Push-Off (`~64%`) | 유각기 최대 (`FCl/FP`) |
| :--- | :---: | :---: | :---: | :---: |
| 고관절 (Hip) | `~56°` 굴곡 | `~28° → 10°` 신전 | `~8°` 굴곡 | `~66°` 굴곡 |
| 무릎 (Knee) | `~61°` 굴곡 | `~26° → 12°` 구심 신전 | `~34°` 굴곡 | **`~86°`** 굴곡 |
| 발목 (Ankle) | `+12°` 배측굴곡 | `+18° → +21°` 배측 | `-16°` 저측굴곡 | `+13°` 배측굴곡 |
| 체간 숙임 | `~11–13°` | 유지 | 유지 | 유지 |

*(단높이가 커질수록 고관절·무릎 최대 굴곡각과 전방 체간 숙임이 증가하며, 평지와 달리 무릎 관절이 에너지 흡수기가 아닌 **순 파워 생성기(net power generator)**로 작동합니다.)*

---

## 3. 병적 보행에서의 임상적 위험

* **파킨슨 보행 (`parkinson`)**: 상체 과다 전방 숙임, 불충분한 무릎·고관절 굴곡으로 인해 계단 모서리(nosing) 걸림 및 경사면 낙상 위험이 급격히 높아집니다.
* **편마비 보행 (`hemiplegic`)**: 환측 무릎 신전 강직과 첨족(equinus)으로 인해 유각기 무릎 최대 굴곡이 감소(`~60°` 이하)하여 계단 모서리 통과 장애가 뚜렷하게 나타납니다.
* **계족 보행 (`steppage`)**: 발처짐(foot-drop)을 보상하려 오르막·계단 모두에서 과도한 고관절·무릎 거상이 발생합니다.
* **진통성 보행 (`antalgic`)**: 통증 측 입각기가 짧아져 Pull-Up 수직 상승이 비대칭적으로 일어나며 난간 의존도가 높아집니다.

---

## 4. GaitLab 구현 매핑

| 모듈 | 역할 |
| :--- | :--- |
| `src/lib/gait/terrain.ts` | 경사각·계단 단높이/디딤판·노징 오프셋(`0.38`) 및 지형 고도 순수 계산 함수 |
| `src/lib/gait/normative.ts` | `STAIR_ASCENT_PHASES`, `NORMATIVE_STAIR_*`, `getStairNormativeCurves()`, `getInclineNormativeCurves()`, `getClinicalNormsForTerrain()` |
| `src/lib/gait/simulator.ts` | 경사면 정확한 발-지면 접촉 기구학 및 계단 디딤판 Step-over-Step 앵커링 |
| `src/lib/components/GaitStage.svelte` | 1:1 등방성 시뮬레이터 투영, 경사 레일·각도 호, 스크롤 계단·노징 강조 렌더링 |
| `src/lib/components/ClinicalKinematicsStack.svelte` | 지형별 참조 음영 밴드 및 5단계/8단계 동기화 헤더 전환 |
