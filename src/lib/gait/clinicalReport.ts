import { buildGaitCorrectionPlan } from './guidance';
import { localizeCorrectionPlan, localizeInferenceReport } from '../i18n/clinical';
import type { Locale } from '../i18n/locales';
import type { GaitAnalysisResult } from './types';

export type AmbulationTierId =
	| 'household'
	| 'limited_community'
	| 'community'
	| 'full_community';

export interface AmbulationTierInfo {
	id: AmbulationTierId;
	rangeText: string;
	tone: 'alert' | 'warn' | 'good' | 'optimal';
	reference: string;
}

/**
 * Perry et al. (1995) & Fritz & Lusardi (2009) functional ambulation classification
 * based on comfortable walking speed (m/s).
 */
export function classifyAmbulationTier(speedMs: number): AmbulationTierInfo {
	if (!Number.isFinite(speedMs) || speedMs < 0.4) {
		return {
			id: 'household',
			rangeText: '< 0.40 m/s',
			tone: 'alert',
			reference: 'Perry et al. 1995'
		};
	}
	if (speedMs < 0.8) {
		return {
			id: 'limited_community',
			rangeText: '0.40–0.79 m/s',
			tone: 'warn',
			reference: 'Perry 1995 · EWGSOP2'
		};
	}
	if (speedMs < 1.2) {
		return {
			id: 'community',
			rangeText: '0.80–1.19 m/s',
			tone: 'good',
			reference: 'Fritz & Lusardi 2009'
		};
	}
	return {
		id: 'full_community',
		rangeText: '≥ 1.20 m/s',
		tone: 'optimal',
		reference: 'Crosswalk safe ≥ 1.2 m/s'
	};
}

export interface MilestoneRow {
	id:
		| 'icKnee'
		| 'stanceMinKnee'
		| 'swingPeakKnee'
		| 'tstMinHip'
		| 'swingAnkleDorsi'
		| 'pushoffAnkle';
	windowPct: string;
	leftDeg: number | null;
	rightDeg: number | null;
	norm: readonly [number, number];
}

function sliceMin(arr: number[], start: number, end: number): number {
	let m = Infinity;
	for (let i = Math.max(0, start); i <= Math.min(arr.length - 1, end); i++) {
		if (Number.isFinite(arr[i]) && arr[i] < m) m = arr[i];
	}
	return Number.isFinite(m) ? m : 0;
}

function sliceMax(arr: number[], start: number, end: number): number {
	let m = -Infinity;
	for (let i = Math.max(0, start); i <= Math.min(arr.length - 1, end); i++) {
		if (Number.isFinite(arr[i]) && arr[i] > m) m = arr[i];
	}
	return Number.isFinite(m) ? m : 0;
}

function sliceMean(arr: number[], start: number, end: number): number {
	let s = 0;
	let c = 0;
	for (let i = Math.max(0, start); i <= Math.min(arr.length - 1, end); i++) {
		if (Number.isFinite(arr[i])) {
			s += arr[i];
			c++;
		}
	}
	return c > 0 ? s / c : 0;
}

/**
 * Extracts 6 PT phase-specific bilateral joint milestones (Perry & Burnfield 2010)
 * from averaged gait cycle curves.
 */
export function extractClinicalMilestones(result: GaitAnalysisResult): MilestoneRow[] {
	const cc = result.cycleCurves;
	const hasL = cc.leftCycleCount > 0 && cc.leftKnee.length === 101;
	const hasR = cc.rightCycleCount > 0 && cc.rightKnee.length === 101;

	return [
		{
			id: 'icKnee',
			windowPct: '0–2%',
			leftDeg: hasL ? sliceMean(cc.leftKnee, 0, 2) : null,
			rightDeg: hasR ? sliceMean(cc.rightKnee, 0, 2) : null,
			norm: [0, 8]
		},
		{
			id: 'stanceMinKnee',
			windowPct: '10–45%',
			leftDeg: hasL ? sliceMin(cc.leftKnee, 10, 45) : null,
			rightDeg: hasR ? sliceMin(cc.rightKnee, 10, 45) : null,
			norm: [0, 8]
		},
		{
			id: 'swingPeakKnee',
			windowPct: '60–85%',
			leftDeg: hasL ? sliceMax(cc.leftKnee, 60, 85) : null,
			rightDeg: hasR ? sliceMax(cc.rightKnee, 60, 85) : null,
			norm: [56, 66]
		},
		{
			id: 'tstMinHip',
			windowPct: '35–60%',
			leftDeg: hasL ? sliceMin(cc.leftHip, 35, 60) : null,
			rightDeg: hasR ? sliceMin(cc.rightHip, 35, 60) : null,
			norm: [-20, -8]
		},
		{
			id: 'swingAnkleDorsi',
			windowPct: '70–95%',
			leftDeg: hasL ? sliceMax(cc.leftAnkle, 70, 95) : null,
			rightDeg: hasR ? sliceMax(cc.rightAnkle, 70, 95) : null,
			norm: [-2, 6]
		},
		{
			id: 'pushoffAnkle',
			windowPct: '52–68%',
			leftDeg: hasL ? sliceMin(cc.leftAnkle, 52, 68) : null,
			rightDeg: hasR ? sliceMin(cc.rightAnkle, 52, 68) : null,
			norm: [-20, -10]
		}
	];
}

/**
 * Minimal Clinically Important Difference (MCID) thresholds:
 * - Gait speed: 0.10 m/s (Perera et al. 2006, JAGS)
 * - GPS: 1.6 deg (Baker et al. 2012, Gait & Posture)
 * - Robinson Symmetry Index: 4.0 %
 * - Minimum Toe Clearance (MTC): 0.30 cm
 */
export const MCID_THRESHOLDS = {
	speedMs: 0.1,
	gpsDeg: 1.6,
	symmetryIndexPct: 4.0,
	mtcCm: 0.3
} as const;

export interface ClinicalBaselineSnapshot {
	label: string;
	capturedAtIso: string;
	speedMs: number;
	gpsDeg: number;
	symmetryIndexPct: number;
	minMtcCm: number;
}

export interface MetricDelta {
	delta: number;
	mcidMet: boolean;
	improved: boolean;
}

export interface BaselineComparisonDelta {
	speed: MetricDelta;
	gps: MetricDelta;
	si: MetricDelta;
	minMtc: MetricDelta;
}

export function captureBaselineSnapshot(
	result: GaitAnalysisResult,
	label: string
): ClinicalBaselineSnapshot {
	return {
		label,
		capturedAtIso: new Date().toISOString(),
		speedMs: result.metrics.gaitSpeedMs,
		gpsDeg: result.inference?.gps.gpsDeg ?? 0,
		symmetryIndexPct: result.metrics.symmetryIndexPct,
		minMtcCm: Math.min(result.metrics.leftMtcCm, result.metrics.rightMtcCm)
	};
}

export function compareWithBaseline(
	current: GaitAnalysisResult,
	baseline: ClinicalBaselineSnapshot
): BaselineComparisonDelta {
	const dSpeed = current.metrics.gaitSpeedMs - baseline.speedMs;
	const curGps = current.inference?.gps.gpsDeg ?? 0;
	const dGps = curGps - baseline.gpsDeg;
	const dSi = current.metrics.symmetryIndexPct - baseline.symmetryIndexPct;
	const curMinMtc = Math.min(current.metrics.leftMtcCm, current.metrics.rightMtcCm);
	const dMtc = curMinMtc - baseline.minMtcCm;

	return {
		speed: {
			delta: dSpeed,
			mcidMet: Math.abs(dSpeed) >= MCID_THRESHOLDS.speedMs,
			improved: dSpeed > 0
		},
		gps: {
			delta: dGps,
			mcidMet: Math.abs(dGps) >= MCID_THRESHOLDS.gpsDeg,
			improved: dGps < 0
		},
		si: {
			delta: dSi,
			mcidMet: Math.abs(dSi) >= MCID_THRESHOLDS.symmetryIndexPct,
			improved: dSi < 0
		},
		minMtc: {
			delta: dMtc,
			mcidMet: Math.abs(dMtc) >= MCID_THRESHOLDS.mtcCm,
			improved: dMtc > 0
		}
	};
}

export interface MetricReliabilityProfile {
	overall: 'high' | 'moderate' | 'low';
	rhythm: 'high' | 'moderate';
	speedStride: 'high' | 'moderate' | 'low';
	sagittalMtcAnkle: 'high' | 'moderate' | 'low';
	frontal: 'high' | 'moderate' | 'low';
	nonSagittalCaution: boolean;
	isCalibrated: boolean;
}

/**
 * Evaluates per-domain clinical reliability so non-sagittal or low-visibility
 * video metrics are explicitly flagged instead of over-trusted clinically.
 */
export function evaluateMetricReliability(result: GaitAnalysisResult): MetricReliabilityProfile {
	const isCalibrated = Boolean(result.calibration) || result.source === 'simulator';
	if (result.source === 'simulator') {
		return {
			overall: 'high',
			rhythm: 'high',
			speedStride: 'high',
			sagittalMtcAnkle: 'high',
			frontal: 'high',
			nonSagittalCaution: false,
			isCalibrated: true
		};
	}

	const isFrontal = result.viewpoint.effectivePlane === 'frontal';
	const isSagittal = result.viewpoint.effectivePlane === 'sagittal';
	const vis = result.validFrameRatio;

	const rhythm: MetricReliabilityProfile['rhythm'] = vis >= 0.7 ? 'high' : 'moderate';
	const speedStride: MetricReliabilityProfile['speedStride'] =
		isCalibrated || (isSagittal && vis >= 0.75) ? 'high' : isFrontal ? 'low' : 'moderate';
	const sagittalMtcAnkle: MetricReliabilityProfile['sagittalMtcAnkle'] =
		isSagittal && vis >= 0.75 ? 'high' : isFrontal ? 'low' : 'moderate';
	const frontal: MetricReliabilityProfile['frontal'] = isFrontal
		? 'high'
		: result.viewpoint.used3DWorld
			? 'moderate'
			: 'low';
	const nonSagittalCaution = isFrontal || vis < 0.65;
	const overall: MetricReliabilityProfile['overall'] = nonSagittalCaution
		? 'low'
		: speedStride === 'high' && sagittalMtcAnkle === 'high'
			? 'high'
			: 'moderate';

	return {
		overall,
		rhythm,
		speedStride,
		sagittalMtcAnkle,
		frontal,
		nonSagittalCaution,
		isCalibrated
	};
}

/**
 * Generates a structured EMR / SOAP clinical summary note suitable for
 * copying directly into physical therapy or physician documentation.
 */
export function formatClinicalSoapNote(
	result: GaitAnalysisResult,
	locale: Locale,
	baseline?: ClinicalBaselineSnapshot | null
): string {
	const m = result.metrics;
	const tier = classifyAmbulationTier(m.gaitSpeedMs);
	const inf = result.inference
		? localizeInferenceReport(result.inference, result, locale)
		: null;
	const plan = localizeCorrectionPlan(buildGaitCorrectionPlan(result), result, locale);
	const milestones = extractClinicalMilestones(result);
	const dateStr = new Date().toISOString().slice(0, 10);

	const demo = result.demographics
		? `${result.demographics.ageYears}y ${result.demographics.sex === 'female' ? 'F' : 'M'}, ${result.heightCm} cm` +
			(result.demographics.weightKg ? `, ${result.demographics.weightKg} kg` : '') +
			(m.hof.bmi !== null ? ` (BMI ${m.hof.bmi.toFixed(1)})` : '')
		: `${result.heightCm} cm`;

	const reliability = evaluateMetricReliability(result);
	const calText = result.calibration
		? `Calibrated (${result.calibration.knownDistanceM.toFixed(2)} m · Tilt ${result.calibration.horizonTiltDeg.toFixed(1)} deg)`
		: result.source === 'simulator'
			? 'Parametric Model'
			: 'Uncalibrated (height-ratio)';

	const tierLabelMap: Record<AmbulationTierId, string> = {
		household: 'Household',
		limited_community: 'Limited Community',
		community: 'Community',
		full_community: 'Full Community'
	};
	const milestoneLabelMap: Record<MilestoneRow['id'], string> = {
		icKnee: 'IC Knee Flexion',
		stanceMinKnee: 'Stance Min Knee',
		swingPeakKnee: 'Swing Peak Knee',
		tstMinHip: 'TSt Min Hip',
		swingAnkleDorsi: 'Swing Ankle Dorsi',
		pushoffAnkle: 'Push-off Ankle'
	};

	const lines: string[] = [
		`[GaitLab Clinical Gait Analysis Summary - ${dateStr}]`,
		`Source: ${result.source === 'video' ? 'Video Upload' : `Simulator (${result.presetId ?? 'custom'})`} | View: ${result.viewpoint.detectedView} (${Math.round(result.viewpoint.azimuthDeg)} deg, Overall Reliability: ${reliability.overall.toUpperCase()})`,
		`Calibration: ${calText} | Speed/Stride Rel: ${reliability.speedStride.toUpperCase()} | MTC/Ankle Rel: ${reliability.sagittalMtcAnkle.toUpperCase()} | Frontal Rel: ${reliability.frontal.toUpperCase()}`,
		`Profile: ${demo} | Terrain: ${result.terrain?.type ?? 'level'}`,
		`Model: CoM Winter 14-seg | Hip ref: ${result.biomechanicsMeta?.hipReference === 'trunk_monocular' ? 'Trunk-rel (video)' : 'Trunk-rel (+ISB pelvic est.)'} | sGPS (6-GVS) | GRF: CoM-accel est. (non-force-plate)`,
		'',
		'[Objective - Spatiotemporal]',
		`- Speed: ${m.gaitSpeedMs.toFixed(2)} m/s (${tierLabelMap[tier.id]}, ${tier.reference}) | Hof v_hat: ${m.hof.dimensionlessSpeed.toFixed(2)} (Fr ${m.hof.froudeNumber.toFixed(2)})`,
		`- Cadence: ${m.cadenceSpm.toFixed(1)} spm | Stride: ${m.strideLengthCm.toFixed(1)} cm | Step L/R: ${m.leftStepLengthCm.toFixed(1)} / ${m.rightStepLengthCm.toFixed(1)} cm`,
		`- Stance L/R: ${m.leftStancePct.toFixed(1)}% / ${m.rightStancePct.toFixed(1)}% | Single Support L/R: ${m.leftSingleSupportPct.toFixed(1)}% / ${m.rightSingleSupportPct.toFixed(1)}% | DS: ${m.doubleSupportPct.toFixed(1)}%`,
		`- MTC L/R: ${m.leftMtcCm.toFixed(2)} / ${m.rightMtcCm.toFixed(2)} cm | SI: ${m.symmetryIndexPct.toFixed(1)}% | Stride Time CV: ${m.strideTimeVariabilityCv.toFixed(1)}%`,
		`- Trunk Lean: ${m.meanTrunkLeanDeg.toFixed(1)} deg | Frontal Obliquity: ${m.frontal.pelvicObliquityRangeDeg.toFixed(1)} deg | Step Width: ${m.frontal.meanStepWidthCm.toFixed(1)} cm`
	];

	if (inf) {
		const g = inf.gps;
		lines.push(
			'',
			`[Objective - sGPS (6-GVS) & MAP (Baker 2009 sagittal subset)]`,
			`- sGPS (6-GVS): ${g.gpsDeg.toFixed(1)} deg`,
			`- GVS (L/R): Hip ${g.leftHipGvs.toFixed(1)}/${g.rightHipGvs.toFixed(1)} | Knee ${g.leftKneeGvs.toFixed(1)}/${g.rightKneeGvs.toFixed(1)} | Ankle ${g.leftAnkleGvs.toFixed(1)}/${g.rightAnkleGvs.toFixed(1)} deg`
		);
	}

	if (result.cycleCurves.leftCycleCount > 0 || result.cycleCurves.rightCycleCount > 0) {
		lines.push('', '[Objective - Phase-Specific Joint Milestones (L/R, deg)]');
		const fmt = (v: number | null) => (v === null ? 'N/A' : `${v.toFixed(1)}`);
		for (const row of milestones) {
			lines.push(
				`- ${milestoneLabelMap[row.id]} (${row.windowPct}): ${fmt(row.leftDeg)} / ${fmt(row.rightDeg)} (norm ${row.norm[0]}..${row.norm[1]})`
			);
		}
	}

	if (baseline) {
		const d = compareWithBaseline(result, baseline);
		const sgn = (v: number, digits = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;
		lines.push(
			'',
			`[Pre/Post MCID Comparison vs "${baseline.label}"]`,
			`- Speed: ${sgn(d.speed.delta, 2)} m/s${d.speed.mcidMet ? ' [MCID]' : ''}`,
			`- sGPS: ${sgn(d.gps.delta, 1)} deg${d.gps.mcidMet ? ' [MCID]' : ''}`,
			`- SI: ${sgn(d.si.delta, 1)}%${d.si.mcidMet ? ' [MCID]' : ''}`,
			`- min MTC: ${sgn(d.minMtc.delta, 2)} cm${d.minMtc.mcidMet ? ' [MCID]' : ''}`
		);
	}

	if (inf) {
		lines.push(
			'',
			'[Assessment - Screening]',
			`- Primary Pattern: ${inf.primary.nameKo} (${inf.primary.nameEn}, match ${inf.primary.matchPct.toFixed(1)}%, side: ${inf.primary.affectedSide})`,
			`- Fall Risk: ${inf.fallRiskLevel.toUpperCase()} | Confidence: ${inf.confidence.toUpperCase()}`,
			'',
			'[Plan - Priority Rehab Targets]'
		);
		for (const tg of plan.targets.filter((x) => x.status !== 'ok').slice(0, 4)) {
			lines.push(`- ${tg.areaKo}: ${tg.currentText} -> ${tg.targetText} (${tg.deltaText})`);
		}
		lines.push('', `Note: ${inf.disclaimer}`);
	}

	return lines.join('\n');
}
