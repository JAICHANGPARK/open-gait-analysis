<script lang="ts">
	import { clampToPlot, computeSafeAxisBounds, getLoopLivePoint } from '#lib/gait/chartBounds';
	import { buildGaitCorrectionPlan } from '#lib/gait/guidance';
	import { CLINICAL_NORMS, NORMATIVE_ANKLE_LOOP, NORMATIVE_FOOT_LOOP } from '#lib/gait/normative';
	import { STAIR_NOSING_OFFSET, getTerrainSurfacePctH } from '#lib/gait/terrain';
	import { getMessages } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import { handleRovingKeydown } from '#lib/ui/a11y';
	import type { GaitAnalysisResult, Point2D } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
		currentFrame: number;
	}

	let { result, currentFrame }: Props = $props();

	type ViewMode = 'loop' | 'world' | 'com';
	type TrackPoint = 'toe' | 'ankle';

	let mode = $state<ViewMode>('loop');
	let trackPoint = $state<TrackPoint>('toe');

	let wrapEl: HTMLDivElement | undefined = $state();
	let canvasEl: HTMLCanvasElement | undefined = $state();
	let cw = $state(520);
	let ch = $state(290);

	$effect(() => {
		if (!wrapEl) return;
		const ro = new ResizeObserver((entries) => {
			for (const entry of entries) {
				cw = Math.max(240, Math.round(entry.contentRect.width));
				ch = Math.max(220, Math.round(entry.contentRect.height));
			}
		});
		ro.observe(wrapEl);
		return () => ro.disconnect();
	});

	const cmScale = $derived(result.heightCm / 100);
	const gap = $derived(buildGaitCorrectionPlan(result).trajectoryGap);
	const t = $derived(getMessages(i18n.locale));

	function getRelPoint(frameIdx: number, side: 'left' | 'right'): Point2D {
		const f = result.frames[frameIdx];
		const raw =
			trackPoint === 'toe'
				? side === 'left'
					? f.leftFootRel
					: f.rightFootRel
				: side === 'left'
					? f.leftAnkleRel
					: f.rightAnkleRel;
		return { x: raw.x * cmScale, y: raw.y * cmScale };
	}

	function drawChart() {
		if (!canvasEl || result.frames.length === 0) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		if (canvasEl.width !== Math.round(cw * dpr) || canvasEl.height !== Math.round(ch * dpr)) {
			canvasEl.width = Math.round(cw * dpr);
			canvasEl.height = Math.round(ch * dpr);
		}
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;

		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cw, ch);

		const pad = { top: 20, right: 18, bottom: 38, left: 50 };
		const pw = cw - pad.left - pad.right;
		const ph = ch - pad.top - pad.bottom;
		const idx = Math.min(Math.max(0, currentFrame), result.frames.length - 1);

		const drawAxes = (
			xMin: number,
			xMax: number,
			yMin: number,
			yMax: number,
			xLabel: string,
			yLabel: string,
			xTicks = 6,
			yTicks = 4
		) => {
			const tx = (x: number) => pad.left + ((x - xMin) / Math.max(1e-6, xMax - xMin)) * pw;
			const ty = (y: number) => pad.top + ph - ((y - yMin) / Math.max(1e-6, yMax - yMin)) * ph;

			ctx.strokeStyle = '#E2E6EC';
			ctx.lineWidth = 1;
			ctx.font = '500 11px Pretendard Variable, sans-serif';
			ctx.fillStyle = '#525C6B';

			ctx.textAlign = 'center';
			ctx.textBaseline = 'top';
			for (let i = 0; i <= xTicks; i++) {
				const v = xMin + ((xMax - xMin) * i) / xTicks;
				const x = tx(v);
				ctx.beginPath();
				ctx.moveTo(x, pad.top);
				ctx.lineTo(x, pad.top + ph);
				ctx.stroke();
				ctx.fillText(Math.round(v).toString(), x, pad.top + ph + 6);
			}

			ctx.textAlign = 'right';
			ctx.textBaseline = 'middle';
			for (let i = 0; i <= yTicks; i++) {
				const v = yMin + ((yMax - yMin) * i) / yTicks;
				const y = ty(v);
				ctx.beginPath();
				ctx.moveTo(pad.left, y);
				ctx.lineTo(pad.left + pw, y);
				ctx.stroke();
				ctx.fillText(v.toFixed(Math.abs(yMax - yMin) < 12 ? 1 : 0), pad.left - 8, y);
			}

			if (xMin < 0 && xMax > 0) {
				ctx.strokeStyle = '#CBD3DF';
				ctx.beginPath();
				ctx.moveTo(tx(0), pad.top);
				ctx.lineTo(tx(0), pad.top + ph);
				ctx.stroke();
			}
			if (yMin <= 0 && yMax >= 0) {
				ctx.strokeStyle = '#94A3B8';
				ctx.lineWidth = 1.4;
				ctx.beginPath();
				ctx.moveTo(pad.left, ty(0));
				ctx.lineTo(pad.left + pw, ty(0));
				ctx.stroke();
			}

			ctx.fillStyle = '#525C6B';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'bottom';
			ctx.fillText(xLabel, pad.left + pw / 2, ch - 3);

			ctx.save();
			ctx.translate(14, pad.top + ph / 2);
			ctx.rotate(-Math.PI / 2);
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText(yLabel, 0, 0);
			ctx.restore();

			return { tx, ty };
		};

		if (mode === 'loop') {
			const tType = result.terrain?.type ?? 'level';
			const isLevel = tType === 'level';
			const normLoop = isLevel
				? (trackPoint === 'toe' ? NORMATIVE_FOOT_LOOP : NORMATIVE_ANKLE_LOOP).map((p) => ({
						x: p.x * cmScale,
						y: p.y * cmScale
					}))
				: [];

			const xVals: number[] = normLoop.map((p) => p.x);
			const yVals: number[] = normLoop.map((p) => p.y);
			if (result.source === 'video') {
				const avgL =
					trackPoint === 'toe'
						? result.cycleCurves.leftFootLoop
						: result.cycleCurves.leftAnkleLoop;
				const avgR =
					trackPoint === 'toe'
						? result.cycleCurves.rightFootLoop
						: result.cycleCurves.rightAnkleLoop;
				for (const p of [...avgL, ...avgR]) {
					xVals.push(p.x * cmScale);
					yVals.push(p.y * cmScale);
				}
			}
			for (let i = 0; i < result.frames.length; i++) {
				const l = getRelPoint(i, 'left');
				const r = getRelPoint(i, 'right');
				xVals.push(l.x, r.x);
				yVals.push(l.y, r.y);
			}
			const [minX, maxX] = computeSafeAxisBounds(xVals, -38, 58, {
				absMin: -95,
				absMax: 95,
				step: 10,
				pad: 4,
				useQuantile: result.source === 'video'
			});
			const [, maxY] = computeSafeAxisBounds(yVals, 0, trackPoint === 'toe' ? 20 : 30, {
				absMin: 0,
				absMax: isLevel ? (trackPoint === 'toe' ? 40 : 48) : 65,
				step: 5,
				pad: 3,
				useQuantile: result.source === 'video'
			});

			const { tx, ty } = drawAxes(
				minX,
				maxX,
				0,
				maxY,
				t.trajectory.xLoop,
				tType === 'stairs'
					? t.trajectory.yStairs
					: tType === 'incline'
						? t.trajectory.yIncline
						: t.trajectory.yLevel,
				6,
				4
			);

			ctx.save();
			ctx.beginPath();
			ctx.rect(pad.left, pad.top, pw, ph);
			ctx.clip();

			// MTC reference strip when viewing toe trajectory on level ground
			if (trackPoint === 'toe' && isLevel) {
				const [mtcLo, mtcHi] = CLINICAL_NORMS.mtcCm;
				ctx.fillStyle = 'rgba(5, 150, 105, 0.12)';
				ctx.fillRect(pad.left, ty(mtcHi), pw, Math.max(2, ty(mtcLo) - ty(mtcHi)));
			}

			// Normative dashed reference loop (level ground only) — crisp emerald target trajectory
			if (normLoop.length > 0) {
				ctx.save();
				ctx.setLineDash([5, 4]);
				ctx.strokeStyle = 'rgba(5, 150, 105, 0.85)';
				ctx.lineWidth = 2.0;
				ctx.beginPath();
				normLoop.forEach((p, i) => {
					if (i === 0) ctx.moveTo(tx(p.x), ty(p.y));
					else ctx.lineTo(tx(p.x), ty(p.y));
				});
				ctx.closePath();
				ctx.stroke();
				ctx.restore();
			}

			// Directional correction arrows pointing from actual trajectory toward Normal Target Loop
			if (trackPoint === 'toe' && isLevel) {
				const drawCorrArrow = (from: Point2D, to: Point2D, label: string) => {
					const x0 = tx(from.x);
					const y0 = ty(from.y);
					const x1 = tx(to.x);
					const y1 = ty(to.y);
					const dist = Math.hypot(x1 - x0, y1 - y0);
					if (dist < 14) return;
					const ang = Math.atan2(y1 - y0, x1 - x0);
					ctx.save();
					ctx.strokeStyle = '#0F766E';
					ctx.lineWidth = 1.6;
					ctx.beginPath();
					ctx.moveTo(x0, y0);
					ctx.lineTo(x1, y1);
					ctx.stroke();
					ctx.fillStyle = '#0F766E';
					ctx.beginPath();
					ctx.moveTo(x1, y1);
					ctx.lineTo(x1 - Math.cos(ang - 0.45) * 7, y1 - Math.sin(ang - 0.45) * 7);
					ctx.lineTo(x1 - Math.cos(ang + 0.45) * 7, y1 - Math.sin(ang + 0.45) * 7);
					ctx.closePath();
					ctx.fill();
					ctx.font = '600 10.5px Pretendard Variable, sans-serif';
					const tw = ctx.measureText(label).width;
					const mx = clampToPlot((x0 + x1) / 2, pad.left + tw / 2 + 6, pad.left + pw - tw / 2 - 6);
					const my = clampToPlot((y0 + y1) / 2 - 10, pad.top + 10, pad.top + ph - 10);
					ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
					ctx.beginPath();
					ctx.roundRect(mx - tw / 2 - 4, my - 7.5, tw + 8, 15, 4);
					ctx.fill();
					ctx.strokeStyle = 'rgba(15, 118, 110, 0.4)';
					ctx.lineWidth = 1;
					ctx.stroke();
					ctx.fillStyle = '#0F766E';
					ctx.textAlign = 'center';
					ctx.textBaseline = 'middle';
					ctx.fillText(label, mx, my);
					ctx.restore();
				};

				if (gap.actualHsPt && Math.abs(gap.frontReachDiffCm) >= 6) {
					drawCorrArrow(
						gap.actualHsPt,
						gap.normHsPt,
						`${gap.frontReachDiffCm < 0 ? '+' : ''}${(-gap.frontReachDiffCm).toFixed(0)}cm`
					);
				}
				if (gap.actualMswPt && Math.abs(gap.midSwingHeightDiffCm) >= 0.8) {
					drawCorrArrow(
						gap.actualMswPt,
						gap.normMswPt,
						`${gap.midSwingHeightDiffCm < 0 ? '▲+' : '▼−'}${Math.abs(gap.midSwingHeightDiffCm).toFixed(1)}cm`
					);
				}
			}

			const drawFootTrail = (side: 'left' | 'right', rgb: string) => {
				if (result.source === 'video') {
					const avgLoop =
						trackPoint === 'toe'
							? side === 'left'
								? result.cycleCurves.leftFootLoop
								: result.cycleCurves.rightFootLoop
							: side === 'left'
								? result.cycleCurves.leftAnkleLoop
								: result.cycleCurves.rightAnkleLoop;

					if (avgLoop.length === 101) {
						ctx.beginPath();
						avgLoop.forEach((p, i) => {
							const x = tx(p.x * cmScale);
							const y = ty(p.y * cmScale);
							if (i === 0) ctx.moveTo(x, y);
							else ctx.lineTo(x, y);
						});
						ctx.closePath();
						ctx.strokeStyle = `rgb(${rgb})`;
						ctx.lineWidth = 2.4;
						ctx.stroke();
					}

					// Short subtle recent trail (~0.8s) with jump/NaN guard so live progression stays clean
					const win = Math.max(8, Math.round(result.fps * 0.8));
					const start = Math.max(0, idx - win);
					for (let i = start + 1; i <= idx; i++) {
						const u = (i - start) / Math.max(1, idx - start);
						const p0 = getRelPoint(i - 1, side);
						const p1 = getRelPoint(i, side);
						if (
							!Number.isFinite(p0.x) ||
							!Number.isFinite(p0.y) ||
							!Number.isFinite(p1.x) ||
							!Number.isFinite(p1.y) ||
							Math.hypot(p1.x - p0.x, p1.y - p0.y) > 25
						) {
							continue;
						}
						ctx.beginPath();
						ctx.moveTo(tx(p0.x), ty(p0.y));
						ctx.lineTo(tx(p1.x), ty(p1.y));
						ctx.strokeStyle = `rgba(${rgb}, ${0.15 + u * 0.3})`;
						ctx.lineWidth = 1.2 + u * 1.1;
						ctx.lineCap = 'round';
						ctx.stroke();
					}
				} else {
					ctx.beginPath();
					for (let i = 0; i <= idx; i++) {
						const p = getRelPoint(i, side);
						if (i === 0) ctx.moveTo(tx(p.x), ty(p.y));
						else ctx.lineTo(tx(p.x), ty(p.y));
					}
					ctx.strokeStyle = `rgba(${rgb}, 0.18)`;
					ctx.lineWidth = 1.4;
					ctx.stroke();

					const win = Math.max(12, Math.round(result.fps * 1.4));
					const start = Math.max(0, idx - win);
					for (let i = start + 1; i <= idx; i++) {
						const u = (i - start) / Math.max(1, idx - start);
						const p0 = getRelPoint(i - 1, side);
						const p1 = getRelPoint(i, side);
						ctx.beginPath();
						ctx.moveTo(tx(p0.x), ty(p0.y));
						ctx.lineTo(tx(p1.x), ty(p1.y));
						ctx.strokeStyle = `rgba(${rgb}, ${0.22 + u * 0.78})`;
						ctx.lineWidth = 1.6 + u * 1.8;
						ctx.lineCap = 'round';
						ctx.stroke();
					}
				}

				const cur = getLoopLivePoint(result, idx, side, trackPoint, cmScale);
				if (Number.isFinite(cur.x) && Number.isFinite(cur.y)) {
					ctx.beginPath();
					ctx.arc(
						clampToPlot(tx(cur.x), pad.left + 6, pad.left + pw - 6),
						clampToPlot(ty(cur.y), pad.top + 6, pad.top + ph - 6),
						5.5,
						0,
						Math.PI * 2
					);
					ctx.fillStyle = `rgb(${rgb})`;
					ctx.fill();
					ctx.strokeStyle = '#FFFFFF';
					ctx.lineWidth = 2;
					ctx.stroke();
				}
			};

			drawFootTrail('left', '2, 132, 199');
			drawFootTrail('right', '234, 88, 12');

			// Mark mean HS & TO positions on averaged loop for quick visual anchor
			const drawAnchorDot = (p: Point2D | undefined, label: string, color: string) => {
				if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
				const x = clampToPlot(tx(p.x * cmScale), pad.left + 10, pad.left + pw - 10);
				const y = clampToPlot(ty(p.y * cmScale), pad.top + 14, pad.top + ph - 6);
				ctx.beginPath();
				ctx.arc(x, y, 3, 0, Math.PI * 2);
				ctx.fillStyle = color;
				ctx.fill();
				ctx.font = '600 10px Pretendard Variable, sans-serif';
				ctx.fillStyle = color;
				ctx.textAlign = 'center';
				ctx.textBaseline = 'bottom';
				ctx.fillText(label, x, Math.max(pad.top + 10, y - 4));
			};

			const refLoop = trackPoint === 'toe' ? result.cycleCurves.rightFootLoop : result.cycleCurves.rightAnkleLoop;
			if (refLoop.length === 101) {
				drawAnchorDot(refLoop[0], 'HS', '#C2410C');
				const toIdx = Math.round(Math.min(95, Math.max(5, result.cycleCurves.rightToeOffPct)));
				drawAnchorDot(refLoop[toIdx], 'TO', '#C2410C');
			}

			ctx.restore();

			ctx.font = '500 11px Pretendard Variable, sans-serif';
			ctx.textAlign = 'right';
			ctx.textBaseline = 'top';
			ctx.fillStyle = '#64748B';
			ctx.fillText(
				isLevel
					? trackPoint === 'toe'
						? t.trajectory.hintLoopToe
						: t.trajectory.hintLoopAnkle
					: t.trajectory.hintTerrain,
				cw - pad.right,
				pad.top - 15
			);
		} else if (mode === 'world') {
			const terrain = result.terrain;
			const tType = terrain?.type ?? 'level';
			const curX = result.frames[idx].pelvisWorld.x * cmScale;
			const winW = tType === 'stairs' ? 220 : 300;
			const xMin = Math.max(0, curX - winW * 0.75);
			const xMax = xMin + winW;

			let yMin = 0;
			let maxY = 20;
			if (tType !== 'level' && terrain) {
				const ySamples: number[] = [];
				for (const f of result.frames) {
					const lx = f.leftWorldFoot.x * cmScale;
					const rx = f.rightWorldFoot.x * cmScale;
					if (lx >= xMin - 20 && lx <= xMax + 20) ySamples.push(f.leftWorldFoot.y * cmScale);
					if (rx >= xMin - 20 && rx <= xMax + 20) ySamples.push(f.rightWorldFoot.y * cmScale);
				}
				ySamples.push(getTerrainSurfacePctH(xMin / cmScale, terrain, result.heightCm) * cmScale);
				ySamples.push(getTerrainSurfacePctH(xMax / cmScale, terrain, result.heightCm) * cmScale);
				yMin = Math.floor((Math.min(...ySamples) - 6) / 10) * 10;
				maxY = Math.ceil((Math.max(...ySamples) + 12) / 10) * 10;
			} else {
				const ys: number[] = [];
				for (const f of result.frames) {
					ys.push(f.leftWorldFoot.y * cmScale, f.rightWorldFoot.y * cmScale);
				}
				const [, safeMaxY] = computeSafeAxisBounds(ys, 0, 20, {
					absMin: 0,
					absMax: 45,
					step: 5,
					pad: 3,
					useQuantile: result.source === 'video'
				});
				maxY = safeMaxY;
			}

			const { tx, ty } = drawAxes(
				xMin,
				xMax,
				yMin,
				maxY,
				t.trajectory.xWorld,
				tType === 'level' ? t.trajectory.yWorldLevel : t.trajectory.yWorldElev,
				6,
				4
			);

			ctx.save();
			ctx.beginPath();
			ctx.rect(pad.left, pad.top, pw, ph);
			ctx.clip();

			// Draw terrain elevation profile under world foot traces
			if (tType === 'incline' && terrain) {
				const slopeTan = Math.tan((terrain.slopeDeg * Math.PI) / 180);
				ctx.save();
				ctx.setLineDash([5, 4]);
				ctx.strokeStyle = '#64748B';
				ctx.lineWidth = 1.6;
				ctx.beginPath();
				ctx.moveTo(tx(xMin), ty(xMin * slopeTan));
				ctx.lineTo(tx(xMax), ty(xMax * slopeTan));
				ctx.stroke();
				ctx.restore();
			} else if (tType === 'stairs' && terrain) {
				const tread = terrain.stairTreadCm;
				const riser = terrain.stairRiserCm;
				const kStart = Math.floor(xMin / tread) - 1;
				const kEnd = Math.ceil(xMax / tread) + 1;
				ctx.save();
				ctx.strokeStyle = '#64748B';
				ctx.lineWidth = 1.6;
				ctx.beginPath();
				for (let k = kStart; k <= kEnd; k++) {
					const xF = (k - STAIR_NOSING_OFFSET) * tread;
					const xB = (k + 1 - STAIR_NOSING_OFFSET) * tread;
					if (k === kStart) ctx.moveTo(tx(xF), ty((k - 1) * riser));
					else ctx.lineTo(tx(xF), ty((k - 1) * riser));
					ctx.lineTo(tx(xF), ty(k * riser));
					ctx.lineTo(tx(xB), ty(k * riser));
				}
				ctx.stroke();
				ctx.restore();
			}

			const drawWorldLine = (side: 'left' | 'right', color: string) => {
				ctx.beginPath();
				let started = false;
				let prevPy: number | null = null;
				for (let i = 0; i <= idx; i++) {
					const raw =
						side === 'left' ? result.frames[i].leftWorldFoot : result.frames[i].rightWorldFoot;
					const px = raw.x * cmScale;
					const py = raw.y * cmScale;
					if (!Number.isFinite(px) || !Number.isFinite(py) || px < xMin - 30) {
						started = false;
						prevPy = null;
						continue;
					}
					if (!started || (prevPy !== null && Math.abs(py - prevPy) > 30)) {
						ctx.moveTo(tx(px), ty(py));
						started = true;
					} else {
						ctx.lineTo(tx(px), ty(py));
					}
					prevPy = py;
				}
				ctx.strokeStyle = color;
				ctx.lineWidth = 2.4;
				ctx.stroke();

				const cur =
					side === 'left' ? result.frames[idx].leftWorldFoot : result.frames[idx].rightWorldFoot;
				if (Number.isFinite(cur.x) && Number.isFinite(cur.y)) {
					ctx.beginPath();
					ctx.arc(
						clampToPlot(tx(cur.x * cmScale), pad.left + 6, pad.left + pw - 6),
						clampToPlot(ty(cur.y * cmScale), pad.top + 6, pad.top + ph - 6),
						5,
						0,
						Math.PI * 2
					);
					ctx.fillStyle = color;
					ctx.fill();
					ctx.strokeStyle = '#FFFFFF';
					ctx.lineWidth = 2;
					ctx.stroke();
				}
			};

			drawWorldLine('left', '#0284C7');
			drawWorldLine('right', '#EA580C');
			ctx.restore();
		} else {
			const cxs = result.frames.map((f) => Math.abs(f.comLateralPctH * cmScale));
			const cys = result.frames.map((f) => Math.abs(f.comVerticalPctH * cmScale));
			const [, limX] = computeSafeAxisBounds(cxs, 0, 5, {
				absMin: 0,
				absMax: 40,
				step: 2,
				pad: 1.5,
				useQuantile: result.source === 'video'
			});
			const [, limY] = computeSafeAxisBounds(cys, 0, 5, {
				absMin: 0,
				absMax: 40,
				step: 2,
				pad: 1.5,
				useQuantile: result.source === 'video'
			});

			const { tx, ty } = drawAxes(
				-limX,
				limX,
				-limY,
				limY,
				t.trajectory.xCom,
				t.trajectory.yCom,
				4,
				4
			);

			ctx.save();
			ctx.beginPath();
			ctx.rect(pad.left, pad.top, pw, ph);
			ctx.clip();

			const traceCom = (endIdx: number, color: string, width: number) => {
				ctx.beginPath();
				let started = false;
				let pxPrev = 0;
				let pyPrev = 0;
				for (let i = 0; i <= endIdx; i++) {
					const f = result.frames[i];
					const cx = f.comLateralPctH * cmScale;
					const cy = f.comVerticalPctH * cmScale;
					if (!Number.isFinite(cx) || !Number.isFinite(cy)) {
						started = false;
						continue;
					}
					if (!started || Math.hypot(cx - pxPrev, cy - pyPrev) > 18) {
						ctx.moveTo(tx(cx), ty(cy));
						started = true;
					} else {
						ctx.lineTo(tx(cx), ty(cy));
					}
					pxPrev = cx;
					pyPrev = cy;
				}
				ctx.strokeStyle = color;
				ctx.lineWidth = width;
				ctx.stroke();
			};

			traceCom(result.frames.length - 1, 'rgba(5, 150, 105, 0.18)', 1.5);
			traceCom(idx, '#059669', 2.4);

			const cur = result.frames[idx];
			const curX = cur.comLateralPctH * cmScale;
			const curY = cur.comVerticalPctH * cmScale;
			if (Number.isFinite(curX) && Number.isFinite(curY)) {
				ctx.beginPath();
				ctx.arc(
					clampToPlot(tx(curX), pad.left + 6, pad.left + pw - 6),
					clampToPlot(ty(curY), pad.top + 6, pad.top + ph - 6),
					5.5,
					0,
					Math.PI * 2
				);
				ctx.fillStyle = '#059669';
				ctx.fill();
				ctx.strokeStyle = '#FFFFFF';
				ctx.lineWidth = 2;
				ctx.stroke();
			}

			ctx.restore();
		}
	}

	$effect(() => {
		void result;
		void currentFrame;
		void mode;
		void trackPoint;
		void cw;
		void ch;
		void i18n.locale;
		drawChart();
	});

	const curIdx = $derived(Math.min(Math.max(0, currentFrame), Math.max(0, result.frames.length - 1)));
	const curLeft = $derived(result.frames.length > 0 ? getRelPoint(curIdx, 'left') : { x: 0, y: 0 });
	const curRight = $derived(result.frames.length > 0 ? getRelPoint(curIdx, 'right') : { x: 0, y: 0 });
	const curFrameData = $derived(result.frames[curIdx]);
	const chartAriaLabel = $derived(
		mode === 'com'
			? `${t.trajectory.title} (${t.trajectory.com}) · ${t.trajectory.comVert} ${((curFrameData?.comVerticalPctH ?? 0) * cmScale).toFixed(1)} cm`
			: `${t.trajectory.title} (${mode === 'loop' ? t.trajectory.loop : t.trajectory.world}) · ${t.trajectory.leftLabel} X ${curLeft.x.toFixed(1)}, Y ${curLeft.y.toFixed(1)} cm · ${t.trajectory.rightLabel} X ${curRight.x.toFixed(1)}, Y ${curRight.y.toFixed(1)} cm`
	);
</script>

<section class="panel-surface p-4 flex flex-col gap-3" aria-label={t.trajectory.sectionAria}>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
			{t.trajectory.title}
		</h2>

		<div class="flex flex-wrap items-center gap-2 max-w-full">
			{#if mode === 'loop'}
				<div class="seg-group" role="group" aria-label={t.trajectory.trackPointAria}>
					<button
						type="button"
						class="seg-option"
						aria-pressed={trackPoint === 'toe'}
						onclick={() => (trackPoint = 'toe')}
					>
						{t.trajectory.toe}
					</button>
					<button
						type="button"
						class="seg-option"
						aria-pressed={trackPoint === 'ankle'}
						onclick={() => (trackPoint = 'ankle')}
					>
						{t.trajectory.ankle}
					</button>
				</div>
			{/if}

			<div
				class="seg-group seg-scroll"
				role="tablist"
				tabindex="-1"
				aria-label={t.trajectory.modeAria}
				onkeydown={(e) => handleRovingKeydown(e, '[role="tab"]', 'horizontal')}
			>
				<button
					type="button"
					role="tab"
					aria-selected={mode === 'loop'}
					tabindex={mode === 'loop' ? 0 : -1}
					class="seg-option"
					onclick={() => (mode = 'loop')}
				>
					{t.trajectory.loop}
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={mode === 'world'}
					tabindex={mode === 'world' ? 0 : -1}
					class="seg-option"
					onclick={() => (mode = 'world')}
				>
					{t.trajectory.world}
				</button>
				<button
					type="button"
					role="tab"
					aria-selected={mode === 'com'}
					tabindex={mode === 'com' ? 0 : -1}
					class="seg-option"
					onclick={() => (mode = 'com')}
				>
					{t.trajectory.com}
				</button>
			</div>
		</div>
	</div>

	<div bind:this={wrapEl} dir="ltr" role="img" aria-label={chartAriaLabel} class="w-full" style="height: clamp(230px, 34vw, 290px);">
		<canvas bind:this={canvasEl} aria-hidden="true" class="w-full h-full block"></canvas>
	</div>

	{#if curFrameData}
		<div
			class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t text-sm-ui tabular-nums"
			style="border-color: var(--border-hairline); color: var(--ink-muted);"
		>
			{#if mode === 'com'}
				<span>{t.trajectory.comVert} <strong style="color: var(--color-com-text);">{(curFrameData.comVerticalPctH * cmScale).toFixed(1)} cm</strong></span>
				<span>{t.trajectory.comLat} <strong style="color: var(--ink-primary);">{(curFrameData.comLateralPctH * cmScale).toFixed(1)} cm</strong></span>
			{:else}
				<span>
					{t.trajectory.leftLabel} {trackPoint === 'toe' ? t.trajectory.toe : t.trajectory.ankle}:
					<strong style="color: var(--color-left-text);">
						X {curLeft.x.toFixed(1)} · Y {curLeft.y.toFixed(1)} cm
					</strong>
				</span>
				<span>
					{t.trajectory.rightLabel} {trackPoint === 'toe' ? t.trajectory.toe : t.trajectory.ankle}:
					<strong style="color: var(--color-right-text);">
						X {curRight.x.toFixed(1)} · Y {curRight.y.toFixed(1)} cm
					</strong>
				</span>
			{/if}
		</div>
	{/if}
</section>
