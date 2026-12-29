import { butterworthLowPassZeroPhase, hampelDespike, interpolateLowVisibility } from './filter';
import {
	KEYPOINT_NAMES,
	type CameraView,
	type DetectedViewMode,
	type KeypointName,
	type PoseKeypoints,
	type PoseKeypoints3D,
	type ViewpointInfo
} from './types';

export interface Vec3 {
	x: number;
	y: number;
	z: number;
}

export interface AnatomicalTriad {
	/** Unit vector pointing toward subject's anatomical right side (horizontalized) */
	right: Vec3;
	/** Unit gravity downward vector (0, 1, 0) */
	down: Vec3;
	/** Unit vector pointing toward subject's walking forward direction */
	forward: Vec3;
	/** Camera-relative heading azimuth in degrees (0=front, 90=side, 180=back) */
	azimuthDeg: number;
	/** Smoothed angular heading turn rate (deg/s) for steady-state stride gating */
	turnRateDegPerSec: number;
}

const RAD2DEG = 180 / Math.PI;
const V_DOWN: Vec3 = { x: 0, y: 1, z: 0 };

function dot(a: Vec3, b: Vec3): number {
	return a.x * b.x + a.y * b.y + a.z * b.z;
}

function norm(v: Vec3): Vec3 {
	const m = Math.hypot(v.x, v.y, v.z);
	if (m < 1e-6) return { x: 1, y: 0, z: 0 };
	return { x: v.x / m, y: v.y / m, z: v.z / m };
}

function sub(a: Vec3, b: Vec3): Vec3 {
	return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function cross(a: Vec3, b: Vec3): Vec3 {
	return {
		x: a.y * b.z - a.z * b.y,
		y: a.z * b.x - a.x * b.z,
		z: a.x * b.y - a.y * b.x
	};
}

function median(values: number[]): number {
	const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
	if (sorted.length === 0) return 0;
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function percentile(values: number[], p: number): number {
	const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
	if (sorted.length === 0) return 0;
	const idx = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))));
	return sorted[idx];
}

const LOWER_LIMB_JOINTS = new Set<KeypointName>([
	'leftKnee',
	'rightKnee',
	'leftAnkle',
	'rightAnkle',
	'leftHeel',
	'rightHeel',
	'leftFootIndex',
	'rightFootIndex'
]);

function dist3(a: Vec3, b: Vec3): number {
	return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

const SYMMETRIC_PAIRS_3D: ReadonlyArray<[KeypointName, KeypointName]> = [
	['leftKnee', 'rightKnee'],
	['leftAnkle', 'rightAnkle'],
	['leftHeel', 'rightHeel'],
	['leftFootIndex', 'rightFootIndex']
];

function repairTransientLimbSwaps3D(frames: PoseKeypoints3D[]): PoseKeypoints3D[] {
	const n = frames.length;
	if (n < 3) return frames;
	const out = frames.map((f) => ({ ...f }));
	for (let i = 1; i < n - 1; i++) {
		const prev = out[i - 1];
		const cur = out[i];
		const next = out[i + 1];
		for (const [lName, rName] of SYMMETRIC_PAIRS_3D) {
			const pL = prev[lName];
			const pR = prev[rName];
			const cL = cur[lName];
			const cR = cur[rName];
			const nL = next[lName];
			const nR = next[rName];
			const allVis =
				(pL.visibility ?? 1) >= 0.25 &&
				(pR.visibility ?? 1) >= 0.25 &&
				(nL.visibility ?? 1) >= 0.25 &&
				(nR.visibility ?? 1) >= 0.25;
			if (!allVis) continue;
			const allFinite =
				Number.isFinite(pL.x) && Number.isFinite(pL.y) && Number.isFinite(pL.z) &&
				Number.isFinite(pR.x) && Number.isFinite(pR.y) && Number.isFinite(pR.z) &&
				Number.isFinite(cL.x) && Number.isFinite(cL.y) && Number.isFinite(cL.z) &&
				Number.isFinite(cR.x) && Number.isFinite(cR.y) && Number.isFinite(cR.z) &&
				Number.isFinite(nL.x) && Number.isFinite(nL.y) && Number.isFinite(nL.z) &&
				Number.isFinite(nR.x) && Number.isFinite(nR.y) && Number.isFinite(nR.z);
			if (!allFinite) continue;
			const midL: Vec3 = { x: (pL.x + nL.x) * 0.5, y: (pL.y + nL.y) * 0.5, z: (pL.z + nL.z) * 0.5 };
			const midR: Vec3 = { x: (pR.x + nR.x) * 0.5, y: (pR.y + nR.y) * 0.5, z: (pR.z + nR.z) * 0.5 };
			const origErr = dist3(cL, midL) + dist3(cR, midR);
			const swapErr = dist3(cL, midR) + dist3(cR, midL);
			if (origErr > 0.35 && swapErr < origErr * 0.45) {
				cur[lName] = { ...cR };
				cur[rName] = { ...cL };
			}
		}
	}
	return out;
}

export function smoothWorldKeypoints(
	rawWorld: PoseKeypoints3D[],
	fps: number,
	cutoffHz: number,
	isVideo = false
): PoseKeypoints3D[] {
	const sourceFrames = isVideo ? repairTransientLimbSwaps3D(rawWorld) : rawWorld;
	const n = sourceFrames.length;
	const smoothed = Array.from({ length: n }, () => ({}) as PoseKeypoints3D);

	for (const name of KEYPOINT_NAMES as KeypointName[]) {
		const rawX = sourceFrames.map((f) => f[name].x);
		const rawY = sourceFrames.map((f) => f[name].y);
		const rawZ = sourceFrames.map((f) => f[name].z);
		const vis = sourceFrames.map((f) => f[name].visibility ?? 1);
		const hasValidSample = LOWER_LIMB_JOINTS.has(name) && vis.some((v) => v >= 0.2);

		const rx = isVideo ? hampelDespike(rawX, vis, 2, 3.0, 0.075) : rawX;
		const ry = isVideo ? hampelDespike(rawY, vis, 2, 3.0, 0.075) : rawY;
		const rz = isVideo ? hampelDespike(rawZ, vis, 2, 3.0, 0.075) : rawZ;

		const ix = butterworthLowPassZeroPhase(interpolateLowVisibility(rx, vis, 0.2), fps, cutoffHz);
		const iy = butterworthLowPassZeroPhase(interpolateLowVisibility(ry, vis, 0.2), fps, cutoffHz);
		const iz = butterworthLowPassZeroPhase(interpolateLowVisibility(rz, vis, 0.2), fps, cutoffHz);

		for (let i = 0; i < n; i++) {
			const isFinitePt = Number.isFinite(ix[i]) && Number.isFinite(iy[i]) && Number.isFinite(iz[i]);
			smoothed[i][name] = {
				x: ix[i],
				y: iy[i],
				z: iz[i],
				visibility: hasValidSample && isFinitePt ? Math.max(vis[i], 0.45) : vis[i]
			};
		}
	}

	return smoothed;
}

export function buildTriads(worldFrames: PoseKeypoints3D[], fps: number): AnatomicalTriad[] {
	const n = worldFrames.length;
	if (n === 0) return [];

	const rawFx: number[] = [];
	const rawFz: number[] = [];

	let prevRight: Vec3 = { x: 1, y: 0, z: 0 };

	for (const kp of worldFrames) {
		const hipVec = sub(kp.rightHip, kp.leftHip);
		const shVec = sub(kp.rightShoulder, kp.leftShoulder);
		const rawRight: Vec3 = {
			x: hipVec.x * 0.65 + shVec.x * 0.35,
			y: 0, // horizontalize against gravity axis
			z: hipVec.z * 0.65 + shVec.z * 0.35
		};
		// Guard collapsed horizontal torso width by holding previous valid anatomical axis
		const eRight = Math.hypot(rawRight.x, rawRight.z) >= 0.04 ? norm(rawRight) : prevRight;
		prevRight = eRight;
		// Right-handed camera space (+X right, +Y down, +Z away):
		// eRight = rightHip - leftHip uniquely determines torso forward = cross(eRight, eDown).
		const eFwdTorso = cross(eRight, V_DOWN);

		// Fuse foot heading ONLY when feet agree with torso forward (dot > 0.15) so occluded
		// rear-view inverted toes can never pull the heading backward.
		let footSumX = 0;
		let footSumZ = 0;
		let footCount = 0;
		for (const [hName, tName] of [
			['leftHeel', 'leftFootIndex'],
			['rightHeel', 'rightFootIndex']
		] as const) {
			const h = kp[hName];
			const t = kp[tName];
			if ((h.visibility ?? 1) < 0.35 || (t.visibility ?? 1) < 0.35) continue;
			const fdx = t.x - h.x;
			const fdz = t.z - h.z;
			const fLen = Math.hypot(fdx, fdz);
			if (fLen < 0.06) continue;
			const fx = fdx / fLen;
			const fz = fdz / fLen;
			if (fx * eFwdTorso.x + fz * eFwdTorso.z > 0.15) {
				footSumX += fx;
				footSumZ += fz;
				footCount++;
			}
		}

		let eFwd = eFwdTorso;
		if (footCount > 0) {
			const fAvg = norm({ x: footSumX, y: 0, z: footSumZ });
			eFwd = norm({
				x: eFwdTorso.x * 0.68 + fAvg.x * 0.32,
				y: 0,
				z: eFwdTorso.z * 0.68 + fAvg.z * 0.32
			});
		}

		rawFx.push(eFwd.x);
		rawFz.push(eFwd.z);
	}

	// Smooth heading vector strongly (1.2 Hz) so turns rotate smoothly without frame jitter
	const smFx = butterworthLowPassZeroPhase(rawFx, fps, 1.2);
	const smFz = butterworthLowPassZeroPhase(rawFz, fps, 1.2);

	const forwards: Vec3[] = [];
	const unwrapped: number[] = [];
	for (let i = 0; i < n; i++) {
		const m = Math.hypot(smFx[i], smFz[i]);
		const forward: Vec3 =
			m > 1e-4 ? { x: smFx[i] / m, y: 0, z: smFz[i] / m } : { x: 1, y: 0, z: 0 };
		forwards.push(forward);
		let hd = Math.atan2(forward.x, -forward.z) * RAD2DEG;
		if (i > 0) {
			while (hd - unwrapped[i - 1] > 180) hd -= 360;
			while (hd - unwrapped[i - 1] < -180) hd += 360;
		}
		unwrapped.push(hd);
	}

	const rawRate = new Array<number>(n).fill(0);
	const safeFps = Math.max(1, fps);
	if (n >= 3) {
		for (let i = 1; i < n - 1; i++) {
			rawRate[i] = Math.abs(unwrapped[i + 1] - unwrapped[i - 1]) * (safeFps * 0.5);
		}
		rawRate[0] = rawRate[1];
		rawRate[n - 1] = rawRate[n - 2];
	} else if (n === 2) {
		const r = Math.abs(unwrapped[1] - unwrapped[0]) * safeFps;
		rawRate[0] = r;
		rawRate[1] = r;
	}

	const triads: AnatomicalTriad[] = [];
	for (let i = 0; i < n; i++) {
		const forward = forwards[i];
		const right: Vec3 = norm(cross(V_DOWN, forward));
		const azimuthDeg = Math.atan2(Math.abs(forward.x), -forward.z) * RAD2DEG;
		const rPrev = rawRate[Math.max(0, i - 1)];
		const rNext = rawRate[Math.min(n - 1, i + 1)];
		const turnRateDegPerSec = (rPrev + rawRate[i] + rNext) / 3;
		triads.push({ right, down: V_DOWN, forward, azimuthDeg, turnRateDegPerSec });
	}

	return triads;
}

export function defaultViewpointInfo(source: 'simulator' | 'video'): ViewpointInfo {
	return {
		detectedView: 'side_right',
		effectivePlane: 'sagittal',
		azimuthDeg: 90,
		isTurning: false,
		used3DWorld: false,
		labelKo: source === 'simulator' ? '시뮬레이션 · 측면 (Sagittal)' : '측면 (좌 → 우)',
		sagittalReliability: 'high',
		frontalReliability: 'low',
		guidanceNote:
			source === 'simulator'
				? '물리적 2D 시상면 기준 모델로 고관절·무릎·발목 및 MTC가 정밀하게 보정됩니다.'
				: '측면 촬영에서는 시상면 관절 각도와 발끝 여유고(MTC) 정확도가 가장 높습니다.'
	};
}

export function classifyViewpoint(
	worldFrames: PoseKeypoints3D[] | null,
	triads: AnatomicalTriad[],
	frames2D: PoseKeypoints[],
	userPref: CameraView,
	aspectRatio = 1
): ViewpointInfo {
	const has3D = worldFrames !== null && triads.length > 0;
	const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0.2 ? aspectRatio : 1;

	let detectedView: DetectedViewMode = 'side_right';
	let azimuthDeg = 90;
	let isTurning = false;

	if (has3D) {
		const azList = triads.map((t) => t.azimuthDeg);
		azimuthDeg = median(azList);
		const spread = percentile(azList, 90) - percentile(azList, 10);
		isTurning = spread >= 28;

		const medFx = median(triads.map((t) => t.forward.x));
		const q25 = percentile(azList, 25);
		const q75 = percentile(azList, 75);
		const consistentlyFront = q75 <= 45;
		const consistentlyBack = q25 >= 135;
		if (isTurning && spread >= 55 && !consistentlyFront && !consistentlyBack) {
			detectedView = 'oblique';
		} else if (azimuthDeg <= 32) detectedView = 'front';
		else if (azimuthDeg >= 148) detectedView = 'back';
		else if (azimuthDeg >= 58 && azimuthDeg <= 122) {
			detectedView = medFx >= 0 ? 'side_right' : 'side_left';
		} else {
			detectedView = 'oblique';
		}

		// Cross-check against 2D frontal torso width ratio when 3D depth flips on back/front hallway videos
		if (
			frames2D.length > 0 &&
			(detectedView === 'side_right' || detectedView === 'side_left')
		) {
			const fRatios = frames2D.map((kp) => {
				const shW = Math.abs(kp.rightShoulder.x - kp.leftShoulder.x) * safeAspect;
				const hipW = Math.abs(kp.rightHip.x - kp.leftHip.x) * safeAspect;
				const shY = (kp.leftShoulder.y + kp.rightShoulder.y) / 2;
				const hipY = (kp.leftHip.y + kp.rightHip.y) / 2;
				return (shW + hipW) / (2 * Math.max(0.05, Math.abs(hipY - shY)));
			});
			if (median(fRatios) >= 0.42) {
				const medShDx = median(frames2D.map((kp) => kp.rightShoulder.x - kp.leftShoulder.x));
				detectedView = medShDx > 0 ? 'back' : 'front';
				azimuthDeg = medShDx > 0 ? 172 : 8;
			}
		}

		// Cross-check pure sagittal side-view videos where monocular 3D Z jitter falsely flags oblique/turning
		if (frames2D.length > 0 && (detectedView === 'oblique' || isTurning)) {
			const sRatios = frames2D.map((kp) => {
				const shW = Math.abs(kp.rightShoulder.x - kp.leftShoulder.x) * safeAspect;
				const hipW = Math.abs(kp.rightHip.x - kp.leftHip.x) * safeAspect;
				const shY = (kp.leftShoulder.y + kp.rightShoulder.y) / 2;
				const hipY = (kp.leftHip.y + kp.rightHip.y) / 2;
				return (shW + hipW) / (2 * Math.max(0.05, Math.abs(hipY - shY)));
			});
			const footDxs = frames2D.map(
				(kp) =>
					((kp.leftFootIndex.x - kp.leftHeel.x + (kp.rightFootIndex.x - kp.rightHeel.x)) / 2) *
					safeAspect
			);
			const medS = median(sRatios);
			const p90S = percentile(sRatios, 90);
			const footDx = median(footDxs);
			const consistentFootDir = percentile(footDxs, 15) * percentile(footDxs, 85) > 0;
			if (medS <= 0.2 && p90S <= 0.28 && Math.abs(footDx) >= 0.015 && consistentFootDir) {
				detectedView = footDx >= 0 ? 'side_right' : 'side_left';
				azimuthDeg = 90;
				isTurning = false;
			}
		}
	} else if (frames2D.length > 0) {
		// 2D fallback heuristic comparing shoulder/hip pixel span to torso height
		const ratios = frames2D.map((kp) => {
			const hipW = Math.abs(kp.rightHip.x - kp.leftHip.x) * safeAspect;
			const shY = (kp.leftShoulder.y + kp.rightShoulder.y) / 2;
			const hipY = (kp.leftHip.y + kp.rightHip.y) / 2;
			return hipW / Math.max(0.05, Math.abs(hipY - shY));
		});
		const medRatio = median(ratios);
		const medHipDx = median(frames2D.map((kp) => kp.rightHip.x - kp.leftHip.x));
		if (medRatio >= 0.42) {
			detectedView = medHipDx < 0 ? 'front' : 'back';
			azimuthDeg = medHipDx < 0 ? 10 : 170;
		} else if (medRatio >= 0.22) {
			detectedView = 'oblique';
			azimuthDeg = 48;
		} else {
			const footDx = median(
				frames2D.map(
					(kp) =>
						(kp.leftFootIndex.x - kp.leftHeel.x + (kp.rightFootIndex.x - kp.rightHeel.x)) *
						safeAspect
				)
			);
			detectedView = footDx >= 0 ? 'side_right' : 'side_left';
			azimuthDeg = 90;
		}
	}

	// Apply manual override when explicitly selected by user
	let effectivePlane: 'sagittal' | 'frontal' | 'oblique' = 'sagittal';
	if (userPref === 'sagittal') {
		effectivePlane = 'sagittal';
	} else if (userPref === 'frontal') {
		effectivePlane = 'frontal';
		if (detectedView !== 'front') detectedView = 'front';
	} else if (userPref === 'posterior') {
		effectivePlane = 'frontal';
		detectedView = 'back';
	} else if (userPref === 'oblique') {
		effectivePlane = 'oblique';
		detectedView = 'oblique';
	} else {
		// Auto mode
		if (detectedView === 'front' || detectedView === 'back') effectivePlane = 'frontal';
		else if (detectedView === 'oblique' || isTurning) effectivePlane = 'oblique';
		else effectivePlane = 'sagittal';
	}

	const baseLabel =
		detectedView === 'front'
			? '정면 (다가옴)'
			: detectedView === 'back'
				? '후면 (멀어짐)'
				: detectedView === 'oblique'
					? `사선 (${Math.round(azimuthDeg)}°)`
					: detectedView === 'side_left'
						? '측면 (우 → 좌)'
						: '측면 (좌 → 우)';

	const labelKo = isTurning && userPref === 'auto' ? `${baseLabel} · 방향 전환 감지` : baseLabel;

	let sagittalReliability: 'high' | 'medium' = 'high';
	let frontalReliability: 'high' | 'medium' | 'low' = 'low';
	let guidanceNote = '';

	if (detectedView === 'front' || detectedView === 'back') {
		sagittalReliability = 'medium';
		frontalReliability = 'high';
		guidanceNote = has3D
			? '정면/후면 촬영이 감지되어 골반 기울기·상체 좌우 흔들림·보간 폭을 정밀 표시하고, 시상면 각도는 3D 해부학 좌표계로 보정했습니다.'
			: '정면/후면 촬영에서는 골반 기울기·상체 흔들림·보간 폭 지표가 가장 신뢰도 높습니다.';
	} else if (detectedView === 'oblique' || isTurning) {
		sagittalReliability = 'medium';
		frontalReliability = has3D ? 'medium' : 'low';
		guidanceNote = has3D
			? `사선/회전(${Math.round(azimuthDeg)}°) 영상이 감지되었습니다. 프레임별 3D 해부학 좌표 회전 보정으로 시상면·관상면 지표를 동시 추적합니다.`
			: '사선 촬영 영상입니다. 3D 좌표가 없을 때는 측면·정면 중 주된 축을 수동 지정해 주세요.';
	} else {
		sagittalReliability = 'high';
		frontalReliability = has3D ? 'medium' : 'low';
		guidanceNote =
			'순수 측면 촬영이 감지되었습니다. 시상면 관절 각도(고관절·무릎·발목)와 발끝 여유고(MTC) 정확도가 가장 높습니다.';
	}

	return {
		detectedView,
		effectivePlane,
		azimuthDeg,
		isTurning,
		used3DWorld: has3D,
		labelKo,
		sagittalReliability,
		frontalReliability,
		guidanceNote
	};
}
