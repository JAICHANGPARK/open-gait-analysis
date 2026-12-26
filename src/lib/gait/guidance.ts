import {
	CLINICAL_NORMS,
	NORMATIVE_ANKLE,
	NORMATIVE_FOOT_LOOP,
	NORMATIVE_HIP,
	NORMATIVE_KNEE,
	getAgeSexSpeedNorm
} from './normative';
import type { GaitAnalysisResult, GaitDisorderPatternId, Point2D } from './types';

export interface CorrectionTarget {
	id: string;
	areaKo: string;
	currentText: string;
	targetText: string;
	deltaText: string;
	status: 'ok' | 'adjust' | 'priority';
	directionKo: string;
	guidanceKo: string;
}

export interface TrajectoryGapMetrics {
	frontReachDiffCm: number;
	backPushDiffCm: number;
	midSwingHeightDiffCm: number;
	actualHsPt: Point2D | null;
	normHsPt: Point2D;
	actualMswPt: Point2D | null;
	normMswPt: Point2D;
	actualToPt: Point2D | null;
	normToPt: Point2D;
}

export interface GaitCorrectionPlan {
	overallStatus: 'optimal' | 'mild_gap' | 'needs_correction';
	focusSide: 'left' | 'right';
	summaryKo: string;
	trajectoryGap: TrajectoryGapMetrics;
	targets: CorrectionTarget[];
	rehabTips: string[];
}

function getRehabTips(pattern: GaitDisorderPatternId): string[] {
	switch (pattern) {
		case 'parkinson':
			return [
				'바닥 시각선(Visual Cue) 및 리듬 청각 자극(RAS)을 활용해 전방 보폭과 일정한 케이던스를 유도합니다.',
				'흉추·고관절 굴근 스트레칭과 신전근 강화로 상체 전방 숙임 및 입각기 무릎 굴곡을 완화합니다.',
				'중간 유각기 발끝 거상(MTC ≥ 1.2 cm) 연습과 장애물 넘기 훈련으로 걸림 낙상을 예방합니다.'
			];
		case 'hemiplegic':
			return [
				'환측 단하지 체중 지지 시간을 점진적으로 늘려 건측 의존과 입각기 비대칭을 줄입니다.',
				'유각기 초반 고관절·무릎 굴곡 촉진 훈련으로 Stiff-knee 보상(휘돌림·골반 거상)을 완화합니다.',
				'첨족(Equinus) 및 발처짐이 동반된 경우 단하지보조기(AFO) 적합성을 전문의와 평가합니다.'
			];
		case 'crouch':
			return [
				'슬굴곡근(햄스트링)·장요근 스트레칭으로 입각기 무릎 굴곡 구축을 완화합니다.',
				'대퇴사두근(무릎 신전)과 가자미근(발목 저측굴곡-무릎 신전 커플) 근력 강화를 우선합니다.',
				'중등도 이상 지속 굴곡 시 지면반력형 AFO(GRAFO) 적용으로 입각기 신전 정렬을 보조합니다.'
			];
		case 'steppage':
			return [
				'전경골근(발목 배측굴곡근) 근력 강화 및 기능적 전기자극(FES) 적용을 검토합니다.',
				'발목 배측굴곡 보조기(AFO)를 착용하면 과도한 고관절·무릎 거상 보상을 줄일 수 있습니다.',
				'초기 접지(IC) 시 발바닥 전체가 먼저 닿는 Slap 대신 뒤꿈치 접지(Heel strike) 연습을 병행합니다.'
			];
		case 'antalgic':
			return [
				'급성 통증 시기에는 건측 손에 지팡이를 사용해 환측 관절 하중을 분산하고 통증을 먼저 조절합니다.',
				'통증 완화 후 거울·메트로놈 피드백으로 좌·우 입각기 시간 대칭성을 회복합니다.',
				'하중 회피가 길어질 경우 인접 관절·건측 무릎의 이차 과부하 여부를 함께 점검합니다.'
			];
		case 'ataxic':
			return [
				'코어 안정화 및 동적 체중 이동 균형 훈련으로 상체 좌우 동요를 줄입니다.',
				'일정한 템포 큐잉과 안정적인 보간 폭 유지로 걸음별 주기·보폭 변동계수(CV)를 낮춥니다.',
				'낙상 위험이 높은 경우 실내외 이동 시 보행기·지팡이 등 안전 보조도구를 병행합니다.'
			];
		case 'sarcopenic_slow':
			return [
				'하지 저항성 근력 운동(특히 종아리 저측굴곡근 추진력·대퇴사두근)과 단백질 섭취를 병행합니다.',
				'속도 목표(≥ 1.0 m/s)에 맞춘 점진적 인터벌 보행으로 활보장과 추진력을 개선합니다.',
				'발목 가동성 스트레칭으로 말기 입각기(TSt) 푸시오프 효율을 회복합니다.'
			];
		default:
			return [
				'현재 좌·우 대칭성과 정상 궤적 범위를 잘 유지하고 있습니다.',
				'주 3회 이상 하지 근력 및 발목 유연성 운동으로 정상 추진력과 MTC 여유고를 지속 유지하세요.'
			];
	}
}

export function buildGaitCorrectionPlan(result: GaitAnalysisResult): GaitCorrectionPlan {
	const m = result.metrics;
	const cc = result.cycleCurves;
	const cmScale = result.heightCm / 100;
	const hScale = result.heightCm / 170;
	const inf = result.inference;
	const patternId: GaitDisorderPatternId = inf?.primary.id ?? 'normal';

	// Focus limb: affected side if identified unilaterally, else side with larger deviation
	const focusSide: 'left' | 'right' =
		inf?.primary.affectedSide === 'left'
			? 'left'
			: inf?.primary.affectedSide === 'right'
				? 'right'
				: m.rightPeakKneeFlexDeg < m.leftPeakKneeFlexDeg || m.rightMtcCm < m.leftMtcCm
					? 'right'
					: 'left';

	const focusLoop = focusSide === 'left' ? cc.leftFootLoop : cc.rightFootLoop;
	const focusKnee = focusSide === 'left' ? cc.leftKnee : cc.rightKnee;
	const focusHip = focusSide === 'left' ? cc.leftHip : cc.rightHip;
	const focusAnkle = focusSide === 'left' ? cc.leftAnkle : cc.rightAnkle;
	const focusHasCycle = (focusSide === 'left' ? cc.leftCycleCount : cc.rightCycleCount) > 0;
	const focusMtc = focusSide === 'left' ? m.leftMtcCm : m.rightMtcCm;
	const focusStep = focusSide === 'left' ? m.leftStepLengthCm : m.rightStepLengthCm;
	const focusMinKneeStance =
		focusSide === 'left' ? m.leftMinKneeStanceDeg : m.rightMinKneeStanceDeg;
	const focusPeakKnee = focusSide === 'left' ? m.leftPeakKneeFlexDeg : m.rightPeakKneeFlexDeg;
	const focusMinAnkle = focusSide === 'left' ? m.leftMinAnkleDeg : m.rightMinAnkleDeg;
	const focusHipRom = focusSide === 'left' ? m.leftHipRomDeg : m.rightHipRomDeg;
	const focusToIdx = Math.round(
		Math.min(78, Math.max(45, focusSide === 'left' ? cc.leftToeOffPct : cc.rightToeOffPct))
	);

	// Normative 2D loop landmarks in cm
	const normHsPt = { x: NORMATIVE_FOOT_LOOP[0].x * cmScale, y: NORMATIVE_FOOT_LOOP[0].y * cmScale };
	const normToPt = { x: NORMATIVE_FOOT_LOOP[60].x * cmScale, y: NORMATIVE_FOOT_LOOP[60].y * cmScale };
	const normMswPt = { x: NORMATIVE_FOOT_LOOP[80].x * cmScale, y: NORMATIVE_FOOT_LOOP[80].y * cmScale };

	const actualHsPt =
		focusLoop.length === 101 ? { x: focusLoop[0].x * cmScale, y: focusLoop[0].y * cmScale } : null;
	const actualToPt =
		focusLoop.length === 101
			? { x: focusLoop[focusToIdx].x * cmScale, y: focusLoop[focusToIdx].y * cmScale }
			: null;
	const actualMswPt =
		focusLoop.length === 101 ? { x: focusLoop[80].x * cmScale, y: focusLoop[80].y * cmScale } : null;

	const frontReachDiffCm = actualHsPt ? actualHsPt.x - normHsPt.x : 0;
	const backPushDiffCm = actualToPt ? normToPt.x - actualToPt.x : 0;
	const midSwingHeightDiffCm = focusMtc - 1.6;

	const stepLo = Math.round(CLINICAL_NORMS.stepLengthCm[0] * hScale);
	const stepHi = Math.round(CLINICAL_NORMS.stepLengthCm[1] * hScale);
	const stepMid = (stepLo + stepHi) / 2;
	const speedNorm = getAgeSexSpeedNorm(result.demographics, result.heightCm);

	const targets: CorrectionTarget[] = [];

	// 1. Forward Reach & Step Length
	const stepDiff = focusStep < stepLo ? stepLo - focusStep : focusStep > stepHi ? stepHi - focusStep : 0;
	targets.push({
		id: 'step_reach',
		areaKo: '전방 도달 · 보폭',
		currentText: `${focusStep.toFixed(1)} cm (${frontReachDiffCm >= 0 ? '+' : ''}${frontReachDiffCm.toFixed(1)} cm)`,
		targetText: `${stepLo}–${stepHi} cm`,
		deltaText:
			stepDiff > 2
				? `▲ +${stepDiff.toFixed(0)} cm 확장`
				: stepDiff < -2
					? `▼ ${stepDiff.toFixed(0)} cm 조절`
					: '정상 범위',
		status: Math.abs(stepDiff) >= 12 ? 'priority' : Math.abs(stepDiff) >= 4 ? 'adjust' : 'ok',
		directionKo: stepDiff > 2 ? '전방 확장' : stepDiff < -2 ? '보폭 조절' : '유지',
		guidanceKo:
			stepDiff > 2
				? `초기 접지(IC) 발끝을 정상 목표(${stepMid.toFixed(0)} cm)만큼 더 앞으로 내디뎌 보폭을 확보하세요.`
				: '전후 궤적 도달 길이가 정상 범위입니다.'
	});

	// 2. Foot Clearance (MTC) Trajectory Height
	const mtcStatus: CorrectionTarget['status'] =
		focusMtc < 0.9 || focusMtc >= 3.2
			? 'priority'
			: focusMtc < 1.2 || focusMtc > 2.2
				? 'adjust'
				: 'ok';
	targets.push({
		id: 'mtc_height',
		areaKo: '발끝 여유고 궤적 (MTC)',
		currentText: `${focusMtc.toFixed(2)} cm`,
		targetText: '1.20–2.00 cm',
		deltaText:
			focusMtc < 1.2
				? `▲ +${(1.6 - focusMtc).toFixed(1)} cm 거상`
				: focusMtc > 2.2
					? `▼ −${(focusMtc - 1.6).toFixed(1)} cm 완화`
					: '정상 범위',
		status: mtcStatus,
		directionKo: focusMtc < 1.2 ? '발끝 거상' : focusMtc > 2.2 ? '과거상 완화' : '유지',
		guidanceKo:
			focusMtc < 1.2
				? '중간 유각기 발목 배측굴곡과 무릎 굴곡을 높여 바닥 걸림 위험을 줄이세요.'
				: focusMtc > 2.2
					? '발목 배측굴곡을 회복하면 과도한 고관절·무릎 들어올림(계족 보상)을 줄일 수 있습니다.'
					: '중간 유각기 바닥 여유고가 안전하고 효율적입니다.'
	});

	// 3. Knee Stance Extension & Swing Flexion
	const stanceKneeExcess = focusMinKneeStance > 9 ? focusMinKneeStance - 4 : 0;
	const swingKneeDeficit = focusPeakKnee < 52 ? 60 - focusPeakKnee : 0;
	const swingKneeExcess = focusPeakKnee > 72 ? focusPeakKnee - 62 : 0;
	let kneeStatus: CorrectionTarget['status'] = 'ok';
	let kneeDelta = '정상 범위';
	let kneeDir = '유지';
	let kneeCue = '입각기 신전과 유각기 굴곡 곡선이 정상 ±1SD 범위입니다.';

	if (stanceKneeExcess >= 6) {
		kneeStatus = stanceKneeExcess >= 10 ? 'priority' : 'adjust';
		kneeDelta = `▼ 입각 −${stanceKneeExcess.toFixed(0)}° 펴기`;
		kneeDir = '입각 신전';
		kneeCue = `체중 지지 구간(15–45% GC)에서 무릎을 약 ${stanceKneeExcess.toFixed(0)}° 더 펴 신전근 부담을 줄여야 합니다.`;
	} else if (swingKneeDeficit >= 8) {
		kneeStatus = swingKneeDeficit >= 14 ? 'priority' : 'adjust';
		kneeDelta = `▲ 유각 +${swingKneeDeficit.toFixed(0)}° 굴곡`;
		kneeDir = '유각 굴곡';
		kneeCue = `발이 앞으로 넘어올 때(60–75% GC) 무릎을 약 ${swingKneeDeficit.toFixed(0)}° 더 굴곡해 발끝 여유를 확보하세요.`;
	} else if (swingKneeExcess >= 8) {
		kneeStatus = 'adjust';
		kneeDelta = `▼ 유각 −${swingKneeExcess.toFixed(0)}° 완화`;
		kneeDir = '과굴곡 완화';
		kneeCue = '발처짐 보상으로 높아진 유각기 무릎 굴곡을 정상(~62°) 수준으로 완화합니다.';
	}
	targets.push({
		id: 'knee_curve',
		areaKo: `무릎 궤적 (${focusSide === 'left' ? '좌' : '우'})`,
		currentText: `입각 ${focusMinKneeStance.toFixed(0)}° / 유각 ${focusPeakKnee.toFixed(0)}°`,
		targetText: '입각 0–8° / 유각 56–66°',
		deltaText: kneeDelta,
		status: kneeStatus,
		directionKo: kneeDir,
		guidanceKo: kneeCue
	});

	// 4. Hip Extension & ROM
	const actualHipExt = focusHasCycle ? Math.min(...focusHip.slice(35, 62)) : 0;
	const normHipExt = Math.min(...NORMATIVE_HIP.mean.slice(35, 62));
	const hipExtDeficit = actualHipExt > normHipExt + 6 ? actualHipExt - normHipExt : 0;
	targets.push({
		id: 'hip_curve',
		areaKo: `고관절 신전 · ROM (${focusSide === 'left' ? '좌' : '우'})`,
		currentText: `ROM ${focusHipRom.toFixed(0)}° (말기 ${actualHipExt.toFixed(0)}°)`,
		targetText: 'ROM 38–48° (말기 −12°)',
		deltaText:
			hipExtDeficit >= 6
				? `▼ 말기 −${hipExtDeficit.toFixed(0)}° 신전`
				: focusHipRom < 34
					? `▲ ROM +${(42 - focusHipRom).toFixed(0)}°`
					: '정상 범위',
		status: hipExtDeficit >= 11 || focusHipRom < 28 ? 'priority' : hipExtDeficit >= 6 || focusHipRom < 34 ? 'adjust' : 'ok',
		directionKo: hipExtDeficit >= 6 ? '후방 신전' : focusHipRom < 34 ? '가동 확대' : '유지',
		guidanceKo:
			hipExtDeficit >= 6
				? '말기 입각기(TSt)에 허벅지를 뒤로 더 펴주면 보폭과 추진력이 함께 회복됩니다.'
				: '고관절 굴곡·신전 궤적이 정상 범위입니다.'
	});

	// 5. Ankle Dorsiflexion (Swing) & Push-Off (Pre-Swing)
	const actualAnkSwing = focusHasCycle ? Math.min(...focusAnkle.slice(72, 94)) : 0;
	const normAnkSwing = Math.min(...NORMATIVE_ANKLE.mean.slice(72, 94));
	const footDropDeficit = actualAnkSwing < normAnkSwing - 8 ? normAnkSwing - actualAnkSwing : 0;
	const actualAnkPush = focusHasCycle ? Math.min(...focusAnkle.slice(54, 68)) : 0;
	const weakPush = actualAnkPush > -8 ? actualAnkPush - -14 : 0;
	let ankStatus: CorrectionTarget['status'] = 'ok';
	let ankDelta = '정상 범위';
	let ankCue = '발목 로커(Heel→Ankle→Forefoot)와 추진 각도가 양호합니다.';
	if (footDropDeficit >= 8 || focusMinAnkle <= -17) {
		ankStatus = 'priority';
		ankDelta = `▲ 유각 배측 +${Math.max(8, footDropDeficit).toFixed(0)}°`;
		ankCue = '유각기 발처짐을 교정해 발끝이 바닥에 걸리지 않도록 배측굴곡을 확보하세요.';
	} else if (weakPush >= 6) {
		ankStatus = 'adjust';
		ankDelta = `▼ 추진 저측 −${weakPush.toFixed(0)}°`;
		ankCue = '전유각기(PSw) 발목 밀어내기(Push-off) 각도를 키워 보행 속도와 효율을 높이세요.';
	}
	targets.push({
		id: 'ankle_curve',
		areaKo: `발목 궤적 (${focusSide === 'left' ? '좌' : '우'})`,
		currentText: `유각 최저 ${actualAnkSwing.toFixed(0)}° / 추진 ${actualAnkPush.toFixed(0)}°`,
		targetText: '유각 0~+2° / 추진 −14~−16°',
		deltaText: ankDelta,
		status: ankStatus,
		directionKo: footDropDeficit >= 8 ? '배측 확보' : weakPush >= 6 ? '추진 강화' : '유지',
		guidanceKo: ankCue
	});

	// 6. Symmetry & Trunk Alignment
	const trunkExcess = m.meanTrunkLeanDeg > 9 ? m.meanTrunkLeanDeg - 4 : 0;
	const siExcess = m.symmetryIndexPct >= 6 ? m.symmetryIndexPct - 3 : 0;
	let postStatus: CorrectionTarget['status'] = 'ok';
	let postDelta = '정상 범위';
	let postCue = `좌·우 대칭성(${m.symmetryIndexPct.toFixed(1)}%)과 상체 정렬(${m.meanTrunkLeanDeg.toFixed(1)}°)이 양호합니다.`;
	if (trunkExcess >= 6) {
		postStatus = trunkExcess >= 10 ? 'priority' : 'adjust';
		postDelta = `▼ 상체 −${trunkExcess.toFixed(0)}° 세우기`;
		postCue = `상체 전방 숙임을 정상 범위(0–8°)로 세워 무게중심(CoM) 전방 쏠림을 줄이세요.`;
	} else if (siExcess >= 6) {
		postStatus = siExcess >= 11 ? 'priority' : 'adjust';
		postDelta = `▼ SI −${siExcess.toFixed(0)}% 개선`;
		postCue = '짧아진 쪽 입각기 체중 지지를 늘려 좌·우 리듬과 보폭 대칭성을 회복하세요.';
	}
	targets.push({
		id: 'symmetry_trunk',
		areaKo: '대칭성 (SI) · 상체 정렬',
		currentText: `SI ${m.symmetryIndexPct.toFixed(1)}% / 체간 ${m.meanTrunkLeanDeg.toFixed(1)}°`,
		targetText: 'SI < 5% / 체간 0–8°',
		deltaText: postDelta,
		status: postStatus,
		directionKo: trunkExcess >= 6 ? '자세 교정' : siExcess >= 6 ? '대칭 회복' : '유지',
		guidanceKo: postCue
	});

	const priorityCount = targets.filter((t) => t.status === 'priority').length;
	const adjustCount = targets.filter((t) => t.status === 'adjust').length;
	const overallStatus: GaitCorrectionPlan['overallStatus'] =
		priorityCount >= 1 ? 'needs_correction' : adjustCount >= 2 ? 'mild_gap' : 'optimal';

	const speedNote =
		m.gaitSpeedMs > 0 && m.gaitSpeedMs < speedNorm[0] * 0.9
			? ` 보행 속도는 연령·성별 정상 범위(${speedNorm[0].toFixed(2)}–${speedNorm[1].toFixed(2)} m/s) 대비 낮습니다.`
			: '';

	const summaryKo =
		overallStatus === 'optimal'
			? `현재 궤적은 정상 보행 목표 루프와 매우 가깝습니다(GPS ${(inf?.gps.gpsDeg ?? 0).toFixed(1)}°).${speedNote}`
			: `정상 보행 궤적으로 접근하기 위해 집중 교정 ${priorityCount}개 · 보완 ${adjustCount}개 영역이 도출되었습니다.${speedNote}`;

	return {
		overallStatus,
		focusSide,
		summaryKo,
		trajectoryGap: {
			frontReachDiffCm,
			backPushDiffCm,
			midSwingHeightDiffCm,
			actualHsPt,
			normHsPt,
			actualMswPt,
			normMswPt,
			actualToPt,
			normToPt
		},
		targets,
		rehabTips: getRehabTips(patternId)
	};
}
