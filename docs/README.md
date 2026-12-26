# GaitLab 임상·생체역학 지식 베이스

본 `docs/` 디렉토리는 **GaitLab** 보행 장애 궤적 분석 시뮬레이터의 의학적·생체역학적 근거와 영상 기반 포즈 추정 검증 기준을 정리한 문서 모음입니다. 수록된 모든 수치, 분류 체계, 서지 정보(DOI·PMID·arXiv ID)는 실제 동료 심사(Peer-reviewed) 논문 및 표준 임상 교과서 데이터를 기반으로 작성되었습니다.

---

## 문서 목록

| 문서 | 핵심 내용 | 주요 참고 문헌 |
| :--- | :--- | :--- |
| [01-normal-gait-biomechanics.md](./01-normal-gait-biomechanics.md) | Rancho Los Amigos 8단계, 3대 로커, Winter 시상면 정상 각도, Bohannon 보행 속도, Fritz "제6의 활력징후", MTC 낙상 위험, GPS/MAP, Patterson 대칭성 비율, Zeni 이벤트 검출 | Perry & Burnfield (2010), Winter (2009), Bohannon (2011), Fritz & Lusardi (2009), Begg (2007), Baker (2009), Patterson (2010), Zeni (2008) |
| [02-pathological-gait-disorders.md](./02-pathological-gait-disorders.md) | 성인·노인 보행 장애 역학 및 6대+ 주요 병적 보행(파킨슨/FOG, 뇌졸중 편마비, 계족/발처짐, 소뇌/감각 실조, 진통성, 트렌델렌버그)의 병태생리·정량 지표·감별 진단 매트릭스 | Pirker & Katzenschlager (2017), Mirelman (2019), Moore (2008), Balaban & Tok (2014), Ilg & Timmann (2013), Ilg (2020, 2024) |
| [03-video-pose-validation-and-datasets.md](./03-video-pose-validation-and-datasets.md) | 2D/3D 마커리스 영상 포즈 추정 오차(MAE/RMSE) 검증 결과, 공개 보행 장애 데이터셋(GAVD, GAIT-IT, PhysioNet), 임상 촬영·필터링 프로토콜 | Kidziński (2020), Stenum (2021), Washabaugh (2022), Uhlrich (2023), Ranjan (2024, GAVD) |
| [04-references-and-clinical-roadmap.md](./04-references-and-clinical-roadmap.md) | 검증 완료 통합 참고 문헌 테이블 및 GaitLab v2 임상 고도화 로드맵(GPS/MAP, Patterson Swing Time Ratio, Moore Freezing Index, 연령·성별 보행 속도 기준 등) | 전체 통합 |
| [05-incline-and-stair-biomechanics.md](./05-incline-and-stair-biomechanics.md) | 경사 오르기(Lay 2006 · McIntosh 2006 · Leroux 2002) 및 계단 오르기 5단계 모델(McFadyen & Winter 1988 · Riener 2002 · Protopapadaki 2007) 생체역학·시상면 정상 각도·병적 보행 위험 정리 | Lay (2006), McIntosh (2006), Leroux (2002), McFadyen & Winter (1988), Riener (2002), Protopapadaki (2007) |
| [06-age-sex-body-gait-variations.md](./06-age-sex-body-gait-variations.md) | 나이·성별·BMI·근감소증에 따른 보행 차이(18편 문헌) 및 역추론 보행 장애 감별 모델(`classifier.ts`, Baker 2009 GPS) | Bohannon (2011), Studenski (2011), Hollman (2011), DeVita (2000), Hof (1996), Browning (2007), EWGSOP2 (2019), AWGS (2019) |

---

## 코드베이스 추적성 매트릭스

| GaitLab 모듈 | 역할 | 근거 문서 |
| :--- | :--- | :--- |
| `src/lib/gait/normative.ts` | Rancho 8단계, Winter 정상 곡선(`mean ± 1SD`), `CLINICAL_NORMS`, 6종 프리셋 메타데이터 | `01-normal-gait-biomechanics.md`, `02-pathological-gait-disorders.md` |
| `src/lib/gait/filter.ts` | 결측 보간 및 2차 제로-위상 Butterworth 저역통과 필터(`filtfilt`) | `03-video-pose-validation-and-datasets.md` |
| `src/lib/gait/kinematics.ts` | ISB 부호 규약 각도 계산, Zeni+지면이지 HS/TO 검출, 중간 유각기 MTC(`cm`), Robinson SI, 지지기 항등식, 감별 요약 문구 | `01-normal-gait-biomechanics.md`, `02-pathological-gait-disorders.md` |
| `src/lib/gait/simulator.ts` | 6대 보행 장애(정상·파킨슨·편마비·계족·진통성·실조성) 전향 기구학 시뮬레이션 | `01-normal-gait-biomechanics.md`, `02-pathological-gait-disorders.md` |
| `src/lib/gait/mediapipe.ts` | 브라우저 내 MediaPipe Pose 33-랜드마크 추출 (로컬 WASM) | `03-video-pose-validation-and-datasets.md` |
| `src/lib/components/ClinicalKinematicsStack.svelte` | Rancho 8단계 정렬 3관절 스택, L/R-TO 표식, MTC 여유고 주기, Hip–Knee 사이클로그램 | `01-normal-gait-biomechanics.md` |
| `src/lib/components/ClinicalMetricsTable.svelte` | SI 단위 시공간·ROM 지표표 및 정상 참조 범위 기반 판정 | `01-normal-gait-biomechanics.md`, `02-pathological-gait-disorders.md` |

---

## 의료·규제 범위 안내

본 문서 및 GaitLab 소프트웨어는 **교육·연구·임상 보조 참고용 시뮬레이터**입니다. 단일 카메라(2D) 기반 포즈 추정에는 원근 오차, 의복/보조기 가림(occlusion), 발목 회전 추적 한계가 존재하므로, **실제 환자 진단·치료 의사결정 또는 의료기기 상용화 전에는 마커 기반 3D 광학 모션캡처·지면반력판(Force Plate)과의 교차 검증 및 규제 인허가(식약처/FDA)**가 반드시 선행되어야 합니다.
