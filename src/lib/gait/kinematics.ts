import {
	computeFloorCalibration,
	derotateKeypoints2D,
	derotateKeypoints3D,
	type FloorCalibration
} from './calibration';
import { inferGaitDisorders } from './classifier';
import { butterworthLowPassZeroPhase, hampelDespike, interpolateLowVisibility } from './filter';
import { computeWholeBodyCom2D, computeWholeBodyCom3D, estimateGaitKinetics } from './kinetics';
import {
	WINTER_RATIOS,
	computeBmi,
	getAgeSexSpeedNorm,
	getBmiCategoryKo,
	getRanchoPhase,
	getStairPhase
} from './normative';
import { getEffectiveSlopeDeg, getSlopeGradePct } from './terrain';
import {
	buildTriads,
	classifyViewpoint,
	defaultViewpointInfo,
	smoothWorldKeypoints,
	type AnatomicalTriad,
	type Vec3
} from './viewpoint';
import {
	KEYPOINT_NAMES,
	type Anthropometry,
	type CameraView,
	type GaitAnalysisResult,
	type GaitCycleCurves,
	type GaitEvent,
	type GaitFrame,
	type GaitMetricsSummary,
	type GaitPresetId,
	type KeypointName,
	type LimbSide,
	type PatientDemographics,
	type Point2D,
	type PoseKeypoints,
	type PoseKeypoints3D,
	type RawPoseFrame,
	type TerrainConfig
} from './types';

const RAD2DEG = 180 / Math.PI;

function dot3(a: Vec3, b: Vec3): number {
	return a.x * b.x + a.y * b.y + a.z * b.z;
}

function sub3(a: Vec3, b: Vec3): Vec3 {
	return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function segAngleInPlane(prox: Vec3, dist: Vec3, fwdAxis: Vec3, downAxis: Vec3): number {
	const d = sub3(dist, prox);
	return Math.atan2(dot3(d, fwdAxis), dot3(d, downAxis)) * RAD2DEG;
}

function wrapDeg180(deg: number): number {
	return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function clamp(v: number, lo: number, hi: number): number {
	return Math.min(hi, Math.max(lo, v));
}

function computeRollingGroundFloor(ys: number[], halfWin: number, pct = 90): number[] {
	const n = ys.length;
	if (n === 0) return [];
	const out = new Array<number>(n);
	for (let i = 0; i < n; i++) {
		const start = Math.max(0, i - halfWin);
		const end = Math.min(n - 1, i + halfWin);
		out[i] = percentile(ys.slice(start, end + 1), pct);
	}
	return out;
}

/**
 * Spike-resistant rolling 3D floor baseline (meters, +Y down).
 * Caps the 72nd-percentile stance proxy at median + 2.8%H so single-frame
 * downward depth outliers cannot sink the virtual floor 8–10 cm below contact.
 */
function computeRobustRollingFloor3D(
	ys: number[],
	halfWin: number,
	worldScale: number
): number[] {
	const n = ys.length;
	if (n === 0) return [];
	const out = new Array<number>(n);
	const maxOffset = 0.028 * worldScale;
	for (let i = 0; i < n; i++) {
		const start = Math.max(0, i - halfWin);
		const end = Math.min(n - 1, i + halfWin);
		const win = ys.slice(start, end + 1);
		const p50 = percentile(win, 50);
		const p72 = percentile(win, 72);
		out[i] = Math.min(p72, p50 + maxOffset);
	}
	return out;
}

/**
 * Rotation-invariant 3D hinge knee flexion angle (deg).
 * Uses true 3D thigh-to-shank dot product for magnitude so oblique/turning heading
 * error cannot collapse swing knee flexion, while smoothly preserving hyperextension sign.
 */
function computeHingeKnee3D(hip: Vec3, knee: Vec3, ankle: Vec3, projKneeDeg: number): number {
	const vt = sub3(knee, hip);
	const vs = sub3(ankle, knee);
	const lt = Math.hypot(vt.x, vt.y, vt.z);
	const ls = Math.hypot(vs.x, vs.y, vs.z);
	if (lt < 1e-4 || ls < 1e-4) return projKneeDeg;
	const cosA = clamp(dot3(vt, vs) / (lt * ls), -1, 1);
	const mag3D = Math.acos(cosA) * RAD2DEG;
	if (mag3D > 14) return mag3D;
	if (projKneeDeg <= -2) return -Math.min(10, mag3D);
	if (projKneeDeg >= 2) return mag3D;
	const u = (projKneeDeg + 2) / 4;
	return -Math.min(10, mag3D) * (1 - u) + mag3D * u;
}

/**
 * Winter Table 4.1 segment-chain body height estimator (torso + thigh + shank = 0.786 H),
 * immune to crouch/stooped vertical foreshortening on real videos.
 */
function estimateChainScale2D(kp: PoseKeypoints, xAspect: number): number | null {
	const req = [
		kp.leftShoulder,
		kp.rightShoulder,
		kp.leftHip,
		kp.rightHip,
		kp.leftKnee,
		kp.rightKnee,
		kp.leftAnkle,
		kp.rightAnkle
	];
	if (req.some((p) => (p.visibility ?? 1) < 0.3 || !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
		return null;
	}
	const d2 = (a: Point2D, b: Point2D) => Math.hypot((a.x - b.x) * xAspect, a.y - b.y);
	const midSh = {
		x: (kp.leftShoulder.x + kp.rightShoulder.x) * 0.5,
		y: (kp.leftShoulder.y + kp.rightShoulder.y) * 0.5
	};
	const midHip = {
		x: (kp.leftHip.x + kp.rightHip.x) * 0.5,
		y: (kp.leftHip.y + kp.rightHip.y) * 0.5
	};
	const sum =
		d2(midSh, midHip) +
		0.5 * (d2(kp.leftHip, kp.leftKnee) + d2(kp.rightHip, kp.rightKnee)) +
		0.5 * (d2(kp.leftKnee, kp.leftAnkle) + d2(kp.rightKnee, kp.rightAnkle));
	return sum > 0.08 ? sum / 0.786 : null;
}

function estimateChainScale3D(wkp: PoseKeypoints3D): number | null {
	const req = [
		wkp.leftShoulder,
		wkp.rightShoulder,
		wkp.leftHip,
		wkp.rightHip,
		wkp.leftKnee,
		wkp.rightKnee,
		wkp.leftAnkle,
		wkp.rightAnkle
	];
	if (
		req.some(
			(p) =>
				(p.visibility ?? 1) < 0.3 ||
				!Number.isFinite(p.x) ||
				!Number.isFinite(p.y) ||
				!Number.isFinite(p.z)
		)
	) {
		return null;
	}
	const d3 = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
	const midSh: Vec3 = {
		x: (wkp.leftShoulder.x + wkp.rightShoulder.x) * 0.5,
		y: (wkp.leftShoulder.y + wkp.rightShoulder.y) * 0.5,
		z: (wkp.leftShoulder.z + wkp.rightShoulder.z) * 0.5
	};
	const midHip: Vec3 = {
		x: (wkp.leftHip.x + wkp.rightHip.x) * 0.5,
		y: (wkp.leftHip.y + wkp.rightHip.y) * 0.5,
		z: (wkp.leftHip.z + wkp.rightHip.z) * 0.5
	};
	const sum =
		d3(midSh, midHip) +
		0.5 * (d3(wkp.leftHip, wkp.leftKnee) + d3(wkp.rightHip, wkp.rightKnee)) +
		0.5 * (d3(wkp.leftKnee, wkp.leftAnkle) + d3(wkp.rightKnee, wkp.rightAnkle));
	return sum > 0.5 ? sum / 0.786 : null;
}

function median(values: number[]): number {
	const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
	if (valid.length === 0) return 0;
	const mid = Math.floor(valid.length / 2);
	return valid.length % 2 === 0 ? (valid[mid - 1] + valid[mid]) / 2 : valid[mid];
}

function percentile(values: number[], p: number): number {
	const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
	if (valid.length === 0) return 0;
	const idx = Math.min(valid.length - 1, Math.max(0, Math.round((p / 100) * (valid.length - 1))));
	return valid[idx];
}

function mean(values: number[]): number {
	if (values.length === 0) return 0;
	return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function stdDev(values: number[]): number {
	if (values.length < 2) return 0;
	const m = mean(values);
	const variance = values.reduce((acc, v) => acc + (v - m) * (v - m), 0) / (values.length - 1);
	return Math.sqrt(variance);
}

function segmentAngleDeg(prox: Point2D, dist: Point2D, walkingDir: 1 | -1): number {
	return Math.atan2((dist.x - prox.x) * walkingDir, dist.y - prox.y) * RAD2DEG;
}

function resampleTo101(values: number[]): number[] {
	if (values.length === 0) return Array(101).fill(0);
	if (values.length === 1) return Array(101).fill(values[0]);
	const out = new Array<number>(101);
	const maxIdx = values.length - 1;
	for (let i = 0; i <= 100; i++) {
		const pos = (i / 100) * maxIdx;
		const lo = Math.floor(pos);
		const hi = Math.min(maxIdx, lo + 1);
		const u = pos - lo;
		out[i] = values[lo] * (1 - u) + values[hi] * u;
	}
	return out;
}

function resampleLoop101(points: Point2D[]): Point2D[] {
	const xs = resampleTo101(points.map((p) => p.x));
	const ys = resampleTo101(points.map((p) => p.y));
	return xs.map((x, i) => ({ x, y: ys[i] }));
}

function smoothKeypoints(
	rawFrames: RawPoseFrame[],
	fps: number,
	cutoffHz: number,
	isVideo = false
): PoseKeypoints[] {
	const n = rawFrames.length;
	const smoothed = Array.from({ length: n }, () => ({}) as PoseKeypoints);

	for (const name of KEYPOINT_NAMES as KeypointName[]) {
		const rawX = rawFrames.map((f) => f.keypoints[name].x);
		const rawY = rawFrames.map((f) => f.keypoints[name].y);
		const vis = rawFrames.map((f) => f.keypoints[name].visibility ?? 1);

		const despikedX = isVideo ? hampelDespike(rawX, vis, 2, 3.0, 0.032) : rawX;
		const despikedY = isVideo ? hampelDespike(rawY, vis, 2, 3.0, 0.032) : rawY;

		const interpX = interpolateLowVisibility(despikedX, vis, 0.25);
		const interpY = interpolateLowVisibility(despikedY, vis, 0.25);

		const filtX = butterworthLowPassZeroPhase(interpX, fps, cutoffHz);
		const filtY = butterworthLowPassZeroPhase(interpY, fps, cutoffHz);

		for (let i = 0; i < n; i++) {
			smoothed[i][name] = {
				x: filtX[i],
				y: filtY[i],
				visibility: vis[i]
			};
		}
	}

	return smoothed;
}

function findLocalExtrema(
	signal: number[],
	kind: 'max' | 'min',
	minDistance: number,
	minProminence: number
): number[] {
	const n = signal.length;
	if (n < 5) return [];

	const candidates: Array<{ idx: number; val: number }> = [];
	for (let i = 2; i < n - 2; i++) {
		const v = signal[i];
		const isPeak =
			kind === 'max'
				? v >= signal[i - 1] && v >= signal[i + 1] && v > signal[i - 2] && v >= signal[i + 2]
				: v <= signal[i - 1] && v <= signal[i + 1] && v < signal[i - 2] && v <= signal[i + 2];
		if (!isPeak) continue;

		const win = Math.max(4, minDistance);
		const lo = Math.max(0, i - win);
		const hi = Math.min(n - 1, i + win);
		let ref = v;
		for (let j = lo; j <= hi; j++) {
			ref = kind === 'max' ? Math.min(ref, signal[j]) : Math.max(ref, signal[j]);
		}
		const prom = kind === 'max' ? v - ref : ref - v;
		if (prom >= minProminence) {
			candidates.push({ idx: i, val: v });
		}
	}

	const ordered = [...candidates].sort((a, b) => (kind === 'max' ? b.val - a.val : a.val - b.val));
	const kept: number[] = [];
	for (const c of ordered) {
		if (kept.every((k) => Math.abs(k - c.idx) >= minDistance)) {
			kept.push(c.idx);
		}
	}
	return kept.sort((a, b) => a - b);
}

/**
 * Clinical HS & TO detection combining Zeni kinematic extrema with adaptive
 * ground-liftoff transition so Toe-Off aligns closely with true foot departure.
 */
function detectEventsClinical(
	frames: GaitFrame[],
	fps: number,
	source: 'simulator' | 'video' = 'simulator'
): GaitEvent[] {
	const n = frames.length;
	if (n < 10) return [];

	// Video needs a wider refractory period (>= 0.65s) and prominence so pose jitter
	// or slow turning never triggers high-cadence phantom strides.
	const minStrideFrames =
		source === 'video' ? Math.max(10, Math.round(fps * 0.65)) : Math.max(8, Math.round(fps * 0.45));
	const events: GaitEvent[] = [];

	for (const side of ['left', 'right'] as LimbSide[]) {
		const heelX = frames.map((f) => (side === 'left' ? f.leftHeelRel.x : f.rightHeelRel.x));
		const heelY = frames.map((f) => (side === 'left' ? f.leftHeelRel.y : f.rightHeelRel.y));
		const toeY = frames.map((f) => (side === 'left' ? f.leftFootRel.y : f.rightFootRel.y));
		const toeX = frames.map((f) => (side === 'left' ? f.leftFootRel.x : f.rightFootRel.x));
		const ankleX = frames.map((f) => (side === 'left' ? f.leftAnkleRel.x : f.rightAnkleRel.x));
		const lowY = heelY.map((hy, i) => Math.min(hy, toeY[i]));

		const heelRange = percentile(heelX, 95) - percentile(heelX, 5);
		const hsProm =
			source === 'video' ? Math.max(4.5, heelRange * 0.3) : Math.max(1.8, heelRange * 0.25);

		// Pure Zeni Initial Contact (anterior heel maximum) avoids plateau jitter on flat floors
		const hsIdx = findLocalExtrema(heelX, 'max', minStrideFrames, hsProm);

		for (const idx of hsIdx) {
			events.push({ type: 'HS', side, frameIndex: idx, timeSec: frames[idx].timeSec });
		}

		// Adaptive swing threshold for ground liftoff Toe-Off detection (simulator)
		const swingLowMax = percentile(lowY, 96);
		const stanceFloor = percentile(lowY, 15);
		const swingRange = Math.max(0, swingLowMax - stanceFloor);
		// Shuffling/low-clearance gaits (swingRange < 2.2%H) are better segmented by AP toe/ankle reversal
		const useGroundLiftoff = source === 'simulator' && swingRange > 2.2;
		const liftoffThresh = stanceFloor + Math.max(0.28, Math.min(0.85, swingRange * 0.09));

		// Detect TO inside each HS[k] -> HS[k+1] stride
		for (let k = 0; k < hsIdx.length - 1; k++) {
			const start = hsIdx[k];
			const end = hsIdx[k + 1];
			const span = end - start;
			if (span < minStrideFrames) continue;

			const searchFrom =
				source === 'video' ? start + Math.round(span * 0.48) : start + Math.round(span * 0.36);
			const searchTo =
				source === 'video' ? start + Math.round(span * 0.78) : start + Math.round(span * 0.8);

			let toFrame: number | null = null;

			// Primary method on simulator: sustained ground liftoff transition
			if (useGroundLiftoff) {
				for (let i = searchFrom; i <= searchTo; i++) {
					const aboveNow = lowY[i] > liftoffThresh;
					const aboveNext = i + 1 < end ? lowY[i + 1] > liftoffThresh : aboveNow;
					const aboveNext2 = i + 2 < end ? lowY[i + 2] > liftoffThresh : aboveNext;
					if (aboveNow && aboveNext && aboveNext2) {
						toFrame = i;
						break;
					}
				}
			}

			// Primary method on video (Zeni 2008) & fallback for floor-dragging shuffling:
			// minimum anterior-posterior toe/ankle position in late stance
			if (toFrame === null) {
				const fbFrom = source === 'video' ? searchFrom : start + Math.round(span * 0.56);
				let minVal = Infinity;
				let minIdx = fbFrom;
				for (let i = fbFrom; i <= searchTo; i++) {
					const v =
						source === 'video' ? toeX[i] * 0.55 + ankleX[i] * 0.45 : toeX[i] * 0.5 + ankleX[i] * 0.5;
					if (v < minVal) {
						minVal = v;
						minIdx = i;
					}
				}
				toFrame = minIdx;
			}

			events.push({ type: 'TO', side, frameIndex: toFrame, timeSec: frames[toFrame].timeSec });
		}

		// Handle leading/trailing partial strides for clean ribbon continuity
		if (hsIdx.length > 0 && hsIdx[0] > Math.round(fps * 0.4)) {
			let minIdx = 0;
			let minVal = Infinity;
			for (let i = 0; i < hsIdx[0]; i++) {
				if (toeX[i] < minVal) {
					minVal = toeX[i];
					minIdx = i;
				}
			}
			if (minIdx > 1 && hsIdx[0] - minIdx >= Math.round(fps * 0.15)) {
				events.push({ type: 'TO', side, frameIndex: minIdx, timeSec: frames[minIdx].timeSec });
			}
		}
		if (hsIdx.length > 0 && n - 1 - hsIdx[hsIdx.length - 1] > Math.round(fps * 0.45)) {
			const lastHs = hsIdx[hsIdx.length - 1];
			let minIdx = lastHs;
			let minVal = Infinity;
			for (let i = lastHs; i < n; i++) {
				if (toeX[i] < minVal) {
					minVal = toeX[i];
					minIdx = i;
				}
			}
			if (minIdx > lastHs + 4) {
				events.push({ type: 'TO', side, frameIndex: minIdx, timeSec: frames[minIdx].timeSec });
			}
		}
	}

	return events.sort((a, b) => a.frameIndex - b.frameIndex || a.side.localeCompare(b.side));
}

function robinsonSymmetryIndex(left: number, right: number): number {
	const avg = (Math.abs(left) + Math.abs(right)) / 2;
	if (avg < 1e-4) return 0;
	return (Math.abs(left - right) / avg) * 100;
}

function computeMidSwingMtcPctH(
	frames: GaitFrame[],
	events: GaitEvent[],
	side: LimbSide,
	source: 'simulator' | 'video' = 'simulator',
	fps = 30
): number {
	const sideEvents = events
		.filter((e) => e.side === side)
		.sort((a, b) => a.frameIndex - b.frameIndex);

	const minSwingSpan = Math.min(5, Math.max(3, Math.round(fps * 0.22)));
	const mtcSamples: number[] = [];
	const mtcVisOk: boolean[] = [];

	for (let i = 0; i < sideEvents.length - 1; i++) {
		const ev = sideEvents[i];
		const next = sideEvents[i + 1];
		if (ev.type === 'TO' && next.type === 'HS') {
			const start = ev.frameIndex;
			const end = next.frameIndex;
			const span = end - start;
			if (span < minSwingSpan) continue;

			// True Mid-Swing MTC window: 25% to 78% of swing phase
			const wStart = start + Math.max(1, Math.floor(span * 0.25));
			const wEnd = start + Math.min(span - 1, Math.ceil(span * 0.78));
			if (wEnd <= wStart) continue;

			const toeY = frames.slice(wStart, wEnd + 1).map((f) =>
				side === 'left' ? f.leftFootRel.y : f.rightFootRel.y
			);
			const footVis =
				source === 'video'
					? median(
							frames.slice(wStart, wEnd + 1).map((f) =>
								side === 'left'
									? (f.keypoints.leftFootIndex.visibility ?? 1)
									: (f.keypoints.rightFootIndex.visibility ?? 1)
							)
						)
					: 1;

			// Search for lowest interior local minimum first
			const localMins: number[] = [];
			for (let j = 1; j < toeY.length - 1; j++) {
				if (toeY[j] <= toeY[j - 1] && toeY[j] <= toeY[j + 1]) {
					localMins.push(toeY[j]);
				}
			}

			if (localMins.length > 0) {
				mtcSamples.push(Math.min(...localMins));
			} else {
				// Monotonic high-stepping arc: take minimum in core mid-swing [38%..65%]
				const cStart = start + Math.floor(span * 0.38);
				const cEnd = start + Math.ceil(span * 0.65);
				const coreVals = frames
					.slice(cStart, Math.min(end, cEnd) + 1)
					.map((f) => (side === 'left' ? f.leftFootRel.y : f.rightFootRel.y));
				mtcSamples.push(coreVals.length > 0 ? Math.min(...coreVals) : Math.min(...toeY));
			}
			mtcVisOk.push(footVis >= 0.25);
		}
	}

	if (mtcSamples.length > 0) {
		const visibleSamples = mtcSamples.filter((_, idx) => mtcVisOk[idx]);
		const chosen = visibleSamples.length > 0 ? visibleSamples : mtcSamples;
		return source === 'video' ? median(chosen) : mean(chosen);
	}

	// Fallback if fewer than 1 full swing was segmented
	const swingVals = frames
		.filter((f) => (side === 'left' ? !f.leftStance : !f.rightStance))
		.map((f) => (side === 'left' ? f.leftFootRel.y : f.rightFootRel.y));
	return swingVals.length > 0 ? percentile(swingVals, 15) : 0;
}

function buildFindings(
	metrics: Omit<GaitMetricsSummary, 'findings'>,
	terrain?: TerrainConfig,
	demographics?: PatientDemographics,
	heightCm = 170
): string[] {
	const findings: string[] = [];

	if (terrain?.type === 'incline') {
		const gradePct = getSlopeGradePct(terrain.slopeDeg);
		findings.push(
			`경사 ${terrain.slopeDeg.toFixed(1)}° (${gradePct.toFixed(1)}%) 오르막 보행: 수평 속도 ${metrics.gaitSpeedMs.toFixed(2)} m/s, 수직 등반 ${metrics.verticalSpeedMs.toFixed(2)} m/s, 케이던스 ${metrics.cadenceSpm.toFixed(0)} spm입니다.`
		);
		findings.push(
			`경사 적응으로 체간 전방 숙임 ${metrics.meanTrunkLeanDeg.toFixed(1)}°, 고관절 ROM ${metrics.leftHipRomDeg.toFixed(0)}°/${metrics.rightHipRomDeg.toFixed(0)}°, 무릎 ROM ${metrics.leftKneeRomDeg.toFixed(0)}°/${metrics.rightKneeRomDeg.toFixed(0)}°가 관찰됩니다 (Lay 2006 · McIntosh 2006).`
		);
		if (metrics.symmetryIndexPct >= 14) {
			findings.push(
				`경사면에서 좌·우 비대칭 지수가 ${metrics.symmetryIndexPct.toFixed(1)}%로 크게 나타납니다(정상 < 5%).`
			);
		}
		if (Math.min(metrics.leftMtcCm, metrics.rightMtcCm) < 1.0) {
			findings.push(
				`경사면 대비 발끝 여유고(MTC)가 낮아(좌 ${metrics.leftMtcCm.toFixed(1)} cm / 우 ${metrics.rightMtcCm.toFixed(1)} cm) 오르막 걸림·낙상 위험이 증가합니다.`
			);
		}
		return findings;
	}

	if (terrain?.type === 'stairs') {
		findings.push(
			`계단 오르기(단높이 ${terrain.stairRiserCm.toFixed(1)} cm × 디딤판 ${terrain.stairTreadCm.toFixed(0)} cm, 경사 ${metrics.effectiveSlopeDeg.toFixed(1)}°): 수직 등반 ${metrics.verticalSpeedMs.toFixed(2)} m/s, 케이던스 ${metrics.cadenceSpm.toFixed(0)} spm입니다.`
		);
		findings.push(
			`입각기 비율 좌 ${metrics.leftStancePct.toFixed(0)}% / 우 ${metrics.rightStancePct.toFixed(0)}%, 최대 무릎 굴곡 좌 ${metrics.leftPeakKneeFlexDeg.toFixed(0)}° / 우 ${metrics.rightPeakKneeFlexDeg.toFixed(0)}°로 전족부 착지·신전근 주도 끌어올림 패턴을 보입니다 (McFadyen & Winter 1988 · Riener 2002).`
		);
		if (Math.min(metrics.leftPeakKneeFlexDeg, metrics.rightPeakKneeFlexDeg) < 68) {
			findings.push(
				`편측 또는 양측 최대 무릎 굴곡이 충분하지 않아(좌 ${metrics.leftPeakKneeFlexDeg.toFixed(0)}° / 우 ${metrics.rightPeakKneeFlexDeg.toFixed(0)}°) 계단 모서리(nosing) 걸림 위험이 있습니다.`
			);
		}
		if (metrics.symmetryIndexPct >= 12) {
			findings.push(
				`계단 오르기 좌·우 비대칭 지수가 ${metrics.symmetryIndexPct.toFixed(1)}%로 높아(정상 < 5%) 난간 보조 및 보상 패턴 평가가 권장됩니다.`
			);
		}
		return findings;
	}

	// 1. Overall speed & cadence (age/sex/BMI-aware Bohannon 2011 reference)
	const speedNorm = getAgeSexSpeedNorm(demographics, heightCm);
	if (metrics.gaitSpeedMs > 0) {
		if (metrics.gaitSpeedMs < speedNorm[0]) {
			findings.push(
				`보행 속도가 ${metrics.gaitSpeedMs.toFixed(2)} m/s로 느립니다(기준 ${speedNorm[0].toFixed(2)}~${speedNorm[1].toFixed(2)} m/s). 활보장 ${metrics.strideLengthCm.toFixed(0)} cm, 케이던스 ${metrics.cadenceSpm.toFixed(0)} spm입니다.`
			);
		} else {
			findings.push(
				`보행 속도 ${metrics.gaitSpeedMs.toFixed(2)} m/s (기준 ${speedNorm[0].toFixed(2)}~${speedNorm[1].toFixed(2)} m/s), 케이던스 ${metrics.cadenceSpm.toFixed(0)} spm, 활보장 ${metrics.strideLengthCm.toFixed(0)} cm로 측정되었습니다.`
			);
		}
	}

	// 1b. High BMI biomechanical load note (Browning & Kram 2007; Messier 2014)
	if (
		metrics.hof.bmi !== null &&
		metrics.hof.bmi >= 30 &&
		metrics.hof.relativeKneeLoadFactor !== null
	) {
		findings.push(
			`고BMI(BMI ${metrics.hof.bmi.toFixed(1)}, ${metrics.hof.bmiCategoryKo ?? '비만'})로 추정 상대 슬관절 부하 지수가 ${metrics.hof.relativeKneeLoadFactor.toFixed(2)}×로 상승해 보행 속도 완화 및 보간 폭 확대(${metrics.frontal.meanStepWidthCm.toFixed(1)} cm) 적응이 나타날 수 있습니다 (Browning & Kram 2007 · Messier 2014).`
		);
	}

	// 2. Symmetry & stance differential (hemiplegic vs antalgic)
	const stanceDiff = metrics.leftStancePct - metrics.rightStancePct;
	if (metrics.symmetryIndexPct >= 14) {
		if (Math.min(metrics.leftPeakKneeFlexDeg, metrics.rightPeakKneeFlexDeg) < 40) {
			findings.push(
				`좌·우 비대칭 지수 ${metrics.symmetryIndexPct.toFixed(1)}%와 편측 무릎 유각 굴곡 감소(좌 ${metrics.leftPeakKneeFlexDeg.toFixed(0)}° / 우 ${metrics.rightPeakKneeFlexDeg.toFixed(0)}°)가 동반되어 편마비(경직성) 패턴을 시사합니다.`
			);
		} else if (Math.abs(stanceDiff) >= 10) {
			const shorter = stanceDiff > 0 ? '우측' : '좌측';
			findings.push(
				`무릎 굴곡은 양측 모두 보존(좌 ${metrics.leftPeakKneeFlexDeg.toFixed(0)}° / 우 ${metrics.rightPeakKneeFlexDeg.toFixed(0)}°)되나 ${shorter} 입각기가 뚜렷하게 짧아(좌 ${metrics.leftStancePct.toFixed(0)}% / 우 ${metrics.rightStancePct.toFixed(0)}%) 진통성(통증 회피) 패턴과 유사합니다.`
			);
		} else {
			findings.push(
				`좌·우 비대칭 지수가 ${metrics.symmetryIndexPct.toFixed(1)}%로 크게 나타납니다(정상 < 5%).`
			);
		}
	} else if (metrics.symmetryIndexPct >= 6) {
		findings.push(
			`경도의 좌·우 비대칭(${metrics.symmetryIndexPct.toFixed(1)}%)이 관찰됩니다. 입각기 비율과 보폭 차이를 함께 확인하세요.`
		);
	} else {
		findings.push(
			`좌·우 비대칭 지수 ${metrics.symmetryIndexPct.toFixed(1)}%로 대칭적인 보행 리듬을 보입니다.`
		);
	}

	// 3. Posture (Parkinsonian flexed trunk & knee)
	if (metrics.meanTrunkLeanDeg >= 13) {
		const flexedKneeNote =
			Math.max(metrics.leftMinKneeStanceDeg, metrics.rightMinKneeStanceDeg) >= 8
				? ` 입각기 최소 무릎 각도도 굴곡 상태(좌 ${metrics.leftMinKneeStanceDeg.toFixed(0)}° / 우 ${metrics.rightMinKneeStanceDeg.toFixed(0)}°)입니다.`
				: '';
		findings.push(
			`상체가 평균 ${metrics.meanTrunkLeanDeg.toFixed(1)}° 앞으로 숙여져 파킨슨형 자세가 관찰됩니다.${flexedKneeNote}`
		);
	}

	// 4. Mid-Swing MTC (clinical fall-risk / foot-drop screening)
	const minMtc = Math.min(metrics.leftMtcCm, metrics.rightMtcCm);
	const maxMtc = Math.max(metrics.leftMtcCm, metrics.rightMtcCm);
	if (minMtc < 1.0) {
		findings.push(
			`중간 유각기 최소 발끝 여유고(MTC)가 낮습니다(좌 ${metrics.leftMtcCm.toFixed(1)} cm / 우 ${metrics.rightMtcCm.toFixed(1)} cm, 정상 1.2~2.0 cm). 걸려 넘어짐 및 발 끌림 위험 지표입니다.`
		);
	} else if (maxMtc >= 3.2) {
		findings.push(
			`중간 유각기 MTC가 과도하게 높습니다(좌 ${metrics.leftMtcCm.toFixed(1)} cm / 우 ${metrics.rightMtcCm.toFixed(1)} cm). 발처짐 보상을 위한 계족(Steppage) 패턴이 의심됩니다.`
		);
	}

	// 5. Ankle foot-drop check
	if (metrics.leftMinAnkleDeg <= -18 || metrics.rightMinAnkleDeg <= -18) {
		findings.push(
			`발목 저측굴곡 최저 각도가 큽니다(좌 ${metrics.leftMinAnkleDeg.toFixed(0)}° / 우 ${metrics.rightMinAnkleDeg.toFixed(0)}°). 발목 배측굴곡 근력 약화 여부를 확인하세요.`
		);
	}

	// 6. Stride-to-stride variability
	if (metrics.strideTimeVariabilityCv >= 6.5) {
		findings.push(
			`보행 주기 변동계수(CV)가 ${metrics.strideTimeVariabilityCv.toFixed(1)}%로 높아(정상 < 3%) 실조성 또는 보행 동결 리듬 불안정이 의심됩니다.`
		);
	}

	return findings;
}

export interface AnalyzeOptions {
	fps: number;
	cutoffHz?: number;
	cameraView?: CameraView;
	heightCm?: number;
	anthropometry?: Anthropometry;
	source?: 'simulator' | 'video';
	presetId?: GaitPresetId;
	terrain?: TerrainConfig;
	demographics?: PatientDemographics;
	knownBodyScale?: number;
	knownGroundY?: number;
	knownEvents?: GaitEvent[];
	videoWidth?: number;
	videoHeight?: number;
	floorCalibration?: FloorCalibration | null;
}

/**
 * Enforces anatomical segment lengths and forward-facing foot geometry on monocular
 * video-reconstructed 3D poses (+X forward, +Y up from floor, +Z subject right).
 */
export function sanitizeVideoPose3D(pose: PoseKeypoints3D, heightM: number): PoseKeypoints3D {
	const out = {} as PoseKeypoints3D;
	for (const name of KEYPOINT_NAMES) {
		out[name] = { ...pose[name] };
	}

	const thighLen = 0.245 * heightM;
	const shankLen = 0.246 * heightM;
	const minHipAnkleDrop = 0.16 * heightM;

	for (const side of ['left', 'right'] as const) {
		const hip = out[side === 'left' ? 'leftHip' : 'rightHip'];
		const knee = out[side === 'left' ? 'leftKnee' : 'rightKnee'];
		const ankle = out[side === 'left' ? 'leftAnkle' : 'rightAnkle'];
		const heel = out[side === 'left' ? 'leftHeel' : 'rightHeel'];
		const toe = out[side === 'left' ? 'leftFootIndex' : 'rightFootIndex'];

		if (
			!Number.isFinite(hip.x) ||
			!Number.isFinite(hip.y) ||
			!Number.isFinite(hip.z)
		) {
			continue;
		}

		// Thigh guard: prevent collapsed thighs, knees above hips, or sideways 70° occluded sticks
		let dtx = knee.x - hip.x;
		let dty = knee.y - hip.y;
		let dtz = knee.z - hip.z;
		const lenTh = Math.hypot(dtx, dty, dtz);
		if (!Number.isFinite(lenTh) || lenTh < 0.55 * thighLen || knee.y > hip.y - 0.12 * thighLen) {
			if (!Number.isFinite(lenTh) || lenTh < 1e-4) {
				dtx = 0.08;
				dty = -0.98;
				dtz = 0;
			} else {
				dtx /= lenTh;
				dty /= lenTh;
				dtz /= lenTh;
				if (dty > -0.68) {
					dtz = clamp(dtz, -0.28, 0.28);
					dty = -0.68;
					const rem = Math.sqrt(Math.max(0.01, 1 - dty * dty - dtz * dtz));
					dtx = (dtx >= 0 ? 1 : -1) * Math.min(Math.abs(dtx), rem);
					const m = Math.hypot(dtx, dty, dtz) || 1;
					dtx /= m;
					dty /= m;
					dtz /= m;
				}
			}
			knee.x = hip.x + dtx * (0.8 * thighLen);
			knee.y = hip.y + dty * (0.8 * thighLen);
			knee.z = hip.z + dtz * (0.8 * thighLen);
		}

		// Shank guard: prevent collapsed shins or horizontal Z-folded ankles near hips
		let dsx = ankle.x - knee.x;
		let dsy = ankle.y - knee.y;
		let dsz = ankle.z - knee.z;
		const lenSh = Math.hypot(dsx, dsy, dsz);
		if (
			!Number.isFinite(lenSh) ||
			lenSh < 0.55 * shankLen ||
			ankle.y > hip.y - minHipAnkleDrop
		) {
			if (!Number.isFinite(lenSh) || lenSh < 1e-4) {
				dsx = -0.08;
				dsy = -0.99;
				dsz = 0;
			} else {
				dsx /= lenSh;
				dsy /= lenSh;
				dsz /= lenSh;
				if (dsy > -0.65) {
					const horiz = Math.hypot(dsx, dsz) || 1;
					const targetH = Math.sqrt(1 - 0.65 * 0.65);
					dsx = (dsx / horiz) * targetH;
					dsz = (dsz / horiz) * targetH;
					dsy = -0.65;
				}
			}
			ankle.x = knee.x + dsx * (0.82 * shankLen);
			ankle.y = Math.min(hip.y - minHipAnkleDrop, knee.y + dsy * (0.82 * shankLen));
			ankle.z = knee.z + dsz * (0.82 * shankLen);
		}

		// Anatomical foot wedge guard (prevents inverted backward-pointing 33 cm feet)
		heel.x = clamp(Number.isFinite(heel.x) ? heel.x : ankle.x - 0.03 * heightM, ankle.x - 0.06 * heightM, ankle.x + 0.015 * heightM);
		heel.y = clamp(Number.isFinite(heel.y) ? heel.y : ankle.y - 0.035 * heightM, ankle.y - 0.055 * heightM, ankle.y + 0.015 * heightM);
		heel.z = clamp(Number.isFinite(heel.z) ? heel.z : ankle.z, ankle.z - 0.04 * heightM, ankle.z + 0.04 * heightM);

		toe.x = clamp(Number.isFinite(toe.x) ? toe.x : heel.x + 0.14 * heightM, heel.x + 0.1 * heightM, heel.x + 0.175 * heightM);
		toe.y = clamp(Number.isFinite(toe.y) ? toe.y : heel.y, heel.y - 0.06 * heightM, heel.y + 0.08 * heightM);
		toe.z = clamp(Number.isFinite(toe.z) ? toe.z : heel.z, heel.z - 0.05 * heightM, heel.z + 0.05 * heightM);
	}

	return out;
}

export function analyzeGaitFrames(
	rawFrames: RawPoseFrame[],
	options: AnalyzeOptions
): GaitAnalysisResult {
	const fps = Math.max(1, options.fps || 30);
	const cutoffHz = options.cutoffHz ?? 5.5;
	const cameraView: CameraView = options.cameraView ?? 'auto';
	const heightCm = Math.max(110, Math.min(220, options.heightCm ?? 170));
	const source = options.source ?? 'video';
	const n = rawFrames.length;

	if (n === 0) {
		const emptyCurve = Array(101).fill(0);
		return {
			source,
			presetId: options.presetId,
			cameraView,
			viewpoint: defaultViewpointInfo(source),
			heightCm,
			fps,
			durationSec: 0,
			walkingDir: 1,
			bodyScale: 1,
			groundY: 0.9,
			frames: [],
			events: [],
			cycleCurves: {
				leftHip: emptyCurve,
				rightHip: emptyCurve,
				leftKnee: emptyCurve,
				rightKnee: emptyCurve,
				leftAnkle: emptyCurve,
				rightAnkle: emptyCurve,
				leftFootLoop: [],
				rightFootLoop: [],
				leftAnkleLoop: [],
				rightAnkleLoop: [],
				leftToeHeightCm: emptyCurve,
				rightToeHeightCm: emptyCurve,
				leftToeOffPct: 60,
				rightToeOffPct: 60,
				leftCycleCount: 0,
				rightCycleCount: 0
			},
			metrics: {
				gaitSpeedMs: 0,
				cadenceSpm: 0,
				strideLengthCm: 0,
				strideLengthPctH: 0,
				leftStepLengthCm: 0,
				rightStepLengthCm: 0,
				leftStepLengthPctH: 0,
				rightStepLengthPctH: 0,
				leftStancePct: 0,
				rightStancePct: 0,
				leftSwingPct: 0,
				rightSwingPct: 0,
				leftSingleSupportPct: 0,
				rightSingleSupportPct: 0,
				doubleSupportPct: 0,
				leftMtcCm: 0,
				rightMtcCm: 0,
				leftMtcPctH: 0,
				rightMtcPctH: 0,
				leftPeakToeClearancePctH: 0,
				rightPeakToeClearancePctH: 0,
				leftPeakToeHeightCm: 0,
				rightPeakToeHeightCm: 0,
				leftHipRomDeg: 0,
				rightHipRomDeg: 0,
				leftKneeRomDeg: 0,
				rightKneeRomDeg: 0,
				leftAnkleRomDeg: 0,
				rightAnkleRomDeg: 0,
				leftPeakKneeFlexDeg: 0,
				rightPeakKneeFlexDeg: 0,
				leftMinKneeStanceDeg: 0,
				rightMinKneeStanceDeg: 0,
				leftMinAnkleDeg: 0,
				rightMinAnkleDeg: 0,
				symmetryIndexPct: 0,
				stanceSymmetryPct: 0,
				stepSymmetryPct: 0,
				kneeSymmetryPct: 0,
				strideTimeVariabilityCv: 0,
				stepLengthVariabilityCv: 0,
				meanTrunkLeanDeg: 0,
				comVerticalRangeCm: 0,
				comVerticalRangePctH: 0,
				verticalSpeedMs: 0,
				effectiveSlopeDeg: getEffectiveSlopeDeg(options.terrain),
				frontal: {
					pelvicObliquityRangeDeg: 0,
					trunkSwayRangeDeg: 0,
					meanStepWidthCm: 0
				},
				hof: {
					legLengthM: Math.round((heightCm * 0.53) / 10) / 10,
					froudeNumber: 0,
					dimensionlessSpeed: 0,
					dimensionlessStride: 0,
					dimensionlessCadence: 0,
					bmi: computeBmi(options.demographics?.weightKg, heightCm),
					bmiCategoryKo: getBmiCategoryKo(computeBmi(options.demographics?.weightKg, heightCm))?.label ?? null,
					relativeKneeLoadFactor: null
				},
				findings: ['유효한 보행 프레임이 감지되지 않았습니다.']
			},
			validFrameRatio: 0
		};
	}

	const validCount = rawFrames.filter((f) => {
		const kp = f.keypoints;
		const avgVis =
			((kp.leftHip.visibility ?? 1) +
				(kp.rightHip.visibility ?? 1) +
				(kp.leftAnkle.visibility ?? 1) +
				(kp.rightAnkle.visibility ?? 1)) /
			4;
		return avgVis >= 0.35;
	}).length;

	const calW = options.videoWidth && options.videoWidth > 0 ? options.videoWidth : 640;
	const calH = options.videoHeight && options.videoHeight > 0 ? options.videoHeight : 480;
	const calDerived =
		source === 'video'
			? computeFloorCalibration(options.floorCalibration, calW, calH, heightCm)
			: null;
	const videoAspect =
		source === 'video' &&
		options.videoWidth &&
		options.videoHeight &&
		options.videoWidth > 0 &&
		options.videoHeight > 0
			? options.videoWidth / options.videoHeight
			: 1;
	const xAspect = calDerived?.valid
		? calDerived.metersPerNormX / Math.max(1e-4, calDerived.metersPerNormY)
		: videoAspect;
	const hasTilt = Boolean(calDerived?.valid && Math.abs(calDerived.horizonTiltDeg) >= 0.25);
	const isVideo = source === 'video';
	const smoothedDisplay = smoothKeypoints(rawFrames, fps, cutoffHz, isVideo);
	const smoothed = hasTilt
		? smoothKeypoints(
				rawFrames.map((f) => ({
					...f,
					keypoints: derotateKeypoints2D(f.keypoints, calDerived!.horizonTiltDeg, calW, calH)
				})),
				fps,
				cutoffHz,
				isVideo
			)
		: smoothedDisplay;

	// Smooth 3D metric world landmarks when >= 60% of frames have 3D world pose
	// so isolated rejected frames don't disable view-invariant 3D projection.
	const worldCount = rawFrames.filter((f) => Boolean(f.worldKeypoints)).length;
	const hasWorldFrames = n > 0 && worldCount >= Math.max(2, Math.floor(n * 0.6));
	const fillWorldFrame = (idx: number): PoseKeypoints3D => {
		const existing = rawFrames[idx].worldKeypoints;
		if (existing) {
			return hasTilt ? derotateKeypoints3D(existing, calDerived!.horizonTiltDeg) : existing;
		}
		const empty = {} as PoseKeypoints3D;
		for (const name of KEYPOINT_NAMES) {
			empty[name] = { x: NaN, y: NaN, z: NaN, visibility: 0 };
		}
		return empty;
	};
	const worldSmoothed: PoseKeypoints3D[] | null = hasWorldFrames
		? smoothWorldKeypoints(
				rawFrames.map((_, idx) => fillWorldFrame(idx)),
				fps,
				cutoffHz,
				isVideo
			)
		: null;
	const triads: AnatomicalTriad[] = worldSmoothed ? buildTriads(worldSmoothed, fps) : [];
	const viewpoint =
		source === 'simulator'
			? defaultViewpointInfo('simulator')
			: classifyViewpoint(worldSmoothed, triads, smoothed, cameraView, videoAspect);

	// Use 3D anatomical triad projection for front, back, oblique, or turning videos
	const use3DProjection =
		worldSmoothed !== null &&
		triads.length === n &&
		(viewpoint.detectedView === 'front' ||
			viewpoint.detectedView === 'back' ||
			viewpoint.detectedView === 'oblique' ||
			viewpoint.isTurning ||
			cameraView === 'frontal' ||
			cameraView === 'posterior' ||
			cameraView === 'oblique');

	const spanSamples: number[] = [];
	const footOrientSamples: number[] = [];
	const footYSamples: number[] = [];

	for (const kp of smoothed) {
		const chainScale = isVideo ? estimateChainScale2D(kp, xAspect) : null;
		if (chainScale !== null) {
			spanSamples.push(chainScale);
		} else {
			const midShY = (kp.leftShoulder.y + kp.rightShoulder.y) / 2;
			const midAnkY = (kp.leftAnkle.y + kp.rightAnkle.y) / 2;
			const span = Math.abs(midAnkY - midShY);
			if (span > 0.05) spanSamples.push(span / 0.75);
		}

		footOrientSamples.push(kp.leftFootIndex.x - kp.leftHeel.x);
		footOrientSamples.push(kp.rightFootIndex.x - kp.rightHeel.x);

		footYSamples.push(kp.leftHeel.y, kp.rightHeel.y, kp.leftFootIndex.y, kp.rightFootIndex.y);
	}

	const uncalBodyScale = Math.max(0.08, median(spanSamples) || 0.6);
	const bodyScale =
		calDerived?.valid
			? calDerived.effectiveBodyScale
			: options.knownBodyScale && options.knownBodyScale > 0.08
				? options.knownBodyScale
				: uncalBodyScale;
	const groundY =
		options.knownGroundY !== undefined && Number.isFinite(options.knownGroundY)
			? options.knownGroundY
			: percentile(footYSamples, 98);

	// Per-frame smoothed local body scale for real videos so corridor perspective zoom
	// never inflates or shrinks cm-space foot heights.
	const rawLocalScales = smoothed.map((kp) => {
		if (isVideo) {
			const chain = estimateChainScale2D(kp, xAspect);
			if (chain !== null) return chain;
		}
		const midShY = (kp.leftShoulder.y + kp.rightShoulder.y) / 2;
		const midAnkY = (kp.leftAnkle.y + kp.rightAnkle.y) / 2;
		const s = Math.abs(midAnkY - midShY) / 0.75;
		return Number.isFinite(s) && s > 0.05 ? s : bodyScale;
	});
	const localScaleArr =
		source === 'video'
			? butterworthLowPassZeroPhase(rawLocalScales, fps, 0.8).map((s) =>
					Math.min(bodyScale * 2.2, Math.max(bodyScale * 0.45, s))
				)
			: rawLocalScales.map(() => bodyScale);

	// 3D world-space scale & ground plane (completely immune to perspective zoom!)
	const worldSpanSamples: number[] = [];
	const worldFootYSamples: number[] = [];
	if (worldSmoothed) {
		for (const wkp of worldSmoothed) {
			const chain3 = isVideo ? estimateChainScale3D(wkp) : null;
			if (chain3 !== null) {
				worldSpanSamples.push(chain3);
			} else {
				const midShY = (wkp.leftShoulder.y + wkp.rightShoulder.y) / 2;
				const midAnkY = (wkp.leftAnkle.y + wkp.rightAnkle.y) / 2;
				const span = Math.abs(midAnkY - midShY);
				if (span > 0.4) worldSpanSamples.push(span / 0.75);
			}
			worldFootYSamples.push(
				wkp.leftHeel.y,
				wkp.rightHeel.y,
				wkp.leftFootIndex.y,
				wkp.rightFootIndex.y
			);
		}
	}
	let worldBodyScale = isVideo
		? Math.max(0.85, Math.min(2.25, median(worldSpanSamples) || 1.65))
		: Math.max(1.15, median(worldSpanSamples) || 1.65);
	if (isVideo && calDerived?.valid) {
		const calScaleRatio = clamp(
			uncalBodyScale / Math.max(0.08, calDerived.effectiveBodyScale),
			0.55,
			1.85
		);
		worldBodyScale = Math.max(0.85, Math.min(2.25, worldBodyScale / calScaleRatio));
	}
	const worldGroundY = worldSmoothed ? percentile(worldFootYSamples, 98) : 0.85;

	// Per-foot rolling ground baselines cancel camera-elevation perspective offset between
	// near & far feet (side view) and suppress posterior 3D depth spikes.
	const floorHalfWin = Math.max(6, Math.round(fps * 1.4));
	const leftFloor2D =
		source === 'video'
			? computeRollingGroundFloor(
					smoothed.map((kp) => Math.max(kp.leftHeel.y, kp.leftFootIndex.y)),
					floorHalfWin,
					90
				)
			: [];
	const rightFloor2D =
		source === 'video'
			? computeRollingGroundFloor(
					smoothed.map((kp) => Math.max(kp.rightHeel.y, kp.rightFootIndex.y)),
					floorHalfWin,
					90
				)
			: [];
	const leftHeelFloor3D =
		source === 'video' && worldSmoothed
			? computeRobustRollingFloor3D(
					worldSmoothed.map((wkp) => wkp.leftHeel.y),
					floorHalfWin,
					worldBodyScale
				)
			: [];
	const rightHeelFloor3D =
		source === 'video' && worldSmoothed
			? computeRobustRollingFloor3D(
					worldSmoothed.map((wkp) => wkp.rightHeel.y),
					floorHalfWin,
					worldBodyScale
				)
			: [];
	const leftToeFloor3D =
		source === 'video' && worldSmoothed
			? computeRobustRollingFloor3D(
					worldSmoothed.map((wkp) => wkp.leftFootIndex.y),
					floorHalfWin,
					worldBodyScale
				)
			: [];
	const rightToeFloor3D =
		source === 'video' && worldSmoothed
			? computeRobustRollingFloor3D(
					worldSmoothed.map((wkp) => wkp.rightFootIndex.y),
					floorHalfWin,
					worldBodyScale
				)
			: [];

	const medFootOrient = median(footOrientSamples);
	const pelvisNetDx =
		(smoothed[n - 1].leftHip.x + smoothed[n - 1].rightHip.x) / 2 -
		(smoothed[0].leftHip.x + smoothed[0].rightHip.x) / 2;
	const walkingDir: 1 | -1 =
		Math.abs(medFootOrient) > 0.004 ? (medFootOrient >= 0 ? 1 : -1) : pelvisNetDx >= -0.001 ? 1 : -1;

	const pelvisXs = smoothed.map((kp) => (kp.leftHip.x + kp.rightHip.x) / 2);
	const com2DArr = smoothed.map((kp) => computeWholeBodyCom2D(kp));
	const com2DDispArr = hasTilt ? smoothedDisplay.map((kp) => computeWholeBodyCom2D(kp)) : com2DArr;
	const meanComY2D = mean(com2DArr.map((c) => c.y));
	const meanComX2D = mean(com2DArr.map((c) => c.x));
	const com3DArr = worldSmoothed ? worldSmoothed.map((wkp) => computeWholeBodyCom3D(wkp)) : null;
	const com3DFloorHeights =
		com3DArr && worldSmoothed
			? com3DArr.map((c, idx) => {
					const wkp = worldSmoothed[idx];
					const lowY = Math.max(
						wkp.leftHeel.y,
						wkp.rightHeel.y,
						wkp.leftFootIndex.y,
						wkp.rightFootIndex.y
					);
					return lowY - c.y;
				})
			: null;
	const meanCom3DHeight = com3DFloorHeights ? mean(com3DFloorHeights) : 0;
	const hasKnownPelvicTilt = rawFrames.some(
		(f) => f.pelvicTiltDeg !== undefined && Number.isFinite(f.pelvicTiltDeg)
	);
	// Compute median toe-minus-heel vertical offset on non-sagittal 3D videos so elevated
	// rear/front perspective (toe projecting above heel) doesn't peg ankle angles at +35°.
	let footDownOffsetL = 0;
	let footDownOffsetR = 0;
	if (use3DProjection && worldSmoothed && source === 'video' && viewpoint.effectivePlane !== 'sagittal') {
		const diffL: number[] = [];
		const diffR: number[] = [];
		for (const wkp of worldSmoothed) {
			if ((wkp.leftHeel.visibility ?? 1) >= 0.25 && (wkp.leftFootIndex.visibility ?? 1) >= 0.25) {
				diffL.push(wkp.leftFootIndex.y - wkp.leftHeel.y);
			}
			if ((wkp.rightHeel.visibility ?? 1) >= 0.25 && (wkp.rightFootIndex.visibility ?? 1) >= 0.25) {
				diffR.push(wkp.rightFootIndex.y - wkp.rightHeel.y);
			}
		}
		if (diffL.length > 0) footDownOffsetL = clamp(median(diffL), -0.08, 0.08);
		if (diffR.length > 0) footDownOffsetR = clamp(median(diffR), -0.08, 0.08);
	}

	let cumProgressPctH = 0;
	const rawFramesOut: GaitFrame[] = [];

	for (let i = 0; i < n; i++) {
		const kp = smoothed[i];
		const pelvis: Point2D = {
			x: (kp.leftHip.x + kp.rightHip.x) / 2,
			y: (kp.leftHip.y + kp.rightHip.y) / 2
		};
		const midShoulder: Point2D = {
			x: (kp.leftShoulder.x + kp.rightShoulder.x) / 2,
			y: (kp.leftShoulder.y + kp.rightShoulder.y) / 2
		};

		let trunkLean: number;
		let leftThigh: number;
		let rightThigh: number;
		let leftHip: number;
		let rightHip: number;
		let leftKnee: number;
		let rightKnee: number;
		let leftAnkle: number;
		let rightAnkle: number;
		let leftFootRel: Point2D;
		let rightFootRel: Point2D;
		let leftAnkleRel: Point2D;
		let rightAnkleRel: Point2D;
		let leftHeelRel: Point2D;
		let rightHeelRel: Point2D;
		let pelvicObliquityDeg: number;
		let lateralTrunkSwayDeg: number;
		let stepWidthPctH: number;
		let leftKneeValgusDeg: number;
		let rightKneeValgusDeg: number;
		// Pelvic tilt (simulated exact ISB reference or clinical estimate from trunk/thigh on video)
		const rawTilt = rawFrames[i].pelvicTiltDeg;
		const hasFrameTilt = rawTilt !== undefined && Number.isFinite(rawTilt);
		const pelvicTilt = hasFrameTilt ? rawTilt! : 9.5;

		let comVerticalPctH: number;
		let comLateralPctH: number;
		let pelvisWorldY: number;

		if (use3DProjection && worldSmoothed) {
			const wkp = worldSmoothed[i];
			const tr = triads[i];
			const wPelvis: Vec3 = {
				x: (wkp.leftHip.x + wkp.rightHip.x) / 2,
				y: (wkp.leftHip.y + wkp.rightHip.y) / 2,
				z: (wkp.leftHip.z + wkp.rightHip.z) / 2
			};
			const wMidSh: Vec3 = {
				x: (wkp.leftShoulder.x + wkp.rightShoulder.x) / 2,
				y: (wkp.leftShoulder.y + wkp.rightShoulder.y) / 2,
				z: (wkp.leftShoulder.z + wkp.rightShoulder.z) / 2
			};

			// Sagittal plane angles projected onto anatomical (forward, down)
			const dTrunk = sub3(wMidSh, wPelvis);
			trunkLean = Math.atan2(dot3(dTrunk, tr.forward), -dot3(dTrunk, tr.down)) * RAD2DEG;

			leftThigh = segAngleInPlane(wkp.leftHip, wkp.leftKnee, tr.forward, tr.down);
			const leftShank = segAngleInPlane(wkp.leftKnee, wkp.leftAnkle, tr.forward, tr.down);
			const leftFootAngle = (heel: Vec3, toe: Vec3, downOffset: number) => {
				const d = sub3(toe, heel);
				const fFwd = dot3(d, tr.forward);
				const fDown = dot3(d, tr.down) - downOffset;
				const minFootFwd = 0.13 * Math.max(0.5, heightCm / 100);
				const effFwd = source === 'video' ? Math.max(minFootFwd, fFwd) : fFwd;
				return Math.atan2(effFwd, fDown) * RAD2DEG;
			};
			const leftFoot = leftFootAngle(wkp.leftHeel, wkp.leftFootIndex, footDownOffsetL);

			rightThigh = segAngleInPlane(wkp.rightHip, wkp.rightKnee, tr.forward, tr.down);
			const rightShank = segAngleInPlane(wkp.rightKnee, wkp.rightAnkle, tr.forward, tr.down);
			const rightFoot = leftFootAngle(wkp.rightHeel, wkp.rightFootIndex, footDownOffsetR);

			leftHip = leftThigh + trunkLean;
			rightHip = rightThigh + trunkLean;
			const projLeftKnee = leftThigh - leftShank;
			const projRightKnee = rightThigh - rightShank;
			leftKnee =
				source === 'video'
					? computeHingeKnee3D(wkp.leftHip, wkp.leftKnee, wkp.leftAnkle, projLeftKnee)
					: projLeftKnee;
			rightKnee =
				source === 'video'
					? computeHingeKnee3D(wkp.rightHip, wkp.rightKnee, wkp.rightAnkle, projRightKnee)
					: projRightKnee;
			leftAnkle = wrapDeg180(leftFoot - leftShank - 90);
			rightAnkle = wrapDeg180(rightFoot - rightShank - 90);

			if (source === 'video') {
				leftHip = clamp(leftHip, -40, 95);
				rightHip = clamp(rightHip, -40, 95);
				leftKnee = clamp(leftKnee, -10, 125);
				rightKnee = clamp(rightKnee, -10, 125);
				leftAnkle = clamp(leftAnkle, -38, 35);
				rightAnkle = clamp(rightAnkle, -38, 35);
			}

			// In hip-centered MediaPipe worldLandmarks, anchor each foot to its own rolling
			// ground floor so perspective offset and posterior depth spikes can't blow up MTC/loop charts.
			const lowWorldY = Math.max(
				wkp.leftHeel.y,
				wkp.rightHeel.y,
				wkp.leftFootIndex.y,
				wkp.rightFootIndex.y
			);
			const lHeelFloor3 = leftHeelFloor3D[i] ?? lowWorldY;
			const rHeelFloor3 = rightHeelFloor3D[i] ?? lowWorldY;
			const lToeFloor3 = leftToeFloor3D[i] ?? lowWorldY;
			const rToeFloor3 = rightToeFloor3D[i] ?? lowWorldY;
			const lAnkleFloor3 = Math.max(lHeelFloor3, lToeFloor3);
			const rAnkleFloor3 = Math.max(rHeelFloor3, rToeFloor3);
			const toRel3 = (p: Vec3, floorY: number, maxPctH: number): Point2D => {
				const rawY = Math.max(0, ((floorY - p.y) / worldBodyScale) * 100);
				return {
					x: (dot3(sub3(p, wPelvis), tr.forward) / worldBodyScale) * 100,
					y: source === 'video' ? Math.min(maxPctH, rawY) : rawY
				};
			};
			leftFootRel = toRel3(wkp.leftFootIndex, lToeFloor3, 22);
			rightFootRel = toRel3(wkp.rightFootIndex, rToeFloor3, 22);
			leftAnkleRel = toRel3(wkp.leftAnkle, lAnkleFloor3, 28);
			rightAnkleRel = toRel3(wkp.rightAnkle, rAnkleFloor3, 28);
			leftHeelRel = toRel3(wkp.leftHeel, lHeelFloor3, 22);
			rightHeelRel = toRel3(wkp.rightHeel, rHeelFloor3, 22);

			// True 3D frontal plane metrics projected onto anatomical (right, down)
			const hipDiff = sub3(wkp.rightHip, wkp.leftHip);
			pelvicObliquityDeg =
				Math.atan2(dot3(hipDiff, tr.down), Math.max(1e-4, Math.abs(dot3(hipDiff, tr.right)))) *
				RAD2DEG;
			lateralTrunkSwayDeg =
				Math.atan2(dot3(dTrunk, tr.right), Math.max(1e-4, -dot3(dTrunk, tr.down))) * RAD2DEG;
			stepWidthPctH =
				(Math.abs(dot3(sub3(wkp.rightAnkle, wkp.leftAnkle), tr.right)) / worldBodyScale) * 100;
			leftKneeValgusDeg =
				segAngleInPlane(wkp.leftHip, wkp.leftKnee, tr.right, tr.down) -
				segAngleInPlane(wkp.leftKnee, wkp.leftAnkle, tr.right, tr.down);
			rightKneeValgusDeg =
				segAngleInPlane(wkp.rightKnee, wkp.rightAnkle, tr.right, tr.down) -
				segAngleInPlane(wkp.rightHip, wkp.rightKnee, tr.right, tr.down);

			// Winter 14-segment whole-body CoM vertical oscillation above contacting foot
			pelvisWorldY = (lowWorldY / worldBodyScale) * 100;
			comVerticalPctH = com3DFloorHeights
				? ((com3DFloorHeights[i] - meanCom3DHeight) / worldBodyScale) * 100
				: ((lowWorldY - worldGroundY) / worldBodyScale) * 100;
			comLateralPctH = (((com2DArr[i].x - meanComX2D) * xAspect * walkingDir) / bodyScale) * 100;
		} else {
			// High-precision 2D sagittal kinematics (simulator & pure side-view video)
			trunkLean =
				Math.atan2((midShoulder.x - pelvis.x) * xAspect * walkingDir, pelvis.y - midShoulder.y) *
				RAD2DEG;

			const frameScale = calDerived?.valid ? bodyScale : (localScaleArr[i] ?? bodyScale);
			const segAngle2DAspect = (prox: Point2D, dist: Point2D): number =>
				Math.atan2((dist.x - prox.x) * xAspect * walkingDir, dist.y - prox.y) * RAD2DEG;

			const footSegAngle2D = (heel: Point2D, toe: Point2D): number => {
				if (source !== 'video') return segmentAngleDeg(heel, toe, walkingDir);
				const fFwd = (toe.x - heel.x) * xAspect * walkingDir;
				const minFwd = 0.065 * frameScale;
				const effFwd = fFwd < minFwd * 0.5 ? Math.max(minFwd, Math.abs(fFwd)) : fFwd;
				return Math.atan2(effFwd, toe.y - heel.y) * RAD2DEG;
			};

			leftThigh = segAngle2DAspect(kp.leftHip, kp.leftKnee);
			const leftShank = segAngle2DAspect(kp.leftKnee, kp.leftAnkle);
			const leftFoot = footSegAngle2D(kp.leftHeel, kp.leftFootIndex);

			rightThigh = segAngle2DAspect(kp.rightHip, kp.rightKnee);
			const rightShank = segAngle2DAspect(kp.rightKnee, kp.rightAnkle);
			const rightFoot = footSegAngle2D(kp.rightHeel, kp.rightFootIndex);

			leftHip = leftThigh + trunkLean;
			rightHip = rightThigh + trunkLean;
			leftKnee = leftThigh - leftShank;
			rightKnee = rightThigh - rightShank;
			leftAnkle = wrapDeg180(leftFoot - leftShank - 90);
			rightAnkle = wrapDeg180(rightFoot - rightShank - 90);

			if (source === 'video') {
				leftHip = clamp(leftHip, -40, 95);
				rightHip = clamp(rightHip, -40, 95);
				leftKnee = clamp(leftKnee, -10, 125);
				rightKnee = clamp(rightKnee, -10, 125);
				leftAnkle = clamp(leftAnkle, -38, 35);
				rightAnkle = clamp(rightAnkle, -38, 35);
			}

			const lFloor2 = source === 'video' ? (leftFloor2D[i] ?? groundY) : groundY;
			const rFloor2 = source === 'video' ? (rightFloor2D[i] ?? groundY) : groundY;
			const toRel = (p: Point2D, floorY: number, maxPctH: number): Point2D => {
				const rawY = Math.max(0, ((floorY - p.y) / frameScale) * 100);
				return {
					x: (((p.x - pelvis.x) * xAspect * walkingDir) / frameScale) * 100,
					y: source === 'video' ? Math.min(maxPctH, rawY) : rawY
				};
			};
			leftFootRel = toRel(kp.leftFootIndex, lFloor2, 22);
			rightFootRel = toRel(kp.rightFootIndex, rFloor2, 22);
			leftAnkleRel = toRel(kp.leftAnkle, lFloor2, 28);
			rightAnkleRel = toRel(kp.rightAnkle, rFloor2, 28);
			leftHeelRel = toRel(kp.leftHeel, lFloor2, 22);
			rightHeelRel = toRel(kp.rightHeel, rFloor2, 22);

			// Compute frontal metrics from simulatedFrontal (sagittal simulator), 3D world, or 2D image
			const simF = rawFrames[i].simulatedFrontal;
			if (simF) {
				pelvicObliquityDeg = simF.pelvicObliquityDeg;
				lateralTrunkSwayDeg = simF.lateralTrunkSwayDeg;
				stepWidthPctH = simF.stepWidthPctH;
				leftKneeValgusDeg = 0;
				rightKneeValgusDeg = 0;
			} else if (worldSmoothed && triads.length === n) {
				const wkp = worldSmoothed[i];
				const tr = triads[i];
				const wPelvis: Vec3 = {
					x: (wkp.leftHip.x + wkp.rightHip.x) / 2,
					y: (wkp.leftHip.y + wkp.rightHip.y) / 2,
					z: (wkp.leftHip.z + wkp.rightHip.z) / 2
				};
				const wMidSh: Vec3 = {
					x: (wkp.leftShoulder.x + wkp.rightShoulder.x) / 2,
					y: (wkp.leftShoulder.y + wkp.rightShoulder.y) / 2,
					z: (wkp.leftShoulder.z + wkp.rightShoulder.z) / 2
				};
				const dTrunk = sub3(wMidSh, wPelvis);
				const hipDiff = sub3(wkp.rightHip, wkp.leftHip);
				pelvicObliquityDeg =
					Math.atan2(dot3(hipDiff, tr.down), Math.max(1e-4, Math.abs(dot3(hipDiff, tr.right)))) *
					RAD2DEG;
				lateralTrunkSwayDeg =
					Math.atan2(dot3(dTrunk, tr.right), Math.max(1e-4, -dot3(dTrunk, tr.down))) * RAD2DEG;
				stepWidthPctH =
					(Math.abs(dot3(sub3(wkp.rightAnkle, wkp.leftAnkle), tr.right)) / worldBodyScale) * 100;
				leftKneeValgusDeg = 0;
				rightKneeValgusDeg = 0;
			} else {
				const hipDx = (kp.rightHip.x - kp.leftHip.x) * xAspect;
				const hipDy = kp.rightHip.y - kp.leftHip.y;
				pelvicObliquityDeg =
					Math.abs(hipDx) > 1e-4 ? Math.atan2(hipDy, Math.abs(hipDx)) * RAD2DEG : 0;
				lateralTrunkSwayDeg =
					Math.atan2((midShoulder.x - pelvis.x) * xAspect, Math.max(1e-4, pelvis.y - midShoulder.y)) *
					RAD2DEG;
				stepWidthPctH = ((Math.abs(kp.leftAnkle.x - kp.rightAnkle.x) * xAspect) / bodyScale) * 100;
				leftKneeValgusDeg = 0;
				rightKneeValgusDeg = 0;
			}

			pelvisWorldY = ((groundY - pelvis.y) / bodyScale) * 100;
			comVerticalPctH = ((meanComY2D - com2DArr[i].y) / bodyScale) * 100;
			comLateralPctH = (((com2DArr[i].x - meanComX2D) * xAspect * walkingDir) / bodyScale) * 100;
		}

		if (rawFrames[i].worldProgressPctH !== undefined) {
			cumProgressPctH = rawFrames[i].worldProgressPctH!;
		} else if (i > 0) {
			const dxScale = calDerived?.valid ? bodyScale : (localScaleArr[i] ?? bodyScale);
			const dxPctH = use3DProjection
				? 0
				: (((pelvis.x - pelvisXs[i - 1]) * xAspect * walkingDir) / dxScale) * 100;
			const prevF = rawFramesOut[i - 1];
			const lLow = Math.min(leftFootRel.y, leftHeelRel.y);
			const rLow = Math.min(rightFootRel.y, rightHeelRel.y);
			const lMidX = (leftFootRel.x + leftHeelRel.x) * 0.5;
			const rMidX = (rightFootRel.x + rightHeelRel.x) * 0.5;
			const prevLMidX = (prevF.leftFootRel.x + prevF.leftHeelRel.x) * 0.5;
			const prevRMidX = (prevF.rightFootRel.x + prevF.rightHeelRel.x) * 0.5;
			const stThresh = use3DProjection ? 4.5 : 2.5;
			let lDelta = lLow < stThresh ? prevLMidX - lMidX : 0;
			let rDelta = rLow < stThresh ? prevRMidX - rMidX : 0;
			if (use3DProjection && lLow >= stThresh && rLow >= stThresh && Math.min(lLow, rLow) < 8.0) {
				if (lLow <= rLow) lDelta = prevLMidX - lMidX;
				else rDelta = prevRMidX - rMidX;
			}
			const rawStanceDelta = Math.max(lDelta, rDelta);
			const stanceDelta = clamp(rawStanceDelta, 0, 8.0);
			cumProgressPctH += Math.abs(dxPctH) > 0.2 ? Math.max(0, dxPctH) : stanceDelta;
		}

		const tc = rawFrames[i].terrainClearancePctH;
		if (tc) {
			leftFootRel = { x: leftFootRel.x, y: tc.leftToe };
			rightFootRel = { x: rightFootRel.x, y: tc.rightToe };
			leftHeelRel = { x: leftHeelRel.x, y: tc.leftHeel };
			rightHeelRel = { x: rightHeelRel.x, y: tc.rightHeel };
			leftAnkleRel = { x: leftAnkleRel.x, y: tc.leftAnkle };
			rightAnkleRel = { x: rightAnkleRel.x, y: tc.rightAnkle };
		}

		// Re-evaluate fallback pelvicTilt on video using final sagittal thigh angles
		const finalPelvicTilt = hasFrameTilt
			? pelvicTilt
			: Math.max(-5, Math.min(30, 9.5 + 0.22 * trunkLean + 0.06 * (leftThigh + rightThigh)));
		const lumbarAngle = trunkLean - (finalPelvicTilt - 10);
		const wfElev = rawFrames[i].worldFootElevPctH;
		const heightM = Math.max(0.5, heightCm / 100);
		const pose3D = {} as PoseKeypoints3D;
		const wkpFrame = worldSmoothed ? worldSmoothed[i] : undefined;

		if (wkpFrame && triads.length === n) {
			const tr = triads[i];
			const pelW: Vec3 = {
				x: (wkpFrame.leftHip.x + wkpFrame.rightHip.x) / 2,
				y: (wkpFrame.leftHip.y + wkpFrame.rightHip.y) / 2,
				z: (wkpFrame.leftHip.z + wkpFrame.rightHip.z) / 2
			};
			const rawWorldElev = rawFrames[i].worldElevationPctH;
			const floorDownY =
				tc && rawWorldElev !== undefined && Number.isFinite(rawWorldElev)
					? pelW.y + (rawWorldElev / 100) * heightM
					: source === 'video' && leftHeelFloor3D.length === n
						? Math.max(leftHeelFloor3D[i], rightHeelFloor3D[i], leftToeFloor3D[i], rightToeFloor3D[i])
						: worldGroundY;

			const worldToMetric = source === 'video' ? heightM / Math.max(0.85, worldBodyScale) : 1;
			for (const name of KEYPOINT_NAMES) {
				const pt = wkpFrame[name];
				const rel = sub3(pt, pelW);
				pose3D[name] = {
					x: clamp(dot3(rel, tr.forward) * worldToMetric, -1.1, 1.1),
					y: clamp((floorDownY - pt.y) * worldToMetric, -0.05, 2.25),
					z: clamp(dot3(rel, tr.right) * worldToMetric, -0.75, 0.75),
					visibility: pt.visibility
				};
			}

			let finalPose3D = pose3D;
			if (source === 'video') {
				finalPose3D = sanitizeVideoPose3D(pose3D, heightM);
				for (const name of KEYPOINT_NAMES) {
					pose3D[name] = finalPose3D[name];
				}
			}

			if (!tc) {
				let minFootY = Infinity;
				for (const fn of ['leftHeel', 'rightHeel', 'leftFootIndex', 'rightFootIndex'] as const) {
					const fp = pose3D[fn];
					if ((fp.visibility ?? 1) >= 0.2 && Number.isFinite(fp.y)) {
						minFootY = Math.min(minFootY, fp.y);
					}
				}
				if (Number.isFinite(minFootY) && minFootY < -0.015) {
					const shiftY = -minFootY;
					for (const name of KEYPOINT_NAMES) {
						pose3D[name].y += shiftY;
					}
				}
			}
		} else {
			const localScale = localScaleArr[i] || bodyScale;
			const halfStepM = clamp((stepWidthPctH / 100) * heightM * 0.5, 0.045, 0.14);
			for (const name of KEYPOINT_NAMES) {
				const p = kp[name];
				let zM = 0;
				if (name === 'leftShoulder') zM = -0.11 * heightM;
				else if (name === 'rightShoulder') zM = 0.11 * heightM;
				else if (name === 'leftElbow' || name === 'leftWrist') zM = -0.135 * heightM;
				else if (name === 'rightElbow' || name === 'rightWrist') zM = 0.135 * heightM;
				else if (name === 'leftHip') zM = -0.058 * heightM;
				else if (name === 'rightHip') zM = 0.058 * heightM;
				else if (name.startsWith('left')) zM = -halfStepM;
				else if (name.startsWith('right')) zM = halfStepM;

				pose3D[name] = {
					x: (((p.x - pelvis.x) * xAspect * walkingDir) / localScale) * heightM,
					y: ((groundY - p.y) / localScale) * heightM,
					z: zM,
					visibility: p.visibility
				};
			}
		}

		const kpDisp = smoothedDisplay[i];
		const displayPelvis: Point2D = {
			x: (kpDisp.leftHip.x + kpDisp.rightHip.x) / 2,
			y: (kpDisp.leftHip.y + kpDisp.rightHip.y) / 2
		};
		const displayMidShoulder: Point2D = {
			x: (kpDisp.leftShoulder.x + kpDisp.rightShoulder.x) / 2,
			y: (kpDisp.leftShoulder.y + kpDisp.rightShoulder.y) / 2
		};

		rawFramesOut.push({
			frameIndex: i,
			timeSec: rawFrames[i].timeSec,
			keypoints: kpDisp,
			worldKeypoints: wkpFrame,
			pose3D,
			pelvis: displayPelvis,
			midShoulder: displayMidShoulder,
			com: com2DDispArr[i],
			angles: {
				pelvicTilt: finalPelvicTilt,
				lumbarAngle,
				leftThigh,
				rightThigh,
				leftHip,
				rightHip,
				leftHipPelvic: leftThigh + (finalPelvicTilt - 10),
				rightHipPelvic: rightThigh + (finalPelvicTilt - 10),
				leftKnee,
				rightKnee,
				leftAnkle,
				rightAnkle,
				trunkLean
			},
			frontal: {
				pelvicObliquityDeg,
				lateralTrunkSwayDeg,
				stepWidthPctH,
				leftKneeValgusDeg,
				rightKneeValgusDeg
			},
			leftFootRel,
			rightFootRel,
			leftAnkleRel,
			rightAnkleRel,
			leftHeelRel,
			rightHeelRel,
			leftWorldFoot: {
				x: cumProgressPctH + leftFootRel.x,
				y: wfElev ? wfElev.leftToe : leftFootRel.y
			},
			rightWorldFoot: {
				x: cumProgressPctH + rightFootRel.x,
				y: wfElev ? wfElev.rightToe : rightFootRel.y
			},
			pelvisWorld: {
				x: cumProgressPctH,
				y: rawFrames[i].worldElevationPctH ?? pelvisWorldY
			},
			comVerticalPctH,
			comLateralPctH,
			leftStance: leftFootRel.y < 1.6 || leftHeelRel.y < 1.6,
			rightStance: rightFootRel.y < 1.6 || rightHeelRel.y < 1.6,
			leftCyclePct: null,
			rightCyclePct: null,
			leftPhase: null,
			rightPhase: null,
			leftStairPhase: null,
			rightStairPhase: null,
			cameraElevPctH: rawFrames[i].cameraElevPctH
		});
	}

	const events =
		options.knownEvents && options.knownEvents.length > 0
			? [...options.knownEvents].sort((a, b) => a.frameIndex - b.frameIndex || a.side.localeCompare(b.side))
			: detectEventsClinical(rawFramesOut, fps, source);

	const annotateSide = (side: LimbSide) => {
		const sideEvents = events
			.filter((e) => e.side === side)
			.sort((a, b) => a.frameIndex - b.frameIndex);
		const hsEvents = sideEvents.filter((e) => e.type === 'HS');

		if (sideEvents.length >= 2) {
			let inStance = sideEvents[0].type === 'TO';
			let evPtr = 0;
			for (let i = 0; i < n; i++) {
				while (evPtr < sideEvents.length && sideEvents[evPtr].frameIndex <= i) {
					inStance = sideEvents[evPtr].type === 'HS';
					evPtr++;
				}
				if (side === 'left') rawFramesOut[i].leftStance = inStance;
				else rawFramesOut[i].rightStance = inStance;
			}
		}

		const toeOffPcts: number[] = [];
		for (let c = 0; c < hsEvents.length - 1; c++) {
			const start = hsEvents[c].frameIndex;
			const end = hsEvents[c + 1].frameIndex;
			const span = end - start;
			if (span < 4) continue;
			for (let i = start; i <= end; i++) {
				const pct = ((i - start) / span) * 100;
				const ph = getRanchoPhase(pct)?.id ?? null;
				const sph = getStairPhase(pct)?.id ?? null;
				if (side === 'left') {
					rawFramesOut[i].leftCyclePct = pct;
					rawFramesOut[i].leftPhase = ph;
					rawFramesOut[i].leftStairPhase = sph;
				} else {
					rawFramesOut[i].rightCyclePct = pct;
					rawFramesOut[i].rightPhase = ph;
					rawFramesOut[i].rightStairPhase = sph;
				}
			}
			const innerTo = sideEvents.find(
				(e) => e.type === 'TO' && e.frameIndex > start && e.frameIndex < end
			);
			if (innerTo) {
				toeOffPcts.push(((innerTo.frameIndex - start) / span) * 100);
			}
		}

		return {
			hsEvents,
			meanToeOffPct: toeOffPcts.length > 0 ? mean(toeOffPcts) : 60
		};
	};

	const leftMeta = annotateSide('left');
	const rightMeta = annotateSide('right');
	const leftHS = leftMeta.hsEvents;
	const rightHS = rightMeta.hsEvents;

	const turningMask = rawFramesOut.map(
		(_, i) => source === 'video' && triads.length === n && triads[i].turnRateDegPerSec > 38
	);
	const isTurnContaminated = (start: number, end: number): boolean => {
		if (source !== 'video' || end <= start) return false;
		let turnFrames = 0;
		const total = end - start + 1;
		for (let i = Math.max(0, start); i <= Math.min(n - 1, end); i++) {
			if (turningMask[i]) turnFrames++;
		}
		return turnFrames / total > 0.35;
	};

	const computeSideCurves = (side: LimbSide, hsList: GaitEvent[]) => {
		const hipCycles: number[][] = [];
		const kneeCycles: number[][] = [];
		const ankleCycles: number[][] = [];
		const toeHeightCyclesCm: number[][] = [];
		const footLoopCycles: Point2D[][] = [];
		const ankleLoopCycles: Point2D[][] = [];

		const rawCandidates: Array<{ start: number; end: number; span: number }> = [];
		for (let c = 0; c < hsList.length - 1; c++) {
			const start = hsList[c].frameIndex;
			const end = hsList[c + 1].frameIndex;
			const span = end - start;
			if (span < Math.max(8, Math.round(fps * 0.42))) continue;
			rawCandidates.push({ start, end, span });
		}

		// Exclude rapid turning cycles first, then outlier pause durations on real video
		let validCandidates = rawCandidates;
		if (source === 'video') {
			const steady = rawCandidates.filter((cand) => !isTurnContaminated(cand.start, cand.end));
			if (steady.length > 0) validCandidates = steady;
			if (validCandidates.length >= 3) {
				const medDur = median(validCandidates.map((cand) => cand.span));
				const filtered = validCandidates.filter(
					(cand) => cand.span >= medDur * 0.55 && cand.span <= medDur * 1.65
				);
				if (filtered.length > 0) validCandidates = filtered;
			}
		}

		for (const { start, end } of validCandidates) {
			const slice = rawFramesOut.slice(start, end + 1);
			hipCycles.push(
				resampleTo101(slice.map((f) => (side === 'left' ? f.angles.leftHip : f.angles.rightHip)))
			);
			kneeCycles.push(
				resampleTo101(slice.map((f) => (side === 'left' ? f.angles.leftKnee : f.angles.rightKnee)))
			);
			ankleCycles.push(
				resampleTo101(
					slice.map((f) => (side === 'left' ? f.angles.leftAnkle : f.angles.rightAnkle))
				)
			);
			toeHeightCyclesCm.push(
				resampleTo101(
					slice.map((f) => ((side === 'left' ? f.leftFootRel.y : f.rightFootRel.y) / 100) * heightCm)
				)
			);
			footLoopCycles.push(
				resampleLoop101(slice.map((f) => (side === 'left' ? f.leftFootRel : f.rightFootRel)))
			);
			ankleLoopCycles.push(
				resampleLoop101(slice.map((f) => (side === 'left' ? f.leftAnkleRel : f.rightAnkleRel)))
			);
		}

		const avgSeries = (cycles: number[][]) => {
			if (cycles.length === 0) return Array(101).fill(0);
			return Array.from({ length: 101 }, (_, i) => mean(cycles.map((c) => c[i])));
		};
		const avgLoop = (cycles: Point2D[][]) => {
			if (cycles.length === 0) return [];
			return Array.from({ length: 101 }, (_, i) => ({
				x: mean(cycles.map((c) => c[i].x)),
				y: mean(cycles.map((c) => c[i].y))
			}));
		};

		return {
			hip: avgSeries(hipCycles),
			knee: avgSeries(kneeCycles),
			ankle: avgSeries(ankleCycles),
			toeHeightCm: avgSeries(toeHeightCyclesCm),
			footLoop: avgLoop(footLoopCycles),
			ankleLoop: avgLoop(ankleLoopCycles),
			count: hipCycles.length
		};
	};

	const leftAvg = computeSideCurves('left', leftHS);
	const rightAvg = computeSideCurves('right', rightHS);

	const cycleCurves: GaitCycleCurves = {
		leftHip: leftAvg.hip,
		rightHip: rightAvg.hip,
		leftKnee: leftAvg.knee,
		rightKnee: rightAvg.knee,
		leftAnkle: leftAvg.ankle,
		rightAnkle: rightAvg.ankle,
		leftFootLoop: leftAvg.footLoop,
		rightFootLoop: rightAvg.footLoop,
		leftAnkleLoop: leftAvg.ankleLoop,
		rightAnkleLoop: rightAvg.ankleLoop,
		leftToeHeightCm: leftAvg.toeHeightCm,
		rightToeHeightCm: rightAvg.toeHeightCm,
		leftToeOffPct: leftMeta.meanToeOffPct,
		rightToeOffPct: rightMeta.meanToeOffPct,
		leftCycleCount: leftAvg.count,
		rightCycleCount: rightAvg.count
	};

	// Temporal parameters across complete cycles (prefer steady non-turning intervals on video)
	const allHS = [...leftHS, ...rightHS].sort((a, b) => a.timeSec - b.timeSec);
	const rawStepIntervals: Array<{ dt: number; steady: boolean }> = [];
	for (let i = 1; i < allHS.length; i++) {
		const dt = allHS[i].timeSec - allHS[i - 1].timeSec;
		if (dt >= 0.22 && dt <= 1.8 && allHS[i].side !== allHS[i - 1].side) {
			rawStepIntervals.push({
				dt,
				steady: !isTurnContaminated(allHS[i - 1].frameIndex, allHS[i].frameIndex)
			});
		}
	}
	const steadySteps = rawStepIntervals.filter((s) => s.steady).map((s) => s.dt);
	const stepIntervals =
		source === 'video' && steadySteps.length > 0
			? steadySteps
			: rawStepIntervals.map((s) => s.dt);

	const rawStrideEntries: Array<{ dt: number; dist: number; steady: boolean }> = [];
	for (const list of [leftHS, rightHS]) {
		for (let i = 1; i < list.length; i++) {
			const dt = list[i].timeSec - list[i - 1].timeSec;
			if (dt >= 0.42 && dt <= 3.0) {
				const dist =
					rawFramesOut[list[i].frameIndex].pelvisWorld.x -
					rawFramesOut[list[i - 1].frameIndex].pelvisWorld.x;
				rawStrideEntries.push({
					dt,
					dist,
					steady: !isTurnContaminated(list[i - 1].frameIndex, list[i].frameIndex)
				});
			}
		}
	}
	const steadyStrideEntries =
		source === 'video' && rawStrideEntries.some((s) => s.steady)
			? rawStrideEntries.filter((s) => s.steady)
			: rawStrideEntries;
	const strideIntervals = steadyStrideEntries.map((s) => s.dt);
	const strideLengthsPctH = steadyStrideEntries.map((s) => s.dist).filter((d) => d > 5);

	const trimMedianVideo = (vals: number[]) => {
		if (source !== 'video' || vals.length < 3) return vals;
		const med = median(vals);
		const trimmed = vals.filter((v) => v >= med * 0.55 && v <= med * 1.65);
		return trimmed.length > 0 ? trimmed : vals;
	};
	const cadenceSteps = trimMedianVideo(stepIntervals);
	const meanStrides = trimMedianVideo(strideIntervals);

	const cadenceSpm = cadenceSteps.length > 0 ? 60 / mean(cadenceSteps) : 0;
	const meanStrideSec = meanStrides.length > 0 ? mean(meanStrides) : 0;
	const strideTimeVariabilityCv =
		strideIntervals.length >= 2 ? (stdDev(strideIntervals) / mean(strideIntervals)) * 100 : 0;

	let strideLengthPctH = strideLengthsPctH.length > 0 ? mean(strideLengthsPctH) : 0;
	const rawLeftStepCheck =
		leftHS.length > 0
			? rawFramesOut
					.filter((_, idx) => leftHS.some((h) => h.frameIndex === idx))
					.map((f) => Math.abs(f.leftHeelRel.x - f.rightHeelRel.x))
					.filter((v) => v > 4)
			: [];
	const rawRightStepCheck =
		rightHS.length > 0
			? rawFramesOut
					.filter((_, idx) => rightHS.some((h) => h.frameIndex === idx))
					.map((f) => Math.abs(f.leftHeelRel.x - f.rightHeelRel.x))
					.filter((v) => v > 4)
			: [];
	if (
		source === 'video' &&
		use3DProjection &&
		rawFrames[0]?.worldProgressPctH === undefined &&
		rawLeftStepCheck.length > 0 &&
		rawRightStepCheck.length > 0
	) {
		const estSum = mean(rawLeftStepCheck) + mean(rawRightStepCheck);
		if (estSum > 20 && strideLengthPctH < estSum * 0.72) {
			strideLengthPctH = estSum;
		}
	}
	const strideLengthCm = (strideLengthPctH / 100) * heightCm;
	const gaitSpeedMs = meanStrideSec > 0 ? strideLengthCm / 100 / meanStrideSec : 0;
	const effectiveSlopeDeg = getEffectiveSlopeDeg(options.terrain);
	const verticalSpeedMs =
		options.terrain && options.terrain.type !== 'level' && n >= 2
			? (() => {
					const el0 = rawFrames[0].worldElevationPctH ?? 0;
					const el1 = rawFrames[n - 1].worldElevationPctH ?? 0;
					const dt = Math.max(1e-3, rawFrames[n - 1].timeSec - rawFrames[0].timeSec);
					return ((el1 - el0) / 100) * (heightCm / 100) / dt;
				})()
			: 0;

	// Step lengths measured from contralateral-to-ipsilateral world heel progression at each HS
	const rawLeftSteps: Array<{ span: number; steady: boolean }> = [];
	const rawRightSteps: Array<{ span: number; steady: boolean }> = [];
	for (let i = 0; i < allHS.length; i++) {
		const hs = allHS[i];
		const f = rawFramesOut[hs.frameIndex];
		const span = Math.abs(f.leftHeelRel.x - f.rightHeelRel.x);
		if (span > 4) {
			const entry = { span, steady: !turningMask[hs.frameIndex] };
			if (hs.side === 'left') rawLeftSteps.push(entry);
			else rawRightSteps.push(entry);
		}
	}
	const pickSteps = (list: Array<{ span: number; steady: boolean }>) => {
		const st = list.filter((e) => e.steady).map((e) => e.span);
		return source === 'video' && st.length > 0 ? st : list.map((e) => e.span);
	};
	const leftStepLengthsPctH = pickSteps(rawLeftSteps);
	const rightStepLengthsPctH = pickSteps(rawRightSteps);
	const allStepLens = [...leftStepLengthsPctH, ...rightStepLengthsPctH];
	const stepLengthVariabilityCv =
		allStepLens.length >= 3 ? (stdDev(allStepLens) / mean(allStepLens)) * 100 : 0;

	// Reconcile step length scale slightly to ensure L + R matches world stride progression cleanly
	const rawLeftStep = leftStepLengthsPctH.length > 0 ? mean(leftStepLengthsPctH) : strideLengthPctH / 2;
	const rawRightStep = rightStepLengthsPctH.length > 0 ? mean(rightStepLengthsPctH) : strideLengthPctH / 2;
	const stepSum = rawLeftStep + rawRightStep;
	const stepNormFactor =
		strideLengthPctH > 10 && stepSum > 10 ? strideLengthPctH / stepSum : 1;

	const leftStepLengthPctH = rawLeftStep * stepNormFactor;
	const rightStepLengthPctH = rawRightStep * stepNormFactor;
	const leftStepLengthCm = (leftStepLengthPctH / 100) * heightCm;
	const rightStepLengthCm = (rightStepLengthPctH / 100) * heightCm;

	// Support phases over overlapping complete cycles (SingleL + SingleR + DoubleSupport = 100%)
	const dsStart =
		leftHS.length >= 2 && rightHS.length >= 2
			? Math.max(leftHS[0].frameIndex, rightHS[0].frameIndex)
			: 0;
	const dsEnd =
		leftHS.length >= 2 && rightHS.length >= 2
			? Math.min(leftHS[leftHS.length - 1].frameIndex, rightHS[rightHS.length - 1].frameIndex)
			: n;

	const computeCycleStancePct = (hsList: GaitEvent[], side: LimbSide): number => {
		if (hsList.length < 2) {
			return (
				(rawFramesOut.filter((f) => (side === 'left' ? f.leftStance : f.rightStance)).length / n) *
				100
			);
		}
		const start = hsList[0].frameIndex;
		const end = hsList[hsList.length - 1].frameIndex;
		let stanceCount = 0;
		for (let i = start; i < end; i++) {
			if (side === 'left' ? rawFramesOut[i].leftStance : rawFramesOut[i].rightStance) stanceCount++;
		}
		return (stanceCount / Math.max(1, end - start)) * 100;
	};

	const leftStancePct = computeCycleStancePct(leftHS, 'left');
	const rightStancePct = computeCycleStancePct(rightHS, 'right');
	const leftSwingPct = Math.max(0, 100 - leftStancePct);
	const rightSwingPct = Math.max(0, 100 - rightStancePct);

	let doubleSupportPct = 0;
	let leftSingleSupportPct = 0;
	let rightSingleSupportPct = 0;
	if (leftHS.length >= 2 && rightHS.length >= 2) {
		// Exact clinical identity (Perry & Burnfield):
		// Left Single Support = Right Swing, Right Single Support = Left Swing,
		// Double Support = 100% - (Left Single + Right Single) = Left Stance + Right Stance - 100%.
		leftSingleSupportPct = rightSwingPct;
		rightSingleSupportPct = leftSwingPct;
		doubleSupportPct = Math.max(0, 100 - leftSingleSupportPct - rightSingleSupportPct);
	} else if (dsEnd > dsStart) {
		let ds = 0;
		let sl = 0;
		let sr = 0;
		const totalSpan = dsEnd - dsStart;
		for (let i = dsStart; i < dsEnd; i++) {
			const ls = rawFramesOut[i].leftStance;
			const rs = rawFramesOut[i].rightStance;
			if (ls && rs) ds++;
			else if (ls && !rs) sl++;
			else if (!ls && rs) sr++;
		}
		doubleSupportPct = (ds / totalSpan) * 100;
		leftSingleSupportPct = (sl / totalSpan) * 100;
		rightSingleSupportPct = (sr / totalSpan) * 100;
	}

	// True Mid-Swing Minimum Toe Clearance (MTC)
	const leftMtcPctH = computeMidSwingMtcPctH(rawFramesOut, events, 'left', source, fps);
	const rightMtcPctH = computeMidSwingMtcPctH(rawFramesOut, events, 'right', source, fps);
	const leftMtcCm = (leftMtcPctH / 100) * heightCm;
	const rightMtcCm = (rightMtcPctH / 100) * heightCm;

	const leftPeakToeClearancePctH = percentile(rawFramesOut.map((f) => f.leftFootRel.y), 98);
	const rightPeakToeClearancePctH = percentile(rawFramesOut.map((f) => f.rightFootRel.y), 98);
	const leftPeakToeHeightCm = (leftPeakToeClearancePctH / 100) * heightCm;
	const rightPeakToeHeightCm = (rightPeakToeClearancePctH / 100) * heightCm;

	// ROM & key angle milestones
	const rom = (arr: number[], count: number) =>
		count > 0 ? Math.max(...arr) - Math.min(...arr) : 0;

	const leftHipRomDeg = rom(cycleCurves.leftHip, cycleCurves.leftCycleCount);
	const rightHipRomDeg = rom(cycleCurves.rightHip, cycleCurves.rightCycleCount);
	const leftKneeRomDeg = rom(cycleCurves.leftKnee, cycleCurves.leftCycleCount);
	const rightKneeRomDeg = rom(cycleCurves.rightKnee, cycleCurves.rightCycleCount);
	const leftAnkleRomDeg = rom(cycleCurves.leftAnkle, cycleCurves.leftCycleCount);
	const rightAnkleRomDeg = rom(cycleCurves.rightAnkle, cycleCurves.rightCycleCount);

	const leftPeakKneeFlexDeg =
		cycleCurves.leftCycleCount > 0
			? Math.max(...cycleCurves.leftKnee)
			: percentile(rawFramesOut.map((f) => f.angles.leftKnee), 97);
	const rightPeakKneeFlexDeg =
		cycleCurves.rightCycleCount > 0
			? Math.max(...cycleCurves.rightKnee)
			: percentile(rawFramesOut.map((f) => f.angles.rightKnee), 97);

	const leftMinKneeStanceDeg =
		cycleCurves.leftCycleCount > 0 ? Math.min(...cycleCurves.leftKnee.slice(0, 46)) : 0;
	const rightMinKneeStanceDeg =
		cycleCurves.rightCycleCount > 0 ? Math.min(...cycleCurves.rightKnee.slice(0, 46)) : 0;

	const leftMinAnkleDeg =
		cycleCurves.leftCycleCount > 0
			? Math.min(...cycleCurves.leftAnkle)
			: percentile(rawFramesOut.map((f) => f.angles.leftAnkle), 3);
	const rightMinAnkleDeg =
		cycleCurves.rightCycleCount > 0
			? Math.min(...cycleCurves.rightAnkle)
			: percentile(rawFramesOut.map((f) => f.angles.rightAnkle), 3);

	const stanceSymmetryPct = robinsonSymmetryIndex(leftStancePct, rightStancePct);
	const stepSymmetryPct = robinsonSymmetryIndex(leftStepLengthPctH, rightStepLengthPctH);
	const kneeSymmetryPct = robinsonSymmetryIndex(leftPeakKneeFlexDeg, rightPeakKneeFlexDeg);
	const symmetryIndexPct = mean([stanceSymmetryPct, stepSymmetryPct, kneeSymmetryPct]);

	const comVals = rawFramesOut.map((f) => f.comVerticalPctH);
	const comVerticalRangePctH = percentile(comVals, 98) - percentile(comVals, 2);
	const comVerticalRangeCm = (comVerticalRangePctH / 100) * heightCm;
	const meanTrunkLeanDeg = mean(rawFramesOut.map((f) => f.angles.trunkLean));

	// Frontal summaries
	const obliqVals = rawFramesOut.map((f) => f.frontal.pelvicObliquityDeg);
	const swayVals = rawFramesOut.map((f) => f.frontal.lateralTrunkSwayDeg);
	const widthVals = rawFramesOut.map((f) => f.frontal.stepWidthPctH);

	const frontal = {
		pelvicObliquityRangeDeg: percentile(obliqVals, 95) - percentile(obliqVals, 5),
		trunkSwayRangeDeg: percentile(swayVals, 95) - percentile(swayVals, 5),
		meanStepWidthCm: (mean(widthVals) / 100) * heightCm
	};

	// Hof (1996) dimensionless Froude normalization & BMI-scaled knee load index
	const G = 9.80665;
	const legLengthM = options.anthropometry
		? (options.anthropometry.thighCm +
				options.anthropometry.shankCm +
				heightCm * WINTER_RATIOS.ankleHeight) /
			100
		: (heightCm * 0.53) / 100;
	const safeL = Math.max(0.3, legLengthM);
	const sqrtGL = Math.sqrt(G * safeL);
	const dimensionlessSpeed = gaitSpeedMs / sqrtGL;
	const froudeNumber = (gaitSpeedMs * gaitSpeedMs) / (G * safeL);
	const dimensionlessStride = strideLengthCm / 100 / safeL;
	const dimensionlessCadence = (cadenceSpm / 60) * Math.sqrt(safeL / G);
	const bmi = computeBmi(options.demographics?.weightKg, heightCm);
	const bmiCategoryKo = getBmiCategoryKo(bmi)?.label ?? null;
	const idealMassKg = 22 * Math.pow(heightCm / 100, 2);
	const relativeKneeLoadFactor =
		options.demographics?.weightKg && gaitSpeedMs > 0
			? (options.demographics.weightKg / idealMassKg) *
				Math.pow(Math.max(0.5, gaitSpeedMs) / 1.35, 0.35)
			: null;

	const hof = {
		legLengthM,
		froudeNumber,
		dimensionlessSpeed,
		dimensionlessStride,
		dimensionlessCadence,
		bmi,
		bmiCategoryKo,
		relativeKneeLoadFactor
	};

	const kinetics = estimateGaitKinetics({
		comVerticalPctH: rawFramesOut.map((f) => f.comVerticalPctH),
		leftStance: rawFramesOut.map((f) => f.leftStance),
		rightStance: rawFramesOut.map((f) => f.rightStance),
		leftCyclePct: rawFramesOut.map((f) => f.leftCyclePct),
		rightCyclePct: rawFramesOut.map((f) => f.rightCyclePct),
		leftToeOffPct: cycleCurves.leftToeOffPct,
		rightToeOffPct: cycleCurves.rightToeOffPct,
		fps,
		heightCm,
		gaitSpeedMs,
		terrainType: options.terrain?.type,
		effectiveSlopeDeg
	});
	for (let i = 0; i < rawFramesOut.length; i++) {
		rawFramesOut[i].grf = kinetics.framesGrf[i];
	}

	const baseMetrics: Omit<GaitMetricsSummary, 'findings'> = {
		gaitSpeedMs,
		cadenceSpm,
		strideLengthCm,
		strideLengthPctH,
		leftStepLengthCm,
		rightStepLengthCm,
		leftStepLengthPctH,
		rightStepLengthPctH,
		leftStancePct,
		rightStancePct,
		leftSwingPct,
		rightSwingPct,
		leftSingleSupportPct,
		rightSingleSupportPct,
		doubleSupportPct,
		leftMtcCm,
		rightMtcCm,
		leftMtcPctH,
		rightMtcPctH,
		leftPeakToeClearancePctH,
		rightPeakToeClearancePctH,
		leftPeakToeHeightCm,
		rightPeakToeHeightCm,
		leftHipRomDeg,
		rightHipRomDeg,
		leftKneeRomDeg,
		rightKneeRomDeg,
		leftAnkleRomDeg,
		rightAnkleRomDeg,
		leftPeakKneeFlexDeg,
		rightPeakKneeFlexDeg,
		leftMinKneeStanceDeg,
		rightMinKneeStanceDeg,
		leftMinAnkleDeg,
		rightMinAnkleDeg,
		symmetryIndexPct,
		stanceSymmetryPct,
		stepSymmetryPct,
		kneeSymmetryPct,
		strideTimeVariabilityCv,
		stepLengthVariabilityCv,
		meanTrunkLeanDeg,
		comVerticalRangeCm,
		comVerticalRangePctH,
		verticalSpeedMs,
		effectiveSlopeDeg,
		frontal,
		hof,
		kinetics: kinetics.summary
	};

	const durationSec = rawFrames[n - 1].timeSec - rawFrames[0].timeSec + 1 / fps;
	const validFrameRatio = validCount / n;
	const finalMetrics: GaitMetricsSummary = {
		...baseMetrics,
		findings: buildFindings(baseMetrics, options.terrain, options.demographics, heightCm)
	};
	const inference = inferGaitDisorders({
		metrics: finalMetrics,
		cycleCurves,
		heightCm,
		validFrameRatio,
		viewpoint,
		demographics: options.demographics,
		terrain: options.terrain
	});

	return {
		source,
		presetId: options.presetId,
		terrain: options.terrain,
		demographics: options.demographics,
		inference,
		biomechanicsMeta: {
			hipReference: hasKnownPelvicTilt ? 'trunk_relative' : 'trunk_monocular',
			pelvicHipAvailable: true,
			gpsVariant: 'sagittal_6gvs',
			comModel: 'winter_14seg',
			grfMethod: 'com_newton_proxy'
		},
		cameraView,
		viewpoint,
		anthropometry: options.anthropometry,
		heightCm,
		fps,
		durationSec,
		walkingDir,
		bodyScale,
		groundY,
		frames: rawFramesOut,
		events,
		cycleCurves,
		metrics: finalMetrics,
		videoWidth: options.videoWidth,
		videoHeight: options.videoHeight,
		validFrameRatio,
		calibration: calDerived?.valid
			? {
					knownDistanceM: options.floorCalibration!.knownDistanceM,
					horizonTiltDeg: calDerived.horizonTiltDeg,
					metersPerPx: calDerived.metersPerPx
				}
			: null
	};
}
