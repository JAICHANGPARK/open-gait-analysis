import {
	NORMATIVE_ANKLE,
	NORMATIVE_HIP,
	NORMATIVE_KNEE,
	getAgeSexSpeedNorm,
	getDemographicStepWidthNormCm
} from './normative';
import type {
	GaitCycleCurves,
	GaitDifferentialCandidate,
	GaitDisorderPatternId,
	GaitInferenceReport,
	GaitMetricsSummary,
	GaitProfileScoreSummary,
	InferenceCriterion,
	PatientDemographics,
	TerrainConfig,
	ViewpointInfo
} from './types';

function rmsDiff(curve: number[], ref: number[]): number {
	const len = Math.min(curve.length, ref.length);
	if (len === 0) return 0;
	let sumSq = 0;
	for (let i = 0; i < len; i++) {
		const d = curve[i] - ref[i];
		sumSq += d * d;
	}
	return Math.sqrt(sumSq / len);
}

/**
 * Baker et al. (2009) Gait Profile Score (GPS) & Gait Variable Scores (GVS)
 * across sagittal hip, knee, and ankle angles (0-100% GC).
 * DOI: 10.1016/j.gaitpost.2009.05.020, PMID: 19646881
 */
export function computeGaitProfileScore(curves: GaitCycleCurves): GaitProfileScoreSummary {
	const hasL = curves.leftCycleCount > 0;
	const hasR = curves.rightCycleCount > 0;

	const leftHipGvs = hasL ? rmsDiff(curves.leftHip, NORMATIVE_HIP.mean) : 0;
	const rightHipGvs = hasR ? rmsDiff(curves.rightHip, NORMATIVE_HIP.mean) : 0;
	const leftKneeGvs = hasL ? rmsDiff(curves.leftKnee, NORMATIVE_KNEE.mean) : 0;
	const rightKneeGvs = hasR ? rmsDiff(curves.rightKnee, NORMATIVE_KNEE.mean) : 0;
	const leftAnkleGvs = hasL ? rmsDiff(curves.leftAnkle, NORMATIVE_ANKLE.mean) : 0;
	const rightAnkleGvs = hasR ? rmsDiff(curves.rightAnkle, NORMATIVE_ANKLE.mean) : 0;

	const active: number[] = [];
	if (hasL) active.push(leftHipGvs, leftKneeGvs, leftAnkleGvs);
	if (hasR) active.push(rightHipGvs, rightKneeGvs, rightAnkleGvs);

	const gpsDeg =
		active.length > 0
			? Math.sqrt(active.reduce((acc, v) => acc + v * v, 0) / active.length)
			: 0;

	return {
		gpsDeg,
		leftHipGvs,
		rightHipGvs,
		leftKneeGvs,
		rightKneeGvs,
		leftAnkleGvs,
		rightAnkleGvs
	};
}

function meanSlice(arr: number[], start: number, end: number): number {
	if (arr.length === 0) return 0;
	const s = Math.max(0, start);
	const e = Math.min(arr.length - 1, end);
	if (e < s) return 0;
	let sum = 0;
	for (let i = s; i <= e; i++) sum += arr[i];
	return sum / (e - s + 1);
}

interface CandidateDraft {
	id: GaitDisorderPatternId;
	nameKo: string;
	nameEn: string;
	categoryKo: GaitDifferentialCandidate['categoryKo'];
	affectedSide: GaitDifferentialCandidate['affectedSide'];
	associatedConditions: string[];
	summaryKo: string;
	clinicalRecommendation: string;
	criteria: InferenceCriterion[];
	rawScore: number;
}

function scoreCriteria(criteria: InferenceCriterion[]): number {
	return criteria.reduce((acc, c) => acc + (c.met ? c.weight : 0), 0);
}

export interface InferInput {
	metrics: GaitMetricsSummary;
	cycleCurves: GaitCycleCurves;
	heightCm: number;
	validFrameRatio: number;
	viewpoint: ViewpointInfo;
	demographics?: PatientDemographics;
	terrain?: TerrainConfig;
}

/**
 * Deterministic, interpretable clinical differential screening engine.
 * Infers strictly from measured spatiotemporal/kinematic metrics — zero presetId shortcuts.
 */
export function inferGaitDisorders(input: InferInput): GaitInferenceReport {
	const { metrics: m, cycleCurves: cc, heightCm, validFrameRatio, viewpoint, demographics, terrain } =
		input;
	const gps = computeGaitProfileScore(cc);
	const speedNormMs = getAgeSexSpeedNorm(demographics, heightCm);
	const normLo = speedNormMs[0];
	const stepWidthNorm = getDemographicStepWidthNormCm(m.hof.bmi);
	const wideStepThreshCm = Math.max(18, stepWidthNorm[1] + 2);

	const avgStance = (m.leftStancePct + m.rightStancePct) / 2;
	const stanceDiff = Math.abs(m.leftStancePct - m.rightStancePct);
	const minPeakKnee = Math.min(m.leftPeakKneeFlexDeg, m.rightPeakKneeFlexDeg);
	const maxPeakKnee = Math.max(m.leftPeakKneeFlexDeg, m.rightPeakKneeFlexDeg);
	const kneePeakDiff = Math.abs(m.leftPeakKneeFlexDeg - m.rightPeakKneeFlexDeg);
	const avgKneeRom = (m.leftKneeRomDeg + m.rightKneeRomDeg) / 2;
	const avgAnkleRom = (m.leftAnkleRomDeg + m.rightAnkleRomDeg) / 2;
	const maxHipRom = Math.max(m.leftHipRomDeg, m.rightHipRomDeg);
	const minMtc = Math.min(m.leftMtcCm, m.rightMtcCm);
	const maxMtc = Math.max(m.leftMtcCm, m.rightMtcCm);
	const minStepRatio = Math.min(m.leftStepLengthCm, m.rightStepLengthCm) / Math.max(100, heightCm);
	const minAnkleLow = Math.min(m.leftMinAnkleDeg, m.rightMinAnkleDeg);
	const maxMinKneeStance = Math.max(m.leftMinKneeStanceDeg, m.rightMinKneeStanceDeg);

	const meanKneeStanceL = cc.leftCycleCount > 0 ? meanSlice(cc.leftKnee, 15, 45) : 0;
	const meanKneeStanceR = cc.rightCycleCount > 0 ? meanSlice(cc.rightKnee, 15, 45) : 0;
	const maxMeanKneeStance = Math.max(meanKneeStanceL, meanKneeStanceR);

	// 1. Normal gait
	const normalCrit: InferenceCriterion[] = [
		{
			label: '좌·우 비대칭 지수 (SI)',
			observed: `${m.symmetryIndexPct.toFixed(1)}%`,
			threshold: '< 6.0%',
			met: m.symmetryIndexPct < 6.0,
			weight: 2.2
		},
		{
			label: '연령·성별 정상 보행 속도 (Hof 무차원 포함)',
			observed: `${m.gaitSpeedMs.toFixed(2)} m/s (v̂ ${m.hof.dimensionlessSpeed.toFixed(2)})`,
			threshold: `≥ ${(normLo * 0.88).toFixed(2)} m/s 또는 v̂ ≥ 0.36`,
			met: m.gaitSpeedMs >= normLo * 0.88 || m.hof.dimensionlessSpeed >= 0.36,
			weight: 1.8
		},
		{
			label: '보행 주기 변동계수 (CV)',
			observed: `${m.strideTimeVariabilityCv.toFixed(1)}%`,
			threshold: '< 4.0%',
			met: m.strideTimeVariabilityCv < 4.0,
			weight: 1.6
		},
		{
			label: '양측 유각기 무릎 굴곡',
			observed: `${m.leftPeakKneeFlexDeg.toFixed(0)}° / ${m.rightPeakKneeFlexDeg.toFixed(0)}°`,
			threshold: '≥ 50°',
			met: minPeakKnee >= 50,
			weight: 1.4
		},
		{
			label: '입각기 무릎 신전 유지',
			observed: `${maxMinKneeStance.toFixed(1)}°`,
			threshold: '< 9.0°',
			met: maxMinKneeStance < 9.0,
			weight: 1.5
		},
		{
			label: '중간 유각기 MTC',
			observed: `${m.leftMtcCm.toFixed(2)} / ${m.rightMtcCm.toFixed(2)} cm`,
			threshold: '1.0–2.8 cm',
			met: minMtc >= 1.0 && maxMtc <= 2.8,
			weight: 1.3
		},
		{
			label: 'Gait Profile Score (GPS)',
			observed: `${gps.gpsDeg.toFixed(1)}°`,
			threshold: '< 7.5°',
			met: gps.gpsDeg < 7.5,
			weight: 1.8
		},
		{
			label: '상체 전방 숙임',
			observed: `${m.meanTrunkLeanDeg.toFixed(1)}°`,
			threshold: '< 9.0°',
			met: m.meanTrunkLeanDeg < 9.0,
			weight: 1.2
		}
	];

	// 2. Parkinsonian gait
	const parkinsonCrit: InferenceCriterion[] = [
		{
			label: '체간 전방 숙임 (Stooped Posture)',
			observed: `${m.meanTrunkLeanDeg.toFixed(1)}°`,
			threshold: '≥ 12.0°',
			met: m.meanTrunkLeanDeg >= 12.0,
			weight: 3.0
		},
		{
			label: '입각기 무릎 굴곡 강직',
			observed: `${maxMinKneeStance.toFixed(1)}°`,
			threshold: '≥ 8.0°',
			met: maxMinKneeStance >= 8.0,
			weight: 2.2
		},
		{
			label: '보행 속도 저하',
			observed: `${m.gaitSpeedMs.toFixed(2)} m/s`,
			threshold: `< ${(normLo * 0.82).toFixed(2)} m/s`,
			met: m.gaitSpeedMs > 0 && m.gaitSpeedMs < normLo * 0.82,
			weight: 1.5
		},
		{
			label: '신장 대비 짧은 보폭',
			observed: `${(minStepRatio * 100).toFixed(1)}% H`,
			threshold: '< 30.0% H',
			met: minStepRatio > 0 && minStepRatio < 0.3,
			weight: 1.6
		},
		{
			label: '입각기 / 양하지 지지 연장',
			observed: `입각 ${avgStance.toFixed(0)}% / DS ${m.doubleSupportPct.toFixed(0)}%`,
			threshold: '≥ 64% 또는 DS ≥ 26%',
			met: avgStance >= 64 || m.doubleSupportPct >= 26,
			weight: 1.4
		},
		{
			label: '낮은 발끝 여유고 (MTC)',
			observed: `${minMtc.toFixed(2)} cm`,
			threshold: '< 1.1 cm',
			met: minMtc < 1.1,
			weight: 1.6
		},
		{
			label: '무릎 가동범위 (ROM) 감소',
			observed: `${avgKneeRom.toFixed(1)}°`,
			threshold: '< 42.0°',
			met: avgKneeRom < 42.0,
			weight: 1.8
		},
		{
			label: '대칭적 패턴 (편마비 감별)',
			observed: `${m.symmetryIndexPct.toFixed(1)}%`,
			threshold: '< 12.0%',
			met: m.symmetryIndexPct < 12.0,
			weight: 1.2
		}
	];

	// 3. Hemiplegic / Spastic gait
	const hemiSide: 'left' | 'right' =
		m.leftPeakKneeFlexDeg < m.rightPeakKneeFlexDeg ? 'left' : 'right';
	const hemiCrit: InferenceCriterion[] = [
		{
			label: '뚜렷한 좌·우 비대칭 지수 (SI)',
			observed: `${m.symmetryIndexPct.toFixed(1)}%`,
			threshold: '≥ 12.0%',
			met: m.symmetryIndexPct >= 12.0,
			weight: 2.0
		},
		{
			label: '편측 무릎 유각 굴곡 제한 (Stiff Knee)',
			observed: `최소 ${minPeakKnee.toFixed(0)}° (차이 ${kneePeakDiff.toFixed(0)}°)`,
			threshold: '< 44° 및 차이 ≥ 14°',
			met: minPeakKnee < 44 && kneePeakDiff >= 14,
			weight: 3.8
		},
		{
			label: '편측 입각기 비대칭',
			observed: `${m.leftStancePct.toFixed(0)}% / ${m.rightStancePct.toFixed(0)}%`,
			threshold: '차이 ≥ 6%',
			met: stanceDiff >= 6,
			weight: 1.8
		},
		{
			label: '환측 발끝 여유고 저하 또는 첨족',
			observed: `MTC ${minMtc.toFixed(2)} cm / 발목 ${minAnkleLow.toFixed(0)}°`,
			threshold: 'MTC < 1.0 cm 또는 ≤ −12°',
			met: minMtc < 1.0 || minAnkleLow <= -12,
			weight: 1.5
		},
		{
			label: '규칙적 리듬 (실조 감별)',
			observed: `${m.strideTimeVariabilityCv.toFixed(1)}%`,
			threshold: '< 8.0%',
			met: m.strideTimeVariabilityCv < 8.0,
			weight: 1.0
		}
	];

	// 4. Crouch gait (Cerebral Palsy / Knee flexor contracture / Incomplete SCI)
	const crouchCrit: InferenceCriterion[] = [
		{
			label: '입각기 지속 무릎 굴곡 (15–45% GC)',
			observed: `${maxMeanKneeStance.toFixed(1)}°`,
			threshold: '≥ 15.0°',
			met: maxMeanKneeStance >= 15.0,
			weight: 3.2
		},
		{
			label: '입각기 최소 무릎 굴곡 상승',
			observed: `${maxMinKneeStance.toFixed(1)}°`,
			threshold: '≥ 11.0°',
			met: maxMinKneeStance >= 11.0,
			weight: 2.4
		},
		{
			label: '파킨슨형 과다 숙임 부재 (감별)',
			observed: `${m.meanTrunkLeanDeg.toFixed(1)}°`,
			threshold: '< 12.0°',
			met: m.meanTrunkLeanDeg < 12.0,
			weight: 2.4
		},
		{
			label: '유각기 무릎 굴곡 보존 (편마비 감별)',
			observed: `${minPeakKnee.toFixed(0)}°`,
			threshold: '≥ 34°',
			met: minPeakKnee >= 34,
			weight: 1.2
		},
		{
			label: 'Gait Profile Score (GPS) 편차',
			observed: `${gps.gpsDeg.toFixed(1)}°`,
			threshold: '≥ 8.0°',
			met: gps.gpsDeg >= 8.0,
			weight: 1.4
		}
	];

	// 5. Steppage / Foot-drop gait
	const steppageSide: 'left' | 'right' | 'bilateral' =
		m.leftMtcCm >= 3.0 && m.rightMtcCm >= 3.0
			? 'bilateral'
			: m.rightMinAnkleDeg < m.leftMinAnkleDeg
				? 'right'
				: 'left';
	const steppageCrit: InferenceCriterion[] = [
		{
			label: '발처짐 (심한 저측굴곡)',
			observed: `${m.leftMinAnkleDeg.toFixed(0)}° / ${m.rightMinAnkleDeg.toFixed(0)}°`,
			threshold: '≤ −14°',
			met: minAnkleLow <= -14,
			weight: 3.0
		},
		{
			label: '보상적 무릎 과굴곡',
			observed: `${maxPeakKnee.toFixed(0)}°`,
			threshold: '≥ 68°',
			met: maxPeakKnee >= 68,
			weight: 2.5
		},
		{
			label: '중간 유각기 과다 MTC',
			observed: `${m.leftMtcCm.toFixed(2)} / ${m.rightMtcCm.toFixed(2)} cm`,
			threshold: '≥ 3.0 cm',
			met: maxMtc >= 3.0,
			weight: 3.0
		},
		{
			label: '고관절 과다 거상 (ROM 증가)',
			observed: `${maxHipRom.toFixed(1)}°`,
			threshold: '≥ 48.0°',
			met: maxHipRom >= 48.0,
			weight: 1.6
		}
	];

	// 6. Antalgic (Pain-avoidance) gait
	const antalgicSide: 'left' | 'right' =
		m.leftStancePct < m.rightStancePct ? 'left' : 'right';
	const antalgicCrit: InferenceCriterion[] = [
		{
			label: '뚜렷한 입각기 시간 비대칭',
			observed: `${m.leftStancePct.toFixed(0)}% / ${m.rightStancePct.toFixed(0)}% (차이 ${stanceDiff.toFixed(0)}%)`,
			threshold: '차이 ≥ 9%',
			met: stanceDiff >= 9,
			weight: 3.8
		},
		{
			label: '전체 비대칭 지수 (SI)',
			observed: `${m.symmetryIndexPct.toFixed(1)}%`,
			threshold: '≥ 10.0%',
			met: m.symmetryIndexPct >= 10.0,
			weight: 2.2
		},
		{
			label: '양측 무릎 유각 굴곡 보존 (편마비 감별)',
			observed: `최소 ${minPeakKnee.toFixed(0)}° (차이 ${kneePeakDiff.toFixed(0)}°)`,
			threshold: '≥ 46° 및 차이 < 14°',
			met: minPeakKnee >= 46 && kneePeakDiff < 14,
			weight: 3.6
		},
		{
			label: '규칙적 보행 리듬 (실조 감별)',
			observed: `${m.strideTimeVariabilityCv.toFixed(1)}%`,
			threshold: '< 7.0%',
			met: m.strideTimeVariabilityCv < 7.0,
			weight: 1.4
		}
	];

	// 7. Ataxic gait
	const ataxicCrit: InferenceCriterion[] = [
		{
			label: '보행 주기 변동계수 (CV)',
			observed: `${m.strideTimeVariabilityCv.toFixed(1)}%`,
			threshold: '≥ 6.5%',
			met: m.strideTimeVariabilityCv >= 6.5,
			weight: 3.4
		},
		{
			label: '보폭 변동계수 (Step CV)',
			observed: `${m.stepLengthVariabilityCv.toFixed(1)}%`,
			threshold: '≥ 7.5%',
			met: m.stepLengthVariabilityCv >= 7.5,
			weight: 3.0
		},
		{
			label: '상체 좌우 동요 / 넓은 보간',
			observed: `동요 ${m.frontal.trunkSwayRangeDeg.toFixed(1)}° / 폭 ${m.frontal.meanStepWidthCm.toFixed(0)} cm`,
			threshold: `동요 ≥ 6° 또는 폭 ≥ ${wideStepThreshCm.toFixed(0)} cm`,
			met: m.frontal.trunkSwayRangeDeg >= 6 || m.frontal.meanStepWidthCm >= wideStepThreshCm,
			weight: 1.4
		},
		{
			label: '관절 ROM 보존 (강직 감별)',
			observed: `${avgKneeRom.toFixed(1)}°`,
			threshold: '≥ 45.0°',
			met: avgKneeRom >= 45.0,
			weight: 1.0
		},
		{
			label: '비편측성 (편마비·진통 감별)',
			observed: `입각 차이 ${stanceDiff.toFixed(1)}%`,
			threshold: '< 8.0%',
			met: stanceDiff < 8.0,
			weight: 1.4
		}
	];

	// 8. Sarcopenic / Frailty slow gait (AWGS 2019 / EWGSOP2)
	const sarcCrit: InferenceCriterion[] = [
		{
			label: '느린 보행 속도 (AWGS · 연령 기준 미달)',
			observed: `${m.gaitSpeedMs.toFixed(2)} m/s`,
			threshold: `< 1.00 m/s 및 < ${(normLo * 0.88).toFixed(2)} m/s`,
			met: m.gaitSpeedMs > 0 && m.gaitSpeedMs < 1.0 && m.gaitSpeedMs < normLo * 0.88,
			weight: 2.8
		},
		{
			label: '대칭적 보행 (편측 질환 감별)',
			observed: `${m.symmetryIndexPct.toFixed(1)}%`,
			threshold: '< 8.0%',
			met: m.symmetryIndexPct < 8.0,
			weight: 1.6
		},
		{
			label: '규칙적 리듬 (실조 감별)',
			observed: `${m.strideTimeVariabilityCv.toFixed(1)}%`,
			threshold: '< 6.0%',
			met: m.strideTimeVariabilityCv < 6.0,
			weight: 1.3
		},
		{
			label: '양하지 지지기 연장',
			observed: `${m.doubleSupportPct.toFixed(1)}%`,
			threshold: '≥ 26.0%',
			met: m.doubleSupportPct >= 26.0,
			weight: 1.4
		},
		{
			label: '직립 체간 (파킨슨 감별)',
			observed: `${m.meanTrunkLeanDeg.toFixed(1)}°`,
			threshold: '< 12.0°',
			met: m.meanTrunkLeanDeg < 12.0,
			weight: 1.5
		},
		{
			label: '입각기 무릎 웅크림 부재',
			observed: `${maxMinKneeStance.toFixed(1)}°`,
			threshold: '< 10.0°',
			met: maxMinKneeStance < 10.0,
			weight: 1.3
		},
		{
			label: '발목 추진 가동범위 (ROM) 감소',
			observed: `${avgAnkleRom.toFixed(1)}°`,
			threshold: '< 21.0°',
			met: avgAnkleRom < 21.0,
			weight: 1.4
		}
	];

	const drafts: CandidateDraft[] = [
		{
			id: 'normal',
			nameKo: '정상 보행 패턴',
			nameEn: 'Normal Gait Pattern',
			categoryKo: '정상',
			affectedSide: 'none',
			associatedConditions: ['특이 병적 보행 소견 미관찰'],
			summaryKo:
				'좌·우 대칭성, 관절 가동범위(ROM), 발끝 여유고(MTC), 연령·성별 기준 보행 속도가 모두 건강한 참조 범위와 부합합니다.',
			clinicalRecommendation: '임상적 이상 증상이 없다면 정기적 신체활동 및 근력 유지를 권장합니다.',
			criteria: normalCrit,
			rawScore: scoreCriteria(normalCrit)
		},
		{
			id: 'parkinson',
			nameKo: '파킨슨형 (종종걸음) 보행',
			nameEn: 'Parkinsonian / Shuffling Gait',
			categoryKo: '신경학적 의심',
			affectedSide: 'bilateral',
			associatedConditions: [
				'파킨슨병 (PD)',
				'혈관성 파킨슨증',
				'비정형 파킨슨증 (MSA · PSP)',
				'정상압 수두증 (NPH) 감별'
			],
			summaryKo:
				'상체 전방 숙임, 굴곡된 입각기 무릎, 짧은 보폭, 낮은 발끝 여유고(MTC) 및 양하지 지지 연장이 동반되는 추체외로계 패턴입니다.',
			clinicalRecommendation:
				'신경과 전문의 진료를 통해 안정 시 떨림·경직·서동 여부(UPDRS)와 보행 동결(FOG) 평가를 권장합니다.',
			criteria: parkinsonCrit,
			rawScore: scoreCriteria(parkinsonCrit)
		},
		{
			id: 'hemiplegic',
			nameKo: '편마비 (경직성) 보행',
			nameEn: 'Hemiplegic / Spastic Gait',
			categoryKo: '신경학적 의심',
			affectedSide: hemiSide,
			associatedConditions: [
				'뇌졸중 후 편마비 (Stroke)',
				'편측 뇌성마비',
				'편측 상위운동신경원 병변'
			],
			summaryKo: `${hemiSide === 'right' ? '우측' : '좌측'} 하지의 유각기 무릎 굴곡 제한(Stiff-knee)과 입각기 비대칭, 발끝 여유고 저하가 함께 관찰됩니다.`,
			clinicalRecommendation:
				'재활의학과/신경과에서 경직 척도(MAS), 근력(MRC), 단하지보조기(AFO) 적합성 평가를 권장합니다.',
			criteria: hemiCrit,
			rawScore: scoreCriteria(hemiCrit)
		},
		{
			id: 'crouch',
			nameKo: '웅크림 보행 (Crouch Gait)',
			nameEn: 'Crouch / Flexed-Knee Gait',
			categoryKo: '신경학적 의심',
			affectedSide: 'bilateral',
			associatedConditions: [
				'경직성 양하지 뇌성마비 (CP)',
				'슬굴곡근 구축 · 대퇴사두근/가자미근 약화',
				'불완전 척수손상 (AIS C/D) 감별'
			],
			summaryKo:
				'과도한 상체 숙임 없이 입각기 내내 무릎이 굴곡된 상태로 체중을 지지하는 패턴으로 슬관절 신전근 피로도가 매우 큽니다.',
			clinicalRecommendation:
				'슬굴곡근·장요근 구축 평가, 정형외과/재활의학과 3D 보행 분석 및 보조기(GRAFO 등) 검토를 권장합니다.',
			criteria: crouchCrit,
			rawScore: scoreCriteria(crouchCrit)
		},
		{
			id: 'steppage',
			nameKo: '계족 (발처짐) 보행',
			nameEn: 'Steppage / Foot-Drop Gait',
			categoryKo: '신경학적 의심',
			affectedSide: steppageSide,
			associatedConditions: [
				'총비골신경 마비 (Peroneal Neuropathy)',
				'L5 요추 신경근병증',
				'말초신경병증 · CMT'
			],
			summaryKo:
				'유각기 발목 배측굴곡 부전(Foot-drop)으로 인한 발 걸림을 피하기 위해 고관절과 무릎을 과도하게 들어 올리는 보상 패턴입니다.',
			clinicalRecommendation:
				'신경전도검사·근전도(NCS/EMG) 및 발목 배측굴곡근(전경골근) 근력 평가와 AFO 보조기 상담을 권장합니다.',
			criteria: steppageCrit,
			rawScore: scoreCriteria(steppageCrit)
		},
		{
			id: 'antalgic',
			nameKo: '진통성 (통증 회피) 보행',
			nameEn: 'Antalgic Gait',
			categoryKo: '근골격계 의심',
			affectedSide: antalgicSide,
			associatedConditions: [
				'슬관절 / 고관절 골관절염 (OA)',
				'하지 외상 · 인대 염좌 · 반월판 손상',
				'족부 / 발목 통증성 병변'
			],
			summaryKo: `양측 무릎 유각 굴곡은 보존되나, 통증이 의심되는 ${antalgicSide === 'right' ? '우측' : '좌측'} 입각기가 급격히 짧아지며 반대측으로 체중을 조기 이동합니다.`,
			clinicalRecommendation:
				'정형외과/재활의학과에서 통증 부위 영상 평가(X-ray/MRI) 및 하중 분산·보조도구 사용 여부를 확인하세요.',
			criteria: antalgicCrit,
			rawScore: scoreCriteria(antalgicCrit)
		},
		{
			id: 'ataxic',
			nameKo: '실조성 보행',
			nameEn: 'Ataxic Gait',
			categoryKo: '신경학적 의심',
			affectedSide: 'bilateral',
			associatedConditions: [
				'소뇌 실조증 (Cerebellar Ataxia)',
				'말초 심부감각성 실조 (Sensory Ataxia)',
				'전정 기능 장애 (Vestibular)'
			],
			summaryKo:
				'걸음마다 주기 시간과 보폭 변동계수(CV)가 뚜렷하게 상승하고 상체·보간 안정성이 흔들리는 실조성 패턴입니다.',
			clinicalRecommendation:
				'신경과에서 소뇌 기능 검사(SARA), Romberg 검사, 심부감각·전정 기능 평가를 권장합니다.',
			criteria: ataxicCrit,
			rawScore: scoreCriteria(ataxicCrit)
		},
		{
			id: 'sarcopenic_slow',
			nameKo: '노쇠 · 근감소증성 서행 보행',
			nameEn: 'Sarcopenic / Slow Gait',
			categoryKo: '노쇠·기능저하 의심',
			affectedSide: 'bilateral',
			associatedConditions: [
				'근감소증 의심 (AWGS 2019 · EWGSOP2)',
				'노쇠 증후군 (Frailty)',
				'전신 근력 · 심폐 지구력 저하'
			],
			summaryKo:
				'특정 편측 신경학적 비대칭이나 과도한 상체 숙임 없이 보행 속도 저하, 양하지 지지 연장, 발목 추진력 감소가 나타납니다.',
			clinicalRecommendation:
				'악력 측정, 하지 근력(5회 일어서기), 체성분(골격근량) 검사를 통한 근감소증 선별을 권장합니다.',
			criteria: sarcCrit,
			rawScore: scoreCriteria(sarcCrit)
		}
	];

	// 3. Hemiplegic raw penalty when symmetric, plus Sarcopenic exclusion penalty when focal pathology exists
	const sarcFocalExclusion =
		m.symmetryIndexPct >= 10 ||
		m.strideTimeVariabilityCv >= 6.5 ||
		m.meanTrunkLeanDeg >= 12 ||
		maxMinKneeStance >= 11 ||
		minPeakKnee < 44
			? 4.5
			: 0;
	const normalExclusion =
		m.symmetryIndexPct >= 10 ||
		m.strideTimeVariabilityCv >= 6.5 ||
		minPeakKnee < 44 ||
		maxMtc >= 3.2 ||
		maxMinKneeStance >= 14
			? 2.2
			: 0;

	const rawAdjust = (id: GaitDisorderPatternId, raw: number) => {
		if (id === 'sarcopenic_slow') return Math.max(0, raw - sarcFocalExclusion);
		if (id === 'normal') return Math.max(0, raw - normalExclusion);
		return raw;
	};

	const adjustedDrafts = drafts.map((d) => ({ ...d, rawScore: rawAdjust(d.id, d.rawScore) }));

	// Temperature-scaled softmax across raw criterion scores -> interpretable % likelihoods
	const temp = 2.0;
	const maxRaw = Math.max(...adjustedDrafts.map((d) => d.rawScore));
	const exps = adjustedDrafts.map((d) => Math.exp((d.rawScore - maxRaw) / temp));
	const expSum = exps.reduce((a, b) => a + b, 0);

	const candidates: GaitDifferentialCandidate[] = adjustedDrafts
		.map((d, i) => ({
			id: d.id,
			nameKo: d.nameKo,
			nameEn: d.nameEn,
			categoryKo: d.categoryKo,
			matchPct: Math.round((exps[i] / expSum) * 1000) / 10,
			rawScore: d.rawScore,
			affectedSide: d.affectedSide,
			associatedConditions: d.associatedConditions,
			summaryKo: d.summaryKo,
			clinicalRecommendation: d.clinicalRecommendation,
			criteria: d.criteria
		}))
		.sort((a, b) => b.matchPct - a.matchPct || b.rawScore - a.rawScore);

	// Data-quality confidence gate
	const maxCycles = Math.max(cc.leftCycleCount, cc.rightCycleCount);
	let confidence: GaitInferenceReport['confidence'] = 'high';
	let confidenceReason = '충분한 보행 주기와 높은 관절 가시성을 바탕으로 산출되었습니다.';

	if (terrain && terrain.type !== 'level') {
		confidence = 'low';
		confidenceReason =
			'현재 역추론 모델은 평지 보행 기준에 최적화되어 있습니다. 경사·계단 환경에서는 정상 적응 굴곡이 패턴 점수에 섞일 수 있습니다.';
	} else if (validFrameRatio < 0.65 || maxCycles < 2) {
		confidence = 'low';
		confidenceReason = `관절 감지율(${Math.round(validFrameRatio * 100)}%) 또는 완전 보행 주기(${maxCycles}회)가 낮아 참고용으로만 해석하세요.`;
	} else if ((viewpoint.effectivePlane !== 'sagittal' && !viewpoint.used3DWorld) || maxCycles < 3) {
		confidence = 'medium';
		confidenceReason =
			maxCycles < 3
				? `완전 보행 주기가 ${maxCycles}회로 적어 4회 이상 촬영 시 판별 안정성이 높아집니다.`
				: '비측면 2D 영상이므로 측면 촬영 영상과 교차 확인을 권장합니다.';
	}

	// Fall-risk stratification
	const fallRiskReasons: string[] = [];
	if (minMtc < 1.0) fallRiskReasons.push(`낮은 최소 발끝 여유고 (MTC ${minMtc.toFixed(2)} cm < 1.0 cm)`);
	if (m.gaitSpeedMs > 0 && m.gaitSpeedMs < 0.8)
		fallRiskReasons.push(`느린 보행 속도 (${m.gaitSpeedMs.toFixed(2)} m/s < 0.8 m/s)`);
	if (m.strideTimeVariabilityCv >= 5.0)
		fallRiskReasons.push(`높은 주기 변동성 (CV ${m.strideTimeVariabilityCv.toFixed(1)}% ≥ 5.0%)`);
	if (m.doubleSupportPct >= 30)
		fallRiskReasons.push(`양하지 지지기 연장 (${m.doubleSupportPct.toFixed(0)}% ≥ 30%)`);
	if (m.symmetryIndexPct >= 14)
		fallRiskReasons.push(`큰 좌·우 비대칭 (SI ${m.symmetryIndexPct.toFixed(1)}% ≥ 14%)`);

	const fallRiskLevel: GaitInferenceReport['fallRiskLevel'] =
		fallRiskReasons.length >= 2 ||
		(m.gaitSpeedMs > 0 && m.gaitSpeedMs < 0.6) ||
		minMtc < 0.6
			? 'high'
			: fallRiskReasons.length === 1
				? 'moderate'
				: 'low';

	// Sarcopenia cutoffs apply clinically to older adults (age >= 50; EWGSOP2 <= 0.8 m/s, AWGS 2019 < 1.0 m/s)
	const ageYears = demographics?.ageYears ?? 65;
	const sarcopeniaCutoffFlag: GaitInferenceReport['sarcopeniaCutoffFlag'] =
		ageYears < 50
			? 'none'
			: m.gaitSpeedMs > 0 && m.gaitSpeedMs <= 0.8
				? 'ewgsop_severe'
				: m.gaitSpeedMs > 0 && m.gaitSpeedMs < 1.0
					? 'awgs_low'
					: 'none';

	return {
		primary: candidates[0],
		candidates: candidates.slice(0, 4),
		gps,
		confidence,
		confidenceReason,
		fallRiskLevel,
		fallRiskReasons,
		speedNormMs,
		sarcopeniaCutoffFlag,
		disclaimer:
			'본 역추론 결과는 운동학적 지표 기반의 패턴 선별(Screening) 참고치이며, 의학적 확진이나 식약처(MFDS)/FDA 인허가 진단을 대체하지 않습니다. 정확한 질환 감별은 신경과·재활의학과·정형외과 전문의 진료가 필요합니다.'
	};
}
