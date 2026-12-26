# 04. 검증된 참고 문헌 및 GaitLab v2 임상 로드맵

본 문서의 모든 문헌은 웹 검색 및 PubMed/DOI/arXiv 교차 확인을 거친 실제 학술 자료만 수록했습니다.

---

## 1. 통합 참고 문헌 테이블

| 번호 | 저자 / 연도 | 논문 / 서적 제목 | 학술지 / 출판 | DOI / PMID / arXiv | GaitLab 적용 영역 |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | Perry J, Burnfield JM (2010) | *Gait Analysis: Normal and Pathological Function* (2nd ed.) | SLACK Inc. | — (표준 임상 교과서) | Rancho Los Amigos 8단계, 3대 로커, 지지기 항등식 |
| 2 | Winter DA (2009) | *Biomechanics and Motor Control of Human Movement* (4th ed.) | Wiley | — (표준 생체역학 교과서) | 시상면 정상 관절 각도 곡선(`mean ± 1SD`), Butterworth 필터 |
| 3 | Baker R, et al. (2009) | The Gait Profile Score and Movement Analysis Profile | *Gait & Posture* | DOI: `10.1016/j.gaitpost.2009.05.020`<br>PMID: `19646881` | 종합 편차 지수 GPS/MAP *(v2 구현 예정)* |
| 4 | Baker R, et al. (2012) | Gait Profile Score MCID validation (`1.6°`) | *Gait & Posture* | — | GPS 임상적 유의 변화량 기준 *(v2 구현 예정)* |
| 5 | Bohannon RW, Williams Andrews A (2011) | Normal walking speed: a descriptive meta-analysis | *Physiotherapy* | DOI: `10.1016/j.physio.2010.12.004`<br>PMID: `21820535` | 성인 연령·성별 정상 보행 속도 참조 기준 |
| 6 | Fritz S, Lusardi M (2009) | White Paper: "Walking Speed: the Sixth Vital Sign" | *J Geriatr Phys Ther* | — | 기능적 보행 임계값 (`0.4 / 0.8 m/s`) |
| 7 | Zeni JA Jr, Richards JG, Higginson JS (2008) | Two simple methods for determining gait events during treadmill and overground walking using kinematic data | *Gait & Posture* | DOI: `10.1016/j.gaitpost.2007.07.007`<br>PMID: `17723303` | `kinematics.ts` 골반 기준 HS/TO 이벤트 검출 |
| 8 | Begg R, Best R, Dell'Oro L, Taylor S (2007) | Minimum foot clearance during walking: strategies for the minimisation of trip-related falls | *Gait & Posture* | DOI: `10.1016/j.gaitpost.2006.03.008`<br>PMID: `16678418` | 중간 유각기 MTC (`1.2–2.0 cm`) 및 낙상 위험 해석 |
| 9 | Patterson KK, et al. (2010) | Evaluation of gait symmetry after stroke: A comparison of current methods and recommendations for standardization | *Gait & Posture* | DOI: `10.1016/j.gaitpost.2009.10.014`<br>PMID: `19932621` | 뇌졸중 대칭성 평가, 유각기 시간 대칭 비율 *(v2 추가 예정)* |
| 10 | Pirker W, Katzenschlager R (2017) | Gait disorders in adults and the elderly: A clinical guide | *Wiener klinische Wochenschrift* | DOI: `10.1007/s00508-016-1096-4`<br>PMID: `27770207` | 노인 보행 장애 역학 및 병인 분류 |
| 11 | Mirelman A, Hausdorff JM, et al. (2019) | Gait impairments in Parkinson's disease | *The Lancet Neurology* | DOI: `10.1016/S1474-4422(19)30044-4`<br>PMID: `30975615` | 파킨슨 보행 지표, 변동성, 낙상 위험 |
| 12 | Moore ST, et al. (2008) | Ambulatory monitoring of freezing of gait in Parkinson's disease | *J Neurosci Methods* | — | Freeze Index (`3–8 Hz / 0.5–3 Hz`) *(v2 구현 예정)* |
| 13 | Balaban B, Tok F (2014) | Gait disturbances in patients with stroke | *PM&R* | DOI: `10.1016/j.pmrj.2013.12.017`<br>PMID: `24451335` | 편마비 보행 일차 결손 vs 보상 기전 감별 |
| 14 | Ilg W, Timmann D (2013) | Gait ataxia—specific cerebellar influences and their rehabilitation | *Movement Disorders* | DOI: `10.1002/mds.25558`<br>PMID: `24132845` | 소뇌 실조 보행 변동성 및 관절 협응 저하 |
| 15 | Ilg W, et al. (2020) | Real-life gait assessment in degenerative cerebellar ataxia | *Neurology* | DOI: `10.1212/WNL.0000000000010176`<br>PMID: `32611635` | 실조성 보행 디지털 바이오마커 |
| 16 | Ilg W, et al. / Ataxia Global Initiative (2024) | Quantitative Gait and Balance Outcomes for Ataxia Trials | *The Cerebellum* | DOI: `10.1007/s12311-023-01625-2`<br>PMID: `38001429` | 소뇌 실조 정량 평가 합의 기준 |
| 17 | Kidziński Ł, et al. (2020) | Deep neural networks enable quantitative movement analysis using single-camera videos | *Nature Communications* | DOI: `10.1038/s41467-020-17807-z` | 단일 카메라 임상 보행 예측 근거 |
| 18 | Stenum J, et al. (2021) | Two-dimensional video-based analysis of human gait using pose estimation | *PLOS Computational Biology* | DOI: `10.1371/journal.pcbi.1008935` | 2D 영상 오차 한계치(`MAE 1.8 cm`, `4.0°–7.4°`) |
| 19 | Washabaugh EP, et al. (2022) | Comparing the accuracy of open-source pose estimation methods for measuring gait kinematics | *Gait & Posture* | DOI: `10.1016/j.gaitpost.2022.08.008` | 오픈소스 포즈 엔진 정확도 비교 벤치마크 |
| 20 | Uhlrich SD, et al. (2023) | OpenCap: Human movement dynamics from smartphone videos | *PLOS Computational Biology* | DOI: `10.1371/journal.pcbi.1011462` | 다중 카메라 3D 근골격 모델 확장 아키텍처 |
| 21 | Ranjan R, et al. (2024) | Computer Vision for Clinical Gait Analysis: A Gait Abnormality Video Dataset (GAVD) | *arXiv* | `arXiv:2407.04190` | 실제 임상 병적 보행 영상 데이터셋 |
| 22 | Lay AN, Hass CJ, Gregor RJ (2006) | The effects of sloped surfaces on locomotion: A kinematic and kinetic analysis | *J Biomech* | DOI: `10.1016/j.jbiomech.2005.05.005`<br>PMID: `15990102` | 경사 오르기 고관절·무릎·발목 운동학/운동역학 모델 |
| 23 | McIntosh AS, Beatty KT, Dwan LN, Vickers DR (2006) | Gait dynamics on an inclined walkway | *J Biomech* | DOI: `10.1016/j.jbiomech.2005.07.025`<br>PMID: `16169000` | 경사각(`0°–10°`)별 IC 굴곡 및 배측굴곡 스케일링 |
| 24 | Leroux A, Fung J, Barbeau H (2002) | Postural adaptation to walking on inclined surfaces: I. Normal strategies | *Gait & Posture* | DOI: `10.1016/s0966-6362(01)00181-3`<br>PMID: `11809582` | 오르막 체간·골반 전방 숙임 전략 |
| 25 | McFadyen BJ, Winter DA (1988) | An integrated biomechanical analysis of normal stair ascent and descent | *J Biomech* | DOI: `10.1016/0021-9290(88)90282-5`<br>PMID: `3182877` | 계단 오르기 5단계(`WA/PU/FCn/FCl/FP`) 모델 |
| 26 | Riener R, Rabuffetti M, Frigo C (2002) | Stair ascent and descent at different inclinations | *Gait & Posture* | DOI: `10.1016/s0966-6362(01)00162-x`<br>PMID: `11809579` | 계단 전족부 착지 및 경사별 관절 각도 참조 |
| 27 | Protopapadaki A, et al. (2007) | Hip, knee, ankle kinematics and kinetics during stair ascent and descent in healthy young individuals | *Clin Biomech* | DOI: `10.1016/j.clinbiomech.2006.09.010`<br>PMID: `17126461` | 건강한 성인 계단 오르기 관절 각도 참조 |
| 28 | Studenski S, et al. (2011) | Gait speed and survival in older adults | *JAMA* | DOI: `10.1001/jama.2010.1923`<br>PMID: `21205658` | 34,485명 생존율 및 `0.8 m/s` 임계값 |
| 29 | Hollman JH, McDade EM, Petersen RC (2011) | Normative spatiotemporal gait parameters in older adults | *Gait & Posture* | DOI: `10.1016/j.gaitpost.2011.03.024`<br>PMID: `21531139` | 고령자 연령·성별 시공간 참조 |
| 30 | DeVita P, Hortobagyi T (2000) | Age causes a redistribution of joint torques and powers during gait | *J Appl Physiol* | DOI: `10.1152/jappl.2000.88.5.1804`<br>PMID: `10797145` | 노화 원위→근위 파워 재분배 기전 |
| 31 | Boyer KA, et al. (2017) | Systematic review and meta-analysis of gait mechanics in young and older adults | *Exp Gerontol* | DOI: `10.1016/j.exger.2017.05.005`<br>PMID: `28499954` | 젊은 성인 vs 고령자 운동학 메타분석 |
| 32 | Sutherland DH, et al. (1980; 1997) | The development of mature gait | *JBJS Am* / *Gait & Posture* | DOI: `10.2106/00004623-198062030-00004`<br>PMID: `7364807` | 소아 보행 성숙(1–7세) 기준 |
| 33 | Ko SU, et al. (2011) | Sex-specific gait patterns in older adults (BLSA) | *J Biomech* | DOI: `10.1016/j.jbiomech.2011.05.005`<br>PMID: `21601861` | 성별 케이던스·활보장 차이 |
| 34 | Cho SH, Park JM, Kwon OY (2004) | Gender differences in three dimensional gait analysis data from 98 healthy Korean adults | *Clin Biomech* | DOI: `10.1016/j.clinbiomech.2003.10.003`<br>PMID: `14967577` | 한국인 성인 3D 골반 기울기·고관절 내전 성차 |
| 35 | Hof AL (1996) | Scaling gait data to body size | *Gait & Posture* | DOI: `10.1016/0966-6362(95)01057-2` | Froude 무차원 정규화 공식 |
| 36 | Browning RC, Kram R (2007) | Effects of obesity on the biomechanics of walking at different speeds | *Med Sci Sports Exerc* | DOI: `10.1249/mss.0b013e318076b54b`<br>PMID: `17805097` | 비만 보행 속도·보간 폭·부하 감소 전략 |
| 37 | Cruz-Jentoft AJ, et al. (2019) | Sarcopenia: revised European consensus on definition and diagnosis (EWGSOP2) | *Age Ageing* | DOI: `10.1093/ageing/afy169`<br>PMID: `30312372` | 중증 근감소증 보행 속도 컷오프 (`≤ 0.8 m/s`) |
| 38 | Chen LK, et al. (2020) | Asian Working Group for Sarcopenia: 2019 Consensus Update (AWGS 2019) | *JAMDA* | DOI: `10.1016/j.jamda.2019.12.012`<br>PMID: `32033882` | 아시아 근감소증 보행 속도 컷오프 (`< 1.0 m/s`) |
| 39 | Verghese J, et al. (2006) | Epidemiology of gait disorders in community-residing older adults | *J Am Geriatr Soc* | DOI: `10.1111/j.1532-5415.2005.00580.x`<br>PMID: `16460376` | 노인 보행 장애 유병률 35% 및 성차 |
| 40 | Mahlknecht P, et al. (2013) | Prevalence and burden of gait disorders in elderly men and women aged 60–97 years | *PLOS ONE* | DOI: `10.1371/journal.pone.0069627`<br>PMID: `23894511` | 신경학 vs 비신경학 보행 장애 유병률 및 여성 우세 |

---

## 2. GaitLab v2 임상 고도화 로드맵

현재 GaitLab은 Rancho 8단계, Winter 정상 곡선, MTC, Robinson SI, 6대 보행 장애 시뮬레이터를 구현했습니다. 위 문헌들을 바탕으로 다음 기능을 우선순위에 따라 확장할 수 있습니다.

1. **Gait Profile Score (GPS) & Movement Analysis Profile (MAP)** *(Baker et al., 2009 / 2012)*
   * 좌·우 고관절/무릎/발목 101-포인트 곡선과 정상 참조 평균 간의 RMS 편차(GVS)를 계산해 **6개 막대 MAP 차트**와 **단일 GPS 점수(`°`)**를 표시합니다.
   * 치료 전/후 비교 모드에서 `ΔGPS ≥ 1.6° (MCID)` 달성 여부를 자동 판별할 수 있습니다.
2. **Patterson Symmetry Ratio 병행 표시** *(Patterson et al., 2010)*
   * 현재 Robinson SI(%)와 함께 `유각기 시간 비율(Swing Time Ratio)`, `입각기 시간 비율`, `보폭 비율`을 나란히 표시해 뇌졸중 재활 논문 수치와 직접 대조할 수 있게 합니다.
3. **Moore Freezing Index (FI) 스펙트럼 분석** *(Moore et al., 2008)*
   * 업로드 영상의 발목/정강이 수직 가속도 신호에 단시간 FFT를 적용해 `3–8 Hz / 0.5–3 Hz` 파워 비율을 실시간 그래프로 시각화하고 FOG 의심 구간을 타임라인 리본에 강조합니다.
4. **연령·성별 보행 속도 참조 선택기** *(Bohannon & Williams Andrews, 2011; Fritz & Lusardi, 2009)*
   * 연령대·성별 입력을 추가해 개인별 쾌적 보행 속도 정상 범위 및 기능적 보행 등급(`< 0.4`, `0.4–0.8`, `≥ 0.8 m/s`)을 자동 표시합니다.
5. **다중 카메라 3D 확장 및 3D 보행분석실 교차 검증** *(Uhlrich et al., 2023)*
   * 측면 + 정면 동기화 촬영 또는 OpenCap 연동 파이프라인을 통해 원근 왜곡을 제거하고, 실제 병원 3D 광학 모션캡처 데이터와의 Bland-Altman 일치도 검증 리포트를 구축합니다.
