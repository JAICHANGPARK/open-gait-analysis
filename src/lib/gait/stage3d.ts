import { NORMATIVE_FOOT_LOOP } from './normative';
import { STAIR_NOSING_OFFSET, getEffectiveSlopeDeg, getStairElevationPctH } from './terrain';
import type { GaitAnalysisResult, Landmark3D, PoseKeypoints3D } from './types';

export type Stage3DPresetId = 'threeQuarter' | 'side' | 'front' | 'rear' | 'top';

export interface Stage3DCamera {
	yawDeg: number;
	pitchDeg: number;
	zoom: number;
}

export const STAGE3D_PRESETS: Record<Stage3DPresetId, Stage3DCamera> = {
	threeQuarter: { yawDeg: 34, pitchDeg: 18, zoom: 1.0 },
	side: { yawDeg: 0, pitchDeg: 5, zoom: 1.05 },
	front: { yawDeg: 90, pitchDeg: 8, zoom: 1.05 },
	rear: { yawDeg: -90, pitchDeg: 8, zoom: 1.05 },
	top: { yawDeg: 0, pitchDeg: 82, zoom: 1.0 }
};

export interface Projected3D {
	x: number;
	y: number;
	depth: number;
	scale: number;
}

export interface Stage3DRenderOptions {
	showSkeleton: boolean;
	showTrails: boolean;
	showNormalTarget: boolean;
	trailSeconds: number;
	axisLabels?: { fwd: string; right: string; up: string };
	sourceBadge?: string;
}

const DEG2RAD = Math.PI / 180;
const CAM_DIST = 3.8;

/**
 * Pure perspective projection from GaitLab unified anatomical 3D space
 * (+X forward, +Y up from floor, +Z subject right) onto 2D canvas coordinates.
 *
 * Conventions:
 *  - yaw=0, pitch=0: pure side view (+X screen right, +Y screen up, +Z toward viewer).
 *  - yaw=+90: front view (subject faces camera; +Z right side appears on viewer left).
 *  - yaw=-90: rear view (subject walks away; +Z right side appears on viewer right).
 *  - pitch=+82..90: top-down view.
 */
export function projectPoint3D(
	pt: { x: number; y: number; z: number },
	camera: Stage3DCamera,
	cw: number,
	ch: number,
	targetY = 0.85
): Projected3D {
	const dx = pt.x;
	const dy = pt.y - targetY;
	const dz = pt.z;

	const yaw = camera.yawDeg * DEG2RAD;
	const pitch = camera.pitchDeg * DEG2RAD;
	const cosY = Math.cos(yaw);
	const sinY = Math.sin(yaw);
	const cosP = Math.cos(pitch);
	const sinP = Math.sin(pitch);

	const rx = dx * cosY - dz * sinY;
	const rz1 = dx * sinY + dz * cosY;

	const ry = dy * cosP - rz1 * sinP;
	const rz = dy * sinP + rz1 * cosP;

	const depth = Math.max(0.6, CAM_DIST - rz);
	const focal = Math.min(cw, ch) * 1.15 * Math.max(0.4, Math.min(2.6, camera.zoom));
	const scale = focal / depth;

	return {
		x: cw * 0.5 + (rx / depth) * focal,
		y: ch * 0.52 - (ry / depth) * focal,
		depth,
		scale
	};
}

function isVisible(p: Landmark3D | undefined, minVis = 0.15): p is Landmark3D {
	return Boolean(
		p &&
			Number.isFinite(p.x) &&
			Number.isFinite(p.y) &&
			Number.isFinite(p.z) &&
			(p.visibility ?? 1) >= minVis
	);
}

function midPt(a: Landmark3D, b: Landmark3D): { x: number; y: number; z: number } {
	return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
}

function drawLine3D(
	ctx: CanvasRenderingContext2D,
	a: { x: number; y: number; z: number },
	b: { x: number; y: number; z: number },
	proj: (p: { x: number; y: number; z: number }) => Projected3D,
	stroke: string,
	lineWidth = 1,
	dashed?: number[]
) {
	const pa = proj(a);
	const pb = proj(b);
	ctx.save();
	if (dashed) ctx.setLineDash(dashed);
	ctx.strokeStyle = stroke;
	ctx.lineWidth = lineWidth;
	ctx.beginPath();
	ctx.moveTo(pa.x, pa.y);
	ctx.lineTo(pb.x, pb.y);
	ctx.stroke();
	ctx.restore();
}

function drawFloorAndTerrain(
	ctx: CanvasRenderingContext2D,
	result: GaitAnalysisResult,
	clampedFrame: number,
	heightM: number,
	proj: (p: { x: number; y: number; z: number }) => Projected3D
) {
	const frame = result.frames[clampedFrame];
	const tType = result.terrain?.type ?? 'level';
	const progM = ((frame?.pelvisWorld.x ?? 0) / 100) * heightM;
	const gridHalfX = 1.2;
	const gridHalfZ = 0.9;
	const step = 0.2;

	if (tType === 'stairs' && result.terrain) {
		const riserM = (result.terrain.stairRiserCm || 17.5) / 100;
		const treadM = (result.terrain.stairTreadCm || 28) / 100;
		const nosingM = STAIR_NOSING_OFFSET * treadM;
		const pelWorldElevM = ((frame?.pelvisWorld.y ?? 0) / 100) * heightM;
		const baseElevM = result.source === 'simulator' ? ((frame?.cameraElevPctH ?? 0) / 100) * heightM : pelWorldElevM - 0.85;
		const firstStepIdx = Math.floor((progM - 1.2) / treadM);
		const lastStepIdx = Math.ceil((progM + 1.4) / treadM);

		for (let k = firstStepIdx; k <= lastStepIdx; k++) {
			const x0 = k * treadM - nosingM - progM;
			const x1 = x0 + treadM;
			const yTop = k * riserM - baseElevM;
			const yBot = yTop - riserM;
			if (x1 < -1.6 || x0 > 1.6 || yTop < -1.2 || yBot > 1.6) continue;

			const t0 = proj({ x: x0, y: yTop, z: -gridHalfZ });
			const t1 = proj({ x: x1, y: yTop, z: -gridHalfZ });
			const t2 = proj({ x: x1, y: yTop, z: gridHalfZ });
			const t3 = proj({ x: x0, y: yTop, z: gridHalfZ });
			ctx.beginPath();
			ctx.moveTo(t0.x, t0.y);
			ctx.lineTo(t1.x, t1.y);
			ctx.lineTo(t2.x, t2.y);
			ctx.lineTo(t3.x, t3.y);
			ctx.closePath();
			ctx.fillStyle = 'rgba(30, 41, 59, 0.58)';
			ctx.fill();
			ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
			ctx.lineWidth = 1;
			ctx.stroke();

			const r0 = proj({ x: x0, y: yBot, z: -gridHalfZ });
			const r1 = proj({ x: x0, y: yBot, z: gridHalfZ });
			ctx.beginPath();
			ctx.moveTo(t0.x, t0.y);
			ctx.lineTo(t3.x, t3.y);
			ctx.lineTo(r1.x, r1.y);
			ctx.lineTo(r0.x, r0.y);
			ctx.closePath();
			ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
			ctx.fill();
			ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
			ctx.stroke();
		}
		return;
	}

	const slopeDeg = tType === 'incline' ? getEffectiveSlopeDeg(result.terrain) : 0;
	const tanS = Math.tan(slopeDeg * DEG2RAD);
	const surfY = (x: number) => (tType === 'incline' ? x * tanS : 0);
	const offsetX = ((progM % step) + step) % step;

	// Subtle filled floor deck
	const c0 = proj({ x: -gridHalfX, y: surfY(-gridHalfX), z: -gridHalfZ });
	const c1 = proj({ x: gridHalfX, y: surfY(gridHalfX), z: -gridHalfZ });
	const c2 = proj({ x: gridHalfX, y: surfY(gridHalfX), z: gridHalfZ });
	const c3 = proj({ x: -gridHalfX, y: surfY(-gridHalfX), z: gridHalfZ });
	ctx.beginPath();
	ctx.moveTo(c0.x, c0.y);
	ctx.lineTo(c1.x, c1.y);
	ctx.lineTo(c2.x, c2.y);
	ctx.lineTo(c3.x, c3.y);
	ctx.closePath();
	ctx.fillStyle = 'rgba(30, 41, 59, 0.32)';
	ctx.fill();

	// Grid lines parallel to Z (scroll backward along X for walking progression cue)
	for (let x = -gridHalfX - offsetX; x <= gridHalfX + 0.001; x += step) {
		if (x < -gridHalfX - 0.001 || x > gridHalfX + 0.001) continue;
		const nearOrigin = Math.abs(x) < 0.04;
		drawLine3D(
			ctx,
			{ x, y: surfY(x), z: -gridHalfZ },
			{ x, y: surfY(x), z: gridHalfZ },
			proj,
			nearOrigin ? 'rgba(148, 163, 184, 0.30)' : 'rgba(148, 163, 184, 0.14)',
			nearOrigin ? 1.2 : 0.9
		);
	}

	// Grid lines parallel to X
	for (let z = -gridHalfZ; z <= gridHalfZ + 0.001; z += step) {
		const isCenter = Math.abs(z) < 0.01;
		drawLine3D(
			ctx,
			{ x: -gridHalfX, y: surfY(-gridHalfX), z },
			{ x: gridHalfX, y: surfY(gridHalfX), z },
			proj,
			isCenter ? 'rgba(16, 185, 129, 0.32)' : 'rgba(148, 163, 184, 0.14)',
			isCenter ? 1.25 : 0.9
		);
	}

	// Outer lab deck rim
	ctx.beginPath();
	ctx.moveTo(c0.x, c0.y);
	ctx.lineTo(c1.x, c1.y);
	ctx.lineTo(c2.x, c2.y);
	ctx.lineTo(c3.x, c3.y);
	ctx.closePath();
	ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
	ctx.lineWidth = 1.1;
	ctx.stroke();
}

function drawAxisGizmo(
	ctx: CanvasRenderingContext2D,
	proj: (p: { x: number; y: number; z: number }) => Projected3D,
	labels: { fwd: string; right: string; up: string }
) {
	const o = { x: -1.12, y: 0.01, z: 0.72 };
	const len = 0.26;
	const axes = [
		{ end: { x: o.x + len, y: o.y, z: o.z }, color: '#10B981', text: labels.fwd },
		{ end: { x: o.x, y: o.y + len, z: o.z }, color: '#FACC15', text: labels.up },
		{ end: { x: o.x, y: o.y, z: o.z + len }, color: '#FB923C', text: labels.right }
	];
	const po = proj(o);
	ctx.save();
	ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	for (const ax of axes) {
		const pe = proj(ax.end);
		ctx.strokeStyle = ax.color;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(po.x, po.y);
		ctx.lineTo(pe.x, pe.y);
		ctx.stroke();

		ctx.beginPath();
		ctx.arc(pe.x, pe.y, 2.5, 0, Math.PI * 2);
		ctx.fillStyle = ax.color;
		ctx.fill();

		const dx = pe.x - po.x;
		const dy = pe.y - po.y;
		const d = Math.hypot(dx, dy) || 1;
		ctx.fillStyle = ax.color;
		ctx.fillText(ax.text, pe.x + (dx / d) * 14, pe.y + (dy / d) * 14);
	}
	ctx.restore();
}

function drawGroundEllipse(
	ctx: CanvasRenderingContext2D,
	center: { x: number; y: number; z: number },
	rx: number,
	rz: number,
	proj: (p: { x: number; y: number; z: number }) => Projected3D,
	fill: string,
	stroke?: string
) {
	ctx.beginPath();
	const segs = 20;
	for (let i = 0; i <= segs; i++) {
		const a = (i / segs) * Math.PI * 2;
		const p = proj({ x: center.x + Math.cos(a) * rx, y: center.y, z: center.z + Math.sin(a) * rz });
		if (i === 0) ctx.moveTo(p.x, p.y);
		else ctx.lineTo(p.x, p.y);
	}
	ctx.closePath();
	ctx.fillStyle = fill;
	ctx.fill();
	if (stroke) {
		ctx.strokeStyle = stroke;
		ctx.lineWidth = 1.4;
		ctx.stroke();
	}
}

interface Drawable3D {
	depth: number;
	draw: () => void;
}

/**
 * Renders the interactive 3D clinical motion stage onto a 2D Canvas using
 * perspective projection and painter's-algorithm depth sorting (zero dependencies).
 */
export function renderStage3D(
	ctx: CanvasRenderingContext2D,
	cw: number,
	ch: number,
	result: GaitAnalysisResult,
	clampedFrame: number,
	camera: Stage3DCamera,
	opts: Stage3DRenderOptions
): void {
	const frame = result.frames[clampedFrame];
	const heightM = Math.max(0.8, result.heightCm / 100);
	const targetY = heightM * 0.5;
	const proj = (p: { x: number; y: number; z: number }) => projectPoint3D(p, camera, cw, ch, targetY);

	// 1. Dark clinical studio backdrop with subtle floor spotlight
	ctx.save();
	ctx.fillStyle = '#0F1419';
	ctx.fillRect(0, 0, cw, ch);
	const glow = ctx.createRadialGradient(cw * 0.5, ch * 0.62, 20, cw * 0.5, ch * 0.56, Math.max(cw, ch) * 0.58);
	glow.addColorStop(0, 'rgba(20, 184, 166, 0.10)');
	glow.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
	glow.addColorStop(1, 'rgba(15, 20, 25, 0)');
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, cw, ch);

	// 2. Floor grid / terrain + 3D axis gizmo
	drawFloorAndTerrain(ctx, result, clampedFrame, heightM, proj);
	drawAxisGizmo(
		ctx,
		proj,
		opts.axisLabels ?? { fwd: '+X', right: '+Z', up: '+Y' }
	);

	const pose = frame?.pose3D;
	if (!frame || !pose) {
		ctx.restore();
		return;
	}

	const tType = result.terrain?.type ?? 'level';
	const slopeTan = tType === 'incline' ? Math.tan(getEffectiveSlopeDeg(result.terrain) * DEG2RAD) : 0;
	const floorAtX = (x: number) => {
		if (tType === 'incline') return x * slopeTan;
		if (tType === 'stairs' && result.terrain) {
			const riserM = (result.terrain.stairRiserCm || 17.5) / 100;
			const treadM = (result.terrain.stairTreadCm || 28) / 100;
			const riserPctH = (riserM / heightM) * 100;
			const treadPctH = (treadM / heightM) * 100;
			const progPctH = frame.pelvisWorld.x ?? 0;
			const pelWorldElevM = ((frame.pelvisWorld.y ?? 0) / 100) * heightM;
			const baseElevM =
				result.source === 'simulator'
					? ((frame.cameraElevPctH ?? 0) / 100) * heightM
					: pelWorldElevM - 0.85;
			const elevPctH = getStairElevationPctH(progPctH + (x / heightM) * 100, riserPctH, treadPctH);
			return (elevPctH / 100) * heightM - baseElevM;
		}
		return 0;
	};

	// 3. Ground shadows & vertical MTC clearance drop lines
	if (isVisible(pose.leftHip) && isVisible(pose.rightHip)) {
		const pel = midPt(pose.leftHip, pose.rightHip);
		const pelFloorY = floorAtX(pel.x) + 0.002;
		drawGroundEllipse(ctx, { x: pel.x, y: pelFloorY, z: pel.z }, 0.22, 0.18, proj, 'rgba(2, 6, 23, 0.42)');
	}

	for (const side of ['left', 'right'] as const) {
		const toe = side === 'left' ? pose.leftFootIndex : pose.rightFootIndex;
		const inStance = side === 'left' ? frame.leftStance : frame.rightStance;
		if (!isVisible(toe)) continue;
		const fy = floorAtX(toe.x) + 0.003;
		const clearance = toe.y - fy;
		const accent = side === 'left' ? '#38BDF8' : '#FB923C';
		drawGroundEllipse(
			ctx,
			{ x: toe.x, y: fy, z: toe.z },
			inStance ? 0.08 : 0.06,
			inStance ? 0.055 : 0.04,
			proj,
			inStance ? `${accent}33` : 'rgba(2, 6, 23, 0.35)',
			inStance ? `${accent}CC` : undefined
		);
		if (clearance > 0.025) {
			drawLine3D(ctx, toe, { x: toe.x, y: fy, z: toe.z }, proj, `${accent}77`, 1.1, [3, 3]);
		}
		// Estimated 3D GRF vector (CoM Newton proxy, NOT force-plate) in simulator mode
		const grfFoot = side === 'left' ? frame.grf?.left : frame.grf?.right;
		const heel = side === 'left' ? pose.leftHeel : pose.rightHeel;
		if (result.source === 'simulator' && inStance && grfFoot && grfFoot.verticalBw >= 0.06 && isVisible(heel)) {
			const u = Math.min(1, Math.max(0, grfFoot.copFrac));
			const cop = {
				x: heel.x + (toe.x - heel.x) * u,
				y: floorAtX(heel.x + (toe.x - heel.x) * u) + 0.004,
				z: heel.z + (toe.z - heel.z) * u
			};
			const tip = {
				x: cop.x + grfFoot.apBw * 0.4,
				y: cop.y + Math.min(0.68, grfFoot.verticalBw * 0.4),
				z: cop.z
			};
			drawLine3D(ctx, cop, tip, proj, accent, 2.1);
			const pCop = proj(cop);
			const pTip = proj(tip);
			const dx = pTip.x - pCop.x;
			const dy = pTip.y - pCop.y;
			const plen = Math.hypot(dx, dy);
			if (plen > 8) {
				const ux = dx / plen;
				const uy = dy / plen;
				ctx.beginPath();
				ctx.moveTo(pTip.x, pTip.y);
				ctx.lineTo(pTip.x - ux * 8 - uy * 4, pTip.y - uy * 8 + ux * 4);
				ctx.moveTo(pTip.x, pTip.y);
				ctx.lineTo(pTip.x - ux * 8 + uy * 4, pTip.y - uy * 8 - ux * 4);
				ctx.strokeStyle = accent;
				ctx.lineWidth = 2.0;
				ctx.stroke();
			}
		}
	}

	// 4. 3D Normal Target Foot Trajectory Loop (level ground)
	if (opts.showNormalTarget && tType === 'level') {
		const rightZ = isVisible(pose.rightHip) ? pose.rightHip.z : 0.1;
		const leftZ = isVisible(pose.leftHip) ? pose.leftHip.z : -0.1;
		const drawLoop = (zPos: number, alpha: number) => {
			ctx.save();
			ctx.setLineDash([5, 4]);
			ctx.strokeStyle = `rgba(52, 211, 153, ${alpha})`;
			ctx.lineWidth = alpha > 0.5 ? 1.9 : 1.2;
			ctx.beginPath();
			NORMATIVE_FOOT_LOOP.forEach((p, idx) => {
				const q = proj({ x: (p.x / 100) * heightM, y: (p.y / 100) * heightM, z: zPos });
				if (idx === 0) ctx.moveTo(q.x, q.y);
				else ctx.lineTo(q.x, q.y);
			});
			ctx.closePath();
			ctx.stroke();
			ctx.restore();
		};
		drawLoop(leftZ, 0.28);
		drawLoop(rightZ, 0.72);

		const focusSide = frame.rightCyclePct !== null ? 'right' : 'left';
		const focusPct = focusSide === 'right' ? frame.rightCyclePct : frame.leftCyclePct;
		const focusToe = focusSide === 'right' ? pose.rightFootIndex : pose.leftFootIndex;
		const focusZ = focusSide === 'right' ? rightZ : leftZ;
		if (focusPct !== null && isVisible(focusToe)) {
			const pIdx = Math.round(Math.min(100, Math.max(0, focusPct)));
			const np = NORMATIVE_FOOT_LOOP[pIdx];
			const ideal3D = { x: (np.x / 100) * heightM, y: (np.y / 100) * heightM, z: focusZ };
			const gap3D = Math.hypot(ideal3D.x - focusToe.x, ideal3D.y - focusToe.y, ideal3D.z - focusToe.z);
			if (gap3D > 0.04 && gap3D < 0.75) {
				drawLine3D(ctx, focusToe, ideal3D, proj, 'rgba(52, 211, 153, 0.85)', 1.3, [3, 3]);
			}
			const pi = proj(ideal3D);
			ctx.beginPath();
			ctx.arc(pi.x, pi.y, 4.5, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(15, 20, 25, 0.75)';
			ctx.fill();
			ctx.strokeStyle = '#34D399';
			ctx.lineWidth = 1.8;
			ctx.stroke();
		}
	}

	// 5. Historical 3D Foot & Pelvis Trails
	if (opts.showTrails) {
		const winFrames = Math.max(6, Math.round(opts.trailSeconds * result.fps));
		const startIdx = Math.max(0, clampedFrame - winFrames);
		const drawTrail3D = (
			getter: (p: PoseKeypoints3D) => { x: number; y: number; z: number; visibility?: number } | null,
			rgb: string,
			baseWidth: number,
			maxY?: number
		) => {
			let prevRaw: { x: number; y: number; z: number } | null = null;
			let prevProj: Projected3D | null = null;
			const denom = Math.max(1, clampedFrame - startIdx);
			for (let idx = startIdx; idx <= clampedFrame; idx++) {
				const fp = result.frames[idx]?.pose3D;
				if (!fp) {
					prevRaw = null;
					prevProj = null;
					continue;
				}
				const pt = getter(fp);
				if (!pt || !isVisible(pt as Landmark3D, 0.2)) {
					prevRaw = null;
					prevProj = null;
					continue;
				}
				if (maxY !== undefined && pt.y > maxY) {
					prevRaw = null;
					prevProj = null;
					continue;
				}
				if (prevRaw && Math.hypot(pt.x - prevRaw.x, pt.y - prevRaw.y, pt.z - prevRaw.z) > 0.28) {
					prevRaw = pt;
					prevProj = proj(pt);
					continue;
				}
				const pp = proj(pt);
				if (prevProj) {
					const t = (idx - startIdx) / denom;
					ctx.beginPath();
					ctx.moveTo(prevProj.x, prevProj.y);
					ctx.lineTo(pp.x, pp.y);
					ctx.strokeStyle = `rgba(${rgb}, ${(0.08 + t * 0.78).toFixed(3)})`;
					ctx.lineWidth = baseWidth * (0.45 + t * 0.65);
					ctx.lineCap = 'round';
					ctx.stroke();
				}
				prevRaw = pt;
				prevProj = pp;
			}
		};

		const videoFootMaxY = result.source === 'video' ? heightM * 0.42 : undefined;
		drawTrail3D(
			(p) => (isVisible(p.leftHip) && isVisible(p.rightHip) ? { ...midPt(p.leftHip, p.rightHip), visibility: 1 } : null),
			'16, 185, 129',
			2.0
		);
		drawTrail3D((p) => p.leftFootIndex, '56, 189, 248', 2.4, videoFootMaxY);
		drawTrail3D((p) => p.rightFootIndex, '251, 146, 60', 2.4, videoFootMaxY);
	}

	// 6. Depth-sorted 3D Skeleton (Painter's Algorithm)
	if (opts.showSkeleton) {
		const drawables: Drawable3D[] = [];

		const addSeg = (
			a: Landmark3D | { x: number; y: number; z: number; visibility?: number },
			b: Landmark3D | { x: number; y: number; z: number; visibility?: number },
			color: string,
			radiusM: number
		) => {
			if (!isVisible(a as Landmark3D) || !isVisible(b as Landmark3D)) return;
			const pa = proj(a);
			const pb = proj(b);
			const avgDepth = (pa.depth + pb.depth) * 0.5;
			const lw = Math.max(2, radiusM * ((pa.scale + pb.scale) * 0.5));
			drawables.push({
				depth: avgDepth,
				draw: () => {
					ctx.beginPath();
					ctx.moveTo(pa.x, pa.y);
					ctx.lineTo(pb.x, pb.y);
					ctx.strokeStyle = 'rgba(15, 20, 25, 0.55)';
					ctx.lineWidth = lw + 2.5;
					ctx.lineCap = 'round';
					ctx.stroke();

					ctx.beginPath();
					ctx.moveTo(pa.x, pa.y);
					ctx.lineTo(pb.x, pb.y);
					ctx.strokeStyle = color;
					ctx.lineWidth = lw;
					ctx.lineCap = 'round';
					ctx.stroke();
				}
			});
		};

		const addSphere = (
			p: Landmark3D | { x: number; y: number; z: number; visibility?: number },
			radiusM: number,
			fill: string,
			stroke = '#0F1419'
		) => {
			if (!isVisible(p as Landmark3D)) return;
			const pp = proj(p);
			const r = Math.max(2.6, radiusM * pp.scale);
			drawables.push({
				depth: pp.depth - 0.005,
				draw: () => {
					ctx.beginPath();
					ctx.arc(pp.x, pp.y, r, 0, Math.PI * 2);
					ctx.fillStyle = fill;
					ctx.fill();
					ctx.strokeStyle = stroke;
					ctx.lineWidth = 1.5;
					ctx.stroke();
				}
			});
		};

		const addFootWedge = (
			ankle: Landmark3D,
			heel: Landmark3D,
			toe: Landmark3D,
			fill: string,
			stroke: string
		) => {
			if (!isVisible(ankle) || !isVisible(heel) || !isVisible(toe)) return;
			const pa = proj(ankle);
			const ph = proj(heel);
			const pt = proj(toe);
			const avgDepth = (pa.depth + ph.depth + pt.depth) / 3;
			drawables.push({
				depth: avgDepth,
				draw: () => {
					ctx.beginPath();
					ctx.moveTo(pa.x, pa.y);
					ctx.lineTo(ph.x, ph.y);
					ctx.lineTo(pt.x, pt.y);
					ctx.closePath();
					ctx.fillStyle = fill;
					ctx.fill();
					ctx.strokeStyle = stroke;
					ctx.lineWidth = 1.8;
					ctx.lineJoin = 'round';
					ctx.stroke();
				}
			});
		};

		const hasHips = isVisible(pose.leftHip) && isVisible(pose.rightHip);
		const hasShoulders = isVisible(pose.leftShoulder) && isVisible(pose.rightShoulder);
		const pel = hasHips ? { ...midPt(pose.leftHip, pose.rightHip), visibility: 1 } : null;
		const midSh = hasShoulders ? { ...midPt(pose.leftShoulder, pose.rightShoulder), visibility: 1 } : null;

		if (hasHips) addSeg(pose.leftHip, pose.rightHip, '#10B981', 0.024);
		if (hasShoulders) addSeg(pose.leftShoulder, pose.rightShoulder, '#CBD5E1', 0.022);
		if (pel && midSh) {
			addSeg(pel, midSh, '#E2E8F0', 0.028);
			addSphere(pel, 0.032, '#10B981');
			addSphere(midSh, 0.025, '#F1F5F9');
		}
		if (midSh && isVisible(pose.nose)) {
			const headCenter = {
				x: midSh.x + (pose.nose.x - midSh.x) * 0.72,
				y: midSh.y + (pose.nose.y - midSh.y) * 0.95,
				z: midSh.z + (pose.nose.z - midSh.z) * 0.72,
				visibility: pose.nose.visibility
			};
			addSeg(midSh, headCenter, '#E2E8F0', 0.02);
			addSphere(headCenter, 0.085, 'rgba(226, 232, 240, 0.90)', '#334155');
		} else if (midSh) {
			// Posterior/occluded nose fallback so head remains anatomically anchored in 3D view
			const headProxy = {
				x: midSh.x,
				y: midSh.y + 0.20,
				z: midSh.z,
				visibility: 1
			};
			addSeg(midSh, headProxy, 'rgba(226, 232, 240, 0.65)', 0.018);
			addSphere(headProxy, 0.082, 'rgba(203, 213, 225, 0.55)', '#475569');
		}

		// Left side (sky blue)
		addSeg(pose.leftShoulder, pose.leftElbow, '#7DD3FC', 0.018);
		addSeg(pose.leftElbow, pose.leftWrist, '#7DD3FC', 0.015);
		addSeg(pose.leftHip, pose.leftKnee, '#38BDF8', 0.026);
		addSeg(pose.leftKnee, pose.leftAnkle, '#38BDF8', 0.022);
		addFootWedge(pose.leftAnkle, pose.leftHeel, pose.leftFootIndex, 'rgba(56, 189, 248, 0.35)', '#38BDF8');
		addSphere(pose.leftHip, 0.024, '#38BDF8');
		addSphere(pose.leftKnee, 0.024, '#38BDF8');
		addSphere(pose.leftAnkle, 0.02, '#38BDF8');
		addSphere(pose.leftFootIndex, frame.leftStance ? 0.024 : 0.017, '#BAE6FD');

		// Right side (clinical orange)
		addSeg(pose.rightShoulder, pose.rightElbow, '#FDBA74', 0.018);
		addSeg(pose.rightElbow, pose.rightWrist, '#FDBA74', 0.015);
		addSeg(pose.rightHip, pose.rightKnee, '#FB923C', 0.026);
		addSeg(pose.rightKnee, pose.rightAnkle, '#FB923C', 0.022);
		addFootWedge(pose.rightAnkle, pose.rightHeel, pose.rightFootIndex, 'rgba(251, 146, 60, 0.35)', '#FB923C');
		addSphere(pose.rightHip, 0.024, '#FB923C');
		addSphere(pose.rightKnee, 0.024, '#FB923C');
		addSphere(pose.rightAnkle, 0.02, '#FB923C');
		addSphere(pose.rightFootIndex, frame.rightStance ? 0.024 : 0.017, '#FED7AA');

		drawables.sort((a, b) => b.depth - a.depth);
		for (const item of drawables) item.draw();
	}

	// 7. Subtle source badge in bottom-right corner
	if (opts.sourceBadge) {
		ctx.save();
		ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
		const w = ctx.measureText(opts.sourceBadge).width + 16;
		const bx = cw - w - 12;
		const by = ch - 30;
		ctx.fillStyle = 'rgba(15, 20, 25, 0.72)';
		ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.roundRect(bx, by, w, 20, 5);
		ctx.fill();
		ctx.stroke();
		ctx.fillStyle = '#CBD5E1';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(opts.sourceBadge, bx + w * 0.5, by + 10.5);
		ctx.restore();
	}

	ctx.restore();
}
