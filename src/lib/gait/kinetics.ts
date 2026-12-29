import { butterworthLowPassZeroPhase } from './filter';
import type {
	EstimatedFootGrf,
	FrameGrfEstimate,
	KineticsSummary,
	Point2D,
	PoseKeypoints,
	PoseKeypoints3D,
	TerrainType
} from './types';

const G = 9.80665;
const DEG2RAD = Math.PI / 180;

/**
 * Winter (2009) Table 4.1 anthropometric body segment mass fractions
 * relative to total body mass (exact sum = 1.000).
 */
export const WINTER_SEGMENT_MASSES = {
	headNeck: 0.081,
	trunk: 0.497,
	upperArm: 0.028, // per side (×2 = 0.056)
	forearmHand: 0.022, // per side (×2 = 0.044)
	thigh: 0.1, // per side (×2 = 0.200)
	shank: 0.0465, // per side (×2 = 0.093)
	foot: 0.0145 // per side (×2 = 0.029)
} as const;

interface SegmentDef {
	prox: 'midShoulder' | 'pelvis' | keyof PoseKeypoints;
	dist: 'midShoulder' | keyof PoseKeypoints;
	mass: number;
	comFrac: number;
}

const SEGMENTS: SegmentDef[] = [
	{ prox: 'midShoulder', dist: 'nose', mass: WINTER_SEGMENT_MASSES.headNeck, comFrac: 0.72 },
	{ prox: 'pelvis', dist: 'midShoulder', mass: WINTER_SEGMENT_MASSES.trunk, comFrac: 0.5 },
	{ prox: 'leftShoulder', dist: 'leftElbow', mass: WINTER_SEGMENT_MASSES.upperArm, comFrac: 0.436 },
	{ prox: 'rightShoulder', dist: 'rightElbow', mass: WINTER_SEGMENT_MASSES.upperArm, comFrac: 0.436 },
	{ prox: 'leftElbow', dist: 'leftWrist', mass: WINTER_SEGMENT_MASSES.forearmHand, comFrac: 0.682 },
	{ prox: 'rightElbow', dist: 'rightWrist', mass: WINTER_SEGMENT_MASSES.forearmHand, comFrac: 0.682 },
	{ prox: 'leftHip', dist: 'leftKnee', mass: WINTER_SEGMENT_MASSES.thigh, comFrac: 0.433 },
	{ prox: 'rightHip', dist: 'rightKnee', mass: WINTER_SEGMENT_MASSES.thigh, comFrac: 0.433 },
	{ prox: 'leftKnee', dist: 'leftAnkle', mass: WINTER_SEGMENT_MASSES.shank, comFrac: 0.433 },
	{ prox: 'rightKnee', dist: 'rightAnkle', mass: WINTER_SEGMENT_MASSES.shank, comFrac: 0.433 },
	{ prox: 'leftHeel', dist: 'leftFootIndex', mass: WINTER_SEGMENT_MASSES.foot, comFrac: 0.5 },
	{ prox: 'rightHeel', dist: 'rightFootIndex', mass: WINTER_SEGMENT_MASSES.foot, comFrac: 0.5 }
];

function clamp(v: number, lo: number, hi: number): number {
	return Math.min(hi, Math.max(lo, v));
}

function getPoint2D(
	kp: PoseKeypoints,
	key: SegmentDef['prox'] | 'midShoulder'
): { x: number; y: number; visibility: number } {
	if (key === 'pelvis') {
		return {
			x: (kp.leftHip.x + kp.rightHip.x) * 0.5,
			y: (kp.leftHip.y + kp.rightHip.y) * 0.5,
			visibility: Math.min(kp.leftHip.visibility ?? 1, kp.rightHip.visibility ?? 1)
		};
	}
	if (key === 'midShoulder') {
		return {
			x: (kp.leftShoulder.x + kp.rightShoulder.x) * 0.5,
			y: (kp.leftShoulder.y + kp.rightShoulder.y) * 0.5,
			visibility: Math.min(kp.leftShoulder.visibility ?? 1, kp.rightShoulder.visibility ?? 1)
		};
	}
	const p = kp[key];
	return { x: p.x, y: p.y, visibility: p.visibility ?? 1 };
}

function getPoint3D(
	kp: PoseKeypoints3D,
	key: SegmentDef['prox'] | 'midShoulder'
): { x: number; y: number; z: number; visibility: number } {
	if (key === 'pelvis') {
		return {
			x: (kp.leftHip.x + kp.rightHip.x) * 0.5,
			y: (kp.leftHip.y + kp.rightHip.y) * 0.5,
			z: (kp.leftHip.z + kp.rightHip.z) * 0.5,
			visibility: Math.min(kp.leftHip.visibility ?? 1, kp.rightHip.visibility ?? 1)
		};
	}
	if (key === 'midShoulder') {
		return {
			x: (kp.leftShoulder.x + kp.rightShoulder.x) * 0.5,
			y: (kp.leftShoulder.y + kp.rightShoulder.y) * 0.5,
			z: (kp.leftShoulder.z + kp.rightShoulder.z) * 0.5,
			visibility: Math.min(kp.leftShoulder.visibility ?? 1, kp.rightShoulder.visibility ?? 1)
		};
	}
	const p = kp[key];
	return { x: p.x, y: p.y, z: p.z, visibility: p.visibility ?? 1 };
}

/**
 * Computes Winter (2009) Table 4.1 14-segment mass-weighted whole-body Center of Mass (2D).
 * Falls back cleanly to pelvis midpoint if visible mass coverage drops below 35%.
 */
export function computeWholeBodyCom2D(kp: PoseKeypoints): Point2D & { massCoverage: number } {
	let sumX = 0;
	let sumY = 0;
	let sumM = 0;

	for (const seg of SEGMENTS) {
		const a = getPoint2D(kp, seg.prox);
		const b = getPoint2D(kp, seg.dist);
		if (
			a.visibility < 0.25 ||
			b.visibility < 0.25 ||
			!Number.isFinite(a.x) ||
			!Number.isFinite(a.y) ||
			!Number.isFinite(b.x) ||
			!Number.isFinite(b.y)
		) {
			continue;
		}
		const cx = a.x + (b.x - a.x) * seg.comFrac;
		const cy = a.y + (b.y - a.y) * seg.comFrac;
		sumX += cx * seg.mass;
		sumY += cy * seg.mass;
		sumM += seg.mass;
	}

	if (sumM < 0.35) {
		return {
			x: (kp.leftHip.x + kp.rightHip.x) * 0.5,
			y: (kp.leftHip.y + kp.rightHip.y) * 0.5,
			massCoverage: sumM
		};
	}
	return { x: sumX / sumM, y: sumY / sumM, massCoverage: sumM };
}

/**
 * Computes Winter (2009) Table 4.1 14-segment mass-weighted whole-body Center of Mass (3D).
 * Falls back cleanly to pelvis midpoint if visible mass coverage drops below 35%.
 */
export function computeWholeBodyCom3D(
	wkp: PoseKeypoints3D
): { x: number; y: number; z: number; massCoverage: number } {
	let sumX = 0;
	let sumY = 0;
	let sumZ = 0;
	let sumM = 0;

	for (const seg of SEGMENTS) {
		const a = getPoint3D(wkp, seg.prox);
		const b = getPoint3D(wkp, seg.dist);
		if (
			a.visibility < 0.25 ||
			b.visibility < 0.25 ||
			!Number.isFinite(a.x) ||
			!Number.isFinite(a.y) ||
			!Number.isFinite(a.z) ||
			!Number.isFinite(b.x) ||
			!Number.isFinite(b.y) ||
			!Number.isFinite(b.z)
		) {
			continue;
		}
		const cx = a.x + (b.x - a.x) * seg.comFrac;
		const cy = a.y + (b.y - a.y) * seg.comFrac;
		const cz = a.z + (b.z - a.z) * seg.comFrac;
		sumX += cx * seg.mass;
		sumY += cy * seg.mass;
		sumZ += cz * seg.mass;
		sumM += seg.mass;
	}

	if (sumM < 0.35) {
		return {
			x: (wkp.leftHip.x + wkp.rightHip.x) * 0.5,
			y: (wkp.leftHip.y + wkp.rightHip.y) * 0.5,
			z: (wkp.leftHip.z + wkp.rightHip.z) * 0.5,
			massCoverage: sumM
		};
	}
	return { x: sumX / sumM, y: sumY / sumM, z: sumZ / sumM, massCoverage: sumM };
}

function doubleSupportWeight(stanceProg01: number): number {
	const s = clamp(stanceProg01, 0, 1);
	if (s < 0.2) {
		const x = Math.sin((s / 0.2) * (Math.PI / 2));
		return Math.max(0.02, x * x);
	}
	if (s > 0.8) {
		const x = Math.cos(((s - 0.8) / 0.2) * (Math.PI / 2));
		return Math.max(0.02, x * x);
	}
	return 1.0;
}

export interface EstimateGaitKineticsInput {
	comVerticalPctH: number[];
	leftStance: boolean[];
	rightStance: boolean[];
	leftCyclePct: Array<number | null>;
	rightCyclePct: Array<number | null>;
	leftToeOffPct: number;
	rightToeOffPct: number;
	fps: number;
	heightCm: number;
	gaitSpeedMs: number;
	terrainType?: TerrainType;
	effectiveSlopeDeg?: number;
}

/**
 * Estimates bilateral Ground Reaction Forces (GRF) in body-weight (BW) units
 * from whole-body CoM vertical acceleration via Newton's 2nd law:
 *   Fz_total / (m*g) = 1 + a_y / g
 * with smooth double-support load sharing and speed/slope-scaled AP braking/propulsion shear.
 * NOTE: Kinematic-only proxy (NOT force-plate measured kinetics).
 */
export function estimateGaitKinetics(input: EstimateGaitKineticsInput): {
	framesGrf: FrameGrfEstimate[];
	summary: KineticsSummary;
} {
	const n = input.comVerticalPctH.length;
	const zeroFoot: EstimatedFootGrf = { verticalBw: 0, apBw: 0, copFrac: 0.5 };
	if (n === 0) {
		return {
			framesGrf: [],
			summary: {
				peakVerticalGrfBw: 0,
				minMidStanceGrfBw: 0,
				peakBrakingBw: 0,
				peakPropulsionBw: 0,
				isEstimated: true
			}
		};
	}

	const safeFps = Math.max(1, input.fps || 30);
	const dt = 1 / safeFps;
	const heightM = Math.max(0.8, (input.heightCm || 170) / 100);
	const comYM = input.comVerticalPctH.map((v) => ((Number.isFinite(v) ? v : 0) / 100) * heightM);

	const filteredY =
		n >= 6 ? butterworthLowPassZeroPhase(comYM, safeFps, Math.min(5.0, safeFps * 0.35)) : comYM;

	const rawFz = new Array<number>(n).fill(1);
	if (n >= 3) {
		for (let i = 1; i < n - 1; i++) {
			const ay = (filteredY[i + 1] - 2 * filteredY[i] + filteredY[i - 1]) / (dt * dt);
			rawFz[i] = clamp(1 + ay / G, 0.55, 1.85);
		}
		rawFz[0] = rawFz[1];
		rawFz[n - 1] = rawFz[n - 2];
	}

	const totalFzArr =
		n >= 6 ? butterworthLowPassZeroPhase(rawFz, safeFps, Math.min(6.0, safeFps * 0.38)) : rawFz;

	const lTo = clamp(input.leftToeOffPct || 60, 35, 80);
	const rTo = clamp(input.rightToeOffPct || 60, 35, 80);
	const speedFactor = clamp((input.gaitSpeedMs || 0) / 1.35, 0.25, 1.35);
	const slopeDeg = Math.max(0, input.effectiveSlopeDeg || 0);
	const slopeSin = Math.sin(slopeDeg * DEG2RAD);
	const isStairs = input.terrainType === 'stairs';

	const framesGrf: FrameGrfEstimate[] = new Array(n);
	let peakVerticalGrfBw = 0;
	let minMidStanceGrfBw = Infinity;
	let peakBrakingBw = 0;
	let peakPropulsionBw = 0;

	const buildStanceFoot = (verticalBw: number, prog01: number): EstimatedFootGrf => {
		const s = clamp(prog01, 0, 1);
		const loadFactor = Math.min(1, verticalBw / 0.75);
		const baseAp = -Math.sin(2 * Math.PI * s) * 0.19 * speedFactor * loadFactor;
		const uphillBias = slopeDeg > 0 ? slopeSin * verticalBw * 0.65 : 0;
		const maxShear = 0.45 * verticalBw;
		const apBw = clamp(baseAp + uphillBias, -maxShear, maxShear);
		const copFrac = isStairs ? 0.88 + 0.07 * s : 0.08 + 0.86 * s;

		if (apBw < peakBrakingBw) peakBrakingBw = apBw;
		if (apBw > peakPropulsionBw) peakPropulsionBw = apBw;

		return { verticalBw, apBw, copFrac };
	};

	for (let i = 0; i < n; i++) {
		const totalBw = clamp(totalFzArr[i], 0.55, 1.85);
		const ls = Boolean(input.leftStance[i]);
		const rs = Boolean(input.rightStance[i]);
		const lc = input.leftCyclePct[i];
		const rc = input.rightCyclePct[i];
		const lProg = lc !== null && Number.isFinite(lc) ? clamp(lc / lTo, 0, 1) : 0.5;
		const rProg = rc !== null && Number.isFinite(rc) ? clamp(rc / rTo, 0, 1) : 0.5;

		let left: EstimatedFootGrf = zeroFoot;
		let right: EstimatedFootGrf = zeroFoot;

		if (ls && !rs) {
			left = buildStanceFoot(totalBw, lProg);
		} else if (!ls && rs) {
			right = buildStanceFoot(totalBw, rProg);
		} else if (ls && rs) {
			const wL = doubleSupportWeight(lProg);
			const wR = doubleSupportWeight(rProg);
			const denom = Math.max(1e-6, wL + wR);
			const fL = totalBw * (wL / denom);
			const fR = totalBw * (wR / denom);
			left = buildStanceFoot(fL, lProg);
			right = buildStanceFoot(fR, rProg);
		}

		const activeTotal = left.verticalBw + right.verticalBw;
		if (activeTotal > peakVerticalGrfBw) peakVerticalGrfBw = activeTotal;
		if ((ls || rs) && activeTotal < minMidStanceGrfBw) {
			minMidStanceGrfBw = activeTotal;
		}

		framesGrf[i] = {
			left,
			right,
			totalVerticalBw: activeTotal,
			method: 'com_newton_proxy'
		};
	}

	return {
		framesGrf,
		summary: {
			peakVerticalGrfBw,
			minMidStanceGrfBw: Number.isFinite(minMidStanceGrfBw) ? minMidStanceGrfBw : 0,
			peakBrakingBw,
			peakPropulsionBw,
			isEstimated: true
		}
	};
}
