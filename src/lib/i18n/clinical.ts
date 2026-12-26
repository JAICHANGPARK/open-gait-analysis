import type { GaitCorrectionPlan } from '#lib/gait/guidance';
import { getAgeSexSpeedNorm, getBmiCategoryKo } from '#lib/gait/normative';
import { getSlopeGradePct } from '#lib/gait/terrain';
import type { GaitAnalysisResult, GaitInferenceReport } from '#lib/gait/types';
import type { Locale } from './locales';
import { getBmiCategoryLabel } from './messages';
import { getLoadedPack } from './registry';
import { tpl } from './schema';

const CRITERIA_KEY_MAP: Array<[string, string]> = [
	['좌·우 비대칭 지수 (SI)', 'si_low'],
	['연령·성별 정상 보행 속도', 'age_speed'],
	['보행 주기 변동계수 (CV)', 'stride_cv'],
	['양측 유각기 무릎 굴곡', 'swing_knee'],
	['입각기 무릎 신전 유지', 'stance_knee_ext'],
	['중간 유각기 MTC', 'mid_mtc'],
	['Gait Profile Score (GPS)', 'gps'],
	['상체 전방 숙임', 'trunk_lean'],
	['체간 전방 숙임', 'stooped'],
	['입각기 무릎 굴곡 강직', 'stance_knee_rigid'],
	['보행 속도 저하', 'slow_speed'],
	['신장 대비 짧은 보폭', 'short_step'],
	['입각기 / 양하지 지지 연장', 'long_stance_ds'],
	['낮은 발끝 여유고', 'low_mtc'],
	['무릎 가동범위 (ROM) 감소', 'low_knee_rom'],
	['대칭적 패턴', 'sym_excl_hemi'],
	['뚜렷한 좌·우 비대칭 지수', 'high_si'],
	['편측 무릎 유각 굴곡 제한', 'stiff_knee'],
	['편측 입각기 비대칭', 'stance_asym'],
	['환측 발끝 여유고 저하 또는 첨족', 'low_mtc_equinus'],
	['규칙적 리듬', 'reg_rhythm_ataxia'],
	['입각기 지속 무릎 굴곡', 'crouch_mean'],
	['입각기 최소 무릎 굴곡 상승', 'crouch_min'],
	['파킨슨형 과다 숙임 부재', 'no_stoop'],
	['유각기 무릎 굴곡 보존', 'swing_knee_ok'],
	['발처짐', 'foot_drop'],
	['보상적 무릎 과굴곡', 'knee_hyperflex'],
	['중간 유각기 과다 MTC', 'excess_mtc'],
	['고관절 과다 거상', 'hip_elev'],
	['뚜렷한 입각기 시간 비대칭', 'stance_time_asym'],
	['전체 비대칭 지수', 'overall_si'],
	['양측 무릎 유각 굴곡 보존', 'bilat_swing_ok'],
	['규칙적 보행 리듬', 'reg_rhythm'],
	['보폭 변동계수', 'step_cv'],
	['상체 좌우 동요 / 넓은 보간', 'sway_wide'],
	['관절 ROM 보존', 'rom_ok'],
	['비편측성', 'non_lat'],
	['느린 보행 속도', 'sarc_slow'],
	['대칭적 보행', 'sym_gait'],
	['양하지 지지기 연장', 'long_ds'],
	['직립 체간', 'upright_trunk'],
	['입각기 무릎 웅크림 부재', 'no_crouch'],
	['발목 추진 가동범위', 'low_ankle_rom']
];

function translateCriteriaLabel(label: string, labels: Record<string, string>): string {
	const hit = CRITERIA_KEY_MAP.find(([koPrefix]) => label.includes(koPrefix));
	return hit ? (labels[hit[1]] ?? label) : label;
}

function replaceTokens(
	text: string,
	tokens: {
		or: string;
		and: string;
		diff: string;
		min: string;
		stanceDiff: string;
		stance: string;
		ankle: string;
		sway: string;
		width: string;
	}
): string {
	return text
		.replace(/입각 차이/g, tokens.stanceDiff)
		.replace(/또는/g, tokens.or)
		.replace(/및/g, tokens.and)
		.replace(/차이/g, tokens.diff)
		.replace(/최소/g, tokens.min)
		.replace(/입각/g, tokens.stance)
		.replace(/발목/g, tokens.ankle)
		.replace(/동요/g, tokens.sway)
		.replace(/폭/g, tokens.width);
}

export function localizeInferenceReport(
	report: GaitInferenceReport,
	result: GaitAnalysisResult,
	locale: Locale
): GaitInferenceReport {
	if (locale === 'ko') return report;
	const pack = getLoadedPack(locale);
	const cl = pack.clinical;

	const mapCandidate = (cand: GaitInferenceReport['primary']) => {
		const meta = cl.patterns[cand.id];
		return {
			...cand,
			nameKo: meta.name,
			categoryKo: meta.category as typeof cand.categoryKo,
			associatedConditions: meta.conditions,
			summaryKo: meta.summary,
			clinicalRecommendation: meta.recommendation,
			criteria: cand.criteria.map((c) => ({
				...c,
				label: translateCriteriaLabel(c.label, cl.criteriaLabels),
				observed: replaceTokens(c.observed, cl.tokens),
				threshold: replaceTokens(c.threshold, cl.tokens)
			}))
		};
	};

	const maxCycles = Math.max(result.cycleCurves.leftCycleCount, result.cycleCurves.rightCycleCount);
	let confidenceReason = cl.confidence.ok;
	if (result.terrain && result.terrain.type !== 'level') {
		confidenceReason = cl.confidence.nonLevel;
	} else if (result.validFrameRatio < 0.65 || maxCycles < 2) {
		confidenceReason = tpl(cl.confidence.lowQuality, {
			pct: Math.round(result.validFrameRatio * 100),
			cycles: maxCycles
		});
	} else if (maxCycles < 3) {
		confidenceReason = tpl(cl.confidence.fewCycles, { cycles: maxCycles });
	}

	const m = result.metrics;
	const minMtc = Math.min(m.leftMtcCm, m.rightMtcCm);
	const fallRiskReasons: string[] = [];
	if (minMtc < 1.0) fallRiskReasons.push(tpl(cl.fallReasons.lowMtc, { val: minMtc.toFixed(2) }));
	if (m.gaitSpeedMs > 0 && m.gaitSpeedMs < 0.8)
		fallRiskReasons.push(tpl(cl.fallReasons.slowSpeed, { val: m.gaitSpeedMs.toFixed(2) }));
	if (m.strideTimeVariabilityCv >= 5.0)
		fallRiskReasons.push(
			tpl(cl.fallReasons.highCv, { val: m.strideTimeVariabilityCv.toFixed(1) })
		);
	if (m.doubleSupportPct >= 30)
		fallRiskReasons.push(tpl(cl.fallReasons.longDs, { val: m.doubleSupportPct.toFixed(0) }));
	if (m.symmetryIndexPct >= 14)
		fallRiskReasons.push(tpl(cl.fallReasons.highSi, { val: m.symmetryIndexPct.toFixed(1) }));

	return {
		...report,
		primary: mapCandidate(report.primary),
		candidates: report.candidates.map(mapCandidate),
		confidenceReason,
		fallRiskReasons,
		disclaimer: pack.messages.inference.disclaimer
	};
}

export function localizeCorrectionPlan(
	plan: GaitCorrectionPlan,
	result: GaitAnalysisResult,
	locale: Locale
): GaitCorrectionPlan {
	if (locale === 'ko') return plan;
	const pack = getLoadedPack(locale);
	const cl = pack.clinical;
	const tk = cl.correction.tokens;
	const primaryId = result.inference?.primary.id ?? 'normal';
	const tips = cl.patterns[primaryId].rehabTips;
	const m = result.metrics;
	const speedNorm = getAgeSexSpeedNorm(result.demographics, result.heightCm);
	const sideLabel =
		plan.focusSide === 'left' ? cl.correction.sideShort.left : cl.correction.sideShort.right;

	const normalizeText = (s: string) =>
		s
			.replace(/전방 확장/g, tk.extendFwd)
			.replace(/보폭 조절/g, tk.adjustStep)
			.replace(/발끝 거상/g, tk.liftToe)
			.replace(/과거상 완화/g, tk.reduceLift)
			.replace(/입각 신전/g, tk.extendStance)
			.replace(/유각 굴곡/g, tk.flexSwing)
			.replace(/과굴곡 완화/g, tk.reduceFlex)
			.replace(/후방 신전/g, tk.hipExtend)
			.replace(/가동 확대/g, tk.incRom)
			.replace(/배측 확보/g, tk.dorsiflex)
			.replace(/추진 강화/g, tk.pushPlus)
			.replace(/자세 교정/g, tk.posture)
			.replace(/대칭 회복/g, tk.symmetry)
			.replace(/유지/g, tk.maintain)
			.replace(/정상 범위/g, tk.onTarget)
			.replace(/확장/g, tk.longer)
			.replace(/조절/g, tk.adjust)
			.replace(/거상/g, tk.lift)
			.replace(/완화/g, tk.reduce)
			.replace(/입각/g, tk.stance)
			.replace(/유각 최저/g, tk.swingMin)
			.replace(/유각/g, tk.swing)
			.replace(/말기/g, tk.tst)
			.replace(/추진 저측/g, tk.pushOff)
			.replace(/추진/g, tk.push)
			.replace(/배측/g, tk.dorsi)
			.replace(/펴기/g, tk.extend)
			.replace(/굴곡/g, tk.flex)
			.replace(/신전/g, tk.ext)
			.replace(/세우기/g, tk.upright)
			.replace(/상체/g, tk.trunk)
			.replace(/체간/g, tk.trunk)
			.replace(/개선/g, tk.improve);

	const priorityCount = plan.targets.filter((t) => t.status === 'priority').length;
	const adjustCount = plan.targets.filter((t) => t.status === 'adjust').length;
	const speedNote =
		m.gaitSpeedMs > 0 && m.gaitSpeedMs < speedNorm[0] * 0.9
			? tpl(cl.correction.speedLowNote, {
					lo: speedNorm[0].toFixed(2),
					hi: speedNorm[1].toFixed(2)
				})
			: '';

	const summaryKo =
		(plan.overallStatus === 'optimal'
			? tpl(cl.correction.summaryOptimal, { gps: (result.inference?.gps.gpsDeg ?? 0).toFixed(1) })
			: tpl(cl.correction.summaryNeeds, { priority: priorityCount, adjust: adjustCount })) +
		speedNote;

	return {
		...plan,
		summaryKo,
		targets: plan.targets.map((tg) => {
			const areaTpl = cl.correction.areas[tg.id as keyof typeof cl.correction.areas];
			const guide =
				tg.status === 'ok'
					? cl.correction.guides.ok
					: (cl.correction.guides[tg.id as keyof typeof cl.correction.guides] ?? tg.guidanceKo);
			return {
				...tg,
				areaKo: areaTpl ? tpl(areaTpl, { side: sideLabel }) : tg.areaKo,
				currentText: normalizeText(tg.currentText),
				targetText: normalizeText(tg.targetText),
				deltaText: normalizeText(tg.deltaText),
				directionKo: normalizeText(tg.directionKo),
				guidanceKo: guide
			};
		}),
		rehabTips: tips
	};
}

export function buildLocalizedFindings(result: GaitAnalysisResult, locale: Locale): string[] {
	if (locale === 'ko') return result.metrics.findings;
	const pack = getLoadedPack(locale);
	const f = pack.clinical.findings;
	const m = result.metrics;
	const terrain = result.terrain;
	const out: string[] = [];

	if (terrain?.type === 'incline') {
		out.push(
			tpl(f.incline1, {
				slope: terrain.slopeDeg.toFixed(1),
				grade: getSlopeGradePct(terrain.slopeDeg).toFixed(1),
				spd: m.gaitSpeedMs.toFixed(2),
				vspd: m.verticalSpeedMs.toFixed(2),
				cad: m.cadenceSpm.toFixed(0)
			})
		);
		out.push(
			tpl(f.incline2, {
				trunk: m.meanTrunkLeanDeg.toFixed(1),
				lHip: m.leftHipRomDeg.toFixed(0),
				rHip: m.rightHipRomDeg.toFixed(0),
				lKnee: m.leftKneeRomDeg.toFixed(0),
				rKnee: m.rightKneeRomDeg.toFixed(0)
			})
		);
		return out;
	}

	if (terrain?.type === 'stairs') {
		out.push(
			tpl(f.stairs1, {
				riser: terrain.stairRiserCm.toFixed(1),
				tread: terrain.stairTreadCm.toFixed(0),
				pitch: m.effectiveSlopeDeg.toFixed(1),
				vspd: m.verticalSpeedMs.toFixed(2),
				cad: m.cadenceSpm.toFixed(0)
			})
		);
		out.push(
			tpl(f.stairs2, {
				lSt: m.leftStancePct.toFixed(0),
				rSt: m.rightStancePct.toFixed(0),
				lPk: m.leftPeakKneeFlexDeg.toFixed(0),
				rPk: m.rightPeakKneeFlexDeg.toFixed(0)
			})
		);
		return out;
	}

	const norm = getAgeSexSpeedNorm(result.demographics, result.heightCm);
	if (m.gaitSpeedMs > 0) {
		out.push(
			tpl(f.speedLine, {
				spd: m.gaitSpeedMs.toFixed(2),
				lo: norm[0].toFixed(2),
				hi: norm[1].toFixed(2),
				cad: m.cadenceSpm.toFixed(0),
				stride: m.strideLengthCm.toFixed(0),
				fr: m.hof.froudeNumber.toFixed(2),
				vhat: m.hof.dimensionlessSpeed.toFixed(2)
			})
		);
	}

	if (m.hof.bmi !== null && m.hof.bmi >= 30 && m.hof.relativeKneeLoadFactor !== null) {
		const cat = getBmiCategoryKo(m.hof.bmi);
		out.push(
			tpl(f.bmiLoad, {
				bmi: m.hof.bmi.toFixed(1),
				bmiCat: cat ? getBmiCategoryLabel(cat.level, locale) : '',
				load: m.hof.relativeKneeLoadFactor.toFixed(2),
				width: m.frontal.meanStepWidthCm.toFixed(1)
			})
		);
	}

	out.push(
		m.symmetryIndexPct >= 14
			? tpl(f.asymHigh, { si: m.symmetryIndexPct.toFixed(1) })
			: tpl(f.asymOk, {
					si: m.symmetryIndexPct.toFixed(1),
					cv: m.strideTimeVariabilityCv.toFixed(1)
				})
	);

	const minMtc = Math.min(m.leftMtcCm, m.rightMtcCm);
	const maxMtc = Math.max(m.leftMtcCm, m.rightMtcCm);
	if (minMtc < 1.0) {
		out.push(tpl(f.mtcLow, { lMtc: m.leftMtcCm.toFixed(1), rMtc: m.rightMtcCm.toFixed(1) }));
	} else if (maxMtc >= 3.2) {
		out.push(tpl(f.mtcHigh, { lMtc: m.leftMtcCm.toFixed(1), rMtc: m.rightMtcCm.toFixed(1) }));
	}

	if (m.meanTrunkLeanDeg >= 13) {
		out.push(tpl(f.trunkHigh, { trunk: m.meanTrunkLeanDeg.toFixed(1) }));
	}

	if (m.strideTimeVariabilityCv >= 6.5) {
		out.push(tpl(f.cvHigh, { cv: m.strideTimeVariabilityCv.toFixed(1) }));
	}

	return out;
}
