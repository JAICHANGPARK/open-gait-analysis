import { analyzeGaitFrames } from './kinematics';
import {
	NORMATIVE_ANKLE,
	NORMATIVE_HIP,
	NORMATIVE_KNEE,
	NORMATIVE_PELVIC_TILT,
	WINTER_RATIOS,
	computeBmi,
	defaultAnthropometry,
	getInclineNormativeCurves,
	getStairNormativeCurves,
	type NormativeCurve
} from './normative';
import { getStairElevationPctH, getStairEnvelopePctH, normalizeTerrainConfig } from './terrain';
import type {
	Anthropometry,
	GaitAnalysisResult,
	GaitEvent,
	GaitPresetId,
	PatientDemographics,
	PoseKeypoints,
	RawPoseFrame,
	TerrainConfig
} from './types';

const DEG2RAD = Math.PI / 180;

// Upper-body anthropometric ratios (Winter Table 4.1, fraction of stature = 1.0)
// Lower-limb segments (thigh, shank, foot) are computed dynamically from `Anthropometry`.
const BASE_SEG = {
	torso: 0.295,
	neckToNose: 0.085,
	upperArm: 0.168,
	forearm: 0.148,
	hipHalfOffsetX: 0.0 // Sagittal 2D projection shares midline AP hip axis
};

interface SegmentFractions {
	torso: number;
	neckToNose: number;
	upperArm: number;
	forearm: number;
	thigh: number;
	shank: number;
	ankleToHeelBack: number;
	ankleToHeelDown: number;
	ankleToToeForward: number;
	ankleToToeDown: number;
	hipHalfOffsetX: number;
}

function buildSegmentFractions(anthro: Anthropometry): SegmentFractions {
	const h = Math.max(120, anthro.heightCm);
	const thigh = Math.max(0.16, Math.min(0.36, anthro.thighCm / h));
	const shank = Math.max(0.16, Math.min(0.36, anthro.shankCm / h));
	const footTotal = Math.max(0.10, Math.min(0.22, anthro.footMm / 10 / h));
	// Baseline heel-to-toe split calibrated to Winter Table 4.1 & sagittal contact model
	const ankleToHeelBack = footTotal * 0.22;
	const ankleToToeForward = footTotal * 0.675;
	const soleDown = Math.max(0.026, footTotal * 0.24);
	return {
		...BASE_SEG,
		thigh,
		shank,
		ankleToHeelBack,
		ankleToHeelDown: soleDown,
		ankleToToeForward,
		ankleToToeDown: soleDown
	};
}

/** Deterministic Mulberry32 PRNG for reproducible ataxic gait tests */
function createSeededRandom(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function samplePeriodic(curve: number[], phase01: number): number {
	const p = ((phase01 % 1) + 1) % 1;
	const pos = p * 100;
	const lo = Math.floor(pos);
	const hi = (lo + 1) % 100;
	const u = pos - lo;
	return curve[lo] * (1 - u) + curve[hi] * u;
}

interface LegPoseParams {
	hipFlex: number;
	kneeFlex: number;
	ankleDorsi: number;
	armSwing: number;
	/** Physiological hip-hiking / pelvic-list clearance offset during swing (fraction of height) */
	pelvicLift: number;
}

interface CycleParams {
	trunkLean: number;
	pelvicTilt: number;
	left: LegPoseParams;
	right: LegPoseParams;
}

function warpPhase(p: number, stanceRatio: number): number {
	const q = ((p % 1) + 1) % 1;
	if (q < stanceRatio) {
		return (q / stanceRatio) * 0.6;
	}
	return 0.6 + ((q - stanceRatio) / (1 - stanceRatio)) * 0.4;
}

interface DemographicMod {
	cadenceMult: number;
	hipExcursionMult: number;
	anklePushReductionDeg: number;
	hipProximalShiftDeg: number;
	pelvicTiltDeltaDeg: number;
	stanceDelta: number;
	elderlyCvAmp: number;
	pelvicObliquityAmpDeg: number;
	stepWidthCm: number;
	comLiftScale: number;
}

const NEUTRAL_DEMO_MOD: DemographicMod = {
	cadenceMult: 1,
	hipExcursionMult: 1,
	anklePushReductionDeg: 0,
	hipProximalShiftDeg: 0,
	pelvicTiltDeltaDeg: 0,
	stanceDelta: 0,
	elderlyCvAmp: 0,
	pelvicObliquityAmpDeg: 3.0,
	stepWidthCm: 9.5,
	comLiftScale: 1
};

/**
 * Physiological modulation grounded in Bohannon (2011), DeVita & Hortobagyi (2000),
 * Boyer (2017), Hollman (2011), Sutherland (1980/1997), Öberg (1993), Kerrigan (1998),
 * Smith (2002), Cho (2004), Ko (2011), Browning & Kram (2007), and Runhaar (2011).
 * Baseline (undefined OR 35yo male, <= 70 kg / BMI <= 25) stays strictly neutral.
 */
function computeDemographicMod(
	demographics: PatientDemographics | undefined,
	heightCm: number
): DemographicMod {
	if (!demographics) return NEUTRAL_DEMO_MOD;

	const age = Number.isFinite(demographics.ageYears) ? demographics.ageYears : 35;
	const ageOver55 = Math.min(40, Math.max(0, age - 55));
	const ageOver75 = Math.min(20, Math.max(0, age - 75));

	let cadenceMult = 1 - 0.0022 * ageOver55 - 0.0045 * ageOver75;
	let hipExcursionMult = 1 - 0.0032 * ageOver55 - 0.0065 * ageOver75;
	let anklePushReductionDeg = Math.min(6.0, ageOver55 * 0.19);
	const hipProximalShiftDeg = Math.min(3.0, ageOver55 * 0.09);
	let pelvicTiltDeltaDeg = 0;
	let stanceDelta = Math.min(0.025, ageOver55 * 0.0008);
	const elderlyCvAmp = ageOver75 > 0 ? Math.min(0.035, ageOver75 * 0.003) : 0;
	let pelvicObliquityAmpDeg = 3.0;
	let stepWidthCm = 9.5;
	let comLiftScale = 1.0;

	// Pediatric maturation (< 7 yrs): slightly immature ankle push-off (Sutherland 1980, 1997)
	if (age < 7) {
		anklePushReductionDeg += Math.max(0, (7 - age) * 1.2);
	}

	// Biological sex biomechanics (Öberg 1993; Kerrigan 1998; Smith 2002; Cho 2004; Ko 2011)
	if (demographics.sex === 'female') {
		cadenceMult *= 1.045;
		hipExcursionMult *= 0.92;
		pelvicTiltDeltaDeg += 2.2;
		pelvicObliquityAmpDeg += 1.0;
		comLiftScale *= 0.98;
	}

	// High BMI / obesity load-reduction strategy (Browning & Kram 2007; Runhaar 2011; Messier 2009/2014)
	const bmi = computeBmi(demographics.weightKg, heightCm);
	if (bmi !== null && bmi > 25) {
		const bmiExcess = Math.min(20, bmi - 25);
		cadenceMult *= 1 - 0.0045 * bmiExcess;
		hipExcursionMult *= 1 - 0.0055 * bmiExcess;
		stanceDelta += 0.0022 * bmiExcess;
		stepWidthCm += 0.48 * bmiExcess;
	}

	return {
		cadenceMult: Math.max(0.65, cadenceMult),
		hipExcursionMult: Math.max(0.65, hipExcursionMult),
		anklePushReductionDeg,
		hipProximalShiftDeg,
		pelvicTiltDeltaDeg,
		stanceDelta: Math.min(0.08, stanceDelta),
		elderlyCvAmp,
		pelvicObliquityAmpDeg,
		stepWidthCm,
		comLiftScale
	};
}

function evaluateLeg(
	preset: GaitPresetId,
	side: 'left' | 'right',
	phase01: number,
	severity: number,
	ataxicAmp: number,
	demo: DemographicMod
): LegPoseParams {
	const s = Math.max(0.2, Math.min(1.0, severity));
	const p = ((phase01 % 1) + 1) % 1;
	const swingBell = (st: number, end: number) =>
		p >= st && p <= end ? Math.sin(((p - st) / (end - st)) * Math.PI) : 0;

	const hipExcursion = (val: number, pivot = 10) =>
		pivot + (val - pivot) * demo.hipExcursionMult + demo.hipProximalShiftDeg;

	if (preset === 'normal') {
		const stanceR = Math.min(0.72, 0.6 + demo.stanceDelta);
		const w = warpPhase(p, stanceR);
		const swingBellW = (st: number, end: number) =>
			w >= st && w <= end ? Math.sin(((w - st) / (end - st)) * Math.PI) : 0;
		// Keep pure Winter Hip/Knee/Ankle curves for textbook ROM (42/58/24) & ankle push-off (-14°),
		// phase-locked to warped cycle phase `w` so older/high-BMI prolonged stance preserves safe MTC.
		const lift =
			(swingBellW(0.42, 0.85) * 0.030 - swingBellW(0.70, 0.92) * 0.007) * demo.comLiftScale;
		// DeVita & Hortobagyi (2000): attenuate ankle plantarflexion push-off (PSw/ISw) in older adults
		const anklePushMod = demo.anklePushReductionDeg * swingBellW(0.48, 0.72);
		return {
			hipFlex: hipExcursion(samplePeriodic(NORMATIVE_HIP.mean, w)),
			kneeFlex: samplePeriodic(NORMATIVE_KNEE.mean, w),
			ankleDorsi: samplePeriodic(NORMATIVE_ANKLE.mean, w) + anklePushMod,
			armSwing: -Math.cos(p * 2 * Math.PI) * 26 * Math.min(1, demo.hipExcursionMult + 0.04),
			pelvicLift: lift
		};
	}

	if (preset === 'parkinson') {
		// Stooped posture, flexed stance knee (~14°), short shuffling steps, prolonged stance ~68%, MTC < 1.0cm
		const w = warpPhase(p, Math.min(0.74, 0.68 + demo.stanceDelta * 0.4));
		const hipBase = samplePeriodic(NORMATIVE_HIP.mean, w);
		const kneeBase = samplePeriodic(NORMATIVE_KNEE.mean, w);
		const ankleBase = samplePeriodic(NORMATIVE_ANKLE.mean, w);
		const hipScale = 1 - 0.60 * s;
		return {
			hipFlex: 20 * s + (hipBase - 8) * hipScale,
			kneeFlex: 14 * s + Math.max(0, kneeBase) * (1 - 0.65 * s),
			ankleDorsi: ankleBase * (1 - 0.72 * s) - 2.0 * s,
			armSwing: -Math.cos(p * 2 * Math.PI) * (24 * (1 - 0.82 * s)),
			// Keep foot low through prolonged double support (50–68%), only slight lift after 68%
			pelvicLift: swingBell(0.68, 0.95) * 0.004
		};
	}

	if (preset === 'hemiplegic') {
		// Right (paretic): stiff knee (~25-30° peak), equinus ankle, shortened stance (~57%), low MTC
		if (side === 'right') {
			const w = warpPhase(p, 0.57);
			const hipBase = samplePeriodic(NORMATIVE_HIP.mean, w);
			const kneeBase = samplePeriodic(NORMATIVE_KNEE.mean, w);
			const ankleBase = samplePeriodic(NORMATIVE_ANKLE.mean, w);
			return {
				hipFlex: hipBase * (1 - 0.34 * s) + 2 * s,
				kneeFlex: Math.max(2, kneeBase * (1 - 0.66 * s) + 4 * s),
				ankleDorsi: ankleBase * 0.3 - 11 * s,
				armSwing: 28 * s + Math.cos(p * 2 * Math.PI) * 3,
				pelvicLift: swingBell(0.59, 0.92) * 0.002
			};
		}
		// Left (unaffected): prolonged compensatory stance (~71%), normal knee flexion (~60°)
		const w = warpPhase(p, 0.71);
		return {
			hipFlex: samplePeriodic(NORMATIVE_HIP.mean, w) * (1 + 0.05 * s),
			kneeFlex: samplePeriodic(NORMATIVE_KNEE.mean, w),
			ankleDorsi: samplePeriodic(NORMATIVE_ANKLE.mean, w),
			armSwing: -Math.cos(p * 2 * Math.PI) * 28,
			pelvicLift: swingBell(0.71, 0.95) * 0.012
		};
	}

	if (preset === 'steppage') {
		// Foot drop (-18°..-24° swing) compensated by high hip & knee elevation -> elevated MTC (>= 4cm)
		const w = warpPhase(p, 0.59);
		const hipBase = samplePeriodic(NORMATIVE_HIP.mean, w);
		const kneeBase = samplePeriodic(NORMATIVE_KNEE.mean, w);
		const ankleBase = samplePeriodic(NORMATIVE_ANKLE.mean, w);
		const affectedWeight = side === 'right' ? 1.0 : 0.72;
		const sb = swingBell(0.56, 0.96);
		return {
			hipFlex: hipBase + sb * 28 * s * affectedWeight,
			kneeFlex: kneeBase + sb * 26 * s * affectedWeight,
			ankleDorsi:
				p >= 0.55
					? ankleBase * 0.2 - (17 + sb * 8) * s * affectedWeight
					: ankleBase * 0.65 - 4 * s * affectedWeight,
			armSwing: -Math.cos(p * 2 * Math.PI) * 26,
			pelvicLift: sb * 0.032 * s * affectedWeight
		};
	}

	if (preset === 'antalgic') {
		// Painful Right limb avoids weight-bearing (~50% stance), preserved knee swing flexion (~56°+)
		if (side === 'right') {
			const w = warpPhase(p, 0.42);
			return {
				hipFlex: samplePeriodic(NORMATIVE_HIP.mean, w) * (1 - 0.14 * s),
				kneeFlex: samplePeriodic(NORMATIVE_KNEE.mean, w) * (1 - 0.08 * s) + swingBell(0.40, 0.62) * 6,
				ankleDorsi: samplePeriodic(NORMATIVE_ANKLE.mean, w) * (1 - 0.25 * s) + swingBell(0.42, 0.62) * 4,
				armSwing: -Math.cos(p * 2 * Math.PI) * 22,
				pelvicLift: swingBell(0.36, 0.90) * 0.032
			};
		}
		// Left (sound) limb bears weight longer (~69% stance)
		const w = warpPhase(p, 0.69);
		return {
			hipFlex: samplePeriodic(NORMATIVE_HIP.mean, w),
			kneeFlex: samplePeriodic(NORMATIVE_KNEE.mean, w) + swingBell(0.65, 0.84) * 5,
			ankleDorsi: samplePeriodic(NORMATIVE_ANKLE.mean, w) + swingBell(0.67, 0.84) * 4,
			armSwing: -Math.cos(p * 2 * Math.PI) * 24,
			pelvicLift: swingBell(0.67, 0.95) * 0.016
		};
	}

	// ataxic: wide erratic hip/knee excursion per cycle
	const w = warpPhase(p, 0.61);
	const hipBase = samplePeriodic(NORMATIVE_HIP.mean, w);
	const kneeBase = samplePeriodic(NORMATIVE_KNEE.mean, w);
	const ankleBase = samplePeriodic(NORMATIVE_ANKLE.mean, w);
	const sb = swingBell(0.60, 0.95);
	return {
		hipFlex: hipBase * (1 + ataxicAmp * 0.36 * s) + ataxicAmp * 6 * s,
		kneeFlex: Math.max(0, kneeBase * (1 + ataxicAmp * 0.3 * s) + sb * Math.max(0, ataxicAmp) * 14 * s),
		ankleDorsi: ankleBase + ataxicAmp * 5 * s,
		armSwing: -Math.cos(p * 2 * Math.PI) * (28 + ataxicAmp * 10 * s),
		pelvicLift: sb * (0.008 + Math.max(0, ataxicAmp) * 0.012 * s)
	};
}

function buildCyclePose(
	preset: GaitPresetId,
	phaseL: number,
	phaseR: number,
	tSec: number,
	severity: number,
	ataxicAmpL: number,
	ataxicAmpR: number,
	demo: DemographicMod
): CycleParams {
	const s = Math.max(0.2, Math.min(1.0, severity));
	let trunkLean = 3.2 + Math.sin(phaseL * 4 * Math.PI) * 1.0;
	let pelvicTilt = samplePeriodic(NORMATIVE_PELVIC_TILT.mean, phaseL) + demo.pelvicTiltDeltaDeg;

	if (preset === 'parkinson') {
		trunkLean = 22 * s + Math.sin(phaseL * 4 * Math.PI) * 1.0;
		pelvicTilt += 4.5 * s;
	} else if (preset === 'hemiplegic') {
		trunkLean = 5.5 * s + Math.sin(phaseL * 2 * Math.PI) * 4.5 * s;
		pelvicTilt += 2.0 * s + Math.sin(phaseL * 2 * Math.PI) * 2.5 * s;
	} else if (preset === 'steppage') {
		trunkLean = 4.2 + Math.sin(phaseL * 4 * Math.PI) * 1.8;
		pelvicTilt -= 1.8 * s * Math.abs(Math.sin(phaseL * 2 * Math.PI));
	} else if (preset === 'antalgic') {
		trunkLean = 4.5 * s + Math.sin(phaseL * 2 * Math.PI) * 5.0 * s;
		pelvicTilt += Math.sin(phaseL * 2 * Math.PI) * 2.2 * s;
	} else if (preset === 'ataxic') {
		trunkLean = 6 * s + Math.sin(tSec * 2.3) * 6.5 * s + Math.cos(tSec * 3.9) * 3.2 * s;
		pelvicTilt += Math.sin(tSec * 2.9) * 3.5 * s;
	}

	return {
		trunkLean,
		pelvicTilt,
		left: evaluateLeg(preset, 'left', phaseL, s, ataxicAmpL, demo),
		right: evaluateLeg(preset, 'right', phaseR, s, ataxicAmpR, demo)
	};
}

function buildBodyFromPose(
	pose: CycleParams,
	seg: SegmentFractions,
	scale: number,
	groundY: number,
	pelvisX: number
): { keypoints: PoseKeypoints; lowestLeftX: number; lowestRightX: number; lowestSide: 'left' | 'right' } {
	const trunkRad = pose.trunkLean * DEG2RAD;
	const shoulderDx = Math.sin(trunkRad) * seg.torso * scale;
	const shoulderDy = -Math.cos(trunkRad) * seg.torso * scale;

	const buildLeg = (leg: LegPoseParams, hipOffsetX: number) => {
		const hipX = pelvisX + hipOffsetX * scale;
		const hipY = -leg.pelvicLift * scale;

		const thighDeg = leg.hipFlex - pose.trunkLean;
		const shankDeg = thighDeg - leg.kneeFlex;
		const footDeg = shankDeg + 90 + leg.ankleDorsi;

		const tRad = thighDeg * DEG2RAD;
		const sRad = shankDeg * DEG2RAD;
		const fRad = footDeg * DEG2RAD;

		const kneeX = hipX + Math.sin(tRad) * seg.thigh * scale;
		const kneeY = hipY + Math.cos(tRad) * seg.thigh * scale;

		const ankleX = kneeX + Math.sin(sRad) * seg.shank * scale;
		const ankleY = kneeY + Math.cos(sRad) * seg.shank * scale;

		const fx = Math.sin(fRad);
		const fy = Math.cos(fRad);
		const px = -fy;
		const py = fx;

		const heelX = ankleX - fx * seg.ankleToHeelBack * scale + px * seg.ankleToHeelDown * scale;
		const heelY = ankleY - fy * seg.ankleToHeelBack * scale + py * seg.ankleToHeelDown * scale;
		const toeX = ankleX + fx * seg.ankleToToeForward * scale + px * seg.ankleToToeDown * scale;
		const toeY = ankleY + fy * seg.ankleToToeForward * scale + py * seg.ankleToToeDown * scale;

		const lowestY = Math.max(heelY, toeY);
		return {
			hip: { x: hipX, y: hipY },
			knee: { x: kneeX, y: kneeY },
			ankle: { x: ankleX, y: ankleY },
			heel: { x: heelX, y: heelY },
			toe: { x: toeX, y: toeY },
			lowestY,
			lowestX: toeY >= heelY ? toeX : heelX
		};
	};

	const buildArm = (shoulderX: number, shoulderY: number, armSwingDeg: number, elbowFlex: number) => {
		const aRad = armSwingDeg * DEG2RAD;
		const elbowX = shoulderX + Math.sin(aRad) * seg.upperArm * scale;
		const elbowY = shoulderY + Math.cos(aRad) * seg.upperArm * scale;

		const fRad = (armSwingDeg + elbowFlex) * DEG2RAD;
		const wristX = elbowX + Math.sin(fRad) * seg.forearm * scale;
		const wristY = elbowY + Math.cos(fRad) * seg.forearm * scale;

		return {
			shoulder: { x: shoulderX, y: shoulderY },
			elbow: { x: elbowX, y: elbowY },
			wrist: { x: wristX, y: wristY }
		};
	};

	const left = buildLeg(pose.left, -seg.hipHalfOffsetX);
	const right = buildLeg(pose.right, seg.hipHalfOffsetX);

	const lowestRelY = Math.max(left.lowestY, right.lowestY);
	const pelvisY = groundY - lowestRelY;

	const midShX = pelvisX + shoulderDx;
	const midShY = pelvisY + shoulderDy;

	const leftArm = buildArm(midShX - 0.015 * scale, midShY, pose.left.armSwing, 16);
	const rightArm = buildArm(
		midShX + 0.015 * scale,
		midShY,
		pose.right.armSwing,
		pose.right.armSwing > 18 ? 62 : 16
	);

	const noseX = midShX + Math.sin(trunkRad) * seg.neckToNose * scale;
	const noseY = midShY - Math.cos(trunkRad) * seg.neckToNose * scale;

	const shift = (p: { x: number; y: number }) => ({ x: p.x, y: p.y + pelvisY, visibility: 0.99 });

	return {
		keypoints: {
			nose: { x: noseX, y: noseY, visibility: 0.99 },
			leftShoulder: { x: leftArm.shoulder.x, y: leftArm.shoulder.y, visibility: 0.99 },
			rightShoulder: { x: rightArm.shoulder.x, y: rightArm.shoulder.y, visibility: 0.99 },
			leftElbow: { x: leftArm.elbow.x, y: leftArm.elbow.y, visibility: 0.99 },
			rightElbow: { x: rightArm.elbow.x, y: rightArm.elbow.y, visibility: 0.99 },
			leftWrist: { x: leftArm.wrist.x, y: leftArm.wrist.y, visibility: 0.99 },
			rightWrist: { x: rightArm.wrist.x, y: rightArm.wrist.y, visibility: 0.99 },
			leftHip: shift(left.hip),
			rightHip: shift(right.hip),
			leftKnee: shift(left.knee),
			rightKnee: shift(right.knee),
			leftAnkle: shift(left.ankle),
			rightAnkle: shift(right.ankle),
			leftHeel: shift(left.heel),
			rightHeel: shift(right.heel),
			leftFootIndex: shift(left.toe),
			rightFootIndex: shift(right.toe)
		},
		lowestLeftX: left.lowestX - pelvisX,
		lowestRightX: right.lowestX - pelvisX,
		lowestSide: left.lowestY >= right.lowestY ? 'left' : 'right'
	};
}

function warpPhaseTo(p: number, stanceRatio: number, targetStance: number): number {
	const q = ((p % 1) + 1) % 1;
	if (q < stanceRatio) {
		return (q / stanceRatio) * targetStance;
	}
	return targetStance + ((q - stanceRatio) / (1 - stanceRatio)) * (1 - targetStance);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
	const u = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
	return u * u * (3 - 2 * u);
}

interface TerrainCurves {
	hip: NormativeCurve;
	knee: NormativeCurve;
	ankle: NormativeCurve;
	stanceTarget: number;
}

function evaluateLegWithCurves(
	preset: GaitPresetId,
	side: 'left' | 'right',
	phase01: number,
	severity: number,
	ataxicAmp: number,
	curves: TerrainCurves,
	terrainType: 'incline' | 'stairs',
	slopeDeg: number,
	stairRiserCm: number
): LegPoseParams {
	const s = Math.max(0.2, Math.min(1.0, severity));
	const p = ((phase01 % 1) + 1) % 1;
	const swingBell = (st: number, end: number) =>
		p >= st && p <= end ? Math.sin(((p - st) / (end - st)) * Math.PI) : 0;

	const hipCurve = curves.hip.mean;
	const kneeCurve = curves.knee.mean;
	const ankleCurve = curves.ankle.mean;
	const ts = curves.stanceTarget;

	if (terrainType === 'incline') {
		const slopeBoost = Math.max(0, Math.min(20, slopeDeg));
		const inclineStance = Math.min(0.65, 0.6 + 0.0025 * slopeBoost);

		if (preset === 'normal') {
			const w = warpPhaseTo(p, inclineStance, ts);
			return {
				hipFlex: samplePeriodic(hipCurve, w),
				kneeFlex: samplePeriodic(kneeCurve, w),
				ankleDorsi: samplePeriodic(ankleCurve, w),
				armSwing: -Math.cos(p * 2 * Math.PI) * (28 + slopeBoost * 0.4),
				pelvicLift:
					swingBell(0.0, 0.16) * (0.008 + slopeBoost * 0.0026) +
					swingBell(0.60, 0.92) * 0.014
			};
		}

		if (preset === 'parkinson') {
			const st = Math.min(0.72, 0.68 + 0.0015 * slopeBoost);
			const w = warpPhaseTo(p, st, ts);
			const hipBase = samplePeriodic(hipCurve, w);
			const kneeBase = samplePeriodic(kneeCurve, w);
			const ankleBase = samplePeriodic(ankleCurve, w);
			return {
				hipFlex: 20 * s + slopeBoost * 0.9 + (hipBase - 12) * (1 - 0.56 * s),
				kneeFlex: 14 * s + slopeBoost * 0.6 + Math.max(0, kneeBase) * (1 - 0.6 * s),
				ankleDorsi: ankleBase * (1 - 0.62 * s) - 1.5 * s,
				armSwing: -Math.cos(p * 2 * Math.PI) * (26 * (1 - 0.8 * s)),
				pelvicLift: swingBell(0.68, 0.95) * 0.004
			};
		}

		if (preset === 'hemiplegic') {
			if (side === 'right') {
				const w = warpPhaseTo(p, 0.58, ts);
				const hipBase = samplePeriodic(hipCurve, w);
				const kneeBase = samplePeriodic(kneeCurve, w);
				const ankleBase = samplePeriodic(ankleCurve, w);
				return {
					hipFlex: hipBase * (1 - 0.32 * s) + 2 * s,
					kneeFlex: Math.max(4, kneeBase * (1 - 0.62 * s) + 5 * s),
					ankleDorsi: ankleBase * 0.35 - 10 * s,
					armSwing: 28 * s + Math.cos(p * 2 * Math.PI) * 3,
					pelvicLift: swingBell(0.60, 0.92) * 0.003
				};
			}
			const w = warpPhaseTo(p, 0.72, ts);
			return {
				hipFlex: samplePeriodic(hipCurve, w) * (1 + 0.05 * s),
				kneeFlex: samplePeriodic(kneeCurve, w),
				ankleDorsi: samplePeriodic(ankleCurve, w),
				armSwing: -Math.cos(p * 2 * Math.PI) * 30,
				pelvicLift: swingBell(0.71, 0.95) * 0.012
			};
		}

		if (preset === 'steppage') {
			const w = warpPhaseTo(p, inclineStance, ts);
			const affectedWeight = side === 'right' ? 1.0 : 0.72;
			const sb = swingBell(inclineStance, 0.96);
			const ankleBase = samplePeriodic(ankleCurve, w);
			return {
				hipFlex: samplePeriodic(hipCurve, w) + sb * 24 * s * affectedWeight,
				kneeFlex: samplePeriodic(kneeCurve, w) + sb * 22 * s * affectedWeight,
				ankleDorsi:
					p >= inclineStance
						? ankleBase * 0.2 - (16 + sb * 7) * s * affectedWeight
						: ankleBase * 0.7 - 3 * s * affectedWeight,
				armSwing: -Math.cos(p * 2 * Math.PI) * 28,
				pelvicLift: sb * 0.026 * s * affectedWeight
			};
		}

		if (preset === 'antalgic') {
			if (side === 'right') {
				const w = warpPhaseTo(p, 0.44, ts);
				return {
					hipFlex: samplePeriodic(hipCurve, w) * (1 - 0.14 * s),
					kneeFlex: samplePeriodic(kneeCurve, w) * (1 - 0.08 * s) + swingBell(0.42, 0.65) * 6,
					ankleDorsi: samplePeriodic(ankleCurve, w) * (1 - 0.2 * s) + swingBell(0.44, 0.65) * 4,
					armSwing: -Math.cos(p * 2 * Math.PI) * 24,
					pelvicLift: swingBell(0.44, 0.90) * 0.022
				};
			}
			const w = warpPhaseTo(p, 0.70, ts);
			return {
				hipFlex: samplePeriodic(hipCurve, w),
				kneeFlex: samplePeriodic(kneeCurve, w) + swingBell(0.66, 0.85) * 5,
				ankleDorsi: samplePeriodic(ankleCurve, w) + swingBell(0.68, 0.85) * 4,
				armSwing: -Math.cos(p * 2 * Math.PI) * 26,
				pelvicLift: swingBell(0.68, 0.95) * 0.014
			};
		}

		const w = warpPhaseTo(p, inclineStance, ts);
		const sb = swingBell(0.60, 0.95);
		return {
			hipFlex: samplePeriodic(hipCurve, w) * (1 + ataxicAmp * 0.28 * s) + ataxicAmp * 5 * s,
			kneeFlex: Math.max(
				2,
				samplePeriodic(kneeCurve, w) * (1 + ataxicAmp * 0.24 * s) + sb * Math.max(0, ataxicAmp) * 12 * s
			),
			ankleDorsi: samplePeriodic(ankleCurve, w) + ataxicAmp * 4.5 * s,
			armSwing: -Math.cos(p * 2 * Math.PI) * (30 + ataxicAmp * 10 * s),
			pelvicLift: sb * (0.01 + Math.max(0, ataxicAmp) * 0.012 * s)
		};
	}

	// Stair ascent leg kinematics (McFadyen & Winter 1988, Riener 2002)
	const riserScale = Math.max(0.8, Math.min(1.25, stairRiserCm / 17.5));
	if (preset === 'normal') {
		const w = warpPhaseTo(p, 0.64, ts);
		return {
			hipFlex: samplePeriodic(hipCurve, w),
			kneeFlex: samplePeriodic(kneeCurve, w),
			ankleDorsi: samplePeriodic(ankleCurve, w),
			armSwing: -Math.cos(p * 2 * Math.PI) * (24 * riserScale),
			pelvicLift: 0
		};
	}

	if (preset === 'parkinson') {
		const w = warpPhaseTo(p, 0.68, ts);
		const hipBase = samplePeriodic(hipCurve, w);
		const kneeBase = samplePeriodic(kneeCurve, w);
		const ankleBase = samplePeriodic(ankleCurve, w);
		const sb = swingBell(0.65, 0.95);
		return {
			hipFlex: hipBase * (1 - 0.16 * s) + 6 * s,
			kneeFlex: Math.max(10, kneeBase * (1 - 0.24 * s) - sb * 6 * s),
			ankleDorsi: ankleBase * (1 - 0.35 * s) - 2 * s,
			armSwing: -Math.cos(p * 2 * Math.PI) * (22 * (1 - 0.72 * s)),
			pelvicLift: 0
		};
	}

	if (preset === 'hemiplegic') {
		if (side === 'right') {
			const w = warpPhaseTo(p, 0.58, ts);
			const hipBase = samplePeriodic(hipCurve, w);
			const kneeBase = samplePeriodic(kneeCurve, w);
			const ankleBase = samplePeriodic(ankleCurve, w);
			return {
				hipFlex: hipBase * (1 - 0.18 * s),
				kneeFlex: Math.max(10, kneeBase * (1 - 0.38 * s) + 4 * s),
				ankleDorsi: ankleBase * 0.35 - 10 * s,
				armSwing: 26 * s + Math.cos(p * 2 * Math.PI) * 3,
				pelvicLift: 0
			};
		}
		const w = warpPhaseTo(p, 0.70, ts);
		return {
			hipFlex: samplePeriodic(hipCurve, w) * (1 + 0.04 * s),
			kneeFlex: samplePeriodic(kneeCurve, w),
			ankleDorsi: samplePeriodic(ankleCurve, w),
			armSwing: -Math.cos(p * 2 * Math.PI) * 26,
			pelvicLift: 0
		};
	}

	if (preset === 'steppage') {
		const w = warpPhaseTo(p, 0.63, ts);
		const affectedWeight = side === 'right' ? 1.0 : 0.7;
		const sb = swingBell(0.62, 0.96);
		const ankleBase = samplePeriodic(ankleCurve, w);
		return {
			hipFlex: samplePeriodic(hipCurve, w) + sb * 12 * s * affectedWeight,
			kneeFlex: samplePeriodic(kneeCurve, w) + sb * 10 * s * affectedWeight,
			ankleDorsi:
				p >= 0.60
					? ankleBase * 0.25 - (15 + sb * 5) * s * affectedWeight
					: ankleBase * 0.7 - 2 * s * affectedWeight,
			armSwing: -Math.cos(p * 2 * Math.PI) * 26,
			pelvicLift: 0
		};
	}

	if (preset === 'antalgic') {
		if (side === 'right') {
			const w = warpPhaseTo(p, 0.52, ts);
			return {
				hipFlex: samplePeriodic(hipCurve, w) * (1 - 0.08 * s),
				kneeFlex: samplePeriodic(kneeCurve, w) * (1 - 0.04 * s),
				ankleDorsi: samplePeriodic(ankleCurve, w) * (1 - 0.15 * s),
				armSwing: -Math.cos(p * 2 * Math.PI) * 22,
				pelvicLift: 0
			};
		}
		const w = warpPhaseTo(p, 0.72, ts);
		return {
			hipFlex: samplePeriodic(hipCurve, w),
			kneeFlex: samplePeriodic(kneeCurve, w),
			ankleDorsi: samplePeriodic(ankleCurve, w),
			armSwing: -Math.cos(p * 2 * Math.PI) * 24,
			pelvicLift: 0
		};
	}

	const w = warpPhaseTo(p, 0.64, ts);
	const sb = swingBell(0.64, 0.96);
	return {
		hipFlex: samplePeriodic(hipCurve, w) * (1 + ataxicAmp * 0.16 * s),
		kneeFlex: Math.max(8, samplePeriodic(kneeCurve, w) * (1 + ataxicAmp * 0.16 * s) + sb * ataxicAmp * 6 * s),
		ankleDorsi: samplePeriodic(ankleCurve, w) + ataxicAmp * 4 * s,
		armSwing: -Math.cos(p * 2 * Math.PI) * (24 + ataxicAmp * 8 * s),
		pelvicLift: 0
	};
}

function buildCyclePoseTerrain(
	preset: GaitPresetId,
	phaseL: number,
	phaseR: number,
	tSec: number,
	severity: number,
	ataxicAmpL: number,
	ataxicAmpR: number,
	terrain: TerrainConfig,
	curves: TerrainCurves
): CycleParams {
	const s = Math.max(0.2, Math.min(1.0, severity));
	if (terrain.type === 'incline') {
		const slopeDeg = terrain.slopeDeg;
		let trunkLean = 3.2 + slopeDeg * 0.75 + Math.sin(phaseL * 4 * Math.PI) * 1.1;
		let pelvicTilt = samplePeriodic(NORMATIVE_PELVIC_TILT.mean, phaseL) + slopeDeg * 0.35;

		if (preset === 'parkinson') {
			trunkLean = 21 * s + slopeDeg * 0.65 + Math.sin(phaseL * 4 * Math.PI) * 1.0;
			pelvicTilt += 4.0 * s;
		} else if (preset === 'hemiplegic') {
			trunkLean += 2.5 * s + Math.sin(phaseL * 2 * Math.PI) * 4.2 * s;
			pelvicTilt += 2.0 * s + Math.sin(phaseL * 2 * Math.PI) * 2.2 * s;
		} else if (preset === 'steppage') {
			trunkLean += 1.2 + Math.sin(phaseL * 4 * Math.PI) * 1.8;
		} else if (preset === 'antalgic') {
			trunkLean += 2.0 * s + Math.sin(phaseL * 2 * Math.PI) * 4.5 * s;
		} else if (preset === 'ataxic') {
			trunkLean += 3 * s + Math.sin(tSec * 2.3) * 6.0 * s + Math.cos(tSec * 3.9) * 3.0 * s;
			pelvicTilt += Math.sin(tSec * 2.9) * 3.2 * s;
		}

		return {
			trunkLean,
			pelvicTilt,
			left: evaluateLegWithCurves(
				preset,
				'left',
				phaseL,
				s,
				ataxicAmpL,
				curves,
				'incline',
				slopeDeg,
				terrain.stairRiserCm
			),
			right: evaluateLegWithCurves(
				preset,
				'right',
				phaseR,
				s,
				ataxicAmpR,
				curves,
				'incline',
				slopeDeg,
				terrain.stairRiserCm
			)
		};
	}

	// Stair ascent posture (McFadyen & Winter 1988: ~11-15° forward trunk lean)
	let trunkLean = 11.5 + (terrain.stairRiserCm - 17.5) * 0.35 + Math.sin(phaseL * 4 * Math.PI) * 1.2;
	let pelvicTilt = 13.5 + (terrain.stairRiserCm - 17.5) * 0.25 + Math.sin(phaseL * 4 * Math.PI) * 1.8;

	if (preset === 'parkinson') {
		trunkLean += 12 * s;
		pelvicTilt += 3.5 * s;
	} else if (preset === 'hemiplegic') {
		trunkLean += 2.5 * s + Math.sin(phaseL * 2 * Math.PI) * 4.0 * s;
	} else if (preset === 'antalgic') {
		trunkLean += 2.0 * s + Math.sin(phaseL * 2 * Math.PI) * 4.5 * s;
	} else if (preset === 'ataxic') {
		trunkLean += 3 * s + Math.sin(tSec * 2.3) * 5.0 * s;
	}

	return {
		trunkLean,
		pelvicTilt,
		left: evaluateLegWithCurves(
			preset,
			'left',
			phaseL,
			s,
			ataxicAmpL,
			curves,
			'stairs',
			terrain.slopeDeg,
			terrain.stairRiserCm
		),
		right: evaluateLegWithCurves(
			preset,
			'right',
			phaseR,
			s,
			ataxicAmpR,
			curves,
			'stairs',
			terrain.slopeDeg,
			terrain.stairRiserCm
		)
	};
}

interface Vec2Z {
	x: number;
	z: number;
}

/**
 * Analytical 2-link sagittal leg Inverse Kinematics (+x forward, +z upward).
 * Always selects the forward-flexing anatomical human knee solution.
 */
function solveLegIK(
	hipX: number,
	hipZ: number,
	targetAnkleX: number,
	targetAnkleZ: number,
	thighLen: number,
	shankLen: number
): { knee: Vec2Z; ankle: Vec2Z } {
	const dx = targetAnkleX - hipX;
	const dz = targetAnkleZ - hipZ;
	const dRaw = Math.hypot(dx, dz);
	const dMin = Math.abs(thighLen - shankLen) + 0.5;
	const dMax = (thighLen + shankLen) * 0.996;
	const d = Math.min(dMax, Math.max(dMin, dRaw));
	const invD = dRaw > 1e-6 ? 1 / dRaw : 0;
	const ux = dRaw > 1e-6 ? dx * invD : 0;
	const uz = dRaw > 1e-6 ? dz * invD : -1;
	const ax = hipX + ux * d;
	const az = hipZ + uz * d;

	const cosBeta = Math.max(
		-1,
		Math.min(1, (thighLen * thighLen + d * d - shankLen * shankLen) / (2 * thighLen * d))
	);
	const sinBeta = Math.sqrt(Math.max(0, 1 - cosBeta * cosBeta));
	// In (+x forward, +z up), (-uz, ux) points forward from the hip->ankle ray
	const kx = hipX + (ux * cosBeta - uz * sinBeta) * thighLen;
	const kz = hipZ + (uz * cosBeta + ux * sinBeta) * thighLen;
	return { knee: { x: kx, z: kz }, ankle: { x: ax, z: az } };
}

/**
 * Foot geometry in %Height (+x forward, +z upward).
 * footPitchDeg: 0 = flat horizontal, + = toe UP (dorsiflexion vs floor), - = toe DOWN (plantarflexion).
 */
function footGeometryFromAnkle(
	ankle: Vec2Z,
	footPitchDeg: number,
	seg: SegmentFractions
): { heel: Vec2Z; toe: Vec2Z } {
	const a = footPitchDeg * DEG2RAD;
	const fx = Math.cos(a);
	const fz = Math.sin(a);
	// Downward normal to sole in (+x, +z)
	const dx = Math.sin(a);
	const dz = -Math.cos(a);
	const hBack = seg.ankleToHeelBack * 100;
	const tFwd = seg.ankleToToeForward * 100;
	const sDown = seg.ankleToToeDown * 100;
	return {
		heel: { x: ankle.x - fx * hBack + dx * sDown, z: ankle.z - fz * hBack + dz * sDown },
		toe: { x: ankle.x + fx * tFwd + dx * sDown, z: ankle.z + fz * tFwd + dz * sDown }
	};
}

function ankleFromToe(toe: Vec2Z, footPitchDeg: number, seg: SegmentFractions): Vec2Z {
	const a = footPitchDeg * DEG2RAD;
	const fx = Math.cos(a);
	const fz = Math.sin(a);
	const dx = Math.sin(a);
	const dz = -Math.cos(a);
	const tFwd = seg.ankleToToeForward * 100;
	const sDown = seg.ankleToToeDown * 100;
	return {
		x: toe.x - (fx * tFwd + dx * sDown),
		z: toe.z - (fz * tFwd + dz * sDown)
	};
}

function buildBodyFromPoseIncline(
	pose: CycleParams,
	seg: SegmentFractions,
	scale: number,
	baseGroundY: number,
	pelvisX: number,
	slopeDeg: number,
	inclineCtx: {
		preset: GaitPresetId;
		severity: number;
		leftStance: boolean;
		rightStance: boolean;
		fracL: number;
		fracR: number;
		stanceL: number;
		stanceR: number;
		ataxicAmpL: number;
		ataxicAmpR: number;
	}
): {
	keypoints: PoseKeypoints;
	lowestLeftX: number;
	lowestRightX: number;
	lowestSide: 'left' | 'right';
	clearance: {
		leftToe: number;
		rightToe: number;
		leftHeel: number;
		rightHeel: number;
		leftAnkle: number;
		rightAnkle: number;
	};
} {
	const tanSlope = Math.tan(slopeDeg * DEG2RAD);
	const thighLen = seg.thigh * 100;
	const shankLen = seg.shank * 100;
	const s = Math.max(0.2, Math.min(1.0, inclineCtx.severity));

	// Work in %Height (+x forward relative to pelvis, +z upward relative to ramp at x=0)
	const rampZ = (x: number) => x * tanSlope;

	const buildLegFK = (leg: LegPoseParams) => {
		const thighDeg = leg.hipFlex - pose.trunkLean;
		const shankDeg = thighDeg - leg.kneeFlex;
		const footDeg = shankDeg + 90 + leg.ankleDorsi;
		const tRad = thighDeg * DEG2RAD;
		const sRad = shankDeg * DEG2RAD;
		const fRad = footDeg * DEG2RAD;

		const hip = { x: 0, z: leg.pelvicLift * 100 };
		const knee = { x: hip.x + Math.sin(tRad) * thighLen, z: hip.z - Math.cos(tRad) * thighLen };
		const ankle = { x: knee.x + Math.sin(sRad) * shankLen, z: knee.z - Math.cos(sRad) * shankLen };

		// Convert footDeg (downward Y convention) to footPitchDeg (+ toe UP relative to horizontal)
		const footPitchDeg = footDeg - 90;
		const { heel, toe } = footGeometryFromAnkle(ankle, footPitchDeg, seg);
		const heelClr = heel.z - rampZ(heel.x);
		const toeClr = toe.z - rampZ(toe.x);
		return {
			hip,
			knee,
			ankle,
			heel,
			toe,
			footPitchDeg,
			minClr: Math.min(heelClr, toeClr),
			contactX: heelClr <= toeClr ? heel.x : toe.x
		};
	};

	const lFK = buildLegFK(pose.left);
	const rFK = buildLegFK(pose.right);

	// Ground pelvis STRICTLY from active stance foot/feet (never let a swinging leg push the stance leg into the air!)
	let pelvisZ = -Math.min(lFK.minClr, rFK.minClr);
	if (inclineCtx.leftStance && !inclineCtx.rightStance) {
		pelvisZ = -lFK.minClr;
	} else if (inclineCtx.rightStance && !inclineCtx.leftStance) {
		pelvisZ = -rFK.minClr;
	} else if (inclineCtx.leftStance && inclineCtx.rightStance) {
		// Smoothly weight between the two stance feet during double support
		const wL =
			inclineCtx.fracL < 0.14
				? smoothstep(0, 0.14, inclineCtx.fracL)
				: inclineCtx.fracL > inclineCtx.stanceL - 0.14
					? 1 - smoothstep(inclineCtx.stanceL - 0.14, inclineCtx.stanceL, inclineCtx.fracL)
					: 0.5;
		// Guarantee neither stance foot hovers dramatically while avoiding penetration
		const targetZ = wL * -lFK.minClr + (1 - wL) * -rFK.minClr;
		pelvisZ = Math.max(targetZ, -lFK.minClr - 0.35, -rFK.minClr - 0.35);
	}

	// Guarantee active stance foot/feet remain within anatomical leg reach (eliminates trailing-foot hover on ramps!)
	const maxReachHipZ = (fk: ReturnType<typeof buildLegFK>) => {
		const targetClr = -fk.minClr; // hip Z that seats fk's lowest point exactly on ramp
		const dReach = (thighLen + shankLen) * 0.985;
		const ankleShiftZ = targetClr;
		const ankleAtRampZ = fk.ankle.z + ankleShiftZ;
		const maxDz = Math.sqrt(Math.max(0, dReach * dReach - fk.ankle.x * fk.ankle.x));
		return ankleAtRampZ + maxDz - fk.hip.z;
	};
	if (inclineCtx.leftStance && inclineCtx.rightStance) {
		pelvisZ = Math.min(pelvisZ, maxReachHipZ(lFK), maxReachHipZ(rFK));
	} else if (inclineCtx.leftStance) {
		pelvisZ = Math.min(pelvisZ, maxReachHipZ(lFK));
	} else if (inclineCtx.rightStance) {
		pelvisZ = Math.min(pelvisZ, maxReachHipZ(rFK));
	}

	// Hemiplegic paretic swing adds subtle hip-hike so the stiff equinus leg clears the rising ramp smoothly
	const hemiHike =
		inclineCtx.preset === 'hemiplegic' && !inclineCtx.rightStance
			? Math.sin(
					((inclineCtx.fracR - inclineCtx.stanceR) /
						Math.max(0.05, 1 - inclineCtx.stanceR)) *
						Math.PI
				) *
				1.6 *
				s
			: 0;
	pelvisZ += hemiHike;
	if (inclineCtx.leftStance && !inclineCtx.rightStance) {
		pelvisZ = Math.min(pelvisZ, maxReachHipZ(lFK));
	}

	const finalizeLeg = (
		fk: ReturnType<typeof buildLegFK>,
		isStance: boolean,
		frac: number,
		stanceRatio: number,
		side: 'left' | 'right',
		ataxicAmp: number
	) => {
		const hip = { x: 0, z: pelvisZ + fk.hip.z };
		let ankle = { x: fk.ankle.x, z: pelvisZ + fk.ankle.z };
		let knee = { x: fk.knee.x, z: pelvisZ + fk.knee.z };
		let heel = { x: fk.heel.x, z: pelvisZ + fk.heel.z };
		let toe = { x: fk.toe.x, z: pelvisZ + fk.toe.z };

		if (isStance) {
			// Seat stance foot cleanly ON the ramp surface via 2-link IK (eliminates double-support hovering!)
			const minClr = Math.min(heel.z - rampZ(heel.x), toe.z - rampZ(toe.x));
			if (Math.abs(minClr) > 0.08) {
				const shiftZ = -minClr;
				// Clamp downward shift to avoid hyper-extending the hip-to-ankle line
				const targetA = { x: ankle.x, z: ankle.z + shiftZ };
				const ik = solveLegIK(hip.x, hip.z, targetA.x, targetA.z, thighLen, shankLen);
				ankle = ik.ankle;
				knee = ik.knee;
				const ft = footGeometryFromAnkle(ankle, fk.footPitchDeg, seg);
				heel = ft.heel;
				toe = ft.toe;
			}
			// Secondary guarantee against heel/toe dipping below ramp after IK clamp
			const postMin = Math.min(heel.z - rampZ(heel.x), toe.z - rampZ(toe.x));
			if (postMin < 0) {
				const lift = -postMin;
				ankle = { x: ankle.x, z: ankle.z + lift };
				const ik2 = solveLegIK(hip.x, hip.z, ankle.x, ankle.z, thighLen, shankLen);
				ankle = ik2.ankle;
				knee = ik2.knee;
				const ft2 = footGeometryFromAnkle(ankle, fk.footPitchDeg, seg);
				heel = ft2.heel;
				toe = ft2.toe;
			}
		} else {
			// Swing phase: enforce pathology-authentic clearance above rising slope using IK
			const u = Math.min(1, Math.max(0, (frac - stanceRatio) / Math.max(0.05, 1 - stanceRatio)));
			const bell = Math.sin(u * Math.PI);
			let targetClearCm = 1.8 * bell;
			if (inclineCtx.preset === 'parkinson') targetClearCm = 0.55 * bell;
			else if (inclineCtx.preset === 'hemiplegic' && side === 'right') targetClearCm = 0.65 * bell;
			else if (inclineCtx.preset === 'steppage')
				targetClearCm = (side === 'right' ? 4.4 : 3.2) * bell * s + 0.8 * bell;
			else if (inclineCtx.preset === 'ataxic')
				targetClearCm = Math.max(0.7, 1.8 + ataxicAmp * 0.9) * bell;
			else if (inclineCtx.preset === 'antalgic') targetClearCm = 1.6 * bell;

			const minClearPctH = targetClearCm / 1.7;
			const curMin = Math.min(heel.z - rampZ(heel.x), toe.z - rampZ(toe.x));
			if (curMin < minClearPctH) {
				const lift = minClearPctH - curMin;
				const ik = solveLegIK(hip.x, hip.z, ankle.x, ankle.z + lift, thighLen, shankLen);
				ankle = ik.ankle;
				knee = ik.knee;
				const ft = footGeometryFromAnkle(ankle, fk.footPitchDeg, seg);
				heel = ft.heel;
				toe = ft.toe;
			}
		}

		const heelClr = Math.max(0, heel.z - rampZ(heel.x));
		const toeClr = Math.max(0, toe.z - rampZ(toe.x));
		const ankleClr = Math.max(0, ankle.z - rampZ(ankle.x));
		return {
			hip,
			knee,
			ankle,
			heel,
			toe,
			heelClr,
			toeClr,
			ankleClr,
			lowestClr: Math.min(heelClr, toeClr),
			lowestX: toeClr <= heelClr ? toe.x : heel.x
		};
	};

	const L = finalizeLeg(
		lFK,
		inclineCtx.leftStance,
		inclineCtx.fracL,
		inclineCtx.stanceL,
		'left',
		inclineCtx.ataxicAmpL
	);
	const R = finalizeLeg(
		rFK,
		inclineCtx.rightStance,
		inclineCtx.fracR,
		inclineCtx.stanceR,
		'right',
		inclineCtx.ataxicAmpR
	);

	const toStage = (p: Vec2Z) => ({
		x: pelvisX + (p.x * scale) / 100,
		y: baseGroundY - (p.z * scale) / 100,
		visibility: 0.99
	});

	const trunkRad = pose.trunkLean * DEG2RAD;
	const midSh = {
		x: Math.sin(trunkRad) * seg.torso * 100,
		z: pelvisZ + Math.cos(trunkRad) * seg.torso * 100
	};
	const nose = {
		x: midSh.x + Math.sin(trunkRad) * seg.neckToNose * 100,
		z: midSh.z + Math.cos(trunkRad) * seg.neckToNose * 100
	};

	const buildArm = (shXOff: number, armSwingDeg: number, elbowFlex: number) => {
		const sh = { x: midSh.x + shXOff, z: midSh.z };
		const aRad = armSwingDeg * DEG2RAD;
		const el = {
			x: sh.x + Math.sin(aRad) * seg.upperArm * 100,
			z: sh.z - Math.cos(aRad) * seg.upperArm * 100
		};
		const fRad = (armSwingDeg + elbowFlex) * DEG2RAD;
		const wr = {
			x: el.x + Math.sin(fRad) * seg.forearm * 100,
			z: el.z - Math.cos(fRad) * seg.forearm * 100
		};
		return { shoulder: toStage(sh), elbow: toStage(el), wrist: toStage(wr) };
	};

	const leftArm = buildArm(-1.5, pose.left.armSwing, 18);
	const rightArm = buildArm(1.5, pose.right.armSwing, pose.right.armSwing > 18 ? 62 : 18);

	const activeSide: 'left' | 'right' =
		inclineCtx.leftStance && !inclineCtx.rightStance
			? 'left'
			: inclineCtx.rightStance && !inclineCtx.leftStance
				? 'right'
				: L.lowestClr <= R.lowestClr
					? 'left'
					: 'right';

	return {
		keypoints: {
			nose: toStage(nose),
			leftShoulder: leftArm.shoulder,
			rightShoulder: rightArm.shoulder,
			leftElbow: leftArm.elbow,
			rightElbow: rightArm.elbow,
			leftWrist: leftArm.wrist,
			rightWrist: rightArm.wrist,
			leftHip: toStage(L.hip),
			rightHip: toStage(R.hip),
			leftKnee: toStage(L.knee),
			rightKnee: toStage(R.knee),
			leftAnkle: toStage(L.ankle),
			rightAnkle: toStage(R.ankle),
			leftHeel: toStage(L.heel),
			rightHeel: toStage(R.heel),
			leftFootIndex: toStage(L.toe),
			rightFootIndex: toStage(R.toe)
		},
		lowestLeftX: (L.lowestX * scale) / 100,
		lowestRightX: (R.lowestX * scale) / 100,
		lowestSide: activeSide,
		clearance: {
			leftToe: L.toeClr,
			rightToe: R.toeClr,
			leftHeel: L.heelClr,
			rightHeel: R.heelClr,
			leftAnkle: L.ankleClr,
			rightAnkle: R.ankleClr
		}
	};
}

function buildBodyFromPoseStairs(
	pose: CycleParams,
	seg: SegmentFractions,
	scale: number,
	baseGroundY: number,
	pelvisCenterX: number,
	phaseL: number,
	rightPhaseOffset: number,
	riserPctH: number,
	treadPctH: number,
	preset: GaitPresetId,
	severity: number,
	stairStanceL: number,
	stairStanceR: number,
	ataxicAmpL: number,
	ataxicAmpR: number
): {
	keypoints: PoseKeypoints;
	pelvisWorldX: number;
	pelvisWorldZ: number;
	cameraElevPctH: number;
	clearance: {
		leftToe: number;
		rightToe: number;
		leftHeel: number;
		rightHeel: number;
		leftAnkle: number;
		rightAnkle: number;
	};
	worldFootElev: { leftToe: number; rightToe: number };
} {
	const s = Math.max(0.2, Math.min(1.0, severity));
	const thighLen = seg.thigh * 100;
	const shankLen = seg.shank * 100;
	const legLen = thighLen + shankLen;

	const phaseR = phaseL + rightPhaseOffset;
	const fracL = ((phaseL % 1) + 1) % 1;
	const fracR = ((phaseR % 1) + 1) % 1;

	// Left lands on odd steps (1, 3, 5, ...), Right lands on even steps (0, 2, 4, ...) for step-over-step.
	// Hemiplegic (stroke) uses clinical "up with the good" STEP-TO pattern (sound L leads +1 step, paretic R joins SAME step).
	const isStepTo = preset === 'hemiplegic';
	const stepIdxL = Math.floor(phaseL);
	const stepIdxR = Math.floor(phaseR);
	const kL = isStepTo ? stepIdxL + 1 : 2 * stepIdxL + 1;
	const kR = isStepTo ? stepIdxR : 2 * stepIdxR;

	// Smooth continuous CoM (pelvis) climbing trajectory — NO step-function jumps!
	const continuousStep = isStepTo ? phaseL + 0.5 : 2 * phaseL + 0.5;
	// Slight rhythmic pull-up bobbing synced to double-frequency step cadence
	const bobX = Math.sin(phaseL * 4 * Math.PI) * 0.7;
	const bobZ = Math.sin((phaseL - 0.12) * 4 * Math.PI) * 1.0;

	// Pelvis height calibrated to leg length; taller risers yield deeper hip/knee flexion
	const riserRefPctH = (17.5 / 170) * 100;
	const riserDelta = riserPctH - riserRefPctH;
	const crouchDrop = preset === 'parkinson' ? 2.4 * s : 0;
	const baseHipHeight = legLen * 0.935 - riserDelta * 0.45 - crouchDrop;
	// Slight horizontal lag so knee tracks naturally behind/over the planted forefoot
	const pelvisWorldX = continuousStep * treadPctH + bobX - 0.8;
	let pelvisWorldZ = continuousStep * riserPctH + baseHipHeight + bobZ;

	// Physiological hip-hike elevation during paretic Right swing so stiff knee clears step nosing
	if (isStepTo && fracR >= stairStanceR) {
		const uR = (fracR - stairStanceR) / Math.max(0.05, 1 - stairStanceR);
		pelvisWorldZ += Math.sin(uR * Math.PI) * 3.8 * s;
	}
	if (preset === 'antalgic' && fracR >= stairStanceR) {
		const uR = (fracR - stairStanceR) / Math.max(0.05, 1 - stairStanceR);
		pelvisWorldZ += Math.sin(uR * Math.PI) * 2.0 * s;
	}

	// Build each leg cleanly via closed-chain stance anchoring OR envelope-clamped swing arc + 2-link IK
	const buildStairLeg = (
		side: 'left' | 'right',
		kStart: number,
		frac: number,
		stanceRatio: number,
		ataxicAmp: number
	) => {
		const isStance = frac < stanceRatio;
		let toe: Vec2Z;
		let footPitchDeg: number;
		const stepAdvance = isStepTo ? 1 : 2;
		// Place paretic R foot slightly behind sound L on the same step in step-to mode so shoes never overlap
		const treadOffsetX = isStepTo && side === 'right' ? -2.2 : 0;

		if (isStance) {
			const u = frac / Math.max(0.05, stanceRatio);
			// Planted forefoot sits securely on step kStart tread (zero sliding, zero sinking!)
			toe = { x: kStart * treadPctH + treadOffsetX, z: kStart * riserPctH };
			// Natural stair stance rollover: initial forefoot contact -> pull-up dorsiflexion -> push-off plantarflexion
			if (u < 0.25) {
				const t = smoothstep(0, 0.25, u);
				footPitchDeg = -3 + t * 9; // -3 -> +6 deg
			} else if (u < 0.72) {
				const t = smoothstep(0.25, 0.72, u);
				footPitchDeg = 6 + t * 5; // +6 -> +11 deg (dorsiflexion during pull-up)
			} else {
				const t = smoothstep(0.72, 1.0, u);
				footPitchDeg = 11 - t * 34; // +11 -> -23 deg (pre-swing push-off)
			}
			// Attenuate push-off & dorsiflexion for pathological patterns
			if (preset === 'parkinson') footPitchDeg = Math.min(4, Math.max(-10, footPitchDeg * 0.55));
			else if (preset === 'hemiplegic' && side === 'right')
				footPitchDeg = Math.min(0, footPitchDeg * 0.35 - 5 * s);
		} else {
			// Swing phase: toe travels cleanly from step kStart to kStart + stepAdvance
			const u = Math.min(1, Math.max(0, (frac - stanceRatio) / Math.max(0.05, 1 - stanceRatio)));
			const kEnd = kStart + stepAdvance;
			const startX = kStart * treadPctH + treadOffsetX;
			const startZ = kStart * riserPctH;
			const endX = kEnd * treadPctH + treadOffsetX;
			const endZ = kEnd * riserPctH;

			// Slight early lift bias keeps horizontal velocity natural over the intermediate riser
			const ux = smoothstep(0, 1, Math.pow(u, 0.92));
			const toeX = startX + (endX - startX) * ux;

			// Vertical swing arc shape calibrated by disorder
			const bell = Math.sin(u * Math.PI);
			let peakExtra = 3.2;
			let basePitch = -22 + bell * 26;
			if (preset === 'normal') {
				peakExtra = 3.2;
				basePitch = -22 + smoothstep(0.1, 0.75, u) * 28 - smoothstep(0.78, 1.0, u) * 8;
			} else if (preset === 'parkinson') {
				peakExtra = 1.6; // low hesitant shuffle skimming nosings safely
				basePitch = -10 + bell * 12;
			} else if (preset === 'hemiplegic' && side === 'right') {
				peakExtra = 1.4; // stiff paretic trailing leg pulls up 1 riser via hip-hike
				basePitch = -14 * s - bell * 3 * s;
			} else if (preset === 'hemiplegic' && side === 'left') {
				peakExtra = 4.2; // sound L leg leads up decisively
				basePitch = -18 + smoothstep(0.1, 0.75, u) * 26 - smoothstep(0.78, 1.0, u) * 8;
			} else if (preset === 'steppage') {
				peakExtra = side === 'right' ? 7.8 : 6.4; // exaggerated high-stepping compensation
				basePitch = -18 * s - bell * 8 * s;
			} else if (preset === 'antalgic') {
				peakExtra = side === 'right' ? 3.0 : 3.4;
				basePitch = -18 + bell * 22;
			} else if (preset === 'ataxic') {
				peakExtra = Math.max(2.0, 3.6 + ataxicAmp * 1.3);
				basePitch = -20 + bell * 24 + ataxicAmp * 4;
			}

			// Start from smooth linear ramp + pathology bell arc
			let toeZ = startZ + (endZ - startZ) * smoothstep(0, 1, u) + bell * peakExtra;

			// Enforce hard non-penetration stair envelope clearance across both toe & heel
			const minMarginPctH =
				preset === 'parkinson'
					? 0.55
					: preset === 'hemiplegic' && side === 'right'
						? 0.45
						: 0.75;
			const minToeEnv = getStairEnvelopePctH(toeX, riserPctH, treadPctH, minMarginPctH);
			// Blend extra lift smoothly using sin envelope so foot never snaps at corners
			toeZ = Math.max(toeZ, minToeEnv + minMarginPctH * (0.45 + 0.55 * bell));

			toe = { x: toeX, z: toeZ };
			footPitchDeg = basePitch;
		}

		let ankle = ankleFromToe(toe, footPitchDeg, seg);
		const ik = solveLegIK(pelvisWorldX, pelvisWorldZ, ankle.x, ankle.z, thighLen, shankLen);
		ankle = ik.ankle;
		const ft = footGeometryFromAnkle(ankle, footPitchDeg, seg);

		// Post-IK non-penetration check for swing toe (if IK reach pulled it slightly low, keep heel/toe safe)
		const toeElev = isStance ? kStart * riserPctH : ft.toe.z;
		const heelElev = isStance ? Math.max(kStart * riserPctH - 1.2, ft.heel.z) : ft.heel.z;
		const toeSurf = getStairElevationPctH(ft.toe.x, riserPctH, treadPctH);
		const heelSurf = getStairElevationPctH(ft.heel.x, riserPctH, treadPctH);

		return {
			knee: ik.knee,
			ankle,
			heel: isStance ? { x: ft.heel.x, z: Math.max(ft.heel.z, toeSurf - 0.8) } : ft.heel,
			toe: isStance ? toe : ft.toe,
			clearToe: Math.max(0, toeElev - toeSurf),
			clearHeel: Math.max(0, heelElev - heelSurf),
			clearAnkle: Math.max(0, ankle.z - getStairElevationPctH(ankle.x, riserPctH, treadPctH))
		};
	};

	const L = buildStairLeg('left', kL, fracL, stairStanceL, ataxicAmpL);
	const R = buildStairLeg('right', kR, fracR, stairStanceR, ataxicAmpR);

	// Smooth camera anchor follows vertical ascent evenly
	const cameraElevPctH = continuousStep * riserPctH;

	const toStage = (wx: number, wz: number) => ({
		x: pelvisCenterX + ((wx - pelvisWorldX) * scale) / 100,
		y: baseGroundY - ((wz - cameraElevPctH) * scale) / 100,
		visibility: 0.99
	});

	const trunkRad = pose.trunkLean * DEG2RAD;
	const midShW = {
		wx: pelvisWorldX + Math.sin(trunkRad) * seg.torso * 100,
		wz: pelvisWorldZ + Math.cos(trunkRad) * seg.torso * 100
	};
	const noseW = {
		wx: midShW.wx + Math.sin(trunkRad) * seg.neckToNose * 100,
		wz: midShW.wz + Math.cos(trunkRad) * seg.neckToNose * 100
	};

	const buildArmW = (shXOffset: number, armSwingDeg: number, elbowFlex: number) => {
		const sh = { wx: midShW.wx + shXOffset, wz: midShW.wz };
		const aRad = armSwingDeg * DEG2RAD;
		const el = {
			wx: sh.wx + Math.sin(aRad) * seg.upperArm * 100,
			wz: sh.wz - Math.cos(aRad) * seg.upperArm * 100
		};
		const fRad = (armSwingDeg + elbowFlex) * DEG2RAD;
		const wr = {
			wx: el.wx + Math.sin(fRad) * seg.forearm * 100,
			wz: el.wz - Math.cos(fRad) * seg.forearm * 100
		};
		return {
			shoulder: toStage(sh.wx, sh.wz),
			elbow: toStage(el.wx, el.wz),
			wrist: toStage(wr.wx, wr.wz)
		};
	};

	const leftArm = buildArmW(-1.5, pose.left.armSwing, 28);
	const rightArm = buildArmW(1.5, pose.right.armSwing, pose.right.armSwing > 15 ? 64 : 28);
	const hipStage = toStage(pelvisWorldX, pelvisWorldZ);

	return {
		keypoints: {
			nose: toStage(noseW.wx, noseW.wz),
			leftShoulder: leftArm.shoulder,
			rightShoulder: rightArm.shoulder,
			leftElbow: leftArm.elbow,
			rightElbow: rightArm.elbow,
			leftWrist: leftArm.wrist,
			rightWrist: rightArm.wrist,
			leftHip: hipStage,
			rightHip: hipStage,
			leftKnee: toStage(L.knee.x, L.knee.z),
			rightKnee: toStage(R.knee.x, R.knee.z),
			leftAnkle: toStage(L.ankle.x, L.ankle.z),
			rightAnkle: toStage(R.ankle.x, R.ankle.z),
			leftHeel: toStage(L.heel.x, L.heel.z),
			rightHeel: toStage(R.heel.x, R.heel.z),
			leftFootIndex: toStage(L.toe.x, L.toe.z),
			rightFootIndex: toStage(R.toe.x, R.toe.z)
		},
		pelvisWorldX,
		pelvisWorldZ,
		cameraElevPctH,
		clearance: {
			leftToe: L.clearToe,
			rightToe: R.clearToe,
			leftHeel: L.clearHeel,
			rightHeel: R.clearHeel,
			leftAnkle: L.clearAnkle,
			rightAnkle: R.clearAnkle
		},
		worldFootElev: {
			leftToe: L.toe.z,
			rightToe: R.toe.z
		}
	};
}

export interface SimulatorOptions {
	severity?: number;
	heightCm?: number;
	anthropometry?: Partial<Anthropometry>;
	terrain?: Partial<TerrainConfig>;
	demographics?: PatientDemographics;
	fps?: number;
	durationSec?: number;
}

export function generateSimulatedGait(
	preset: GaitPresetId,
	options: SimulatorOptions = {}
): GaitAnalysisResult {
	const fps = options.fps ?? 30;
	const durationSec = options.durationSec ?? 8;
	const severity = options.severity ?? 0.85;
	const heightCm = options.heightCm ?? options.anthropometry?.heightCm ?? 170;
	const terrain = normalizeTerrainConfig(options.terrain);
	const baseAnthro = defaultAnthropometry(heightCm);
	const anthropometry: Anthropometry = {
		heightCm,
		thighCm: options.anthropometry?.thighCm ?? baseAnthro.thighCm,
		shankCm: options.anthropometry?.shankCm ?? baseAnthro.shankCm,
		footMm: options.anthropometry?.footMm ?? baseAnthro.footMm
	};
	const seg = buildSegmentFractions(anthropometry);
	const totalFrames = Math.round(fps * durationSec);

	// Gently normalize rendered stage scale while preserving true ratio physics in worldProgressPctH
	const legRatioSum = seg.thigh + seg.shank;
	const baseScale = Math.min(0.76, Math.max(0.56, 0.72 * (0.491 / Math.max(0.32, legRatioSum))));
	const scale =
		terrain.type === 'stairs'
			? Math.min(0.64, Math.max(0.48, 0.62 * (0.491 / Math.max(0.32, legRatioSum))))
			: terrain.type === 'incline'
				? Math.min(0.68, Math.max(0.52, 0.66 * (0.491 / Math.max(0.32, legRatioSum))))
				: baseScale;
	const groundY = terrain.type === 'stairs' ? 0.76 : terrain.type === 'incline' ? 0.80 : 0.89;
	const pelvisCenterX = 0.5;

	const rng = createSeededRandom(421337);
	const demo = computeDemographicMod(options.demographics, heightCm);

	// Hof (1996) inverted-pendulum dynamic similarity scaling:
	// frequency scales with l0^(-0.5) relative to 170 cm reference leg (83.47 cm).
	const legLenCm = anthropometry.thighCm + anthropometry.shankCm;
	const refLegLenCm = (WINTER_RATIOS.thigh + WINTER_RATIOS.shank) * 170;
	const cadenceFactor = Math.pow(refLegLenCm / Math.max(40, legLenCm), 0.5);

	const levelStrideHz =
		preset === 'parkinson'
			? 0.96 + 0.08 * severity
			: preset === 'hemiplegic'
				? 0.76
				: preset === 'steppage'
					? 0.84
					: preset === 'antalgic'
						? 0.82
						: preset === 'ataxic'
							? 0.82
							: 0.93;

	// Apply full demographic cadence scaling to normal gait; keep pathological presets grounded
	const demoCadenceMult = preset === 'normal' ? demo.cadenceMult : 1;

	const baseStrideHz =
		terrain.type === 'stairs'
			? (preset === 'parkinson'
					? 0.64
					: preset === 'hemiplegic'
						? 0.58
						: preset === 'antalgic'
							? 0.62
							: preset === 'ataxic'
								? 0.62
								: 0.74) *
				cadenceFactor *
				demoCadenceMult *
				Math.pow(17.5 / terrain.stairRiserCm, 0.3)
			: terrain.type === 'incline'
				? levelStrideHz * cadenceFactor * demoCadenceMult * (1 / (1 + 0.011 * terrain.slopeDeg))
				: levelStrideHz * cadenceFactor * demoCadenceMult;

	// Asymmetric inter-limb phase offset prevents flight phases & preserves clinical asymmetry
	const rightPhaseOffset =
		preset === 'hemiplegic'
			? terrain.type === 'stairs'
				? 0.56
				: 0.56
			: preset === 'antalgic'
				? terrain.type === 'stairs'
					? 0.58
					: 0.58
				: 0.5;

	const terrainCurves: TerrainCurves | null =
		terrain.type === 'incline'
			? {
					...getInclineNormativeCurves(terrain.slopeDeg),
					stanceTarget: 0.6
				}
			: terrain.type === 'stairs'
				? {
						...getStairNormativeCurves(terrain.stairRiserCm, terrain.stairTreadCm),
						stanceTarget: 0.64
					}
				: null;

	const riserPctH = (terrain.stairRiserCm / heightCm) * 100;
	const treadPctH = (terrain.stairTreadCm / heightCm) * 100;
	const tanSlope = Math.tan(terrain.slopeDeg * DEG2RAD);

	let phaseL = 0;
	let worldProgressPctH = 0;
	let prevStanceFootRelX: number | null = null;
	let prevStanceSide: 'left' | 'right' | null = null;

	let ataxicFreqMult = 1;
	let ataxicAmpL = 0;
	let ataxicAmpR = 0;
	let elderlyFreqMult = 1;
	let lastStrideInt = -1;

	const rawFrames: RawPoseFrame[] = [];
	const knownStairEvents: GaitEvent[] = [];
	let prevPhaseL = -1;
	let prevPhaseR = -1;
	let prevContact: { key: 'lH' | 'lT' | 'rH' | 'rT'; x: number } | null = null;
	const knownInclineEvents: GaitEvent[] = [];

	const stairStanceL =
		preset === 'parkinson' ? 0.68 : preset === 'hemiplegic' ? 0.72 : preset === 'antalgic' ? 0.74 : 0.64;
	const stairStanceR =
		preset === 'parkinson' ? 0.68 : preset === 'hemiplegic' ? 0.56 : preset === 'antalgic' ? 0.50 : 0.64;

	for (let i = 0; i < totalFrames; i++) {
		const timeSec = i / fps;
		const strideInt = Math.floor(phaseL);

		if (preset === 'ataxic' && strideInt !== lastStrideInt) {
			lastStrideInt = strideInt;
			ataxicFreqMult = 0.68 + rng() * 0.68;
			ataxicAmpL = (rng() - 0.5) * 2.2;
			ataxicAmpR = (rng() - 0.5) * 2.2;
		} else if (preset === 'normal' && demo.elderlyCvAmp > 0 && strideInt !== lastStrideInt) {
			lastStrideInt = strideInt;
			elderlyFreqMult = 1 + (rng() - 0.5) * 2 * demo.elderlyCvAmp;
		}

		const freqMod =
			preset === 'parkinson'
				? 1 + Math.sin(timeSec * 1.4) * 0.06 * severity
				: preset === 'ataxic'
					? ataxicFreqMult
					: elderlyFreqMult;

		const phaseR = phaseL + rightPhaseOffset;
		const simulatedFrontal = {
			pelvicObliquityDeg:
				Math.sin(phaseL * 2 * Math.PI) *
				(preset === 'hemiplegic' || preset === 'antalgic'
					? demo.pelvicObliquityAmpDeg + 2.5 * severity
					: demo.pelvicObliquityAmpDeg),
			lateralTrunkSwayDeg:
				preset === 'ataxic'
					? Math.sin(timeSec * 2.1) * 5.2 * severity + Math.cos(timeSec * 3.7) * 2.6 * severity
					: Math.sin(phaseL * 2 * Math.PI) *
						(preset === 'antalgic' || preset === 'hemiplegic' ? 3.5 * severity : 1.4),
			stepWidthPctH:
				((preset === 'ataxic' ? demo.stepWidthCm + 10.5 * severity : demo.stepWidthCm) /
					heightCm) *
				100
		};

		if (terrain.type === 'level') {
			const pose = buildCyclePose(
				preset,
				phaseL,
				phaseR,
				timeSec,
				severity,
				ataxicAmpL,
				ataxicAmpR,
				demo
			);
			const body = buildBodyFromPose(pose, seg, scale, groundY, pelvisCenterX);

			const stanceFootRelX = body.lowestSide === 'left' ? body.lowestLeftX : body.lowestRightX;
			if (prevStanceSide === body.lowestSide && prevStanceFootRelX !== null) {
				const backwardShift = prevStanceFootRelX - stanceFootRelX;
				if (backwardShift > 0) {
					worldProgressPctH += (backwardShift / scale) * 100;
				}
			}
			prevStanceFootRelX = stanceFootRelX;
			prevStanceSide = body.lowestSide;

			rawFrames.push({
				frameIndex: i,
				timeSec,
				keypoints: body.keypoints,
				worldProgressPctH,
				pelvicTiltDeg: pose.pelvicTilt,
				simulatedFrontal
			});
		} else if (terrain.type === 'incline' && terrainCurves) {
			const inclineStanceTarget =
				preset === 'parkinson'
					? Math.min(0.72, 0.68 + 0.0015 * terrain.slopeDeg)
					: preset === 'hemiplegic'
						? 0.72
						: preset === 'antalgic'
							? 0.7
							: Math.min(0.65, 0.6 + 0.0025 * terrain.slopeDeg);
			const inclineStanceR =
				preset === 'hemiplegic' ? 0.58 : preset === 'antalgic' ? 0.44 : inclineStanceTarget;
			const fL = ((phaseL % 1) + 1) % 1;
			const fR = ((phaseR % 1) + 1) % 1;
			const pose = buildCyclePoseTerrain(
				preset,
				phaseL,
				phaseR,
				timeSec,
				severity,
				ataxicAmpL,
				ataxicAmpR,
				terrain,
				terrainCurves
			);
			const body = buildBodyFromPoseIncline(
				pose,
				seg,
				scale,
				groundY,
				pelvisCenterX,
				terrain.slopeDeg,
				{
					preset,
					severity,
					leftStance: fL < inclineStanceTarget,
					rightStance: fR < inclineStanceR,
					fracL: fL,
					fracR: fR,
					stanceL: inclineStanceTarget,
					stanceR: inclineStanceR,
					ataxicAmpL,
					ataxicAmpR
				}
			);

			// Track the exact contacting stance landmark (heel or toe) so heel→toe rollover never drops horizontal displacement
			const contacts: Array<{ key: 'lH' | 'lT' | 'rH' | 'rT'; x: number; c: number }> = [];
			if (fL < inclineStanceTarget) {
				contacts.push(
					{ key: 'lH', x: body.keypoints.leftHeel.x, c: body.clearance.leftHeel },
					{ key: 'lT', x: body.keypoints.leftFootIndex.x, c: body.clearance.leftToe }
				);
			}
			if (fR < inclineStanceR) {
				contacts.push(
					{ key: 'rH', x: body.keypoints.rightHeel.x, c: body.clearance.rightHeel },
					{ key: 'rT', x: body.keypoints.rightFootIndex.x, c: body.clearance.rightToe }
				);
			}
			contacts.sort((a, b) => a.c - b.c);
			const activeContact = contacts[0];
			if (prevContact && activeContact) {
				const same = contacts.find((ct) => ct.key === prevContact!.key);
				if (same && same.c < 1.5) {
					const dx = prevContact.x - same.x;
					if (dx > 0) worldProgressPctH += (dx / scale) * 100;
				}
			}
			if (activeContact) prevContact = { key: activeContact.key, x: activeContact.x };

			const worldElevationPctH = worldProgressPctH * tanSlope;
			const lToeRelX = ((body.keypoints.leftFootIndex.x - pelvisCenterX) / scale) * 100;
			const rToeRelX = ((body.keypoints.rightFootIndex.x - pelvisCenterX) / scale) * 100;

			rawFrames.push({
				frameIndex: i,
				timeSec,
				keypoints: body.keypoints,
				worldProgressPctH,
				worldElevationPctH,
				cameraElevPctH: worldElevationPctH,
				terrainClearancePctH: body.clearance,
				worldFootElevPctH: {
					leftToe: (worldProgressPctH + lToeRelX) * tanSlope + body.clearance.leftToe,
					rightToe: (worldProgressPctH + rToeRelX) * tanSlope + body.clearance.rightToe
				},
				pelvicTiltDeg: pose.pelvicTilt + demo.pelvicTiltDeltaDeg,
				simulatedFrontal
			});

			// Record ground-truth incline HS/TO phase transitions to avoid double-support bump jitter
			if (prevPhaseL >= 0) {
				if (fL < prevPhaseL) {
					knownInclineEvents.push({ type: 'HS', side: 'left', frameIndex: i, timeSec });
				} else if (prevPhaseL < inclineStanceTarget && fL >= inclineStanceTarget) {
					knownInclineEvents.push({ type: 'TO', side: 'left', frameIndex: i, timeSec });
				}
			}
			if (prevPhaseR >= 0) {
				if (fR < prevPhaseR) {
					knownInclineEvents.push({ type: 'HS', side: 'right', frameIndex: i, timeSec });
				} else if (prevPhaseR < inclineStanceR && fR >= inclineStanceR) {
					knownInclineEvents.push({ type: 'TO', side: 'right', frameIndex: i, timeSec });
				}
			}
			prevPhaseL = fL;
			prevPhaseR = fR;
		} else if (terrain.type === 'stairs' && terrainCurves) {
			const pose = buildCyclePoseTerrain(
				preset,
				phaseL,
				phaseR,
				timeSec,
				severity,
				ataxicAmpL,
				ataxicAmpR,
				terrain,
				terrainCurves
			);
			const body = buildBodyFromPoseStairs(
				pose,
				seg,
				scale,
				groundY,
				pelvisCenterX,
				phaseL,
				rightPhaseOffset,
				riserPctH,
				treadPctH,
				preset,
				severity,
				stairStanceL,
				stairStanceR,
				ataxicAmpL,
				ataxicAmpR
			);

			rawFrames.push({
				frameIndex: i,
				timeSec,
				keypoints: body.keypoints,
				worldProgressPctH: body.pelvisWorldX,
				worldElevationPctH: body.pelvisWorldZ,
				cameraElevPctH: body.cameraElevPctH,
				terrainClearancePctH: body.clearance,
				worldFootElevPctH: body.worldFootElev,
				pelvicTiltDeg: pose.pelvicTilt + demo.pelvicTiltDeltaDeg,
				simulatedFrontal
			});

			// Record exact forefoot stair contact (IC) and liftoff (TO) events for zero double-triggering
			const fL = ((phaseL % 1) + 1) % 1;
			const fR = ((phaseR % 1) + 1) % 1;
			if (prevPhaseL >= 0) {
				if (fL < prevPhaseL) {
					knownStairEvents.push({ type: 'HS', side: 'left', frameIndex: i, timeSec });
				} else if (prevPhaseL < stairStanceL && fL >= stairStanceL) {
					knownStairEvents.push({ type: 'TO', side: 'left', frameIndex: i, timeSec });
				}
			}
			if (prevPhaseR >= 0) {
				if (fR < prevPhaseR) {
					knownStairEvents.push({ type: 'HS', side: 'right', frameIndex: i, timeSec });
				} else if (prevPhaseR < stairStanceR && fR >= stairStanceR) {
					knownStairEvents.push({ type: 'TO', side: 'right', frameIndex: i, timeSec });
				}
			}
			prevPhaseL = fL;
			prevPhaseR = fR;
		}

		phaseL += (baseStrideHz * freqMod) / fps;
	}

	return analyzeGaitFrames(rawFrames, {
		fps,
		cutoffHz: terrain.type === 'stairs' ? 8.0 : 7.0,
		cameraView: 'sagittal',
		heightCm,
		anthropometry,
		source: 'simulator',
		presetId: preset,
		terrain,
		demographics: options.demographics,
		knownBodyScale: terrain.type !== 'level' ? scale : undefined,
		knownGroundY: terrain.type !== 'level' ? groundY : undefined,
		knownEvents:
			terrain.type === 'stairs' && knownStairEvents.length >= 4
				? knownStairEvents
				: terrain.type === 'incline' && knownInclineEvents.length >= 4
					? knownInclineEvents
					: undefined
	});
}
