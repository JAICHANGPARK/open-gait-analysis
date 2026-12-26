import { detectWebGpuSupport, downloadModelBytes, type DownloadProgress } from './modelStore';
import type {
	Landmark2D,
	Landmark3D,
	PoseKeypoints,
	PoseKeypoints3D,
	RawPoseFrame
} from './types';

export const RTMW3D_W = 288;
export const RTMW3D_H = 384;
const RTMW3D_MEAN = [123.675, 116.28, 103.53] as const;
const RTMW3D_STD = [58.395, 57.12, 57.375] as const;

export interface PersonBBox {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

export interface CropRect {
	cx: number;
	cy: number;
	cropW: number;
	cropH: number;
}

export interface Rtmw3dExtractOptions {
	maxDurationSec?: number;
	sampleFps?: number;
	heightCm?: number;
	onProgress?: (pct: number, statusText: string) => void;
	onDownloadProgress?: (progress: DownloadProgress) => void;
	signal?: AbortSignal;
	selectBestPose?: (
		candidates2D: Array<Array<{ x: number; y: number; visibility?: number }>>,
		padTop: number,
		drawH: number,
		canvasH: number,
		state: { pelvis: { x: number; y: number } | null; bodyH: number | null; missed: number }
	) => number;
}

export interface Rtmw3dExtractResult {
	frames: RawPoseFrame[];
	fps: number;
	durationSec: number;
	width: number;
	height: number;
	backend: 'webgpu' | 'wasm';
}

/**
 * Computes a 3:4 (288:384) person crop rectangle in image pixel space.
 * When `webgpuSafeCrop` is true, maps the person bbox into the upper safe band
 * (y ≈ 18..250 px) to avoid upstream onnxruntime-web WebGPU ArgMax Y-truncation at 287.5 px.
 */
export function computePersonCropRect(
	bbox: PersonBBox | null,
	videoW: number,
	videoH: number,
	padScale = 1.32,
	webgpuSafeCrop = false
): CropRect {
	const aspect = RTMW3D_W / RTMW3D_H; // 0.75
	const safeW = Math.max(1, videoW);
	const safeH = Math.max(1, videoH);

	if (webgpuSafeCrop) {
		const b =
			bbox && bbox.maxX > bbox.minX && bbox.maxY > bbox.minY
				? bbox
				: { minX: safeW * 0.12, minY: safeH * 0.04, maxX: safeW * 0.88, maxY: safeH * 0.96 };
		const bw = Math.max(48, b.maxX - b.minX);
		const bh = Math.max(64, b.maxY - b.minY);
		const cx = (b.minX + b.maxX) * 0.5;
		let cropH = bh * (RTMW3D_H / 232);
		let cropW = Math.max(bw * padScale, cropH * aspect);
		if (cropW / cropH > aspect) cropH = cropW / aspect;
		else cropW = cropH * aspect;
		const originY = b.minY - (18 / RTMW3D_H) * cropH;
		return { cx, cy: originY + cropH * 0.5, cropW, cropH };
	}

	if (!bbox || bbox.maxX <= bbox.minX || bbox.maxY <= bbox.minY) {
		let cropW = safeW * 0.8;
		let cropH = safeH * 0.96;
		if (cropW / cropH > aspect) cropH = cropW / aspect;
		else cropW = cropH * aspect;
		return { cx: safeW * 0.5, cy: safeH * 0.5, cropW, cropH };
	}

	const cx = (bbox.minX + bbox.maxX) * 0.5;
	const cy = (bbox.minY + bbox.maxY) * 0.5;
	let cropW = Math.max(48, (bbox.maxX - bbox.minX) * padScale);
	let cropH = Math.max(64, (bbox.maxY - bbox.minY) * padScale);
	if (cropW / cropH > aspect) cropH = cropW / aspect;
	else cropW = cropH * aspect;
	return { cx, cy, cropW, cropH };
}

/**
 * Converts an RGBA crop buffer to NCHW float32 tensor [1, 3, H, W] using ImageNet RGB mean/std.
 */
export function rgbaToRtmw3dTensor(
	rgba: Uint8ClampedArray,
	width = RTMW3D_W,
	height = RTMW3D_H
): Float32Array {
	const plane = width * height;
	const out = new Float32Array(plane * 3);
	for (let i = 0; i < plane; i++) {
		const base = i * 4;
		out[i] = (rgba[base] - RTMW3D_MEAN[0]) / RTMW3D_STD[0];
		out[plane + i] = (rgba[base + 1] - RTMW3D_MEAN[1]) / RTMW3D_STD[1];
		out[plane * 2 + i] = (rgba[base + 2] - RTMW3D_MEAN[2]) / RTMW3D_STD[2];
	}
	return out;
}

function normVis(score: number): number {
	if (!Number.isFinite(score) || score <= 0) return 0;
	return Math.min(1, Math.max(0, score / 0.55));
}

function blendToe(
	pxA: number,
	pyA: number,
	pzA: number,
	sA: number,
	pxB: number,
	pyB: number,
	pzB: number,
	sB: number
): { px: number; py: number; pz: number; score: number } {
	const vA = Number.isFinite(sA) && sA > 0 ? sA : 0;
	const vB = Number.isFinite(sB) && sB > 0 ? sB : 0;
	if (vA < 0.08 && vB >= 0.08) return { px: pxB, py: pyB, pz: pzB, score: vB };
	if (vB < 0.08 && vA >= 0.08) return { px: pxA, py: pyA, pz: pzA, score: vA };
	const wA = 0.7 * Math.max(0.01, vA);
	const wB = 0.3 * Math.max(0.01, vB);
	const wSum = wA + wB;
	return {
		px: (pxA * wA + pxB * wB) / wSum,
		py: (pyA * wA + pyB * wB) / wSum,
		pz: (pzA * wA + pzB * wB) / wSum,
		score: Math.max(vA, vB) * 0.7 + ((vA + vB) / 2) * 0.3
	};
}

/**
 * Maps RTMW3D-L 133-keypoint WholeBody output (keypoints [1,133,3], scores [1,133])
 * into GaitLab's 17-joint PoseKeypoints (normalized 0..1 image coords) and metric
 * pelvis-centered PoseKeypoints3D (meters, +X right, +Y down, +Z away from camera).
 */
export function mapRtmw3dOutputToPose(
	points: Float32Array | number[],
	scores: Float32Array | number[],
	crop: CropRect,
	videoW: number,
	videoH: number,
	heightCm = 170
): { keypoints: PoseKeypoints; worldKeypoints: PoseKeypoints3D; bbox: PersonBBox | null } {
	const safeW = Math.max(1, videoW);
	const safeH = Math.max(1, videoH);
	const originX = crop.cx - crop.cropW * 0.5;
	const originY = crop.cy - crop.cropH * 0.5;

	const rawPt = (idx: number) => ({
		px: originX + (points[idx * 3] / RTMW3D_W) * crop.cropW,
		py: originY + (points[idx * 3 + 1] / RTMW3D_H) * crop.cropH,
		pz: points[idx * 3 + 2],
		score: scores[idx] ?? 0
	});

	const lBigToe = rawPt(17);
	const lSmallToe = rawPt(18);
	const rBigToe = rawPt(20);
	const rSmallToe = rawPt(21);

	const lToe = blendToe(
		lBigToe.px,
		lBigToe.py,
		lBigToe.pz,
		lBigToe.score,
		lSmallToe.px,
		lSmallToe.py,
		lSmallToe.pz,
		lSmallToe.score
	);
	const rToe = blendToe(
		rBigToe.px,
		rBigToe.py,
		rBigToe.pz,
		rBigToe.score,
		rSmallToe.px,
		rSmallToe.py,
		rSmallToe.pz,
		rSmallToe.score
	);

	const mapped = {
		nose: rawPt(0),
		leftShoulder: rawPt(5),
		rightShoulder: rawPt(6),
		leftElbow: rawPt(7),
		rightElbow: rawPt(8),
		leftWrist: rawPt(9),
		rightWrist: rawPt(10),
		leftHip: rawPt(11),
		rightHip: rawPt(12),
		leftKnee: rawPt(13),
		rightKnee: rawPt(14),
		leftAnkle: rawPt(15),
		rightAnkle: rawPt(16),
		leftHeel: rawPt(19),
		rightHeel: rawPt(22),
		leftFootIndex: lToe,
		rightFootIndex: rToe
	};

	const to2D = (p: { px: number; py: number; score: number }): Landmark2D => ({
		x: p.px / safeW,
		y: p.py / safeH,
		visibility: normVis(p.score)
	});

	const keypoints: PoseKeypoints = {
		nose: to2D(mapped.nose),
		leftShoulder: to2D(mapped.leftShoulder),
		rightShoulder: to2D(mapped.rightShoulder),
		leftElbow: to2D(mapped.leftElbow),
		rightElbow: to2D(mapped.rightElbow),
		leftWrist: to2D(mapped.leftWrist),
		rightWrist: to2D(mapped.rightWrist),
		leftHip: to2D(mapped.leftHip),
		rightHip: to2D(mapped.rightHip),
		leftKnee: to2D(mapped.leftKnee),
		rightKnee: to2D(mapped.rightKnee),
		leftAnkle: to2D(mapped.leftAnkle),
		rightAnkle: to2D(mapped.rightAnkle),
		leftHeel: to2D(mapped.leftHeel),
		rightHeel: to2D(mapped.rightHeel),
		leftFootIndex: to2D(mapped.leftFootIndex),
		rightFootIndex: to2D(mapped.rightFootIndex)
	};

	// Metric pelvis-centered 3D coordinates (compatible with GaitLab viewpoint.ts & kinematics.ts)
	const pelvisPxX = (mapped.leftHip.px + mapped.rightHip.px) * 0.5;
	const pelvisPxY = (mapped.leftHip.py + mapped.rightHip.py) * 0.5;
	const pelvisZ = (mapped.leftHip.pz + mapped.rightHip.pz) * 0.5;
	const midShPxY = (mapped.leftShoulder.py + mapped.rightShoulder.py) * 0.5;
	const midAnkPxY = (mapped.leftAnkle.py + mapped.rightAnkle.py) * 0.5;
	const spanPx = Math.max(40, Math.abs(midAnkPxY - midShPxY) / 0.75);
	const mPerPx = Math.max(1.0, heightCm / 100) / spanPx;

	type SafeVisRole = 'other' | 'knee' | 'distal';
	const safeVis = (
		p: { px: number; py: number; score: number },
		role: SafeVisRole = 'other',
		kneePy?: number
	): number => {
		if (!Number.isFinite(p.score) || p.score < 0.14) return 0;
		if (
			p.px < -0.02 * safeW ||
			p.px > 1.02 * safeW ||
			p.py < 0.005 * safeH ||
			p.py > 1.02 * safeH
		) {
			return 0; // Reject cropped/off-screen keypoints (e.g., nose above top frame border)
		}
		if (role === 'knee' && p.py < pelvisPxY + 0.09 * spanPx) {
			return 0; // Occluded rear-view knee teleported onto or above the hip
		}
		if (role === 'distal') {
			if (p.py < pelvisPxY + 0.2 * spanPx) return 0; // Occluded foot/ankle near hip or upper thigh
			if (kneePy !== undefined && p.py < kneePy + 0.06 * spanPx) return 0; // Z-folded ankle collapsed onto knee
		}
		return normVis(p.score);
	};

	const to2DG = (
		p: { px: number; py: number; score: number },
		role: SafeVisRole = 'other',
		kneePy?: number
	): Landmark2D => ({
		x: p.px / safeW,
		y: p.py / safeH,
		visibility: safeVis(p, role, kneePy)
	});

	const keypointsG: PoseKeypoints = {
		nose: to2DG(mapped.nose),
		leftShoulder: to2DG(mapped.leftShoulder),
		rightShoulder: to2DG(mapped.rightShoulder),
		leftElbow: to2DG(mapped.leftElbow),
		rightElbow: to2DG(mapped.rightElbow),
		leftWrist: to2DG(mapped.leftWrist),
		rightWrist: to2DG(mapped.rightWrist),
		leftHip: to2DG(mapped.leftHip),
		rightHip: to2DG(mapped.rightHip),
		leftKnee: to2DG(mapped.leftKnee, 'knee'),
		rightKnee: to2DG(mapped.rightKnee, 'knee'),
		leftAnkle: to2DG(mapped.leftAnkle, 'distal', mapped.leftKnee.py),
		rightAnkle: to2DG(mapped.rightAnkle, 'distal', mapped.rightKnee.py),
		leftHeel: to2DG(mapped.leftHeel, 'distal', mapped.leftKnee.py),
		rightHeel: to2DG(mapped.rightHeel, 'distal', mapped.rightKnee.py),
		leftFootIndex: to2DG(mapped.leftFootIndex, 'distal', mapped.leftKnee.py),
		rightFootIndex: to2DG(mapped.rightFootIndex, 'distal', mapped.rightKnee.py)
	};

	const heightScale = Math.max(0.55, Math.min(1.4, heightCm / 170));
	const clampZ = (z: number, ref: number, span: number) => Math.min(ref + span, Math.max(ref - span, z));
	const relZ = (p: { pz: number }) =>
		Math.min(0.85, Math.max(-0.85, (p.pz - pelvisZ) * heightScale));

	// Hierarchical anatomical depth bounds prevent single-frame occluded foot Z spikes (e.g., 0.94m heel error)
	const lHipZ = clampZ(relZ(mapped.leftHip), 0, 0.35);
	const rHipZ = clampZ(relZ(mapped.rightHip), 0, 0.35);
	const lKneeZ = clampZ(relZ(mapped.leftKnee), lHipZ, 0.52);
	const rKneeZ = clampZ(relZ(mapped.rightKnee), rHipZ, 0.52);
	const lAnkZ = clampZ(relZ(mapped.leftAnkle), lKneeZ, 0.52);
	const rAnkZ = clampZ(relZ(mapped.rightAnkle), rKneeZ, 0.52);
	const lHeelRawZ = relZ(mapped.leftHeel);
	const rHeelRawZ = relZ(mapped.rightHeel);
	const lToeRawZ = relZ(mapped.leftFootIndex);
	const rToeRawZ = relZ(mapped.rightFootIndex);
	const lHeelZ = clampZ(lHeelRawZ, lAnkZ, 0.16);
	const rHeelZ = clampZ(rHeelRawZ, rAnkZ, 0.16);
	const lToeZ = clampZ(lToeRawZ, lAnkZ, 0.26);
	const rToeZ = clampZ(rToeRawZ, rAnkZ, 0.26);

	const footVisCap = (baseVis: number, rawZ: number, ankZ: number, badDiff: number): number =>
		Math.abs(rawZ - ankZ) > badDiff ? Math.min(baseVis, 0.15) : baseVis;

	const to3D = (
		p: { px: number; py: number; pz: number; score: number },
		role: SafeVisRole = 'other',
		overrideZ?: number,
		visCap?: number,
		kneePy?: number
	): Landmark3D => ({
		x: (p.px - pelvisPxX) * mPerPx,
		y: (p.py - pelvisPxY) * mPerPx,
		z: overrideZ !== undefined ? overrideZ : relZ(p),
		visibility: visCap !== undefined ? visCap : safeVis(p, role, kneePy)
	});

	const worldKeypoints: PoseKeypoints3D = {
		nose: to3D(mapped.nose),
		leftShoulder: to3D(mapped.leftShoulder),
		rightShoulder: to3D(mapped.rightShoulder),
		leftElbow: to3D(mapped.leftElbow),
		rightElbow: to3D(mapped.rightElbow),
		leftWrist: to3D(mapped.leftWrist),
		rightWrist: to3D(mapped.rightWrist),
		leftHip: to3D(mapped.leftHip, 'other', lHipZ),
		rightHip: to3D(mapped.rightHip, 'other', rHipZ),
		leftKnee: to3D(mapped.leftKnee, 'knee', lKneeZ),
		rightKnee: to3D(mapped.rightKnee, 'knee', rKneeZ),
		leftAnkle: to3D(mapped.leftAnkle, 'distal', lAnkZ, undefined, mapped.leftKnee.py),
		rightAnkle: to3D(mapped.rightAnkle, 'distal', rAnkZ, undefined, mapped.rightKnee.py),
		leftHeel: to3D(
			mapped.leftHeel,
			'distal',
			lHeelZ,
			footVisCap(safeVis(mapped.leftHeel, 'distal', mapped.leftKnee.py), lHeelRawZ, lAnkZ, 0.32),
			mapped.leftKnee.py
		),
		rightHeel: to3D(
			mapped.rightHeel,
			'distal',
			rHeelZ,
			footVisCap(safeVis(mapped.rightHeel, 'distal', mapped.rightKnee.py), rHeelRawZ, rAnkZ, 0.32),
			mapped.rightKnee.py
		),
		leftFootIndex: to3D(
			mapped.leftFootIndex,
			'distal',
			lToeZ,
			footVisCap(safeVis(mapped.leftFootIndex, 'distal', mapped.leftKnee.py), lToeRawZ, lAnkZ, 0.4),
			mapped.leftKnee.py
		),
		rightFootIndex: to3D(
			mapped.rightFootIndex,
			'distal',
			rToeZ,
			footVisCap(safeVis(mapped.rightFootIndex, 'distal', mapped.rightKnee.py), rToeRawZ, rAnkZ, 0.4),
			mapped.rightKnee.py
		)
	};

	// Track next-frame bounding box from high-confidence body + 6 foot landmarks (indices 0..22)
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	let validPts = 0;
	for (let i = 0; i <= 22; i++) {
		const s = scores[i] ?? 0;
		if (s < 0.22) continue;
		const px = originX + (points[i * 3] / RTMW3D_W) * crop.cropW;
		const py = originY + (points[i * 3 + 1] / RTMW3D_H) * crop.cropH;
		if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
		minX = Math.min(minX, px);
		minY = Math.min(minY, py);
		maxX = Math.max(maxX, px);
		maxY = Math.max(maxY, py);
		validPts++;
	}

	const bbox: PersonBBox | null =
		validPts >= 5 && maxX > minX && maxY > minY
			? {
					minX: Math.max(0, minX),
					minY: Math.max(0, minY),
					maxX: Math.min(safeW, maxX),
					maxY: Math.min(safeH, maxY)
				}
			: null;

	const _unusedKeypoints = keypoints;
	void _unusedKeypoints;
	return { keypoints: keypointsG, worldKeypoints, bbox };
}

interface CachedRtmwSession {
	session: import('onnxruntime-web').InferenceSession;
	ort: typeof import('onnxruntime-web');
	backend: 'webgpu' | 'wasm';
}

let cachedSession: CachedRtmwSession | null = null;

export async function disposeRtmw3dSession(): Promise<void> {
	if (!cachedSession) return;
	const s = cachedSession.session;
	cachedSession = null;
	await s.release().catch(() => {});
}

async function getOrCreateRtmw3dSession(modelBytes: Uint8Array): Promise<CachedRtmwSession> {
	if (cachedSession) return cachedSession;

	const ort = await import('onnxruntime-web');
	ort.env.wasm.wasmPaths = '/ort/';
	ort.env.wasm.numThreads = 1;

	const webgpu = await detectWebGpuSupport();
	if (webgpu.available) {
		try {
			const session = await ort.InferenceSession.create(modelBytes, {
				executionProviders: ['webgpu'],
				graphOptimizationLevel: 'all'
			});
			cachedSession = { session, ort, backend: 'webgpu' };
			return cachedSession;
		} catch (err) {
			console.warn('RTMW3D-L WebGPU initialization failed, falling back to WASM:', err);
		}
	}

	const session = await ort.InferenceSession.create(modelBytes, {
		executionProviders: ['wasm'],
		graphOptimizationLevel: 'all'
	});
	cachedSession = { session, ort, backend: 'wasm' };
	return cachedSession;
}

function seekVideo(video: HTMLVideoElement, targetTime: number): Promise<void> {
	return new Promise((resolve, reject) => {
		if (Math.abs(video.currentTime - targetTime) < 0.002 && video.readyState >= 2) {
			resolve();
			return;
		}
		const onSeeked = () => {
			cleanup();
			resolve();
		};
		const onError = () => {
			cleanup();
			reject(new Error('영상 프레임을 이동하는 중 오류가 발생했습니다.'));
		};
		const cleanup = () => {
			video.removeEventListener('seeked', onSeeked);
			video.removeEventListener('error', onError);
		};
		video.addEventListener('seeked', onSeeked, { once: true });
		video.addEventListener('error', onError, { once: true });
		video.currentTime = targetTime;
	});
}

function emptyKeypoints(): PoseKeypoints {
	const zero: Landmark2D = { x: NaN, y: NaN, visibility: 0 };
	return {
		nose: { ...zero },
		leftShoulder: { ...zero },
		rightShoulder: { ...zero },
		leftElbow: { ...zero },
		rightElbow: { ...zero },
		leftWrist: { ...zero },
		rightWrist: { ...zero },
		leftHip: { ...zero },
		rightHip: { ...zero },
		leftKnee: { ...zero },
		rightKnee: { ...zero },
		leftAnkle: { ...zero },
		rightAnkle: { ...zero },
		leftHeel: { ...zero },
		rightHeel: { ...zero },
		leftFootIndex: { ...zero },
		rightFootIndex: { ...zero }
	};
}

function medianVal(values: number[]): number {
	const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
	if (sorted.length === 0) return 0;
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Estimates and removes rigid camera pitch from RTMW3D-L camera-space worldKeypoints.
 * Only rotates when both upper body (pelvis -> midShoulder) and lower body (pelvis -> midAnkle)
 * share the same pitch sign, preserving genuine Parkinsonian forward stoop.
 */
export function alignRtmw3dCameraPitch(frames: RawPoseFrame[]): RawPoseFrame[] {
	const lowerDz: number[] = [];
	const lowerDy: number[] = [];
	const upperDz: number[] = [];
	const upperDy: number[] = [];
	const hipDxSamples: number[] = [];

	for (const f of frames) {
		const w = f.worldKeypoints;
		if (!w) continue;
		const req = [
			w.leftHip,
			w.rightHip,
			w.leftShoulder,
			w.rightShoulder,
			w.leftAnkle,
			w.rightAnkle
		];
		if (req.some((p) => (p.visibility ?? 1) < 0.35 || !Number.isFinite(p.y) || !Number.isFinite(p.z))) {
			continue;
		}
		const pelY = (w.leftHip.y + w.rightHip.y) * 0.5;
		const pelZ = (w.leftHip.z + w.rightHip.z) * 0.5;
		const shY = (w.leftShoulder.y + w.rightShoulder.y) * 0.5;
		const shZ = (w.leftShoulder.z + w.rightShoulder.z) * 0.5;
		const ankY = (w.leftAnkle.y + w.rightAnkle.y) * 0.5;
		const ankZ = (w.leftAnkle.z + w.rightAnkle.z) * 0.5;

		lowerDz.push(ankZ - pelZ);
		lowerDy.push(ankY - pelY);
		upperDz.push(pelZ - shZ);
		upperDy.push(pelY - shY);
		const dxW = w.rightHip.x - w.leftHip.x;
		const dx2 = f.keypoints ? f.keypoints.rightHip.x - f.keypoints.leftHip.x : dxW;
		hipDxSamples.push(Number.isFinite(dxW) ? dxW : dx2);
	}

	if (lowerDz.length < 3) return frames;

	const pitchLower = Math.atan2(medianVal(lowerDz), Math.max(0.2, medianVal(lowerDy)));
	const pitchUpper = Math.atan2(medianVal(upperDz), Math.max(0.15, medianVal(upperDy)));
	const isRearView = medianVal(hipDxSamples) > 0.02;

	let pitchRad = 0;
	if (pitchLower * pitchUpper > 0) {
		pitchRad =
			Math.sign(pitchLower) *
			Math.min(Math.abs(pitchLower), Math.abs(pitchUpper), (20 * Math.PI) / 180);
	} else if (isRearView && pitchUpper > (4 * Math.PI) / 180 && pitchLower > (-4 * Math.PI) / 180) {
		// In rear view (+Z forward away from camera), upperDz = pelZ - shZ > 0 is unphysiological backward lean
		// caused by a downward-pitched camera. Genuine forward stoop has shZ > pelZ (pitchUpper < 0).
		pitchRad = Math.min(pitchUpper - (2 * Math.PI) / 180, (16 * Math.PI) / 180);
	}

	if (Math.abs(pitchRad) < (1.5 * Math.PI) / 180) return frames;

	const cosP = Math.cos(pitchRad);
	const sinP = Math.sin(pitchRad);

	return frames.map((f) => {
		const w = f.worldKeypoints;
		if (!w) return f;
		const pelY = (w.leftHip.y + w.rightHip.y) * 0.5;
		const pelZ = (w.leftHip.z + w.rightHip.z) * 0.5;
		const rotated = {} as PoseKeypoints3D;
		for (const key of Object.keys(w) as Array<keyof PoseKeypoints3D>) {
			const pt = w[key];
			const ry = pt.y - pelY;
			const rz = pt.z - pelZ;
			rotated[key] = {
				x: pt.x,
				y: pelY + ry * cosP + rz * sinP,
				z: pelZ - ry * sinP + rz * cosP,
				visibility: pt.visibility
			};
		}
		return { ...f, worldKeypoints: rotated };
	});
}

export async function extractPoseWithRtmw3d(
	videoFile: File,
	options: Rtmw3dExtractOptions = {}
): Promise<Rtmw3dExtractResult> {
	const {
		maxDurationSec = 18,
		heightCm = 170,
		onProgress,
		onDownloadProgress,
		signal,
		selectBestPose
	} = options;

	// Stage 1: Download or load cached RTMW3D-L ONNX (177.9 MB, FP16 backbone + FP32 SimCC head)
	onProgress?.(2, 'RTMW3D-L (133관절 3D) 모델 확인 중...');
	const rtmwBytes = await downloadModelBytes('rtmw3d', {
		signal,
		onProgress: (p) => {
			onDownloadProgress?.(p);
			if (p.fromCache) {
				onProgress?.(16, 'RTMW3D-L 로컬 캐시 로드 완료');
			} else {
				const loadedMb = (p.loadedBytes / 1_000_000).toFixed(1);
				const totalMb = (p.totalBytes / 1_000_000).toFixed(1);
				const speedTxt = p.speedMBps > 0.1 ? ` · ${p.speedMBps.toFixed(1)} MB/s` : '';
				onProgress?.(
					Math.round(2 + (p.pct / 100) * 16),
					`RTMW3D-L 다운로드 중: ${loadedMb} / ${totalMb} MB (${p.pct}%)${speedTxt}`
				);
			}
		}
	});
	if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

	// Stage 2: Load lightweight MediaPipe Lite (5.8 MB, cached) for Stage-1 person bbox locking
	let locator: import('@mediapipe/tasks-vision').PoseLandmarker | null = null;
	if (selectBestPose) {
		try {
			onProgress?.(19, '인물 영역 검출기(MediaPipe Lite) 준비 중...');
			const [vision, liteBytes] = await Promise.all([
				import('@mediapipe/tasks-vision'),
				downloadModelBytes('lite', { signal })
			]);
			const wasmFileset = await vision.FilesetResolver.forVisionTasks('/wasm');
			try {
				locator = await vision.PoseLandmarker.createFromOptions(wasmFileset, {
					baseOptions: { modelAssetBuffer: liteBytes.slice(), delegate: 'GPU' },
					runningMode: 'IMAGE',
					numPoses: 3,
					minPoseDetectionConfidence: 0.35,
					minPosePresenceConfidence: 0.35
				});
			} catch {
				locator = await vision.PoseLandmarker.createFromOptions(wasmFileset, {
					baseOptions: { modelAssetBuffer: liteBytes.slice(), delegate: 'CPU' },
					runningMode: 'IMAGE',
					numPoses: 3,
					minPoseDetectionConfidence: 0.35,
					minPosePresenceConfidence: 0.35
				});
			}
		} catch (err) {
			if ((err as Error)?.name === 'AbortError') throw err;
			console.warn('Stage-1 person locator unavailable, using tracked crop fallback:', err);
		}
	}

	// Stage 3: Compile / reuse ONNX Runtime Web session (WebGPU with WASM fallback)
	onProgress?.(22, 'ONNX Runtime Web (WebGPU/WASM) 엔진 초기화 중...');
	const runtime = await getOrCreateRtmw3dSession(rtmwBytes);
	const sampleFps = options.sampleFps ?? (runtime.backend === 'webgpu' ? 15 : 10);

	const objectUrl = URL.createObjectURL(videoFile);
	const video = document.createElement('video');
	video.muted = true;
	video.playsInline = true;
	video.preload = 'auto';
	video.src = objectUrl;

	try {
		await new Promise<void>((resolve, reject) => {
			video.onloadedmetadata = () => resolve();
			video.onerror = () => reject(new Error('지원되지 않거나 손상된 영상 파일입니다.'));
		});

		const durationSec = Math.min(video.duration || 0, maxDurationSec);
		if (durationSec <= 0.2) {
			throw new Error('영상 길이가 너무 짧습니다. 최소 1초 이상의 보행 영상을 올려주세요.');
		}

		const width = video.videoWidth || 640;
		const height = video.videoHeight || 480;

		const detScale =
			Math.max(width, height) > 640 ? 640 / Math.max(width, height) : 1;
		const detW = Math.round(width * detScale);
		const detH = Math.round(height * detScale);
		const detPadTop = Math.round(detH * 0.08);
		const detCanvasH = detH + detPadTop;

		const detCanvas = document.createElement('canvas');
		detCanvas.width = detW;
		detCanvas.height = detCanvasH;
		const detCtx = detCanvas.getContext('2d');

		const cropCanvas = document.createElement('canvas');
		cropCanvas.width = RTMW3D_W;
		cropCanvas.height = RTMW3D_H;
		const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });
		if (!cropCtx) throw new Error('오프스크린 크롭 캔버스 초기화에 실패했습니다.');

		const totalSteps = Math.max(2, Math.floor(durationSec * sampleFps));
		const frames: RawPoseFrame[] = [];
		const tracker = { pelvis: null as { x: number; y: number } | null, bodyH: null as number | null, missed: 0 };
		let prevBbox: PersonBBox | null = null;

		const backendLabel = runtime.backend === 'webgpu' ? 'WebGPU' : 'WASM';

		for (let i = 0; i < totalSteps; i++) {
			if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
			const timeSec = Math.min(durationSec - 0.01, i / sampleFps);
			await seekVideo(video, timeSec);

			let bbox: PersonBBox | null = prevBbox;
			if (locator && detCtx && selectBestPose) {
				detCtx.fillStyle = '#0F1419';
				detCtx.fillRect(0, 0, detW, detCanvasH);
				detCtx.drawImage(video, 0, detPadTop, detW, detH);
				const detRes = locator.detect(detCanvas);
				const candidates = detRes.landmarks ?? [];
				const picked =
					candidates.length > 0
						? selectBestPose(candidates, detPadTop, detH, detCanvasH, tracker)
						: -1;
				if (picked >= 0) {
					const lm = candidates[picked];
					let minX = Infinity;
					let minY = Infinity;
					let maxX = -Infinity;
					let maxY = -Infinity;
					for (const idx of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]) {
						const p = lm[idx];
						if (!p || (p.visibility ?? 0) < 0.25) continue;
						const vx = p.x * width;
						const vy = ((p.y * detCanvasH - detPadTop) / detH) * height;
						minX = Math.min(minX, vx);
						minY = Math.min(minY, vy);
						maxX = Math.max(maxX, vx);
						maxY = Math.max(maxY, vy);
					}
					if (maxX > minX && maxY > minY) {
						bbox = {
							minX: Math.max(0, minX),
							minY: Math.max(0, minY),
							maxX: Math.min(width, maxX),
							maxY: Math.min(height, maxY)
						};
					}
				}
			}

			const crop = computePersonCropRect(bbox, width, height, 1.32, runtime.backend === 'webgpu');
			cropCtx.fillStyle = '#000000';
			cropCtx.fillRect(0, 0, RTMW3D_W, RTMW3D_H);
			cropCtx.save();
			cropCtx.setTransform(
				RTMW3D_W / crop.cropW,
				0,
				0,
				RTMW3D_H / crop.cropH,
				-(crop.cx - crop.cropW * 0.5) * (RTMW3D_W / crop.cropW),
				-(crop.cy - crop.cropH * 0.5) * (RTMW3D_H / crop.cropH)
			);
			cropCtx.drawImage(video, 0, 0, width, height);
			cropCtx.restore();

			const rgba = cropCtx.getImageData(0, 0, RTMW3D_W, RTMW3D_H).data;
			const inputData = rgbaToRtmw3dTensor(rgba, RTMW3D_W, RTMW3D_H);
			const inputTensor = new runtime.ort.Tensor('float32', inputData, [1, 3, RTMW3D_H, RTMW3D_W]);

			let outputs: Record<string, import('onnxruntime-web').Tensor> | null = null;
			try {
				outputs = await runtime.session.run({ input: inputTensor });
				const kpTensor = outputs.keypoints;
				const scTensor = outputs.scores;
				if (!kpTensor || !scTensor) {
					throw new Error('RTMW3D-L 출력 텐서(keypoints/scores)가 비어 있습니다.');
				}
				const pts = kpTensor.data as Float32Array;
				const scs = scTensor.data as Float32Array;
				const mapped = mapRtmw3dOutputToPose(pts, scs, crop, width, height, heightCm);

				if (mapped.bbox) {
					prevBbox = prevBbox
						? {
								minX: prevBbox.minX * 0.35 + mapped.bbox.minX * 0.65,
								minY: prevBbox.minY * 0.35 + mapped.bbox.minY * 0.65,
								maxX: prevBbox.maxX * 0.35 + mapped.bbox.maxX * 0.65,
								maxY: prevBbox.maxY * 0.35 + mapped.bbox.maxY * 0.65
							}
						: mapped.bbox;
				}

				const avgBodyVis =
					((mapped.keypoints.leftHip.visibility ?? 0) +
						(mapped.keypoints.rightHip.visibility ?? 0) +
						(mapped.keypoints.leftAnkle.visibility ?? 0) +
						(mapped.keypoints.rightAnkle.visibility ?? 0)) /
					4;

				if (avgBodyVis >= 0.2) {
					frames.push({
						frameIndex: i,
						timeSec,
						keypoints: mapped.keypoints,
						worldKeypoints: mapped.worldKeypoints
					});
				} else {
					frames.push({
						frameIndex: i,
						timeSec,
						keypoints: emptyKeypoints(),
						worldKeypoints: undefined
					});
				}
			} finally {
				inputTensor.dispose();
				if (outputs) {
					for (const t of Object.values(outputs)) t.dispose();
				}
			}

			const pct = 24 + Math.round(((i + 1) / totalSteps) * 74);
			onProgress?.(
				pct,
				`RTMW3D-L (${backendLabel}) · 133관절 3D 추출 중 (${i + 1} / ${totalSteps} 프레임)`
			);
		}

		const alignedFrames = alignRtmw3dCameraPitch(frames);
		onProgress?.(100, `RTMW3D-L (${backendLabel}) 다각도 보행 지표 계산 완료`);
		return { frames: alignedFrames, fps: sampleFps, durationSec, width, height, backend: runtime.backend };
	} finally {
		locator?.close();
		video.pause();
		video.removeAttribute('src');
		video.load();
		URL.revokeObjectURL(objectUrl);
	}
}
