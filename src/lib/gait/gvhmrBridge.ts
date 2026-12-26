import type { ExtractedVideoResult } from './mediapipe';
import type { RawPoseFrame } from './types';

export const DEFAULT_GVHMR_BRIDGE_URL = 'http://127.0.0.1:8765';

export interface GvhmrBridgeHealth {
	connected: boolean;
	gvhmrAvailable: boolean;
	device: string;
	gvhmrRepo?: string | null;
	pythonVersion?: string;
	url: string;
	error?: string;
}

export interface GvhmrExportPayload {
	schema: 'gvhmr-gaitlab-v1';
	engine: 'gvhmr';
	device?: string;
	fps: number;
	durationSec: number;
	width: number;
	height: number;
	gravityAxis?: string;
	groundPlaneY?: number;
	frames: RawPoseFrame[];
}

export function normalizeBridgeUrl(url: string): string {
	const cleaned = url.trim().replace(/\/+$/, '');
	return cleaned.length > 0 ? cleaned : DEFAULT_GVHMR_BRIDGE_URL;
}

export async function checkGvhmrBridgeHealth(
	baseUrl: string,
	timeoutMs = 2500
): Promise<GvhmrBridgeHealth> {
	const url = normalizeBridgeUrl(baseUrl);
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetch(`${url}/health`, {
			signal: controller.signal,
			credentials: 'omit'
		});
		if (!res.ok) {
			return {
				connected: false,
				gvhmrAvailable: false,
				device: 'cpu',
				url,
				error: `HTTP ${res.status}`
			};
		}
		const data = (await res.json()) as Partial<{
			status: string;
			gvhmrAvailable: boolean;
			device: string;
			gvhmrRepo: string | null;
			pythonVersion: string;
		}>;
		return {
			connected: data.status === 'ok',
			gvhmrAvailable: Boolean(data.gvhmrAvailable),
			device: data.device || 'cpu',
			gvhmrRepo: data.gvhmrRepo ?? null,
			pythonVersion: data.pythonVersion,
			url
		};
	} catch (err) {
		return {
			connected: false,
			gvhmrAvailable: false,
			device: 'cpu',
			url,
			error: err instanceof Error ? err.message : 'Connection failed'
		};
	} finally {
		clearTimeout(timer);
	}
}

export function parseGvhmrExportJson(rawText: string): ExtractedVideoResult {
	let parsed: unknown;
	try {
		parsed = JSON.parse(rawText);
	} catch {
		throw new Error('유효하지 않은 JSON 파일입니다.');
	}

	if (!parsed || typeof parsed !== 'object') {
		throw new Error('GVHMR JSON 형식이 올바르지 않습니다.');
	}

	const data = parsed as Partial<GvhmrExportPayload>;
	if (data.schema !== 'gvhmr-gaitlab-v1') {
		throw new Error(
			`지원하지 않는 스키마입니다 (${String(data.schema ?? 'none')}). gvhmr-gaitlab-v1 파일이 필요합니다.`
		);
	}
	if (!Array.isArray(data.frames) || data.frames.length < 2) {
		throw new Error('GVHMR JSON에 충분한 프레임(최소 2프레임)이 없습니다.');
	}

	const sample = data.frames[0];
	if (
		!sample ||
		typeof sample !== 'object' ||
		!sample.keypoints ||
		!sample.keypoints.leftHip ||
		!sample.keypoints.rightHip ||
		!sample.keypoints.leftAnkle ||
		!sample.keypoints.rightAnkle
	) {
		throw new Error('GVHMR 프레임에 필수 관절(keypoints) 데이터가 누락되었습니다.');
	}

	const fps = Number(data.fps);
	const width = Number(data.width);
	const height = Number(data.height);
	if (!Number.isFinite(fps) || fps <= 0) {
		throw new Error('유효하지 않은 FPS 값입니다.');
	}
	const safeW = Number.isFinite(width) && width > 0 ? Math.round(width) : 640;
	const safeH = Number.isFinite(height) && height > 0 ? Math.round(height) : 480;
	const durationSec =
		Number.isFinite(Number(data.durationSec)) && Number(data.durationSec) > 0
			? Number(data.durationSec)
			: (data.frames.length - 1) / fps;

	return {
		frames: data.frames,
		fps,
		durationSec,
		width: safeW,
		height: safeH,
		backend: 'gvhmr'
	};
}

export async function analyzeVideoWithGvhmrBridge(
	videoFile: File,
	options: {
		baseUrl: string;
		heightCm?: number;
		staticCam?: boolean;
		onProgress?: (pct: number, statusText: string) => void;
		signal?: AbortSignal;
	}
): Promise<ExtractedVideoResult> {
	const url = normalizeBridgeUrl(options.baseUrl);
	options.onProgress?.(10, `GVHMR 로컬 브리지(${url})에 영상 전송 중...`);

	let res: Response;
	try {
		res = await fetch(`${url}/api/analyze`, {
			method: 'POST',
			headers: {
				'Content-Type': videoFile.type || 'application/octet-stream',
				'X-Video-Filename': encodeURIComponent(videoFile.name || 'input.mp4'),
				'X-Height-Cm': String(options.heightCm ?? 170),
				'X-Static-Cam': options.staticCam ? '1' : '0'
			},
			body: videoFile,
			signal: options.signal,
			credentials: 'omit'
		});
	} catch (err) {
		if ((err as Error)?.name === 'AbortError') throw err;
		throw new Error(
			`GVHMR 로컬 브리지(${url})에 연결할 수 없습니다. "python3 python-bridge/server.py" 실행 여부를 확인하거나 "GVHMR JSON 불러오기"를 사용해 주세요.`
		);
	}

	if (!res.ok) {
		let msg = `GVHMR 브리지 오류 (${res.status})`;
		try {
			const errJson = (await res.json()) as { error?: string };
			if (errJson?.error) msg = errJson.error;
		} catch {
			// Ignore JSON parse errors on error body
		}
		throw new Error(msg);
	}

	options.onProgress?.(88, 'GVHMR 3D 세계좌표 결과 검증 및 불러오는 중...');
	const text = await res.text();
	const result = parseGvhmrExportJson(text);
	options.onProgress?.(100, 'GVHMR 중력·지면 정렬 3D 분석 완료');
	return result;
}
