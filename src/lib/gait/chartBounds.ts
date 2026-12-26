import type { GaitAnalysisResult, Point2D } from './types';

export interface SafeAxisBoundsOptions {
	absMin?: number;
	absMax?: number;
	step?: number;
	pad?: number;
	useQuantile?: boolean;
}

function quantile(sorted: number[], q: number): number {
	const idx = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
	return sorted[idx];
}

/**
 * Computes safe, snapped chart axis bounds that expand to fit real data without
 * collapsing curves when single-frame video tracking spikes occur.
 */
export function computeSafeAxisBounds(
	values: number[],
	defaultMin: number,
	defaultMax: number,
	opts: SafeAxisBoundsOptions = {}
): [number, number] {
	const step = opts.step && opts.step > 0 ? opts.step : 5;
	const pad = opts.pad ?? 0;
	const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);

	let minV = defaultMin;
	let maxV = defaultMax;

	if (valid.length > 0) {
		const useQ = Boolean(opts.useQuantile && valid.length >= 10);
		const lo = useQ ? quantile(valid, 0.02) : valid[0];
		const hi = useQ ? quantile(valid, 0.98) : valid[valid.length - 1];
		minV = Math.min(defaultMin, lo - pad);
		maxV = Math.max(defaultMax, hi + pad);
	}

	if (opts.absMin !== undefined) minV = Math.max(opts.absMin, minV);
	if (opts.absMax !== undefined) maxV = Math.min(opts.absMax, maxV);

	let snappedMin = Math.floor(minV / step) * step;
	let snappedMax = Math.ceil(maxV / step) * step;

	if (opts.absMin !== undefined) snappedMin = Math.max(opts.absMin, snappedMin);
	if (opts.absMax !== undefined) snappedMax = Math.min(opts.absMax, snappedMax);

	if (snappedMax <= snappedMin + 1e-3) {
		snappedMax = snappedMin + step;
	}

	return [snappedMin, snappedMax];
}

/**
 * Builds evenly-spaced, non-crowded axis ticks strictly inside [min, max].
 */
export function buildAxisTicks(min: number, max: number, preferredStep?: number): number[] {
	const span = Math.max(1e-3, max - min);
	let step = preferredStep && preferredStep > 0 ? preferredStep : 15;

	if (!preferredStep) {
		const candidates = [5, 10, 15, 20, 25, 30, 40, 50];
		for (const c of candidates) {
			const count = span / c;
			if (count >= 3 && count <= 7) {
				step = c;
				break;
			}
		}
	} else {
		while (span / step > 8) step *= 2;
	}

	const start = Math.ceil((min - 1e-6) / step) * step;
	const ticks: number[] = [];
	for (let v = start; v <= max + 1e-6; v += step) {
		const rounded = Math.abs(v) < 1e-6 ? 0 : Math.round(v * 100) / 100;
		ticks.push(rounded);
	}
	return ticks;
}

export function clampToPlot(px: number, minPx: number, maxPx: number): number {
	if (!Number.isFinite(px)) return (minPx + maxPx) * 0.5;
	if (minPx >= maxPx) return minPx;
	return Math.min(maxPx, Math.max(minPx, px));
}

export function interpCycleValue(arr: number[], pct: number): number {
	if (arr.length === 0) return 0;
	const clamped = Math.min(100, Math.max(0, pct));
	const pos = (clamped / 100) * (arr.length - 1);
	const lo = Math.floor(pos);
	const hi = Math.min(arr.length - 1, lo + 1);
	const u = pos - lo;
	const vLo = Number.isFinite(arr[lo]) ? arr[lo] : 0;
	const vHi = Number.isFinite(arr[hi]) ? arr[hi] : vLo;
	return vLo * (1 - u) + vHi * u;
}

export function interpCyclePoint(loop: Point2D[], pct: number): Point2D | null {
	if (loop.length < 2) return null;
	const clamped = Math.min(100, Math.max(0, pct));
	const pos = (clamped / 100) * (loop.length - 1);
	const lo = Math.floor(pos);
	const hi = Math.min(loop.length - 1, lo + 1);
	const u = pos - lo;
	const a = loop[lo];
	const b = loop[hi];
	if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return null;
	const bx = Number.isFinite(b.x) ? b.x : a.x;
	const by = Number.isFinite(b.y) ? b.y : a.y;
	return { x: a.x * (1 - u) + bx * u, y: a.y * (1 - u) + by * u };
}

/**
 * Returns the live Hip–Knee Cyclogram point, riding smoothly ON the averaged cycle
 * curve when inside a valid gait cycle so noisy single frames never jump off-loop.
 */
export function getCyclogramLivePoint(
	result: GaitAnalysisResult,
	frameIdx: number,
	side: 'left' | 'right'
): { hip: number; knee: number; onCycle: boolean } {
	const safeIdx = Math.min(Math.max(0, frameIdx), Math.max(0, result.frames.length - 1));
	const f = result.frames[safeIdx];
	if (!f) return { hip: 0, knee: 0, onCycle: false };

	const cycleCount =
		side === 'left' ? result.cycleCurves.leftCycleCount : result.cycleCurves.rightCycleCount;
	const cyclePct = side === 'left' ? f.leftCyclePct : f.rightCyclePct;
	const hips = side === 'left' ? result.cycleCurves.leftHip : result.cycleCurves.rightHip;
	const knees = side === 'left' ? result.cycleCurves.leftKnee : result.cycleCurves.rightKnee;

	if (
		cycleCount > 0 &&
		cyclePct !== null &&
		Number.isFinite(cyclePct) &&
		hips.length === 101 &&
		knees.length === 101
	) {
		return {
			hip: interpCycleValue(hips, cyclePct),
			knee: interpCycleValue(knees, cyclePct),
			onCycle: true
		};
	}

	return {
		hip: side === 'left' ? f.angles.leftHip : f.angles.rightHip,
		knee: side === 'left' ? f.angles.leftKnee : f.angles.rightKnee,
		onCycle: false
	};
}

/**
 * Returns the live Trajectory Loop point (cm). On real video inside a valid cycle,
 * interpolates smoothly ON the averaged foot/ankle loop instead of flying off-loop.
 */
export function getLoopLivePoint(
	result: GaitAnalysisResult,
	frameIdx: number,
	side: 'left' | 'right',
	trackPoint: 'toe' | 'ankle',
	cmScale: number
): { x: number; y: number; onCycle: boolean } {
	const safeIdx = Math.min(Math.max(0, frameIdx), Math.max(0, result.frames.length - 1));
	const f = result.frames[safeIdx];
	if (!f) return { x: 0, y: 0, onCycle: false };

	const avgLoop =
		trackPoint === 'toe'
			? side === 'left'
				? result.cycleCurves.leftFootLoop
				: result.cycleCurves.rightFootLoop
			: side === 'left'
				? result.cycleCurves.leftAnkleLoop
				: result.cycleCurves.rightAnkleLoop;
	const cyclePct = side === 'left' ? f.leftCyclePct : f.rightCyclePct;

	if (
		result.source === 'video' &&
		avgLoop.length === 101 &&
		cyclePct !== null &&
		Number.isFinite(cyclePct)
	) {
		const pt = interpCyclePoint(avgLoop, cyclePct);
		if (pt) return { x: pt.x * cmScale, y: pt.y * cmScale, onCycle: true };
	}

	const raw =
		trackPoint === 'toe'
			? side === 'left'
				? f.leftFootRel
				: f.rightFootRel
			: side === 'left'
				? f.leftAnkleRel
				: f.rightAnkleRel;
	return { x: raw.x * cmScale, y: raw.y * cmScale, onCycle: false };
}
