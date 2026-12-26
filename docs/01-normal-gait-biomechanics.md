# 01. 정상 보행 생체역학 및 임상 평가 기준

본 문서는 정상 성인 보행의 주기 분류, 관절 운동학, 시공간 지표, 최소 발끝 여유고(MTC), 표준 지수(GPS·대칭성), 그리고 지면반력판 없이 영상 좌표만으로 보행 이벤트를 검출하는 기구학적 알고리즘의 의학적 근거를 정리합니다.

---

## 1. Rancho Los Amigos 8단계 보행 주기 모델

Jacquelin Perry와 Judith M. Burnfield의 *Gait Analysis: Normal and Pathological Function* (2010)에 따라, 보행 주기(Gait Cycle, GC)는 한쪽 발의 초기 접지(0%)부터 같은 쪽 발의 다음 초기 접지(100%)까지를 **2개 대단계(입각기/유각기)**, **3대 기능 과제**, **8개 세부 단계**로 구분합니다.

| 대단계 | 기능 과제 | 약어 | 영문 / 국문 명칭 | 표준 구간 (% GC) | 핵심 생체역학 목적 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **입각기 (Stance, ~60%)** | 체중 수용 (Weight Acceptance) | **IC** | Initial Contact (초기 접지) | 0–2% (또는 0–3%) | 뒤꿈치 접지로 Heel Rocker 형성, 제1 양하지 지지 시작 |
| | | **LR** | Loading Response (부하 반응기) | 2–12% | 반대쪽 발끝 이지(TO)까지 충격 흡수 및 체중 이전 |
| | 단하지 지지 (Single Limb Support) | **MSt** | Mid Stance (중간 입각기) | 12–31% | 반대쪽 TO 이후 체중 중심(CoM)이 지지 발 위를 전진 |
| | | **TSt** | Terminal Stance (말기 입각기) | 31–50% | 뒤꿈치 들림(Heel-Off) → 반대쪽 IC 직전까지 전방 추진 |
| | 하지 전진 (Limb Advancement) | **PSw** | Pre-Swing (전유각기) | 50–60% | 반대쪽 IC ~ 동측 TO, 제2 양하지 지지 및 유각 전환 |
| **유각기 (Swing, ~40%)** | 하지 전진 (Limb Advancement) | **ISw** | Initial Swing (초기 유각기) | 60–73% | 발끝 이지 후 빠른 무릎 굴곡으로 지면 여유고 확보 및 가속 |
| | | **MSw** | Mid Swing (중간 유각기) | 73–87% | 경골이 지면에 수직이 될 때까지 전진 (MTC 발생 핵심 구간) |
| | | **TSw** | Terminal Swing (말기 유각기) | 87–100% | 감속 및 다음 초기 접지를 위한 무릎 신전·발목 중립 준비 |

> 문헌과 코호트에 따라 경계값이 ±1~3% 범위에서 소폭 달라질 수 있으며, GaitLab([normative.ts](../src/lib/gait/normative.ts))은 위 표준 Perry & Burnfield 기준을 채택합니다.

### 보행의 3대 로커(Rocker) 기전
1. **Heel Rocker (IC–LR)**: 종골(뒤꿈치)을 축으로 발을 지면에 부드럽게 내리며 대퇴사두근·전경골근의 원심성 수축으로 충격을 흡수합니다.
2. **Ankle Rocker (MSt)**: 거퇴관절(발목)을 축으로 경골이 고정된 발 위를 전진하며 체중 중심이 앞으로 이동합니다.
3. **Forefoot Rocker (TSt–PSw)**: 중족지절관절(발볼)을 축으로 뒤꿈치가 들리고(Heel-Off), 강력한 족저굴곡 추진과 무릎 굴곡이 일어납니다.

---

## 2. 정상 시상면 관절 운동학 (Winter / Perry & Burnfield)

### 표준 부호 규약 (ISB / 임상 보행분석실 규약)
* **고관절 (Hip)**: 굴곡(Flexion) `+` / 신전(Extension) `−`
* **무릎 관절 (Knee)**: 굴곡(Flexion) `+` / 신전(Extension) `−`
* **발목 관절 (Ankle)**: 배측굴곡(Dorsiflexion) `+` / 저측굴곡(Plantarflexion) `−`
* **체간 (Trunk)**: 전방 숙임(Forward lean) `+`

### 단계별 정상 각도 이정표 (David Winter, 2009)

| 보행 이벤트 / 단계 | 주기 (% GC) | 고관절 (Hip) | 무릎 관절 (Knee) | 발목 관절 (Ankle) |
| :--- | :---: | :---: | :---: | :---: |
| **Initial Contact (IC)** | 0% | 약 20°–30° 굴곡 | 약 0°–5° 굴곡 | 0° (중립) |
| **Loading Response (LR)** | ~10–12% | 약 20°–26° 굴곡 | 약 15°–20° 굴곡 *(충격 흡수 파형)* | 약 5°–10° 저측굴곡 *(1st rocker)* |
| **Mid Stance (MSt)** | ~30% | ~0°–2° (중립 통과) | 약 0°–6° 굴곡 | 약 4°–5° 배측굴곡 *(2nd rocker)* |
| **Terminal Stance (TSt)** | ~45–50% | 약 10°–15° 신전 | ~0°–4° (최소 입각 굴곡) | 약 10° 배측굴곡 *(최대)* |
| **Toe-Off (TO)** | ~60% | 약 4°–10° 신전 | 약 35°–40° 굴곡 | 약 14°–16° 저측굴곡 *(3rd rocker)* |
| **Mid Swing (MSw)** | ~72–80% | 약 18°–31° 굴곡 | 약 60°–62° 굴곡 *(최대 유각 피크)* | 0°–2° 배측굴곡 *(발끝 여유고 확보)* |

* **무릎의 이중 굴곡 파형(Double-peak Knee Flexion)**: 입각기 초기 약 18°(충격 흡수)와 유각기 초기 약 62°(지면 통과)의 두 봉우리가 정상 보행의 대표적 형태학적 특징입니다.

### 골반 경사 (Pelvic Tilt) 및 인체 분절 길이 비율
* **골반 전방 경사 (Kadaba et al., 1990; Bovi et al., 2011)**: 정상 보행 시 평균 **약 7°–15° 전방 경사**(중앙 약 10°) 범위에서 주기 내 약 3°–4° 폭으로 미세하게 진동합니다.
* **인체 분절 길이 비율 (David Winter, 2009 Table 4.1, 신장 $H$ 대비)**:
  * **허벅지 (Thigh)**: `0.245 × H` (대전자 → 무릎 관절 중심)
  * **종아리 (Shank)**: `0.246 × H` (무릎 관절 중심 → 복사뼈)
  * **발 길이 (Foot)**: `0.152 × H` (종골 후단 → 발끝)
  * **발목 높이 (Malleolus height)**: `0.039 × H`

---

## 3. 정상 시공간 지표 및 기능적 보행 속도 기준

### Bohannon & Williams Andrews (2011) — 정상 보행 속도 메타분석
* **출처**: Bohannon RW, Williams Andrews A. *Normal walking speed: a descriptive meta-analysis.* Physiotherapy. 2011. DOI: `10.1016/j.physio.2010.12.004` | PMID: `21820535`
* 건강한 성인의 편안한(자발적) 보행 속도를 **연령대와 성별별로 메타분석**하여 제시한 대표 참조 연구입니다. 고령으로 갈수록 보행 속도는 점진적으로 감소하므로, 실제 임상 평가에서는 연령·성별 보정 참조 범위와의 비교가 권장됩니다.

### Fritz & Lusardi (2009) — "제6의 활력징후(The Sixth Vital Sign)"로서의 보행 속도
* **기능적 보행 능력 임계값**:
  * **`< 0.4 m/s`**: 실내 제한 보행자(Household ambulator) — 높은 의존도 및 기능 저하 위험
  * **`0.4 – 0.8 m/s`**: 제한적 지역사회 보행자(Limited community ambulator)
  * **`≥ 0.8 m/s`**: 지역사회 독립 보행 기준선 (초과 시 낙상·입원 위험 유의하게 감소)
  * **`1.20 – 1.45 m/s`**: 건강한 성인 표준 쾌적 보행 속도 (GaitLab 기본 참조 범위)

### 지지기 항등식 (Support Phase Identities)
정상 및 병적 보행 분석에서 다음 항등식이 항상 성립합니다. GaitLab([kinematics.ts](../src/lib/gait/kinematics.ts))은 이 항등식을 직접 적용합니다.
* `좌측 단하지 지지기 (%) = 우측 유각기 (%)`
* `우측 단하지 지지기 (%) = 좌측 유각기 (%)`
* `양하지 지지기 (%) = 100% − 좌측 단하지 지지기 − 우측 단하지 지지기 = 좌측 입각기 + 우측 입각기 − 100%`

---

## 4. 최소 발끝 여유고 (MTC)와 낙상 위험

* **출처**: Begg R, Best R, Dell'Oro L, Taylor S. *Minimum foot clearance during walking: strategies for the minimisation of trip-related falls.* Gait & Posture. 2007;25(2):191–198. DOI: `10.1016/j.gaitpost.2006.03.008` | PMID: `16678418`
* **정의**: 중간 유각기(Mid-Swing, 유각 구간 약 40–50% 부근)에서 발끝(hallux 또는 신발 앞코)과 지면 사이의 **최소 수직 거리**.
* **정상 성인 범위**: 약 **1.2 – 2.0 cm** (에너지 효율 최적화를 위해 매우 좁은 여유고를 유지).
* **통계적 특성**: MTC 분포는 정규 분포가 아니라 **양의 왜도(positively skewed)와 양의 첨도(positive kurtosis)**를 보입니다.
* **임상적 의의**: 고령자나 신경계 환자에서 MTC 평균 감소 또는 **변동성 증가**는 걸려 넘어짐(trip-related falls) 위험을 크게 높입니다.

---

## 5. 표준 종합 지수 및 기구학적 이벤트 검출

### Gait Profile Score (GPS) & Movement Analysis Profile (MAP)
* **출처**: Baker R, et al. *The Gait Profile Score and Movement Analysis Profile.* Gait & Posture. 2009. DOI: `10.1016/j.gaitpost.2009.05.020` | PMID: `19646881`
* 정상 참조 곡선 대비 환자 관절 각도 곡선의 **RMS(Root Mean Square) 편차**를 변수별(GVS: Gait Variable Score)로 막대그래프화한 것이 **MAP**, 모든 변수를 단일 각도 지표로 통합한 것이 **GPS**입니다.
* **최소 임상적 중요 차이 (MCID)**: Baker et al. (2012) 기준 **1.6°**.

### 대칭성 지표: Robinson Symmetry Index vs Patterson Symmetry Ratio
* **출처**: Patterson KK, et al. *Evaluation of gait symmetry after stroke: A comparison of current methods and recommendations for standardization.* Gait & Posture. 2010. DOI: `10.1016/j.gaitpost.2009.10.014` | PMID: `19932621`
* **Robinson Symmetry Index (SI, 현재 GaitLab 채택)**:
  $$\text{SI (\%)} = \frac{|L - R|}{0.5 \times (|L| + |R|)} \times 100$$
  (정상 성인 `< 5%`).
* **Patterson 권장 Symmetry Ratio**: `대칭 비율 = 긴 쪽 / 짧은 쪽` (완전 대칭 `= 1.0`). 뇌졸중 후 **유각기 시간(Swing time)**, 입각기 시간(Stance time), 보폭(Step length)을 핵심 평가 지표로 지정하며, 만성 뇌졸중에서 유각기 시간 비율이 **~1.06 이상**으로 비대칭이 진행될 수 있습니다.

### 지면반력판 없는 기구학적 HS / TO 검출 (Zeni et al., 2008)
* **출처**: Zeni JA Jr, Richards JG, Higginson JS. *Two simple methods for determining gait events during treadmill and overground walking using kinematic data.* Gait & Posture. 2008. DOI: `10.1016/j.gaitpost.2007.07.007` | PMID: `17723303`
* 골반(천골/중간 엉덩이) 중심 대비 **발뒤꿈치(heel) 전후 좌표가 최대(전방)인 시점 = Heel Strike (HS)**, **발끝(toe) 전후 좌표가 최소(후방)인 시점 = Toe-Off (TO)**로 검출합니다.
* **GaitLab 보완 구현**: 심한 저측굴곡 추진으로 인해 `min(toeX)` 단독 방식이 실제 지면 이지보다 늦게 찍히는 오차를 줄이기 위해, **적응형 지면 이지(ground liftoff) 전환점**을 우선 사용하고, 발 끌림(shuffling)이 심한 경우에만 후반 입각기 전후 최저점으로 폴백합니다.
