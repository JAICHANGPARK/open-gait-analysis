import { KEYPOINT_NAMES, type Point2D, type PoseKeypoints, type PoseKeypoints3D } from './types';

export interface FloorCalibration {
	pointA: Point2D;
	pointB: Point2D;
	knownDistanceM: number;
}

export interface CalibrationDerived {
	valid: boolean;
	pixelSpanPx: number;
	metersPerPx: number;
	metersPerNormX: number;
	metersPerNormY: number;
	horizonTiltDeg: number;
	effectiveBodyScale: number;
}

/**
 * Computes real-world metric scale and camera roll angle from two floor markers
 * separated by a known horizontal distance (meters).
 */
export function computeFloorCalibration(
	cal: FloorCalibration | null | undefined,
	videoW: number,
	videoH: number,
	heightCm: number
): CalibrationDerived | null {
	if (!cal) return null;
	const distM = Number(cal.knownDistanceM);
	if (!Number.isFinite(distM) || distM < 0.3 || distM > 25) return null;
	if (!Number.isFinite(videoW) || !Number.isFinite(videoH) || videoW <= 0 || videoH <= 0) {
		return null;
	}
	if (
		!Number.isFinite(cal.pointA.x) ||
		!Number.isFinite(cal.pointA.y) ||
		!Number.isFinite(cal.pointB.x) ||
		!Number.isFinite(cal.pointB.y)
	) {
		return null;
	}

	let dxPx = (cal.pointB.x - cal.pointA.x) * videoW;
	let dyPx = (cal.pointB.y - cal.pointA.y) * videoH;
	const pixelSpanPx = Math.hypot(dxPx, dyPx);
	if (pixelSpanPx < 20) return null;

	// Normalize left-to-right so horizon tilt represents camera roll in [-90, 90]
	if (dxPx < 0) {
		dxPx = -dxPx;
		dyPx = -dyPx;
	}
	const rawTiltDeg = (Math.atan2(dyPx, dxPx) * 180) / Math.PI;
	const horizonTiltDeg = Math.max(-18, Math.min(18, rawTiltDeg));

	const metersPerPx = distM / pixelSpanPx;
	const metersPerNormX = metersPerPx * videoW;
	const metersPerNormY = metersPerPx * videoH;
	const safeHeightM = Math.max(0.5, (heightCm || 170) / 100);
	const effectiveBodyScale = safeHeightM / Math.max(1e-4, metersPerNormY);

	return {
		valid: true,
		pixelSpanPx,
		metersPerPx,
		metersPerNormX,
		metersPerNormY,
		horizonTiltDeg,
		effectiveBodyScale
	};
}

/**
 * De-rotates 2D normalized image keypoints around frame center in pixel space
 * by `-tiltDeg` to level handheld or tilted tripod recordings.
 */
export function derotateKeypoints2D(
	kp: PoseKeypoints,
	tiltDeg: number,
	videoW: number,
	videoH: number
): PoseKeypoints {
	if (!Number.isFinite(tiltDeg) || Math.abs(tiltDeg) < 0.25) return kp;
	const safeW = Math.max(1, videoW);
	const safeH = Math.max(1, videoH);
	const rad = (-tiltDeg * Math.PI) / 180;
	const cosT = Math.cos(rad);
	const sinT = Math.sin(rad);
	const cx = safeW * 0.5;
	const cy = safeH * 0.5;

	const out = {} as PoseKeypoints;
	for (const name of KEYPOINT_NAMES) {
		const p = kp[name];
		if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
			out[name] = p;
			continue;
		}
		const dx = p.x * safeW - cx;
		const dy = p.y * safeH - cy;
		const rx = dx * cosT - dy * sinT + cx;
		const ry = dx * sinT + dy * cosT + cy;
		out[name] = {
			x: rx / safeW,
			y: ry / safeH,
			visibility: p.visibility
		};
	}
	return out;
}

/**
 * De-rotates 3D camera-frame metric world keypoints around camera +Z axis
 * by `-tiltDeg` to match 2-point horizon-level floor calibration.
 */
export function derotateKeypoints3D(wkp: PoseKeypoints3D, tiltDeg: number): PoseKeypoints3D {
	if (!Number.isFinite(tiltDeg) || Math.abs(tiltDeg) < 0.25) return wkp;
	const rad = (-tiltDeg * Math.PI) / 180;
	const cosT = Math.cos(rad);
	const sinT = Math.sin(rad);

	const out = {} as PoseKeypoints3D;
	for (const name of KEYPOINT_NAMES) {
		const p = wkp[name];
		if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
			out[name] = p;
			continue;
		}
		out[name] = {
			x: p.x * cosT - p.y * sinT,
			y: p.x * sinT + p.y * cosT,
			z: p.z,
			visibility: p.visibility
		};
	}
	return out;
}
