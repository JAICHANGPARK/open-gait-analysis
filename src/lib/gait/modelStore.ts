import type { Locale } from '../i18n/locales';
import { getMessages } from '../i18n/messages';
import { tpl } from '../i18n/schema';

export type PoseModelQuality = 'lite' | 'full' | 'heavy' | 'rtmw3d' | 'gvhmr';

export interface PoseModelSpec {
	id: PoseModelQuality;
	engine: 'mediapipe' | 'rtmw3d' | 'gvhmr';
	label: string;
	url: string;
	sizeMb: number;
	keypointsCount: number;
	license: string;
}

export interface DownloadProgress {
	loadedBytes: number;
	totalBytes: number;
	pct: number;
	speedMBps: number;
	fromCache: boolean;
}

export const POSE_MODEL_CACHE_NAME = 'gaitlab-pose-models-v2';

export const POSE_MODELS: Record<PoseModelQuality, PoseModelSpec> = {
	lite: {
		id: 'lite',
		engine: 'mediapipe',
		label: 'Lite',
		url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
		sizeMb: 5.8,
		keypointsCount: 33,
		license: 'Apache-2.0'
	},
	full: {
		id: 'full',
		engine: 'mediapipe',
		label: 'Full',
		url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
		sizeMb: 9.4,
		keypointsCount: 33,
		license: 'Apache-2.0'
	},
	heavy: {
		id: 'heavy',
		engine: 'mediapipe',
		label: 'Heavy',
		url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task',
		sizeMb: 30.7,
		keypointsCount: 33,
		license: 'Apache-2.0'
	},
	rtmw3d: {
		id: 'rtmw3d',
		engine: 'rtmw3d',
		label: 'RTMW3D-L',
		url: 'https://huggingface.co/RabbitDaisuke/rtmw3d-webgpu-onnx/resolve/main/onnx/rtmw3d-l-fp16-backbone.onnx',
		sizeMb: 177.9,
		keypointsCount: 133,
		license: 'Apache-2.0'
	},
	gvhmr: {
		id: 'gvhmr',
		engine: 'gvhmr',
		label: 'GVHMR 3D',
		url: '',
		sizeMb: 0,
		keypointsCount: 24,
		license: 'Apache-2.0'
	}
};

const memoryCache = new Map<PoseModelQuality, Uint8Array>();

export function formatBytesMb(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return '0.0';
	return (bytes / 1_000_000).toFixed(1);
}

export async function detectWebGpuSupport(): Promise<{ available: boolean; label: string }> {
	if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
		return { available: false, label: 'WASM' };
	}
	try {
		const gpu = (navigator as unknown as { gpu?: { requestAdapter?: () => Promise<unknown | null> } }).gpu;
		const adapter = await gpu?.requestAdapter?.();
		return adapter ? { available: true, label: 'WebGPU' } : { available: false, label: 'WASM' };
	} catch {
		return { available: false, label: 'WASM' };
	}
}

async function openModelCache(): Promise<Cache | null> {
	if (typeof caches === 'undefined') return null;
	try {
		return await caches.open(POSE_MODEL_CACHE_NAME);
	} catch {
		return null;
	}
}

export async function isModelCached(id: PoseModelQuality): Promise<boolean> {
	if (!POSE_MODELS[id].url) return false;
	if (memoryCache.has(id)) return true;
	const cache = await openModelCache();
	if (!cache) return false;
	try {
		const match = await cache.match(POSE_MODELS[id].url);
		return Boolean(match);
	} catch {
		return false;
	}
}

export async function getCachedModelMap(): Promise<Record<PoseModelQuality, boolean>> {
	const ids: PoseModelQuality[] = ['lite', 'full', 'heavy', 'rtmw3d'];
	const results = await Promise.all(ids.map((id) => isModelCached(id)));
	return {
		lite: results[0],
		full: results[1],
		heavy: results[2],
		rtmw3d: results[3],
		gvhmr: false
	};
}

export async function downloadModelBytes(
	id: PoseModelQuality,
	options: {
		onProgress?: (progress: DownloadProgress) => void;
		signal?: AbortSignal;
		locale?: Locale;
	} = {}
): Promise<Uint8Array> {
	const spec = POSE_MODELS[id];
	if (!spec.url) {
		throw new Error(`${spec.label} uses a local Python bridge instead of browser weight downloads.`);
	}
	const { onProgress, signal, locale = 'ko' } = options;
	const t = getMessages(locale);

	if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

	const memHit = memoryCache.get(id);
	if (memHit) {
		onProgress?.({
			loadedBytes: memHit.byteLength,
			totalBytes: memHit.byteLength,
			pct: 100,
			speedMBps: 0,
			fromCache: true
		});
		return memHit;
	}

	const cache = await openModelCache();
	if (cache) {
		try {
			const cachedRes = await cache.match(spec.url);
			if (cachedRes) {
				const buf = new Uint8Array(await cachedRes.arrayBuffer());
				if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
				memoryCache.set(id, buf);
				onProgress?.({
					loadedBytes: buf.byteLength,
					totalBytes: buf.byteLength,
					pct: 100,
					speedMBps: 0,
					fromCache: true
				});
				return buf;
			}
		} catch (err) {
			if ((err as Error)?.name === 'AbortError') throw err;
			// Proceed to network fetch if cache read fails
		}
	}

	const res = await fetch(spec.url, {
		signal,
		credentials: 'omit',
		referrerPolicy: 'no-referrer'
	});
	if (!res.ok) {
		throw new Error(tpl(t.upload.errDownload, { model: spec.label, status: res.status }));
	}

	const headerLen = Number(res.headers.get('content-length') || '0');
	const totalBytes = headerLen > 0 ? headerLen : Math.round(spec.sizeMb * 1_000_000);

	const startedAt = performance.now();
	let loadedBytes = 0;
	let lastEmit = 0;
	let bytes: Uint8Array;

	if (res.body && typeof res.body.getReader === 'function') {
		const reader = res.body.getReader();
		const chunks: Uint8Array[] = [];
		try {
			while (true) {
				if (signal?.aborted) {
					await reader.cancel().catch(() => {});
					throw new DOMException('Aborted', 'AbortError');
				}
				const { done, value } = await reader.read();
				if (done) break;
				if (!value || value.byteLength === 0) continue;
				chunks.push(value);
				loadedBytes += value.byteLength;

				const now = performance.now();
				if (now - lastEmit >= 90 || loadedBytes >= totalBytes) {
					lastEmit = now;
					const elapsedSec = Math.max(0.05, (now - startedAt) / 1000);
					const speedMBps = loadedBytes / 1_000_000 / elapsedSec;
					const pct = Math.min(99, Math.round((loadedBytes / Math.max(1, totalBytes)) * 100));
					onProgress?.({ loadedBytes, totalBytes, pct, speedMBps, fromCache: false });
				}
			}
		} catch (err) {
			await reader.cancel().catch(() => {});
			throw err;
		}

		bytes = new Uint8Array(loadedBytes);
		let offset = 0;
		for (const chunk of chunks) {
			bytes.set(chunk, offset);
			offset += chunk.byteLength;
		}
	} else {
		bytes = new Uint8Array(await res.arrayBuffer());
		loadedBytes = bytes.byteLength;
	}

	if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

	memoryCache.set(id, bytes);

	if (cache) {
		try {
			const copy = new Uint8Array(bytes.byteLength);
			copy.set(bytes);
			await cache.put(
				spec.url,
				new Response(copy.buffer, {
					headers: {
						'Content-Type': 'application/octet-stream',
						'Content-Length': String(bytes.byteLength)
					}
				})
			);
		} catch {
			// Ignore quota errors gracefully; model remains usable in memory for this session
		}
	}

	const elapsedSec = Math.max(0.05, (performance.now() - startedAt) / 1000);
	onProgress?.({
		loadedBytes: bytes.byteLength,
		totalBytes: bytes.byteLength,
		pct: 100,
		speedMBps: bytes.byteLength / 1_000_000 / elapsedSec,
		fromCache: false
	});

	return bytes;
}

export async function clearModelCache(id?: PoseModelQuality): Promise<void> {
	const cache = await openModelCache();
	if (id) {
		memoryCache.delete(id);
		if (cache) {
			try {
				await cache.delete(POSE_MODELS[id].url);
			} catch {
				// Ignore
			}
		}
		return;
	}
	memoryCache.clear();
	if (cache) {
		try {
			await caches.delete(POSE_MODEL_CACHE_NAME);
		} catch {
			// Ignore
		}
	}
}
