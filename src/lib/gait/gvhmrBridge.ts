import type { Locale } from '../i18n/locales';
import { getMessages } from '../i18n/messages';
import { tpl } from '../i18n/schema';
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

export function parseGvhmrExportJson(rawText: string, locale: Locale = 'ko'): ExtractedVideoResult {
	const t = getMessages(locale);
	let parsed: unknown;
	try {
		parsed = JSON.parse(rawText);
	} catch {
		throw new Error(t.upload.errGvhmrJson);
	}

	if (!parsed || typeof parsed !== 'object') {
		throw new Error(tpl(t.upload.errGvhmrSchema, { schema: 'invalid' }));
	}

	const data = parsed as Partial<GvhmrExportPayload>;
	if (data.schema !== 'gvhmr-gaitlab-v1') {
		throw new Error(tpl(t.upload.errGvhmrSchema, { schema: String(data.schema ?? 'none') }));
	}
	if (!Array.isArray(data.frames) || data.frames.length < 2) {
		throw new Error(t.upload.errGvhmrFrames);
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
		throw new Error(t.upload.errGvhmrKeypoints);
	}

	const fps = Number(data.fps);
	const width = Number(data.width);
	const height = Number(data.height);
	if (!Number.isFinite(fps) || fps <= 0) {
		throw new Error(t.upload.errGvhmrFps);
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
		locale?: Locale;
		onProgress?: (pct: number, statusText: string) => void;
		signal?: AbortSignal;
	}
): Promise<ExtractedVideoResult> {
	const locale: Locale = options.locale ?? 'ko';
	const t = getMessages(locale);
	const url = normalizeBridgeUrl(options.baseUrl);
	options.onProgress?.(10, tpl(t.upload.statusGvhmrSending, { url }));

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
		throw new Error(tpl(t.upload.errGvhmrConnect, { url }));
	}

	if (!res.ok) {
		let msg = `GVHMR Bridge Error (${res.status})`;
		try {
			const errJson = (await res.json()) as { error?: string };
			if (errJson?.error) msg = errJson.error;
		} catch {
			// Ignore JSON parse errors on error body
		}
		throw new Error(msg);
	}

	options.onProgress?.(88, t.upload.statusGvhmrValidating);
	const text = await res.text();
	const result = parseGvhmrExportJson(text, locale);
	options.onProgress?.(100, t.upload.statusGvhmrDone);
	return result;
}
