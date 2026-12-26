# 06. 나이 · 성별 · 신체 조건(BMI·하지장)에 따른 보행 차이 및 역추론 감별 모델

본 문서는 **나이(Age)**, **성별(Sex)**, **하지장·신장(Body Size & Leg Length)**, **체중/BMI·비만(Obesity)**, **근감소증(Sarcopenia)**이 정상 보행 및 보행 장애에 미치는 학술적 근거(동료 심사 논문 18편 + GPS 원논문 1편)와, 이를 **GaitLab** 시뮬레이터·지표 정규화·동적 판정·역추론 엔진에 직접 반영한 구현 명세를 정리합니다.

---

## 1. 나이(Age)에 따른 보행 기준 및 노화 생체역학

### 1.1 연령대 × 성별 쾌적 보행 속도 (Bohannon & Williams Andrews, 2011)
41개 연구, 건강한 지역사회 성인 **23,111명** 메타분석 (*Physiotherapy*, 97(3):182–189, DOI: `10.1016/j.physio.2010.12.004`, PMID: `21820535`).

| 연령대 | 남성 평균 (m/s) | 여성 평균 (m/s) | GaitLab 기본 참조 범위 (남 / 여, ±0.14) |
| :--- | :---: | :---: | :---: |
| 20–29세 | `1.36` | `1.34` | `1.22–1.50` / `1.20–1.48` |
| 30–39세 | `1.43` | `1.34` | `1.29–1.57` / `1.20–1.48` |
| 40–49세 | `1.43` | `1.39` | `1.29–1.57` / `1.25–1.53` |
| 50–59세 | `1.43` | `1.31` | `1.29–1.57` / `1.17–1.45` |
| 60–69세 | `1.34` | `1.24` | `1.20–1.48` / `1.10–1.38` |
| 70–79세 | `1.26` | `1.13` | `1.12–1.40` / `0.99–1.27` |
| 80–99세 | `0.97` | `0.94` | `0.83–1.11` / `0.80–1.08` |

> **고BMI 보정**: `BMI ≥ 30`인 성인은 Browning & Kram (2007)의 자발적 부하 완화 전략을 반영해 하한을 최대 `−0.12 m/s`까지 완화합니다(`lo - min(0.12, (BMI - 28) × 0.009)`).

### 1.2 노화·생존율·변동성 핵심 근거
* **Studenski et al. (2011, *JAMA*)**: 9개 코호트 **34,485명**(65세 이상) 통합 분석. 보행 속도가 `0.1 m/s` 증가할 때마다 생존율이 유의하게 상승(DOI: `10.1001/jama.2010.1923`, PMID: `21205658`).
* **Hollman, McDade & Petersen (2011, *Gait & Posture*)**: 건강한 70–85세 이상 노인의 연령×성별 시공간·보행 변동성 참조값 제시. 연령 증가에 따라 보폭 감소, 입각기/양하지 지지기 연장(`DS` 상승), 보행 변동성 상승 경향 확인(DOI: `10.1016/j.gaitpost.2011.03.024`, PMID: `21531139`).
* **DeVita & Hortobagyi (2000, *J Appl Physiol*)**: 젊은 성인 vs 노인의 하지 관절 토크·일(work) 비교. 노인은 **발목 저측굴곡 추진력(push-off)이 감소**하고, 부족한 추진 일을 **고관절 신전근/굴곡근으로 이동**시키는 **원위→근위 재분배(distal-to-proximal redistribution)**가 나타남(DOI: `10.1152/jappl.2000.88.5.1804`, PMID: `10797145`).
* **Boyer et al. (2017, *Exp Gerontol*)**: 청년·노년 보행 역학 메타분석. 노년층의 말기 입각기 발목 저측굴곡 각도·파워 감소와 고관절 보상 패턴이 일관되게 보고됨(DOI: `10.1016/j.exger.2017.05.005`, PMID: `28499954`).
* **Sutherland et al. (1980, *JBJS Am*; 1997, *Gait & Posture*)**: 소아 보행 성숙도 분석. 만 3.5–4세 무렵 성인형 관절 패턴에 도달하고, 이후 연령에 따른 보폭 증가와 케이던스 감소는 주로 **하지장 성장에 따른 역진자 물리 법칙**으로 설명됨(DOI: `10.2106/00004623-198062030-00004`, PMID: `7364807`; DOI: `10.1016/S0966-6362(97)00029-5`).

### 1.3 역학적 보행 장애 유병률
* **Verghese et al. (2006, *J Am Geriatr Soc*)**: 70–99세 지역사회 거주 노인 중 **35.0%**가 비정상 보행 소견(DOI: `10.1111/j.1532-5415.2005.00580.x`, PMID: `16460376`).
* **Mahlknecht et al. (2013, *PLOS ONE*)**: 60–97세 지역사회 성인 중 **32.2%**가 보행 장애(신경학적 24.0%, 비신경학적 17.4%, 복합 9.2%). 비신경학적(근골격계) 보행 장애는 여성에서 유의하게 더 흔함($p = 0.012$)(DOI: `10.1371/journal.pone.0069627`, PMID: `23894511`).

---

## 2. 성별(Sex)에 따른 보행 생체역학 차이

| 지표 (남성 대비 여성) | 관찰된 경향 | 주요 문헌 | GaitLab 반영값 (`simulator.ts` / `normative.ts`) |
| :--- | :--- | :--- | :--- |
| 케이던스 (분당 보수) | 더 높음 (`+4~6%`) | Öberg (1993), Cho (2004) | `cadenceMult × 1.045`, 정상 기준 `+4 spm` |
| 활보장 / 고관절 가동 | 약간 더 짧음 (`−3~6%`) | Öberg (1993), Ko (2011) | `hipExcursionMult × 0.955` |
| 골반 전방 경사 (Sagittal) | 더 큼 (`+2~3°`) | Kerrigan (1998), Cho (2004) | `pelvicTiltDeltaDeg + 2.2°` |
| 골반 관상면 기울기 (Obliquity) | 더 큼 (`+1.5~2.5°` 범위) | Smith (2002), Cho (2004) | `pelvicObliquityAmpDeg + 1.0°` (범위 `+2°`) |
| 무게중심(CoM) 수직 이동 | 약간 감소 (효율 보상) | Kerrigan (1998), Ko (2011) | `comLiftScale × 0.92` |

* **Öberg, Karsznia & Öberg (1993, *J Rehabil Res Dev*)**: 성별·연령별 정상 시공간 파라미터 참조표 (PMID: `8035350`).
* **Kerrigan, Todd & Della Croce (1998, *Am J Phys Med Rehabil*)**: 건강한 젊은 남녀의 보행 운동학·역학 비교 — 여성의 더 높은 케이던스, 더 큰 골반 전방 경사 및 고관절 굴곡 경향(DOI: `10.1097/00002060-199801000-00002`, PMID: `9482373`).
* **Smith, Lelas & Kerrigan (2002, *J Womens Health Gend Based Med*)**: 여성의 관상면 골반 경사(pelvic obliquity) 진폭 증가 및 에너지 절감 기전(DOI: `10.1089/15246090260137626`, PMID: `12165162`).
* **Cho, Park & Kwon (2004, *Clin Biomech*)**: 건강한 **한국인 성인 98명**의 3차원 보행 성별 차이 규명 — 여성의 전방 골반 경사 증가, 고관절 내전/내회전, 더 높은 케이던스 및 짧은 활보장(DOI: `10.1016/j.clinbiomech.2003.10.003`, PMID: `14967577`).
* **Ko et al. (2011, *J Biomech*)**: 고령자에서 성별에 따른 보행 운동학·운동역학 차이 지속 확인(DOI: `10.1016/j.jbiomech.2011.05.005`, PMID: `21601861`).

---

## 3. Hof (1996) 하지장 무차원 정규화 & 역진자 상사성

**Hof (1996, *Gait & Posture*, 4(3):222–223, DOI: `10.1016/0966-6362(95)01057-2`)**는 신장·하지장이 다른 사람(예: 소아 130 cm vs 성인 188 cm)을 공정하게 비교하기 위해 중력가속도 $g = 9.80665\text{ m/s}^2$ 와 하지장 $l_0\text{ (m)}$ 기반의 무차원 스케일링을 제안했습니다.

| 무차원 지표 | 수식 | 건강한 성인 쾌적 보행 참조 |
| :--- | :--- | :---: |
| 하지장 $l_0$ | `(thighCm + shankCm + 0.039 × H) / 100` | 성인 약 `0.85–0.95 m` |
| **Froude 수 ($Fr$)** | $Fr = \dfrac{v^2}{g \cdot l_0}$ | `0.14 – 0.25` |
| **무차원 속도 ($\hat{v}$)** | $\hat{v} = \dfrac{v}{\sqrt{g \cdot l_0}} = \sqrt{Fr}$ | `0.38 – 0.50` |
| **무차원 활보장 ($\hat{s}$)** | $\hat{s} = \dfrac{s}{l_0}$ | `1.45 – 1.75` |
| **무차원 케이던스 ($\hat{f}$)** | $\hat{f} = f_{\text{Hz}} \sqrt{\dfrac{l_0}{g}}$ | `0.50 – 0.62` |

> **GaitLab 물리 적용**: `simulator.ts`에서 `cadenceFactor = (refLegLenCm / legLenCm)^0.5` (`refLegLenCm = 83.47 cm`, 170 cm 기준)로 역진자 공진 주기를 스케일링해, 키 `145 cm`와 `188 cm`의 정상 보행자가 거의 동일한 무차원 속도($\hat{v}$)와 무차원 활보장($\hat{s}$)을 유지합니다.

---

## 4. 체중 · BMI · 비만과 슬관절 부하 및 근감소증 컷오프

### 4.1 비만·고BMI 보행 적응 및 관절 부하
* **Browning & Kram (2007, *Med Sci Sports Exerc*)**: 비만 성인은 정상 체중 성인 대비 **더 느린 자발 속도, 더 넓은 보간 폭, 더 긴 입각기/양하지 지지기**를 선택하여 지면반력과 슬관절 모멘트를 완화(DOI: `10.1249/mss.0b013e318076b54b`, PMID: `17805097`).
* **Runhaar et al. (2011, *Obes Rev*)**: 비만 보행 체계적 문헌고찰 — 보폭 감소, 보간 폭 증가, 양하지 지지기 증가 및 관상면 안정화 적응 확인(DOI: `10.1111/j.1467-789X.2010.00830.x`, PMID: `21438990`).
* **Messier et al. (2009, *Am J Phys Med Rehabil*; 2014, *Osteoarthritis Cartilage*)**: 과체중·비만 및 슬관절 골관절염 환자에서 체중 증가는 내측 슬관절 압축 하중과 외반·내전 모멘트(KAM)를 비례 이상으로 상승시킴(DOI: `10.1097/PHM.0b013e318198b51b`, PMID: `19847127`; DOI: `10.1016/j.joca.2014.03.003`, PMID: `24657805`).
* **KSSO / WHO 아시아-태평양 BMI 분류** (GaitLab UI 기본 표시):
  * `< 18.5` 저체중 · `18.5–22.9` 정상 · `23.0–24.9` 과체중 · `25.0–29.9` 비만 1단계 · `30.0–34.9` 비만 2단계 · `≥ 35.0` 고도비만
* **GaitLab 추정 상대 슬관절 부하 지수 (`relativeKneeLoadFactor`)**:
  $$\text{LoadIndex} = \frac{\text{weightKg}}{22 \times (H / 100)^2} \times \left(\frac{\max(0.5, v)}{1.35}\right)^{0.35}$$
  이상 체중(BMI 22) 및 표준 쾌적 속도(`1.35 m/s`) 대비 상대 부하를 교육·선별용으로 추정합니다.

### 4.2 근감소증 보행 속도 임상 컷오프 (50세 이상 적용)
* **EWGSOP2 — Cruz-Jentoft et al. (2019, *Age Ageing*)**: 보행 속도 **`≤ 0.8 m/s`** — 중증 근감소증 및 기능적 독립성 저하 기준(DOI: `10.1093/ageing/afy169`, PMID: `30312372`).
* **AWGS 2019 — Chen et al. (2020, *J Am Med Dir Assoc*)**: 보행 속도 **`< 1.0 m/s`** — 아시아 근감소증 신체 수행력 저하 선별 기준(DOI: `10.1016/j.jamda.2019.12.012`, PMID: `32033882`).

> **소아 오탐 방지**: `classifier.ts`에서 `sarcopeniaCutoffFlag`는 **50세 이상 성인(`ageYears >= 50`)**에게만 활성화됩니다.

---

## 5. GaitLab 코드 구현 매핑

| 모듈 | 반영된 연구 모델 |
| :--- | :--- |
| `src/lib/gait/normative.ts` | `computeBmi`, `getBmiCategoryKo`, `getDemographicStepWidthNormCm`, `getAgeSexSpeedNorm`(Bohannon 2011 + 고BMI 보정), `getClinicalNormsForTerrain`(신장·연령·성별·BMI 동적 범위) |
| `src/lib/gait/simulator.ts` | `computeDemographicMod`(노화 원위→근위 재분배, 75세+ 미세 CV, 소아 7세 미만 발목 성숙, 여성 케이던스·골반 경사/기울기·CoM 절감, 고BMI 서행·입각 연장·보간 폭 확대), Hof `l₀^(-0.5)` 역진자 스케일링, `simulatedFrontal` |
| `src/lib/gait/kinematics.ts` | `hof` 무차원 지표(`l₀`, `Fr`, `v̂`, `ŝ`, `f̂`, `bmi`, `relativeKneeLoadFactor`), `simulatedFrontal` 연동, 연령·성별·BMI 연동 `buildFindings` |
| `src/lib/gait/classifier.ts` | 8패턴 블라인드 역추론 + Baker (2009) GPS/GVS, 무차원 속도(`v̂ ≥ 0.36`) 공정 판정, 고BMI 보간 폭 임계값 보정, 연령 기준 연동 `sarcopenic_slow`, 50세+ AWGS/EWGSOP2 경계 플래그 |
| `src/lib/components/ClinicalMetricsTable.svelte` | 동적 참조 범위, `Hof (1996) 무차원 정규화 · 신체 부하` 블록, `관상면(Frontal)` 지표 스트립 |
| `src/lib/components/GaitInferencePanel.svelte` | `BMI ≥ 30` 상대 슬관절 부하·보정 안내, `AWGS 2019 / EWGSOP2` 경고 |
| `src/lib/gait/exportCsv.ts` | `pelvic_obliquity_deg`, `step_width_cm` CSV 열 포함 |

---

## 6. 역추론 보행 장애 감별 모델 (`src/lib/gait/classifier.ts`)

GaitLab은 `presetId`를 참조하지 않고, 순수하게 측정된 시공간·운동학 지표만으로 **8개 패턴**을 가중 기준 점수 + 온도 스케일 Softmax 확률(`%`)로 역추론합니다.

| 패턴 ID | 패턴명 | 핵심 판별 지표 |
| :--- | :--- | :--- |
| `normal` | 정상 보행 패턴 | `SI < 6%`, 연령·성별 속도 정상(또는 `v̂ ≥ 0.36`), `GPS < 7.5°`, `MTC 1.0–2.8 cm` |
| `parkinson` | 파킨슨형(종종걸음) | 체간 숙임 `≥ 12°`, 입각 무릎 굴곡 `≥ 8°`, 무릎 ROM `< 42°`, `MTC < 1.1 cm` |
| `hemiplegic` | 편마비(경직성) | `SI ≥ 12%`, 편측 유각 무릎 `< 44°` & 차이 `≥ 14°`, 입각 차이 `≥ 6%` |
| `crouch` | 웅크림 보행 | `15–45% GC` 평균 무릎 굴곡 `≥ 15°`, 최소 굴곡 `≥ 11°`, 과다 숙임 부재(`< 12°`) |
| `steppage` | 계족(발처짐) | 발목 최저 `≤ −14°`, 유각 무릎 과굴곡 `≥ 68°`, `MTC ≥ 3.0 cm` |
| `antalgic` | 진통성(통증 회피) | 입각 차이 `≥ 9%`, `SI ≥ 10%`, 양측 유각 무릎 굴곡 보존(`≥ 46°`, 차이 `< 14°`) |
| `ataxic` | 실조성 보행 | 주기 `CV ≥ 6.5%`, 보폭 `CV ≥ 7.5%`, 비편측성(입각 차이 `< 8%`), BMI 보정 넓은 보간 |
| `sarcopenic_slow` | 노쇠·근감소증성 서행 | `< 1.0 m/s` & 연령 기준 하회, 대칭·규칙적, 양하지 지지 `≥ 26%`, 발목 ROM `< 21°` |

* **Gait Profile Score (GPS / GVS)**: **Baker et al. (2009, DOI: `10.1016/j.gaitpost.2009.05.020`, PMID: `19646881`)** 규약에 따라 좌·우 고관절/무릎/발목 곡선의 정상 평균 대비 RMS 편차(`°`)를 계산합니다.

---

## 7. 검증된 전체 참고 문헌 (19편)

1. Bohannon RW, Williams Andrews A (2011). Normal walking speed: a descriptive meta-analysis. *Physiotherapy*. DOI: `10.1016/j.physio.2010.12.004`, PMID: `21820535`.
2. Studenski S et al. (2011). Gait speed and survival in older adults. *JAMA*. DOI: `10.1001/jama.2010.1923`, PMID: `21205658`.
3. Hollman JH, McDade EM, Petersen RC (2011). Normative spatiotemporal gait parameters in older adults. *Gait & Posture*. DOI: `10.1016/j.gaitpost.2011.03.024`, PMID: `21531139`.
4. DeVita P, Hortobagyi T (2000). Age causes a redistribution of joint torques and powers during gait. *J Appl Physiol*. DOI: `10.1152/jappl.2000.88.5.1804`, PMID: `10797145`.
5. Boyer KA et al. (2017). Systematic review and meta-analysis of gait mechanics in young and older adults. *Exp Gerontol*. DOI: `10.1016/j.exger.2017.05.005`, PMID: `28499954`.
6. Sutherland DH et al. (1980). The development of mature gait. *JBJS Am*. DOI: `10.2106/00004623-198062030-00004`, PMID: `7364807`.
7. Sutherland DH (1997). The development of mature gait. *Gait & Posture*. DOI: `10.1016/S0966-6362(97)00029-5`.
8. Verghese J et al. (2006). Epidemiology of gait disorders in community-residing older adults. *J Am Geriatr Soc*. DOI: `10.1111/j.1532-5415.2005.00580.x`, PMID: `16460376`.
9. Mahlknecht P et al. (2013). Prevalence and burden of gait disorders in elderly men and women. *PLOS ONE*. DOI: `10.1371/journal.pone.0069627`, PMID: `23894511`.
10. Öberg T, Karsznia A, Öberg K (1993). Basic gait parameters: reference data for normal subjects. *J Rehabil Res Dev*. PMID: `8035350`.
11. Kerrigan DC, Todd MK, Della Croce U (1998). Gender differences in joint biomechanics during walking. *Am J Phys Med Rehabil*. DOI: `10.1097/00002060-199801000-00002`, PMID: `9482373`.
12. Smith LK, Lelas JL, Kerrigan DC (2002). Gender differences in pelvic motions and center of mass displacement during walking. *J Womens Health Gend Based Med*. DOI: `10.1089/15246090260137626`, PMID: `12165162`.
13. Cho SH, Park JM, Kwon OY (2004). Gender differences in three dimensional gait analysis data from 98 healthy Korean adults. *Clin Biomech*. DOI: `10.1016/j.clinbiomech.2003.10.003`, PMID: `14967577`.
14. Ko SU et al. (2011). Sex-specific differences in gait patterns of healthy older adults. *J Biomech*. DOI: `10.1016/j.jbiomech.2011.05.005`, PMID: `21601861`.
15. Hof AL (1996). Scaling gait data to body size. *Gait & Posture*. DOI: `10.1016/0966-6362(95)01057-2`.
16. Browning RC, Kram R (2007). Effects of obesity on the biomechanics of walking at different speeds. *Med Sci Sports Exerc*. DOI: `10.1249/mss.0b013e318076b54b`, PMID: `17805097`.
17. Runhaar J et al. (2011). A systematic review on changed biomechanics of lower extremities in obese individuals. *Obes Rev*. DOI: `10.1111/j.1467-789X.2010.00830.x`, PMID: `21438990`.
18. Messier SP et al. (2009 / 2014). *Am J Phys Med Rehabil* DOI: `10.1097/PHM.0b013e318198b51b`, PMID: `19847127`; *Osteoarthritis Cartilage* DOI: `10.1016/j.joca.2014.03.003`, PMID: `24657805`.
19. Cruz-Jentoft AJ et al. (2019, EWGSOP2). *Age Ageing* DOI: `10.1093/ageing/afy169`, PMID: `30312372` & Chen LK et al. (2020, AWGS 2019). *J Am Med Dir Assoc* DOI: `10.1016/j.jamda.2019.12.012`, PMID: `32033882`.
20. Baker R et al. (2009). The Gait Profile Score and Movement Analysis Profile. *Gait & Posture*. DOI: `10.1016/j.gaitpost.2009.05.020`, PMID: `19646881`.
