import type { Locale } from '../i18n/locales';
import { getMessages } from '../i18n/messages';
import { tpl } from '../i18n/schema';
import { DEFAULT_GVHMR_BRIDGE_URL, analyzeVideoWithGvhmrBridge } from './gvhmrBridge';
import { downloadModelBytes, type DownloadProgress, type PoseModelQuality } from './modelStore';
import { extractPoseWithRtmw3d } from './rtmw3d';
import type { Landmark2D, Landmark3D, PoseKeypoints, PoseKeypoints3D, RawPoseFrame } from './types';

export type { PoseModelQuality } from './modelStore';

export interface ExtractVideoOptions {
	modelQuality?: PoseModelQuality;
	maxDurationSec?: number;
	sampleFps?: number;
	heightCm?: number;
	gvhmrBridgeUrl?: string;
	locale?: Locale;
	onProgress?: (pct: number, statusText: string) => void;
	onDownloadProgress?: (progress: DownloadProgress) => void;
	signal?: AbortSignal;
}

export interface ExtractedVideoResult {
	frames: RawPoseFrame[];
	fps: number;
	durationSec: number;
	width: number;
	height: number;
	backend?: 'mediapipe' | 'webgpu' | 'wasm' | 'gvhmr';
}

function toLandmark2D(
	lm: { x: number; y: number; visibility?: number } | undefined,
	padTop: number,
	drawH: number,
	canvasH: number
): Landmark2D {
	if (!lm) return { x: NaN, y: NaN, visibility: 0 };
	const yVideo = (lm.y * canvasH - padTop) / drawH;
	return {
		x: lm.x,
		y: yVideo,
		visibility: lm.visibility ?? 0
	};
}

function map2D(
	landmarks: Array<{ x: number; y: number; visibility?: number }>,
	padTop: number,
	drawH: number,
	canvasH: number
): PoseKeypoints {
	const p = (idx: number) => toLandmark2D(landmarks[idx], padTop, drawH, canvasH);
	return {
		nose: p(0),
		leftShoulder: p(11),
		rightShoulder: p(12),
		leftElbow: p(13),
		rightElbow: p(14),
		leftWrist: p(15),
		rightWrist: p(16),
		leftHip: p(23),
		rightHip: p(24),
		leftKnee: p(25),
		rightKnee: p(26),
		leftAnkle: p(27),
		rightAnkle: p(28),
		leftHeel: p(29),
		rightHeel: p(30),
		leftFootIndex: p(31),
		rightFootIndex: p(32)
	};
}

function map3D(
	landmarks: Array<{ x: number; y: number; z: number; visibility?: number }>,
	vis2D?: Array<{ visibility?: number }>
): PoseKeypoints3D {
	const grab = (idx: number): Landmark3D => ({
		x: landmarks[idx]?.x ?? 0,
		y: landmarks[idx]?.y ?? 0,
		z: landmarks[idx]?.z ?? 0,
		visibility: landmarks[idx]?.visibility ?? vis2D?.[idx]?.visibility ?? 0
	});
	return {
		nose: grab(0),
		leftShoulder: grab(11),
		rightShoulder: grab(12),
		leftElbow: grab(13),
		rightElbow: grab(14),
		leftWrist: grab(15),
		rightWrist: grab(16),
		leftHip: grab(23),
		rightHip: grab(24),
		leftKnee: grab(25),
		rightKnee: grab(26),
		leftAnkle: grab(27),
		rightAnkle: grab(28),
		leftHeel: grab(29),
		rightHeel: grab(30),
		leftFootIndex: grab(31),
		rightFootIndex: grab(32)
	};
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

interface TrackerState {
	pelvis: { x: number; y: number } | null;
	bodyH: number | null;
	missed: number;
}

/**
 * Validates anatomical upright proportions and selects the primary subject across
 * up to 3 candidate poses, preventing collapsed waist-only detections or jumps
 * onto background bystanders / curtains.
 */
export function selectBestPose(
	candidates2D: Array<Array<{ x: number; y: number; visibility?: number }>>,
	padTop: number,
	drawH: number,
	canvasH: number,
	state: TrackerState
): number {
	let bestIdx = -1;
	let bestScore = -Infinity;

	const unmapY = (y: number) => (y * canvasH - padTop) / drawH;

	for (let c = 0; c < candidates2D.length; c++) {
		const lm = candidates2D[c];
		const lSh = lm[11];
		const rSh = lm[12];
		const lHip = lm[23];
		const rHip = lm[24];
		const lKnee = lm[25];
		const rKnee = lm[26];
		const lAnk = lm[27];
		const rAnk = lm[28];
		if (!lSh || !rSh || !lHip || !rHip || !lKnee || !rKnee || !lAnk || !rAnk) continue;

		const shY = (unmapY(lSh.y) + unmapY(rSh.y)) / 2;
		const hipY = (unmapY(lHip.y) + unmapY(rHip.y)) / 2;
		const ankY = (unmapY(lAnk.y) + unmapY(rAnk.y)) / 2;
		const pelvisX = (lHip.x + rHip.x) / 2;
		const pelvisY = hipY;

		const torsoH = hipY - shY;
		const legSpanY = ankY - hipY;
		const bodyH = ankY - shY;

		const legL = Math.hypot(lAnk.x - lHip.x, unmapY(lAnk.y) - unmapY(lHip.y));
		const legR = Math.hypot(rAnk.x - rHip.x, unmapY(rAnk.y) - unmapY(rHip.y));

		const vis =
			((lSh.visibility ?? 0) +
				(rSh.visibility ?? 0) +
				(lHip.visibility ?? 0) +
				(rHip.visibility ?? 0) +
				(lKnee.visibility ?? 0) +
				(rKnee.visibility ?? 0) +
				(lAnk.visibility ?? 0) +
				(rAnk.visibility ?? 0)) /
			8;

		// Strict anatomical sanity rejections
		if (torsoH < 0.05 || legSpanY < 0.07 || bodyH < 0.14) continue;
		const ratio = torsoH / Math.max(0.05, legSpanY);
		if (ratio > 1.85 || ratio < 0.22) continue;
		if (Math.abs(legL - legR) / Math.max(legL, legR, 0.01) > 0.65) continue;
		if (vis < 0.32) continue;

		let score = 0;
		if (!state.pelvis || state.bodyH === null || state.missed >= 5) {
			score = bodyH * 1.8 + vis * 1.5 - Math.abs(pelvisX - 0.5) * 0.6;
		} else {
			const dist = Math.hypot(pelvisX - state.pelvis.x, pelvisY - state.pelvis.y);
			if (dist > 0.28) continue;
			score = vis * 1.5 + bodyH * 1.0 - dist * 3.5 - Math.abs(bodyH - state.bodyH) * 1.8;
		}

		if (score > bestScore) {
			bestScore = score;
			bestIdx = c;
		}
	}

	if (bestIdx >= 0) {
		const lm = candidates2D[bestIdx];
		const px = (lm[23].x + lm[24].x) / 2;
		const py = (unmapY(lm[23].y) + unmapY(lm[24].y)) / 2;
		const bh =
			(unmapY(lm[27].y) + unmapY(lm[28].y)) / 2 - (unmapY(lm[11].y) + unmapY(lm[12].y)) / 2;
		state.pelvis = state.pelvis
			? { x: state.pelvis.x * 0.4 + px * 0.6, y: state.pelvis.y * 0.4 + py * 0.6 }
			: { x: px, y: py };
		state.bodyH = state.bodyH !== null ? state.bodyH * 0.5 + bh * 0.5 : bh;
		state.missed = 0;
	} else {
		state.missed += 1;
	}

	return bestIdx;
}

function seekVideo(video: HTMLVideoElement, targetTime: number, errMsg: string): Promise<void> {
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
			reject(new Error(errMsg));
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

export async function extractPoseFromVideo(
	videoFile: File,
	options: ExtractVideoOptions = {}
): Promise<ExtractedVideoResult> {
	const modelQuality: PoseModelQuality = options.modelQuality ?? 'full';
	const locale: Locale = options.locale ?? 'ko';
	const t = getMessages(locale);
	if (modelQuality === 'gvhmr') {
		return analyzeVideoWithGvhmrBridge(videoFile, {
			baseUrl: options.gvhmrBridgeUrl ?? DEFAULT_GVHMR_BRIDGE_URL,
			heightCm: options.heightCm,
			locale,
			onProgress: options.onProgress,
			signal: options.signal
		});
	}
	if (modelQuality === 'rtmw3d') {
		return extractPoseWithRtmw3d(videoFile, {
			maxDurationSec: options.maxDurationSec,
			sampleFps: options.sampleFps,
			heightCm: options.heightCm,
			locale,
			onProgress: options.onProgress,
			onDownloadProgress: options.onDownloadProgress,
			signal: options.signal,
			selectBestPose
		});
	}

	const maxDurationSec = options.maxDurationSec ?? 18;
	const sampleFps = options.sampleFps ?? (modelQuality === 'heavy' ? 15 : 20);
	const onProgress = options.onProgress;
	const onDownloadProgress = options.onDownloadProgress;
	const signal = options.signal;

	onProgress?.(5, t.upload.statusLoadingRuntime);

	const vision = await import('@mediapipe/tasks-vision');
	const { FilesetResolver, PoseLandmarker } = vision;

	if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

	const [wasmFileset, modelBytes] = await Promise.all([
		FilesetResolver.forVisionTasks('/wasm'),
		downloadModelBytes(modelQuality, {
			signal,
			locale,
			onProgress: (p) => {
				onDownloadProgress?.(p);
				if (!p.fromCache) {
					onProgress?.(
						Math.round(5 + (p.pct / 100) * 12),
						tpl(t.upload.statusDownloadingModel, {
							model: modelQuality,
							loaded: (p.loadedBytes / 1_000_000).toFixed(1),
							total: (p.totalBytes / 1_000_000).toFixed(1),
							pct: p.pct
						})
					);
				}
			}
		})
	]);
	if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

	onProgress?.(18, tpl(t.upload.statusInitModel, { model: modelQuality }));

	// Use full-frame IMAGE mode + numPoses: 3 so a single occluded/censored head frame
	// never permanently locks BlazePose VIDEO tracking onto a lower-body crop.
	let landmarker: import('@mediapipe/tasks-vision').PoseLandmarker | null = null;
	try {
		landmarker = await PoseLandmarker.createFromOptions(wasmFileset, {
			baseOptions: {
				modelAssetBuffer: modelBytes.slice(),
				delegate: 'GPU'
			},
			runningMode: 'IMAGE',
			numPoses: 3,
			minPoseDetectionConfidence: 0.35,
			minPosePresenceConfidence: 0.35
		});
	} catch {
		landmarker = await PoseLandmarker.createFromOptions(wasmFileset, {
			baseOptions: {
				modelAssetBuffer: modelBytes.slice(),
				delegate: 'CPU'
			},
			runningMode: 'IMAGE',
			numPoses: 3,
			minPoseDetectionConfidence: 0.35,
			minPosePresenceConfidence: 0.35
		});
	}

	const objectUrl = URL.createObjectURL(videoFile);
	const video = document.createElement('video');
	video.muted = true;
	video.playsInline = true;
	video.preload = 'auto';
	video.src = objectUrl;

	try {
		await new Promise<void>((resolve, reject) => {
			video.onloadedmetadata = () => resolve();
			video.onerror = () => reject(new Error(t.upload.errUnsupportedVideo));
		});

		const durationSec = Math.min(video.duration || 0, maxDurationSec);
		if (durationSec <= 0.2) {
			throw new Error(t.upload.errTooShort);
		}

		const width = video.videoWidth || 640;
		const height = video.videoHeight || 480;

		// Upscale small clips and add 8% top padding so heads near the top edge detect reliably
		const targetScale =
			Math.max(width, height) < 640
				? 640 / Math.max(width, height)
				: Math.max(width, height) > 960
					? 960 / Math.max(width, height)
					: 1;
		const drawW = Math.round(width * targetScale);
		const drawH = Math.round(height * targetScale);
		const padTop = Math.round(drawH * 0.08);
		const canvasH = drawH + padTop;

		const offCanvas = document.createElement('canvas');
		offCanvas.width = drawW;
		offCanvas.height = canvasH;
		const offCtx = offCanvas.getContext('2d');
		if (!offCtx) throw new Error(t.upload.errCanvas);

		const totalSteps = Math.max(2, Math.floor(durationSec * sampleFps));
		const frames: RawPoseFrame[] = [];
		const tracker: TrackerState = { pelvis: null, bodyH: null, missed: 0 };

		for (let i = 0; i < totalSteps; i++) {
			if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
			const timeSec = Math.min(durationSec - 0.01, i / sampleFps);
			await seekVideo(video, timeSec, t.upload.errSeek);

			offCtx.fillStyle = '#0F1419';
			offCtx.fillRect(0, 0, drawW, canvasH);
			offCtx.drawImage(video, 0, padTop, drawW, drawH);

			const res = landmarker.detect(offCanvas);
			const candidates2D = res.landmarks ?? [];
			const picked =
				candidates2D.length > 0
					? selectBestPose(candidates2D, padTop, drawH, canvasH, tracker)
					: -1;

			if (picked >= 0) {
				const lm2 = candidates2D[picked];
				const lm3 = res.worldLandmarks?.[picked];
				frames.push({
					frameIndex: i,
					timeSec,
					keypoints: map2D(lm2, padTop, drawH, canvasH),
					worldKeypoints: lm3 ? map3D(lm3, lm2) : undefined
				});
			} else {
				frames.push({
					frameIndex: i,
					timeSec,
					keypoints: emptyKeypoints(),
					worldKeypoints: undefined
				});
			}

			const pct = 22 + Math.round(((i + 1) / totalSteps) * 76);
			onProgress?.(pct, tpl(t.upload.statusExtractingFrames, { cur: i + 1, total: totalSteps }));
		}

		onProgress?.(100, t.upload.statusDone);
		return { frames, fps: sampleFps, durationSec, width, height, backend: 'mediapipe' };
	} finally {
		landmarker?.close();
		video.pause();
		video.removeAttribute('src');
		video.load();
		URL.revokeObjectURL(objectUrl);
	}
}
