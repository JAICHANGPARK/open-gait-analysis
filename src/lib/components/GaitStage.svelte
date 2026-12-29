<script lang="ts">
	import type { FloorCalibration } from '#lib/gait/calibration';
	import { NORMATIVE_FOOT_LOOP, getRanchoPhase, getStairPhase } from '#lib/gait/normative';
	import {
		STAGE3D_PRESETS,
		renderStage3D,
		type Stage3DCamera,
		type Stage3DPresetId
	} from '#lib/gait/stage3d';
	import {
		STAIR_NOSING_OFFSET,
		getEffectiveSlopeDeg,
		getSlopeGradePct
	} from '#lib/gait/terrain';
	import { getMessages, getPhaseName } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import type { GaitAnalysisResult, PoseKeypoints } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
		currentFrame: number;
		isPlaying: boolean;
		playbackSpeed: number;
		videoUrl: string | null;
		showSkeleton: boolean;
		showTrails: boolean;
		showAngles: boolean;
		showNormalTarget?: boolean;
		trailSeconds: number;
		floorCalibration?: FloorCalibration | null;
		onChangeCalibration?: (cal: FloorCalibration | null) => void;
		onTogglePlay: () => void;
		onStepFrame: (delta: number) => void;
		onSeekFrame: (frame: number) => void;
		onChangeSpeed: (speed: number) => void;
		onToggleSkeleton: () => void;
		onToggleTrails: () => void;
		onToggleAngles: () => void;
		onToggleNormalTarget?: () => void;
		onChangeTrailSeconds: (sec: number) => void;
	}

	let {
		result,
		currentFrame,
		isPlaying,
		playbackSpeed,
		videoUrl,
		showSkeleton,
		showTrails,
		showAngles,
		showNormalTarget = true,
		trailSeconds,
		floorCalibration = null,
		onChangeCalibration,
		onTogglePlay,
		onStepFrame,
		onSeekFrame,
		onChangeSpeed,
		onToggleSkeleton,
		onToggleTrails,
		onToggleAngles,
		onToggleNormalTarget,
		onChangeTrailSeconds
	}: Props = $props();

	let containerEl: HTMLDivElement | undefined = $state();
	let canvasEl: HTMLCanvasElement | undefined = $state();
	let container3dEl: HTMLDivElement | undefined = $state();
	let canvas3dEl: HTMLCanvasElement | undefined = $state();
	let videoEl: HTMLVideoElement | undefined = $state();
	let containerWidth = $state(800);
	let containerHeight = $state(440);
	let stage3dWidth = $state(480);
	let stage3dHeight = $state(420);

	const hasVideo = $derived(result.source === 'video' && Boolean(videoUrl));
	let viewMode = $state<'2d' | 'split' | '3d'>('2d');
	let prevHasVideo = false;
	let activePreset3d = $state<Stage3DPresetId>('threeQuarter');
	let cam3d = $state<Stage3DCamera>({ ...STAGE3D_PRESETS.threeQuarter });
	let isDragging3d = $state(false);
	let dragLastX = 0;
	let dragLastY = 0;

	let isCalibrating = $state(false);
	let calPickStep = $state<'A' | 'B'>('A');
	let calPointA = $state<{ x: number; y: number } | null>(null);
	let calPointB = $state<{ x: number; y: number } | null>(null);
	let calDistM = $state(3.0);

	$effect(() => {
		const nowHasVideo = hasVideo;
		if (nowHasVideo && !prevHasVideo) {
			viewMode = 'split';
		} else if (!nowHasVideo && prevHasVideo && viewMode === 'split') {
			viewMode = '2d';
		}
		prevHasVideo = nowHasVideo;
	});

	$effect(() => {
		if (viewMode === '3d' && isCalibrating) {
			isCalibrating = false;
		}
	});

	$effect(() => {
		if (!floorCalibration && !isCalibrating) {
			calPointA = null;
			calPointB = null;
		} else if (floorCalibration && !isCalibrating) {
			calPointA = floorCalibration.pointA;
			calPointB = floorCalibration.pointB;
			calDistM = floorCalibration.knownDistanceM;
		}
	});

	function handleCalibrationClick(e: MouseEvent) {
		if (!isCalibrating || (viewMode !== '2d' && viewMode !== 'split') || result.source !== 'video' || !canvasEl) return;
		const r = canvasEl.getBoundingClientRect();
		const px = e.clientX - r.left;
		const py = e.clientY - r.top;
		const drawRect = getVideoDrawRect(containerWidth, containerHeight);
		const nx = Math.min(1, Math.max(0, (px - drawRect.x) / Math.max(1, drawRect.w)));
		const ny = Math.min(1, Math.max(0, (py - drawRect.y) / Math.max(1, drawRect.h)));
		if (calPickStep === 'A') {
			calPointA = { x: nx, y: ny };
			calPickStep = 'B';
		} else {
			calPointB = { x: nx, y: ny };
			calPickStep = 'A';
			if (calPointA && onChangeCalibration) {
				onChangeCalibration({
					pointA: calPointA,
					pointB: { x: nx, y: ny },
					knownDistanceM: Math.max(0.3, Math.min(25, Number(calDistM) || 3.0))
				});
			}
		}
	}

	function applyCalDist(val: number) {
		calDistM = Math.max(0.3, Math.min(25, val || 3.0));
		if (calPointA && calPointB && onChangeCalibration) {
			onChangeCalibration({
				pointA: calPointA,
				pointB: calPointB,
				knownDistanceM: calDistM
			});
		}
	}

	function resetCalibration() {
		calPointA = null;
		calPointB = null;
		calPickStep = 'A';
		onChangeCalibration?.(null);
	}

	function selectPreset3d(preset: Stage3DPresetId) {
		activePreset3d = preset;
		cam3d = { ...STAGE3D_PRESETS[preset] };
	}

	function handle3dPointerDown(e: PointerEvent) {
		if (viewMode !== '3d' && viewMode !== 'split') return;
		isDragging3d = true;
		dragLastX = e.clientX;
		dragLastY = e.clientY;
		(e.currentTarget as HTMLCanvasElement)?.setPointerCapture?.(e.pointerId);
	}

	function handle3dPointerMove(e: PointerEvent) {
		if (!isDragging3d || (viewMode !== '3d' && viewMode !== 'split')) return;
		const dx = e.clientX - dragLastX;
		const dy = e.clientY - dragLastY;
		dragLastX = e.clientX;
		dragLastY = e.clientY;
		cam3d = {
			yawDeg: ((cam3d.yawDeg - dx * 0.45 + 180) % 360 + 360) % 360 - 180,
			pitchDeg: Math.max(-10, Math.min(86, cam3d.pitchDeg + dy * 0.35)),
			zoom: cam3d.zoom
		};
	}

	function handle3dPointerUp(e: PointerEvent) {
		if (!isDragging3d) return;
		isDragging3d = false;
		(e.currentTarget as HTMLCanvasElement)?.releasePointerCapture?.(e.pointerId);
	}

	function handle3dWheel(e: WheelEvent) {
		if (viewMode !== '3d' && viewMode !== 'split') return;
		e.preventDefault();
		const nextZoom = cam3d.zoom * (e.deltaY < 0 ? 1.08 : 0.92);
		cam3d = { ...cam3d, zoom: Math.max(0.55, Math.min(2.2, nextZoom)) };
	}

	const totalFrames = $derived(Math.max(1, result.frames.length));
	const clampedFrame = $derived(Math.min(Math.max(0, currentFrame), totalFrames - 1));
	const activeFrame = $derived(result.frames[clampedFrame]);
	const ang = $derived(activeFrame?.angles ?? null);
	const t = $derived(getMessages(i18n.locale));
	const terrainType = $derived(result.terrain?.type ?? 'level');
	const isStairs = $derived(terrainType === 'stairs');
	const isIncline = $derived(terrainType === 'incline');
	const leftPhase = $derived(
		activeFrame
			? isStairs
				? getStairPhase(activeFrame.leftCyclePct)
				: getRanchoPhase(activeFrame.leftCyclePct)
			: null
	);
	const rightPhase = $derived(
		activeFrame
			? isStairs
				? getStairPhase(activeFrame.rightCyclePct)
				: getRanchoPhase(activeFrame.rightCyclePct)
			: null
	);

	$effect(() => {
		if (result.source === 'video' && videoEl && activeFrame && videoUrl) {
			const target = activeFrame.timeSec;
			if (Math.abs(videoEl.currentTime - target) > (isPlaying ? 0.08 : 0.015)) {
				try {
					videoEl.currentTime = target;
				} catch {
					// Ignore seeks while metadata settles
				}
			}
		}
	});

	$effect(() => {
		if (videoEl) {
			videoEl.playbackRate = playbackSpeed;
			if (isPlaying && result.source === 'video') {
				videoEl.play().catch(() => {});
			} else {
				videoEl.pause();
			}
		}
	});

	$effect(() => {
		if (!containerEl) return;
		const ro = new ResizeObserver((entries) => {
			for (const entry of entries) {
				containerWidth = Math.max(200, Math.round(entry.contentRect.width));
				containerHeight = Math.max(240, Math.round(entry.contentRect.height));
			}
		});
		ro.observe(containerEl);
		return () => ro.disconnect();
	});

	$effect(() => {
		if (!container3dEl) return;
		const ro = new ResizeObserver((entries) => {
			for (const entry of entries) {
				stage3dWidth = Math.max(200, Math.round(entry.contentRect.width));
				stage3dHeight = Math.max(240, Math.round(entry.contentRect.height));
			}
		});
		ro.observe(container3dEl);
		return () => ro.disconnect();
	});

	function getVideoDrawRect(cw: number, ch: number) {
		const vw = videoEl?.videoWidth || result.videoWidth;
		const vh = videoEl?.videoHeight || result.videoHeight;
		if (result.source !== 'video' || !vw || !vh) {
			return { x: 0, y: 0, w: cw, h: ch };
		}
		const vAspect = vw / vh;
		const cAspect = cw / ch;
		if (vAspect > cAspect) {
			const w = cw;
			const h = cw / vAspect;
			return { x: 0, y: (ch - h) / 2, w, h };
		}
		const h = ch;
		const w = ch * vAspect;
		return { x: (cw - w) / 2, y: 0, w, h };
	}

	function mapPoint(
		nx: number,
		ny: number,
		rect: { x: number; y: number; w: number; h: number }
	) {
		if (result.source === 'simulator') {
			const unit = Math.min(rect.w, rect.h);
			return {
				x: rect.x + rect.w / 2 + (nx - 0.5) * unit,
				y: rect.y + ny * rect.h
			};
		}
		return { x: rect.x + nx * rect.w, y: rect.y + ny * rect.h };
	}

	function drawTaperedLimb(
		ctx: CanvasRenderingContext2D,
		a: { x: number; y: number },
		b: { x: number; y: number },
		rA: number,
		rB: number,
		fill: string,
		stroke: string
	) {
		const dx = b.x - a.x;
		const dy = b.y - a.y;
		const len = Math.hypot(dx, dy);
		if (len < 2) return;
		const nx = -dy / len;
		const ny = dx / len;

		ctx.beginPath();
		ctx.moveTo(a.x + nx * rA, a.y + ny * rA);
		ctx.lineTo(b.x + nx * rB, b.y + ny * rB);
		ctx.arc(b.x, b.y, rB, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
		ctx.lineTo(a.x - nx * rA, a.y - ny * rA);
		ctx.arc(a.x, a.y, rA, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
		ctx.closePath();
		ctx.fillStyle = fill;
		ctx.fill();
		ctx.strokeStyle = stroke;
		ctx.lineWidth = 1.2;
		ctx.stroke();
	}

	function drawShoe(
		ctx: CanvasRenderingContext2D,
		ankle: { x: number; y: number },
		heel: { x: number; y: number },
		toe: { x: number; y: number },
		fill: string,
		stroke: string
	) {
		const dx = toe.x - heel.x;
		const dy = toe.y - heel.y;
		const len = Math.hypot(dx, dy);
		if (len < 2) return;
		const ux = dx / len;
		const uy = dy / len;
		// Upward perpendicular (toward ankle)
		const nx = uy;
		const ny = -ux;

		const heelBack = { x: heel.x - ux * 5, y: heel.y - uy * 5 };
		const heelTop = { x: heelBack.x + nx * 10, y: heelBack.y + ny * 10 };
		const instep = { x: ankle.x + ux * (len * 0.34) + nx * 3, y: ankle.y + uy * (len * 0.34) + ny * 3 };
		const toeTip = { x: toe.x + ux * 6, y: toe.y + uy * 6 };
		const toeTop = { x: toeTip.x + nx * 6, y: toeTip.y + ny * 6 };

		ctx.beginPath();
		ctx.moveTo(heelBack.x, heelBack.y);
		ctx.lineTo(heelTop.x, heelTop.y);
		ctx.quadraticCurveTo(ankle.x - ux * 2, ankle.y + ny * 4, instep.x, instep.y);
		ctx.lineTo(toeTop.x, toeTop.y);
		ctx.quadraticCurveTo(toeTip.x + ux * 2, toeTip.y + ny * 3, toeTip.x, toeTip.y);
		ctx.lineTo(heelBack.x, heelBack.y);
		ctx.closePath();
		ctx.fillStyle = fill;
		ctx.fill();
		ctx.strokeStyle = stroke;
		ctx.lineWidth = 1.6;
		ctx.lineJoin = 'round';
		ctx.stroke();
	}

	interface PlacedLabel {
		x: number;
		y: number;
		w: number;
		h: number;
	}

	function overlapsLabel(cand: PlacedLabel, placed: PlacedLabel[]): boolean {
		const pad = 3;
		return placed.some(
			(p) =>
				Math.abs(cand.x - p.x) < (cand.w + p.w) / 2 + pad &&
				Math.abs(cand.y - p.y) < (cand.h + p.h) / 2 + pad
		);
	}

	function drawAngleArc(
		ctx: CanvasRenderingContext2D,
		center: { x: number; y: number },
		p1: { x: number; y: number },
		p2: { x: number; y: number },
		label: string,
		color: string,
		radius = 18,
		labelOffset = 14,
		placedLabels?: PlacedLabel[]
	) {
		const a1 = Math.atan2(p1.y - center.y, p1.x - center.x);
		const a2 = Math.atan2(p2.y - center.y, p2.x - center.x);
		let diff = a2 - a1;
		while (diff > Math.PI) diff -= Math.PI * 2;
		while (diff < -Math.PI) diff += Math.PI * 2;

		ctx.save();
		ctx.beginPath();
		ctx.arc(center.x, center.y, radius, a1, a1 + diff, diff < 0);
		ctx.strokeStyle = color;
		ctx.lineWidth = 2;
		ctx.globalAlpha = 0.9;
		ctx.stroke();

		ctx.globalAlpha = 1;
		ctx.font = '600 10.5px Pretendard Variable, sans-serif';
		const midAng = a1 + diff / 2;
		const tw = ctx.measureText(label).width;
		const bw = tw + 8;
		const bh = 16;

		let tx = center.x + Math.cos(midAng) * (radius + labelOffset);
		let ty = center.y + Math.sin(midAng) * (radius + labelOffset);

		if (placedLabels) {
			const attempts = [
				{ x: tx, y: ty },
				{ x: tx, y: ty - 18 },
				{ x: tx, y: ty + 18 },
				{ x: tx + Math.cos(midAng) * 16, y: ty + Math.sin(midAng) * 16 }
			];
			const chosen = attempts.find((pos) => !overlapsLabel({ x: pos.x, y: pos.y, w: bw, h: bh }, placedLabels));
			if (!chosen) {
				ctx.restore();
				return;
			}
			tx = chosen.x;
			ty = chosen.y;
			placedLabels.push({ x: tx, y: ty, w: bw, h: bh });
		}

		ctx.fillStyle = 'rgba(15, 20, 25, 0.88)';
		ctx.beginPath();
		ctx.roundRect(tx - bw / 2, ty - bh / 2, bw, bh, 4);
		ctx.fill();
		ctx.strokeStyle = color;
		ctx.lineWidth = 0.8;
		ctx.globalAlpha = 0.55;
		ctx.stroke();
		ctx.globalAlpha = 1;
		ctx.fillStyle = '#F8FAFC';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(label, tx, ty + 0.5);
		ctx.restore();
	}

	function render3dOnCanvas(targetCanvas: HTMLCanvasElement, cw: number, ch: number) {
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		if (targetCanvas.width !== Math.round(cw * dpr) || targetCanvas.height !== Math.round(ch * dpr)) {
			targetCanvas.width = Math.round(cw * dpr);
			targetCanvas.height = Math.round(ch * dpr);
		}
		const ctx3d = targetCanvas.getContext('2d');
		if (!ctx3d) return;
		ctx3d.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx3d.clearRect(0, 0, cw, ch);
		const hasWorld = Boolean(activeFrame?.worldKeypoints);
		const badge = hasWorld
			? t.stage.badge3dWorld
			: result.source === 'simulator'
				? t.stage.badge3dSim
				: t.stage.badge3dEst;
		renderStage3D(ctx3d, cw, ch, result, clampedFrame, cam3d, {
			showSkeleton,
			showTrails,
			showNormalTarget,
			trailSeconds,
			sourceBadge: badge
		});
	}

	function drawStage() {
		if (!canvasEl || !activeFrame) return;
		if (viewMode === '3d') {
			render3dOnCanvas(canvasEl, containerWidth, containerHeight);
			return;
		}
		if (viewMode === 'split' && hasVideo && canvas3dEl) {
			render3dOnCanvas(canvas3dEl, stage3dWidth, stage3dHeight);
		}

		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const cw = containerWidth;
		const ch = containerHeight;
		if (canvasEl.width !== Math.round(cw * dpr) || canvasEl.height !== Math.round(ch * dpr)) {
			canvasEl.width = Math.round(cw * dpr);
			canvasEl.height = Math.round(ch * dpr);
		}
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;

		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cw, ch);

		const isSim = result.source === 'simulator';
		const rect = getVideoDrawRect(cw, ch);
		const unit = isSim ? Math.min(rect.w, rect.h) : rect.w;
		const groundPxY = rect.y + result.groundY * rect.h;
		const terrain = result.terrain;
		const tType = terrain?.type ?? 'level';
		const slopeDeg = terrain?.slopeDeg ?? 0;
		const slopeRad = (slopeDeg * Math.PI) / 180;
		const tanSlope = Math.tan(slopeRad);
		const effectiveTanSlope = isSim ? tanSlope * (rect.h / Math.max(1, unit)) : tanSlope;
		const effectiveSlopeRad = Math.atan(effectiveTanSlope);

		const getSurfaceYAtPxX = (pxX: number, footY: number): number => {
			if (tType === 'incline') {
				return groundPxY - (pxX - (rect.x + rect.w / 2)) * effectiveTanSlope;
			}
			if (tType === 'stairs') {
				return footY;
			}
			return groundPxY;
		};

		if (isSim) {
			ctx.fillStyle = '#0F1419';
			ctx.fillRect(0, 0, cw, ch);

			const gridStep = Math.max(36, Math.round(result.bodyScale * rect.h * 0.2));
			const progressPx =
				(((activeFrame.pelvisWorld.x / 100) * result.bodyScale * unit) % gridStep + gridStep) %
				gridStep;
			const vertShiftPx =
				tType !== 'level'
					? ((((activeFrame.cameraElevPctH ?? 0) / 100) * result.bodyScale * rect.h) % gridStep +
							gridStep) %
						gridStep
					: 0;

			// Subtle architectural background grid
			ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
			ctx.lineWidth = 1;
			ctx.beginPath();
			for (let x = -progressPx; x <= cw + gridStep; x += gridStep) {
				ctx.moveTo(x, 0);
				ctx.lineTo(x, ch);
			}
			for (let y = vertShiftPx; y <= ch + gridStep; y += gridStep) {
				ctx.moveTo(0, y);
				ctx.lineTo(cw, y);
			}
			ctx.stroke();

			if (tType === 'level') {
				const gGrad = ctx.createLinearGradient(0, groundPxY, 0, ch);
				gGrad.addColorStop(0, 'rgba(30, 41, 59, 0.80)');
				gGrad.addColorStop(1, 'rgba(15, 20, 25, 1)');
				ctx.fillStyle = gGrad;
				ctx.fillRect(0, groundPxY, cw, ch - groundPxY);

				ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
				ctx.lineWidth = 1.5;
				ctx.beginPath();
				ctx.moveTo(0, groundPxY);
				ctx.lineTo(cw, groundPxY);
				ctx.stroke();

				ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
				ctx.lineWidth = 1;
				ctx.beginPath();
				for (let x = -progressPx; x <= cw + gridStep; x += gridStep / 2) {
					ctx.moveTo(x, groundPxY);
					ctx.lineTo(x, groundPxY + 7);
				}
				ctx.stroke();
			} else if (tType === 'incline') {
				const yLeft = getSurfaceYAtPxX(0, groundPxY);
				const yRight = getSurfaceYAtPxX(cw, groundPxY);

				const gGrad = ctx.createLinearGradient(0, Math.min(yLeft, yRight), 0, ch);
				gGrad.addColorStop(0, 'rgba(30, 41, 59, 0.86)');
				gGrad.addColorStop(1, 'rgba(15, 20, 25, 1)');
				ctx.fillStyle = gGrad;
				ctx.beginPath();
				ctx.moveTo(0, yLeft);
				ctx.lineTo(cw, yRight);
				ctx.lineTo(cw, ch);
				ctx.lineTo(0, ch);
				ctx.closePath();
				ctx.fill();

				// Ramp top rail
				ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.moveTo(0, yLeft);
				ctx.lineTo(cw, yRight);
				ctx.stroke();

				// Moving calibration ticks perpendicular to ramp surface
				const tickSpacing = 28;
				const alongDist =
					((activeFrame.pelvisWorld.x / 100) * result.bodyScale * unit) /
					Math.max(0.4, Math.cos(effectiveSlopeRad));
				const phaseTick = ((alongDist % tickSpacing) + tickSpacing) % tickSpacing;
				const cx0 = cw / 2;
				const cy0 = groundPxY;
				const ux = Math.cos(effectiveSlopeRad);
				const uy = -Math.sin(effectiveSlopeRad);
				const nx = Math.sin(effectiveSlopeRad);
				const ny = Math.cos(effectiveSlopeRad);
				ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
				ctx.lineWidth = 1.2;
				ctx.beginPath();
				for (let d = -cw; d <= cw; d += tickSpacing) {
					const s = d - phaseTick;
					const tx = cx0 + ux * s;
					const ty = cy0 + uy * s;
					if (tx < -10 || tx > cw + 10) continue;
					ctx.moveTo(tx, ty);
					ctx.lineTo(tx + nx * 8, ty + ny * 8);
				}
				ctx.stroke();

				// Subtle horizontal angle reference wedge near bottom-left
				const refX = 24;
				const refY = ch - 26;
				const refLen = 48;
				ctx.save();
				ctx.setLineDash([3, 3]);
				ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
				ctx.lineWidth = 1;
				ctx.beginPath();
				ctx.moveTo(refX, refY);
				ctx.lineTo(refX + refLen, refY);
				ctx.stroke();
				ctx.setLineDash([]);
				ctx.strokeStyle = '#38BDF8';
				ctx.lineWidth = 1.6;
				ctx.beginPath();
				ctx.moveTo(refX, refY);
				ctx.lineTo(refX + refLen * ux, refY + refLen * uy);
				ctx.stroke();
				ctx.beginPath();
				ctx.arc(refX, refY, 26, -slopeRad, 0, false);
				ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
				ctx.lineWidth = 1.2;
				ctx.stroke();
				ctx.font = '600 11px Pretendard Variable, sans-serif';
				ctx.fillStyle = '#CBD5E1';
				ctx.textAlign = 'left';
				ctx.textBaseline = 'middle';
				ctx.fillText(
					`${t.controls.incline} ${slopeDeg.toFixed(1)}° (${getSlopeGradePct(slopeDeg).toFixed(1)}%)`,
					refX + refLen + 10,
					refY - 6
				);
				ctx.restore();
			} else if (tType === 'stairs' && terrain) {
				const h = Math.max(100, result.heightCm);
				const riserPctH = (terrain.stairRiserCm / h) * 100;
				const treadPctH = (terrain.stairTreadCm / h) * 100;
				const camX = activeFrame.pelvisWorld.x;
				const camElev = activeFrame.cameraElevPctH ?? activeFrame.pelvisWorld.y;
				const worldToPx = (wx: number, wz: number) => ({
					x: rect.x + rect.w / 2 + ((wx - camX) * result.bodyScale * unit) / 100,
					y: rect.y + (result.groundY - ((wz - camElev) * result.bodyScale) / 100) * rect.h
				});

				const kStart = Math.floor((camX - 180) / treadPctH);
				const kEnd = Math.ceil((camX + 180) / treadPctH);

				// Filled staircase body polygon
				ctx.beginPath();
				const firstPt = worldToPx((kStart - STAIR_NOSING_OFFSET) * treadPctH, (kStart - 1) * riserPctH);
				ctx.moveTo(firstPt.x, ch);
				for (let k = kStart; k <= kEnd; k++) {
					const xFront = (k - STAIR_NOSING_OFFSET) * treadPctH;
					const xBack = (k + 1 - STAIR_NOSING_OFFSET) * treadPctH;
					const pBot = worldToPx(xFront, (k - 1) * riserPctH);
					const pTop = worldToPx(xFront, k * riserPctH);
					const pBack = worldToPx(xBack, k * riserPctH);
					ctx.lineTo(pBot.x, pBot.y);
					ctx.lineTo(pTop.x, pTop.y);
					ctx.lineTo(pBack.x, pBack.y);
				}
				const lastBack = worldToPx((kEnd + 1 - STAIR_NOSING_OFFSET) * treadPctH, kEnd * riserPctH);
				ctx.lineTo(lastBack.x, ch);
				ctx.closePath();
				const stGrad = ctx.createLinearGradient(0, 80, 0, ch);
				stGrad.addColorStop(0, 'rgba(30, 41, 59, 0.88)');
				stGrad.addColorStop(1, 'rgba(15, 20, 25, 0.98)');
				ctx.fillStyle = stGrad;
				ctx.fill();

				// Step outlines & illuminated nosings
				for (let k = kStart; k <= kEnd; k++) {
					const xFront = (k - STAIR_NOSING_OFFSET) * treadPctH;
					const xBack = (k + 1 - STAIR_NOSING_OFFSET) * treadPctH;
					const pBot = worldToPx(xFront, (k - 1) * riserPctH);
					const pTop = worldToPx(xFront, k * riserPctH);
					const pBack = worldToPx(xBack, k * riserPctH);

					ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
					ctx.lineWidth = 1.6;
					ctx.beginPath();
					ctx.moveTo(pBot.x, pBot.y);
					ctx.lineTo(pTop.x, pTop.y);
					ctx.lineTo(pBack.x, pBack.y);
					ctx.stroke();

					// Illuminated stair nosing strip for clear swing-clearance inspection
					ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
					ctx.lineWidth = 2.6;
					ctx.beginPath();
					ctx.moveTo(pTop.x, pTop.y);
					ctx.lineTo(Math.min(pBack.x, pTop.x + 12), pTop.y);
					ctx.stroke();
				}

				// Bottom-left stair geometry readout
				const stLabel = `${t.controls.stairs} ${terrain.stairRiserCm.toFixed(1)}×${terrain.stairTreadCm.toFixed(0)}cm · ${t.controls.pitchLabel} ${getEffectiveSlopeDeg(terrain).toFixed(1)}°`;
				ctx.save();
				ctx.font = '600 11px Pretendard Variable, sans-serif';
				const stLabelW = ctx.measureText(stLabel).width + 16;
				ctx.fillStyle = 'rgba(15, 20, 25, 0.78)';
				ctx.beginPath();
				ctx.roundRect(14, ch - 34, stLabelW, 22, 5);
				ctx.fill();
				ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
				ctx.lineWidth = 1;
				ctx.stroke();
				ctx.fillStyle = '#E2E8F0';
				ctx.textAlign = 'left';
				ctx.textBaseline = 'middle';
				ctx.fillText(stLabel, 22, ch - 23);
				ctx.restore();
			}

			ctx.setLineDash([4, 6]);
			ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
			ctx.beginPath();
			ctx.moveTo(cw / 2, 18);
			ctx.lineTo(cw / 2, ch - 18);
			ctx.stroke();
			ctx.setLineDash([]);
		}

		// Clip 2D video overlays (trails, skeleton, target loop, on-body arcs) strictly to video rect
		ctx.save();
		if (!isSim) {
			ctx.beginPath();
			ctx.rect(rect.x, rect.y, rect.w, rect.h);
			ctx.clip();
		}

		// Real-time motion trails
		if (showTrails && clampedFrame > 1) {
			const trailFrames = Math.max(8, Math.round(result.fps * trailSeconds));
			const startIdx = Math.max(0, clampedFrame - trailFrames);

			const maxJumpPx = isSim ? Math.max(48, rect.h * 0.16) : 0.16 * Math.max(rect.w, rect.h);
			const drawTrail = (
				getPos: (idx: number) => { x: number; y: number },
				rgb: string,
				width: number,
				isValid?: (idx: number) => boolean
			) => {
				for (let i = startIdx + 1; i <= clampedFrame; i++) {
					if (isValid && (!isValid(i - 1) || !isValid(i))) continue;
					const prev = getPos(i - 1);
					const curr = getPos(i);
					if (
						!Number.isFinite(prev.x) ||
						!Number.isFinite(prev.y) ||
						!Number.isFinite(curr.x) ||
						!Number.isFinite(curr.y)
					) {
						continue;
					}
					if (!isSim && Math.hypot(curr.x - prev.x, curr.y - prev.y) > maxJumpPx) continue;
					const u = (i - startIdx) / Math.max(1, clampedFrame - startIdx);
					ctx.beginPath();
					ctx.moveTo(prev.x, prev.y);
					ctx.lineTo(curr.x, curr.y);
					ctx.strokeStyle = `rgba(${rgb}, ${0.08 + u * 0.78})`;
					ctx.lineWidth = width * (0.45 + u * 0.65);
					ctx.lineCap = 'round';
					ctx.stroke();
				}
			};

			const currProgPx = isSim ? (activeFrame.pelvisWorld.x * result.bodyScale * unit) / 100 : 0;
			const currCamElevPx =
				isSim && tType !== 'level'
					? ((activeFrame.cameraElevPctH ?? 0) * result.bodyScale * rect.h) / 100
					: 0;
			const toStage = (idx: number, nx: number, ny: number) => {
				const p = mapPoint(nx, ny, rect);
				if (!isSim) return p;
				const fProgPx = (result.frames[idx].pelvisWorld.x * result.bodyScale * unit) / 100;
				const fCamElevPx =
					tType !== 'level'
						? ((result.frames[idx].cameraElevPctH ?? 0) * result.bodyScale * rect.h) / 100
						: 0;
				return { x: p.x - (currProgPx - fProgPx), y: p.y + (currCamElevPx - fCamElevPx) };
			};

			const footTrailValid = (i: number, side: 'left' | 'right') => {
				if (isSim) return true;
				const f = result.frames[i];
				const kpFoot = side === 'left' ? f.keypoints.leftFootIndex : f.keypoints.rightFootIndex;
				if ((kpFoot.visibility ?? 1) < 0.25) return false;
				const pelPx = mapPoint(f.pelvis.x, f.pelvis.y, rect);
				const footPx = mapPoint(kpFoot.x, kpFoot.y, rect);
				return footPx.y >= pelPx.y + 0.08 * (result.bodyScale * rect.h);
			};

			drawTrail(
				(i) => toStage(i, result.frames[i].pelvis.x, result.frames[i].pelvis.y),
				'16, 185, 129',
				2.4
			);
			drawTrail(
				(i) => toStage(i, result.frames[i].keypoints.leftFootIndex.x, result.frames[i].keypoints.leftFootIndex.y),
				'56, 189, 248',
				3.0,
				(i) => footTrailValid(i, 'left')
			);
			drawTrail(
				(i) => toStage(i, result.frames[i].keypoints.rightFootIndex.x, result.frames[i].keypoints.rightFootIndex.y),
				'251, 146, 60',
				3.0,
				(i) => footTrailValid(i, 'right')
			);
		}

		const kp: PoseKeypoints = activeFrame.keypoints;
		const pt = (p: { x: number; y: number }) => mapPoint(p.x, p.y, rect);

		const leftHip = pt(kp.leftHip);
		const rightHip = pt(kp.rightHip);
		const leftKnee = pt(kp.leftKnee);
		const rightKnee = pt(kp.rightKnee);
		const leftAnkle = pt(kp.leftAnkle);
		const rightAnkle = pt(kp.rightAnkle);
		const leftHeel = pt(kp.leftHeel);
		const rightHeel = pt(kp.rightHeel);
		const leftToe = pt(kp.leftFootIndex);
		const rightToe = pt(kp.rightFootIndex);
		const leftSh = pt(kp.leftShoulder);
		const rightSh = pt(kp.rightShoulder);
		const leftEl = pt(kp.leftElbow);
		const rightEl = pt(kp.rightElbow);
		const leftWr = pt(kp.leftWrist);
		const rightWr = pt(kp.rightWrist);
		const nose = pt(kp.nose);
		const pelvis = pt(activeFrame.pelvis);
		const midSh = pt(activeFrame.midShoulder);

		// Estimated Ground Reaction Force (GRF) vector indicator (CoM Newton proxy, NOT force-plate)
		if (isSim) {
			const drawLoadCue = (
				heel: { x: number; y: number },
				toe: { x: number; y: number },
				stance: boolean,
				grfFoot: { verticalBw: number; apBw: number; copFrac: number } | undefined,
				color: string
			) => {
				if (!stance || !grfFoot || grfFoot.verticalBw < 0.04) return;
				const u = Math.min(1, Math.max(0, grfFoot.copFrac));
				const cx = heel.x + (toe.x - heel.x) * u;
				const cy = getSurfaceYAtPxX(cx, Math.max(heel.y, toe.y));
				const vecDx = grfFoot.apBw * result.walkingDir * 44;
				const vecDy = -Math.min(72, Math.max(8, grfFoot.verticalBw * 44));
				const len = Math.hypot(vecDx, vecDy);
				const ex = cx + vecDx;
				const ey = cy + vecDy;
				const ux = vecDx / Math.max(1e-4, len);
				const uy = vecDy / Math.max(1e-4, len);
				// Subtle contact glow ellipse scaled with vertical load
				ctx.fillStyle = color;
				ctx.globalAlpha = Math.min(0.45, 0.16 + grfFoot.verticalBw * 0.24);
				ctx.beginPath();
				ctx.ellipse(cx, cy + 1, 8 + grfFoot.verticalBw * 7, 3.0, 0, 0, Math.PI * 2);
				ctx.fill();
				// Physics-scaled GRF arrow pointing upward + braking/propulsion shear tilt
				ctx.globalAlpha = 0.85;
				ctx.strokeStyle = color;
				ctx.lineWidth = 2.2;
				ctx.beginPath();
				ctx.moveTo(cx, cy);
				ctx.lineTo(ex, ey);
				ctx.lineTo(ex - ux * 8 - uy * 4.5, ey - uy * 8 + ux * 4.5);
				ctx.moveTo(ex, ey);
				ctx.lineTo(ex - ux * 8 + uy * 4.5, ey - uy * 8 - ux * 4.5);
				ctx.stroke();
				if (grfFoot.verticalBw >= 0.25) {
					ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
					ctx.textAlign = 'center';
					ctx.fillStyle = color;
					ctx.fillText(`${grfFoot.verticalBw.toFixed(2)} BW est.`, ex, ey - 6);
				}
				ctx.globalAlpha = 1;
			};
			drawLoadCue(leftHeel, leftToe, activeFrame.leftStance, activeFrame.grf?.left, '#38BDF8');
			drawLoadCue(rightHeel, rightToe, activeFrame.rightStance, activeFrame.grf?.right, '#FB923C');
		}

		// High-craft anatomical rig in simulator mode
		if (isSim) {
			const headR = Math.max(13, result.bodyScale * rect.h * 0.064);

			// Far side (Left)
			drawTaperedLimb(ctx, leftSh, leftEl, 7, 5.5, 'rgba(56, 189, 248, 0.16)', 'rgba(56, 189, 248, 0.30)');
			drawTaperedLimb(ctx, leftEl, leftWr, 5.2, 4, 'rgba(56, 189, 248, 0.16)', 'rgba(56, 189, 248, 0.30)');
			drawTaperedLimb(ctx, leftHip, leftKnee, 13, 8.5, 'rgba(2, 132, 199, 0.24)', 'rgba(56, 189, 248, 0.45)');
			drawTaperedLimb(ctx, leftKnee, leftAnkle, 8.5, 5.2, 'rgba(2, 132, 199, 0.24)', 'rgba(56, 189, 248, 0.45)');
			drawShoe(ctx, leftAnkle, leftHeel, leftToe, 'rgba(56, 189, 248, 0.25)', '#38BDF8');

			// Ribcage / Torso tapered silhouette
			drawTaperedLimb(ctx, pelvis, midSh, 16, 20, 'rgba(148, 163, 184, 0.14)', 'rgba(203, 213, 225, 0.36)');

			// Articulated Segmented Spine (Pelvis -> Lumbar L3 -> Thorax/Shoulder)
			const l3 = {
				x: pelvis.x + (midSh.x - pelvis.x) * 0.42 - 5,
				y: pelvis.y + (midSh.y - pelvis.y) * 0.42
			};
			ctx.beginPath();
			ctx.moveTo(pelvis.x, pelvis.y);
			ctx.quadraticCurveTo(l3.x, l3.y, midSh.x, midSh.y);
			ctx.strokeStyle = '#E2E8F0';
			ctx.lineWidth = 2.6;
			ctx.stroke();

			// Whole-body Winter 14-segment Center of Mass crosshair ring
			if (activeFrame.com) {
				const comPt = pt(activeFrame.com);
				ctx.save();
				ctx.strokeStyle = '#34D399';
				ctx.lineWidth = 1.6;
				ctx.beginPath();
				ctx.arc(comPt.x, comPt.y, 5.5, 0, Math.PI * 2);
				ctx.stroke();
				ctx.beginPath();
				ctx.moveTo(comPt.x - 8, comPt.y);
				ctx.lineTo(comPt.x + 8, comPt.y);
				ctx.moveTo(comPt.x, comPt.y - 8);
				ctx.lineTo(comPt.x, comPt.y + 8);
				ctx.stroke();
				ctx.restore();
			}

			// Vertebral L3 node highlight
			ctx.beginPath();
			ctx.arc(l3.x + 2, l3.y, 3.2, 0, Math.PI * 2);
			ctx.fillStyle = '#FACC15';
			ctx.fill();

			// Articulated Pelvis Polygon (rotates dynamically with activeFrame.angles.pelvicTilt)
			const pTiltRad = (activeFrame.angles.pelvicTilt * Math.PI) / 180;
			ctx.save();
			ctx.translate(pelvis.x, pelvis.y);
			ctx.rotate(pTiltRad);
			ctx.beginPath();
			ctx.moveTo(-18, -7); // PSIS (back)
			ctx.lineTo(19, -5); // ASIS (front)
			ctx.lineTo(11, 10); // Pubic/Ischial front
			ctx.lineTo(-10, 11); // Ischial back
			ctx.closePath();
			ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
			ctx.fill();
			ctx.strokeStyle = '#10B981';
			ctx.lineWidth = 1.8;
			ctx.stroke();
			// ASIS -> PSIS axis reference line
			ctx.beginPath();
			ctx.moveTo(-18, -7);
			ctx.lineTo(19, -5);
			ctx.strokeStyle = '#34D399';
			ctx.lineWidth = 2.2;
			ctx.stroke();
			ctx.restore();

			// Anatomical Head Profile facing forward (+X)
			ctx.beginPath();
			ctx.arc(nose.x, nose.y, headR, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
			ctx.fill();
			ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
			ctx.lineWidth = 1.6;
			ctx.stroke();
			// Facing nose contour dot
			ctx.beginPath();
			ctx.moveTo(nose.x + headR - 1, nose.y - 2);
			ctx.lineTo(nose.x + headR + 4, nose.y + 2);
			ctx.lineTo(nose.x + headR - 1, nose.y + 5);
			ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
			ctx.lineWidth = 1.4;
			ctx.stroke();

			// Near side (Right)
			drawTaperedLimb(ctx, rightHip, rightKnee, 13.5, 9, 'rgba(234, 88, 12, 0.26)', 'rgba(251, 146, 60, 0.55)');
			drawTaperedLimb(ctx, rightKnee, rightAnkle, 9, 5.5, 'rgba(234, 88, 12, 0.26)', 'rgba(251, 146, 60, 0.55)');
			drawShoe(ctx, rightAnkle, rightHeel, rightToe, 'rgba(251, 146, 60, 0.28)', '#FB923C');
			drawTaperedLimb(ctx, rightSh, rightEl, 7.2, 5.5, 'rgba(251, 146, 60, 0.18)', 'rgba(251, 146, 60, 0.36)');
			drawTaperedLimb(ctx, rightEl, rightWr, 5.4, 4, 'rgba(251, 146, 60, 0.18)', 'rgba(251, 146, 60, 0.36)');
		}

		// Skeleton bones & joints overlay
		if (showSkeleton) {
			const isVis = (p: { x: number; y: number }, rawVis?: number) =>
				Number.isFinite(p.x) && Number.isFinite(p.y) && (isSim || (rawVis ?? 1) >= 0.25);
			const drawBone = (
				a: { x: number; y: number },
				b: { x: number; y: number },
				color: string,
				lw = 2.6,
				vA?: number,
				vB?: number
			) => {
				if (!isVis(a, vA) || !isVis(b, vB)) return;
				ctx.beginPath();
				ctx.moveTo(a.x, a.y);
				ctx.lineTo(b.x, b.y);
				ctx.strokeStyle = color;
				ctx.lineWidth = lw;
				ctx.lineCap = 'round';
				ctx.stroke();
			};
			const drawNode = (
				p: { x: number; y: number },
				r: number,
				color: string,
				ring = '#0F1419',
				v?: number
			) => {
				if (!isVis(p, v)) return;
				ctx.beginPath();
				ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
				ctx.fillStyle = color;
				ctx.fill();
				ctx.strokeStyle = ring;
				ctx.lineWidth = 1.5;
				ctx.stroke();
			};

			if (!isSim) {
				drawBone(leftSh, leftEl, '#38BDF8', 2.2, kp.leftShoulder.visibility, kp.leftElbow.visibility);
				drawBone(leftEl, leftWr, '#38BDF8', 2.0, kp.leftElbow.visibility, kp.leftWrist.visibility);
				drawBone(leftHip, leftKnee, '#0EA5E9', 3.2, kp.leftHip.visibility, kp.leftKnee.visibility);
				drawBone(leftKnee, leftAnkle, '#0EA5E9', 2.9, kp.leftKnee.visibility, kp.leftAnkle.visibility);
				drawBone(leftAnkle, leftHeel, '#38BDF8', 2.2, kp.leftAnkle.visibility, kp.leftHeel.visibility);
				drawBone(leftHeel, leftToe, '#38BDF8', 2.4, kp.leftHeel.visibility, kp.leftFootIndex.visibility);
				drawBone(pelvis, midSh, '#E2E8F0', 2.8);
				if (result.viewpoint.detectedView !== 'back') {
					drawBone(midSh, nose, '#CBD5E1', 2.0, undefined, kp.nose.visibility);
				}
				drawBone(rightHip, rightKnee, '#F97316', 3.2, kp.rightHip.visibility, kp.rightKnee.visibility);
				drawBone(rightKnee, rightAnkle, '#F97316', 2.9, kp.rightKnee.visibility, kp.rightAnkle.visibility);
				drawBone(rightAnkle, rightHeel, '#FB923C', 2.2, kp.rightAnkle.visibility, kp.rightHeel.visibility);
				drawBone(rightHeel, rightToe, '#FB923C', 2.4, kp.rightHeel.visibility, kp.rightFootIndex.visibility);
				drawBone(rightSh, rightEl, '#FB923C', 2.2, kp.rightShoulder.visibility, kp.rightElbow.visibility);
				drawBone(rightEl, rightWr, '#FB923C', 2.0, kp.rightElbow.visibility, kp.rightWrist.visibility);
			} else {
				// Crisp centerline bones inside anatomical contours
				drawBone(leftHip, leftKnee, '#38BDF8', 2.2);
				drawBone(leftKnee, leftAnkle, '#38BDF8', 2.0);
				drawBone(rightHip, rightKnee, '#FB923C', 2.4);
				drawBone(rightKnee, rightAnkle, '#FB923C', 2.2);
			}

			drawNode(leftKnee, 4.2, '#38BDF8', '#0F1419', kp.leftKnee.visibility);
			drawNode(leftAnkle, 3.8, '#38BDF8', '#0F1419', kp.leftAnkle.visibility);
			drawNode(leftToe, activeFrame.leftStance ? 5 : 3.6, '#7DD3FC', '#0F1419', kp.leftFootIndex.visibility);

			drawNode(rightKnee, 4.5, '#FB923C', '#0F1419', kp.rightKnee.visibility);
			drawNode(rightAnkle, 4.0, '#FB923C', '#0F1419', kp.rightAnkle.visibility);
			drawNode(rightToe, activeFrame.rightStance ? 5 : 3.6, '#FDBA74', '#0F1419', kp.rightFootIndex.visibility);

			drawNode(midSh, 4, '#F1F5F9');
			drawNode(pelvis, 5, '#10B981');
		}

		// Target Normal Gait Foot Trajectory Loop overlay (emerald dashed)
		if (
			showNormalTarget &&
			tType === 'level' &&
			(isSim || result.viewpoint.effectivePlane === 'sagittal') &&
			Number.isFinite(pelvis.x) &&
			Number.isFinite(pelvis.y)
		) {
			const midAnkPx = { x: (leftAnkle.x + rightAnkle.x) / 2, y: (leftAnkle.y + rightAnkle.y) / 2 };
			const videoLocalH = Math.hypot(midAnkPx.x - midSh.x, midAnkPx.y - midSh.y) / 0.75;
			const scalePxY = isSim
				? result.bodyScale * rect.h
				: Number.isFinite(videoLocalH) && videoLocalH > 60
					? videoLocalH
					: result.bodyScale * rect.h;
			const scalePxX = isSim ? result.bodyScale * unit : scalePxY;
			const baseFloorY = isSim
				? groundPxY
				: Math.max(leftHeel.y, rightHeel.y, leftToe.y, rightToe.y);
			const dir = isSim ? 1 : result.walkingDir;

			const toTargetPx = (pt: { x: number; y: number }) => ({
				x: pelvis.x + ((pt.x * dir) / 100) * scalePxX,
				y: baseFloorY - (pt.y / 100) * scalePxY
			});

			ctx.save();
			ctx.setLineDash([5, 4]);
			ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
			ctx.lineWidth = 1.9;
			ctx.beginPath();
			NORMATIVE_FOOT_LOOP.forEach((p, idx) => {
				const q = toTargetPx(p);
				if (idx === 0) ctx.moveTo(q.x, q.y);
				else ctx.lineTo(q.x, q.y);
			});
			ctx.closePath();
			ctx.stroke();
			ctx.setLineDash([]);

			// Phase-matched ideal target ring + dotted correction cue vector
			const focusPct =
				activeFrame.rightCyclePct !== null
					? activeFrame.rightCyclePct
					: activeFrame.leftCyclePct;
			const actualToe = activeFrame.rightCyclePct !== null ? rightToe : leftToe;
			if (focusPct !== null && Number.isFinite(actualToe.x) && Number.isFinite(actualToe.y)) {
				const pIdx = Math.round(Math.min(100, Math.max(0, focusPct)));
				const idealPt = toTargetPx(NORMATIVE_FOOT_LOOP[pIdx]);
				const gapPx = Math.hypot(idealPt.x - actualToe.x, idealPt.y - actualToe.y);
				if (gapPx > 14 && gapPx < 220) {
					ctx.setLineDash([3, 3]);
					ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
					ctx.lineWidth = 1.4;
					ctx.beginPath();
					ctx.moveTo(actualToe.x, actualToe.y);
					ctx.lineTo(idealPt.x, idealPt.y);
					ctx.stroke();
					ctx.setLineDash([]);
				}
				ctx.beginPath();
				ctx.arc(idealPt.x, idealPt.y, 4.5, 0, Math.PI * 2);
				ctx.fillStyle = 'rgba(15, 20, 25, 0.7)';
				ctx.fill();
				ctx.strokeStyle = '#34D399';
				ctx.lineWidth = 1.8;
				ctx.stroke();
			}
			ctx.restore();
		}

		// On-body angle arcs for all key joints (with collision-free label placement)
		if (showAngles) {
			const ang = activeFrame.angles;
			const isCompactStage = cw < 480;
			const placedLabels: PlacedLabel[] = [];
			const midAnkle = { x: (leftAnkle.x + rightAnkle.x) / 2, y: (leftAnkle.y + rightAnkle.y) / 2 };
			const subjectPxH = Math.hypot(midAnkle.x - midSh.x, midAnkle.y - midSh.y);
			const simplifyVideoArcs =
				!isSim && (result.viewpoint.effectivePlane !== 'sagittal' || subjectPxH < 170);

			// Vertical reference at pelvis for Lumbar/Trunk
			const upPt = { x: pelvis.x, y: pelvis.y - 46 };
			drawAngleArc(
				ctx,
				pelvis,
				upPt,
				midSh,
				`${t.stage.lumbar} ${ang.lumbarAngle.toFixed(0)}°`,
				'#FACC15',
				22,
				16,
				placedLabels
			);

			if (!simplifyVideoArcs) {
				if (!isCompactStage) {
					if (isSim) {
						const horizPt = { x: pelvis.x + 36, y: pelvis.y };
						const pRad = (ang.pelvicTilt * Math.PI) / 180;
						const tiltPt = { x: pelvis.x + Math.cos(pRad) * 36, y: pelvis.y + Math.sin(pRad) * 36 };
						drawAngleArc(ctx, pelvis, horizPt, tiltPt, `${t.stage.pelvis} ${ang.pelvicTilt.toFixed(0)}°`, '#34D399', 26, 20, placedLabels);
					}

					const downHip = { x: rightHip.x, y: rightHip.y + 42 };
					drawAngleArc(ctx, rightHip, downHip, rightKnee, `${t.stage.hip} ${ang.rightHip.toFixed(0)}°`, '#F472B6', 18, 22, placedLabels);
					drawAngleArc(ctx, leftKnee, leftHip, leftAnkle, `L ${ang.leftKnee.toFixed(0)}°`, '#38BDF8', 14, 15, placedLabels);
				}

				drawAngleArc(ctx, rightKnee, rightHip, rightAnkle, `${t.stage.knee} ${ang.rightKnee.toFixed(0)}°`, '#FB923C', 17, 18, placedLabels);
				drawAngleArc(ctx, rightAnkle, rightKnee, rightToe, `${t.stage.ankle} ${ang.rightAnkle.toFixed(0)}°`, '#A78BFA', 15, 18, placedLabels);
			}
		}

		ctx.restore();

		// Draw 2-point real-world floor calibration ruler overlay on 2D video
		if (!isSim && (calPointA || floorCalibration)) {
			const pA = calPointA ?? floorCalibration?.pointA ?? null;
			const pB = calPointB ?? floorCalibration?.pointB ?? null;
			ctx.save();
			if (pA) {
				const aPx = mapPoint(pA.x, pA.y, rect);
				if (pB) {
					const bPx = mapPoint(pB.x, pB.y, rect);
					ctx.strokeStyle = '#10B981';
					ctx.lineWidth = 2.6;
					ctx.setLineDash([7, 4]);
					ctx.beginPath();
					ctx.moveTo(aPx.x, aPx.y);
					ctx.lineTo(bPx.x, bPx.y);
					ctx.stroke();
					ctx.setLineDash([]);

					const midX = (aPx.x + bPx.x) * 0.5;
					const midY = (aPx.y + bPx.y) * 0.5 - 14;
					const tiltTxt = result.calibration ? ` · ${result.calibration.horizonTiltDeg.toFixed(1)}°` : '';
					const label = `${calDistM.toFixed(2)} m${tiltTxt}`;
					ctx.font = '700 11.5px ui-sans-serif, system-ui, sans-serif';
					const tw = ctx.measureText(label).width;
					ctx.fillStyle = 'rgba(6, 40, 30, 0.88)';
					ctx.strokeStyle = '#10B981';
					ctx.lineWidth = 1.2;
					ctx.beginPath();
					ctx.roundRect(midX - tw / 2 - 7, midY - 10, tw + 14, 20, 5);
					ctx.fill();
					ctx.stroke();
					ctx.fillStyle = '#ECFDF5';
					ctx.textAlign = 'center';
					ctx.textBaseline = 'middle';
					ctx.fillText(label, midX, midY);

					ctx.beginPath();
					ctx.arc(bPx.x, bPx.y, 6, 0, Math.PI * 2);
					ctx.fillStyle = '#10B981';
					ctx.fill();
					ctx.strokeStyle = '#FFFFFF';
					ctx.lineWidth = 2;
					ctx.stroke();
					ctx.font = '700 10px ui-sans-serif, sans-serif';
					ctx.fillStyle = '#FFFFFF';
					ctx.fillText('B', bPx.x, bPx.y - 13);
				}

				ctx.beginPath();
				ctx.arc(aPx.x, aPx.y, 6, 0, Math.PI * 2);
				ctx.fillStyle = '#10B981';
				ctx.fill();
				ctx.strokeStyle = '#FFFFFF';
				ctx.lineWidth = 2;
				ctx.stroke();
				ctx.font = '700 10px ui-sans-serif, sans-serif';
				ctx.fillStyle = '#FFFFFF';
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillText('A', aPx.x, aPx.y - 13);
			}
			ctx.restore();
		}
	}

	$effect(() => {
		void clampedFrame;
		void showSkeleton;
		void showTrails;
		void showAngles;
		void showNormalTarget;
		void trailSeconds;
		void containerWidth;
		void containerHeight;
		void stage3dWidth;
		void stage3dHeight;
		void canvas3dEl;
		void hasVideo;
		void result;
		void i18n.locale;
		void viewMode;
		void cam3d.yawDeg;
		void cam3d.pitchDeg;
		void cam3d.zoom;
		void calPointA;
		void calPointB;
		void calDistM;
		void floorCalibration;
		drawStage();
	});

	const speedOptions = [0.25, 0.5, 1];
	const trailOptions = [0.5, 1.5, 3.0];

	function formatTime(sec: number): string {
		const m = Math.floor(sec / 60);
		const s = sec % 60;
		return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
	}
	const stageAriaLabel = $derived(
		`${t.stage.title} · ${clampedFrame + 1}/${totalFrames}f (${formatTime(activeFrame?.timeSec ?? 0)}) · ${t.stage.leftShort} ${leftPhase ? leftPhase.id : activeFrame?.leftStance ? t.stage.stance : t.stage.swing} / ${t.stage.rightShort} ${rightPhase ? rightPhase.id : activeFrame?.rightStance ? t.stage.stance : t.stage.swing}`
	);
</script>

<section class="panel-surface overflow-hidden" aria-label={t.stage.sectionAria}>
	<!-- Stage header bar -->
	<div
		class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b"
		style="border-color: var(--border-hairline);"
	>
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm-ui">
			<h2 class="text-heading font-semibold m-0 whitespace-nowrap shrink-0" style="color: var(--ink-primary);">
				{t.stage.title}
			</h2>
			<div class="seg-group" role="group" aria-label={t.stage.viewModeAria}>
				<button
					type="button"
					class="seg-option"
					aria-pressed={viewMode === '2d'}
					onclick={() => (viewMode = '2d')}
				>
					{t.stage.view2d}
				</button>
				{#if hasVideo}
					<button
						type="button"
						class="seg-option"
						aria-pressed={viewMode === 'split'}
						onclick={() => (viewMode = 'split')}
					>
						{t.stage.viewSplit}
					</button>
				{/if}
				<button
					type="button"
					class="seg-option"
					aria-pressed={viewMode === '3d'}
					onclick={() => (viewMode = '3d')}
				>
					{t.stage.view3d}
				</button>
			</div>
			<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm-ui" style="color: var(--ink-muted);">
				<span class="inline-flex items-center gap-1.5 whitespace-nowrap">
					<span class="inline-block w-2.5 h-2.5 rounded-full" aria-hidden="true" style="background: var(--color-left);"></span>
					{t.stage.leftLegend}
				</span>
				<span class="inline-flex items-center gap-1.5 whitespace-nowrap">
					<span class="inline-block w-2.5 h-2.5 rounded-full" aria-hidden="true" style="background: var(--color-right);"></span>
					{t.stage.rightLegend}
				</span>
				<span class="inline-flex items-center gap-1.5 whitespace-nowrap">
					<span class="inline-block w-2.5 h-2.5 rounded-full" aria-hidden="true" style="background: var(--color-com);"></span>
					{t.stage.comLegend}
				</span>
				{#if showNormalTarget && terrainType === 'level'}
					<span class="inline-flex items-center gap-1.5 whitespace-nowrap">
						<span class="inline-block w-3 h-0 border-t-2 border-dashed" aria-hidden="true" style="border-color: #10B981;"></span>
						{t.stage.normalTargetLegend}
					</span>
				{/if}
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2 max-w-full">
			<div class="seg-group seg-scroll flex-nowrap sm:flex-wrap" role="group" aria-label={t.stage.layersAria}>
				<button type="button" class="seg-option" aria-pressed={showSkeleton} onclick={onToggleSkeleton}>
					{t.stage.skeleton}
				</button>
				<button type="button" class="seg-option" aria-pressed={showTrails} onclick={onToggleTrails}>
					{t.stage.trails}
				</button>
				<button type="button" class="seg-option" aria-pressed={showAngles} onclick={onToggleAngles}>
					{t.stage.angles}
				</button>
				{#if onToggleNormalTarget && terrainType === 'level'}
					<button
						type="button"
						class="seg-option"
						aria-pressed={showNormalTarget}
						onclick={onToggleNormalTarget}
					>
						{t.stage.normalTarget}
					</button>
				{/if}
			</div>

			{#if showTrails}
				<div class="seg-group" role="group" aria-label={t.stage.trailLenAria}>
					{#each trailOptions as sec}
						<button
							type="button"
							class="seg-option tabular-nums"
							aria-pressed={trailSeconds === sec}
							onclick={() => onChangeTrailSeconds(sec)}
						>
							{sec}s
						</button>
					{/each}
				</div>
			{/if}

			{#if result.source === 'video' && (viewMode === '2d' || viewMode === 'split') && onChangeCalibration}
				<button
					type="button"
					class="btn-ghost text-[12px] py-1 px-2.5 font-semibold whitespace-nowrap"
					aria-pressed={isCalibrating}
					style={floorCalibration || isCalibrating ? 'border-color: var(--accent-primary); color: var(--accent-primary); background: var(--accent-soft);' : ''}
					onclick={() => {
						isCalibrating = !isCalibrating;
						if (isCalibrating && !calPointA) calPickStep = 'A';
					}}
				>
					{floorCalibration ? `${t.stage.calBtn} (${floorCalibration.knownDistanceM.toFixed(1)}m)` : t.stage.calBtn}
				</button>
			{/if}
		</div>
	</div>

	<!-- Dark Stage Canvas + Optional Video (Single-pane or Left/Right Split View) -->
	{#if viewMode === 'split' && hasVideo}
		<div
			dir="ltr"
			class="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x"
			style="background-color: var(--bg-stage); border-color: rgba(148,163,184,0.22);"
		>
			<!-- Left Pane: Real Video Analysis -->
			<div
				bind:this={containerEl}
				class="relative w-full select-none"
				style="background-color: var(--bg-stage); height: clamp(280px, min(42vw, 52dvh), 460px); border-color: rgba(148,163,184,0.22);"
			>
				<video
					bind:this={videoEl}
					src={videoUrl}
					muted
					playsinline
					class="absolute inset-0 w-full h-full object-contain"
				></video>
				<canvas
					bind:this={canvasEl}
					aria-hidden="true"
					class="absolute inset-0 w-full h-full {isCalibrating ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'}"
					onclick={handleCalibrationClick}
				></canvas>
				<span class="sr-only">{stageAriaLabel}</span>

				{#if activeFrame}
					<div
						class="absolute top-3 left-3 flex flex-wrap items-center gap-x-2 gap-y-1 px-2.5 py-1 rounded-md text-[11.5px] tabular-nums max-w-[calc(100%-24px)]"
						style="background: rgba(15, 20, 25, 0.84); color: #F1F5F9; border: 1px solid rgba(148,163,184,0.24);"
					>
						<span class="font-semibold" style="color: #38BDF8;">{t.stage.paneVideo}</span>
						<span style="color: rgba(148,163,184,0.45);">|</span>
						<span>
							<strong style="color: #38BDF8;">{t.stage.leftShort}</strong>
							{leftPhase ? `${leftPhase.id} (${getPhaseName(leftPhase.id, i18n.locale)})` : activeFrame.leftStance ? t.stage.stance : t.stage.swing}
						</span>
						<span style="color: rgba(148,163,184,0.45);">|</span>
						<span>
							<strong style="color: #FB923C;">{t.stage.rightShort}</strong>
							{rightPhase ? `${rightPhase.id} (${getPhaseName(rightPhase.id, i18n.locale)})` : activeFrame.rightStance ? t.stage.stance : t.stage.swing}
						</span>
					</div>
				{/if}

				{#if isCalibrating && onChangeCalibration}
					<div
						class="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg text-[12px] max-w-[calc(100%-24px)]"
						style="background: rgba(15, 20, 25, 0.90); color: #F1F5F9; border: 1px solid #10B981; backdrop-filter: blur(6px);"
					>
						<span class="font-semibold" style="color: #34D399;">
							{calPickStep === 'A' ? t.stage.calPickA : t.stage.calPickB}
						</span>
						<label class="inline-flex items-center gap-1" style="color: #CBD5E1;">
							{t.stage.calDistLabel}
							<input
								type="number"
								min="0.5"
								max="20"
								step="0.5"
								value={calDistM}
								onchange={(e) => applyCalDist(Number((e.currentTarget as HTMLInputElement).value))}
								class="w-[54px] px-1.5 py-0.5 rounded border text-right tabular-nums"
								style="background: #1E293B; border-color: #475569; color: #FFFFFF;"
							/>
						</label>
						<button
							type="button"
							class="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
							style="background: #334155; color: #E2E8F0;"
							onclick={resetCalibration}
						>
							{t.stage.calReset}
						</button>
						<button
							type="button"
							class="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
							style="background: #10B981; color: #06281E;"
							onclick={() => (isCalibrating = false)}
						>
							{t.stage.calDone}
						</button>
					</div>
				{/if}
			</div>

			<!-- Right Pane: Interactive 3D Motion Stage -->
			<div
				bind:this={container3dEl}
				class="relative w-full select-none"
				style="background-color: var(--bg-stage); height: clamp(280px, min(42vw, 52dvh), 460px); border-color: rgba(148,163,184,0.22);"
			>
				<canvas
					bind:this={canvas3dEl}
					aria-hidden="true"
					class="absolute inset-0 w-full h-full {isDragging3d ? 'pointer-events-auto cursor-grabbing touch-none' : 'pointer-events-auto cursor-grab touch-none'}"
					onpointerdown={handle3dPointerDown}
					onpointermove={handle3dPointerMove}
					onpointerup={handle3dPointerUp}
					onpointercancel={handle3dPointerUp}
					onwheel={handle3dWheel}
					ondblclick={() => selectPreset3d('threeQuarter')}
				></canvas>

				<div
					class="absolute top-3 left-3 px-2.5 py-1 rounded-md text-[11.5px] font-semibold"
					style="background: rgba(15, 20, 25, 0.84); color: #34D399; border: 1px solid rgba(52,211,153,0.35);"
				>
					{t.stage.paneStage3d}
				</div>

				{#if showAngles && ang}
					<div
						class="hidden md:flex flex-col gap-0.5 absolute top-3 right-3 px-2.5 py-2 rounded-lg text-[11px] tabular-nums min-w-[164px]"
						style="background: rgba(15, 20, 25, 0.84); color: #E2E8F0; border: 1px solid rgba(148,163,184,0.22); backdrop-filter: blur(6px);"
					>
						<div class="flex items-center justify-between gap-2">
							<span style="color: #34D399;">{t.stage.pelvicTilt}</span>
							<span class="font-semibold">{ang.pelvicTilt.toFixed(1)}°</span>
						</div>
						<div class="flex items-center justify-between gap-2">
							<span style="color: #FACC15;">{t.stage.lumbarTrunk}</span>
							<span class="font-semibold">{ang.lumbarAngle.toFixed(1)}° / {ang.trunkLean.toFixed(1)}°</span>
						</div>
						<div class="h-px my-0.5" style="background: rgba(148,163,184,0.2);"></div>
						<div class="flex items-center justify-between gap-2">
							<span style="color: #CBD5E1;">{t.stage.thigh}</span>
							<span class="font-semibold">
								<span style="color: #38BDF8;">{ang.leftThigh.toFixed(0)}°</span> /
								<span style="color: #FB923C;">{ang.rightThigh.toFixed(0)}°</span>
							</span>
						</div>
						<div class="flex items-center justify-between gap-2">
							<span style="color: #F472B6;">{t.stage.hip}</span>
							<span class="font-semibold">
								<span style="color: #38BDF8;">{ang.leftHip.toFixed(0)}°</span> /
								<span style="color: #FB923C;">{ang.rightHip.toFixed(0)}°</span>
							</span>
						</div>
						<div class="flex items-center justify-between gap-2">
							<span style="color: #CBD5E1;">{t.stage.knee}</span>
							<span class="font-semibold">
								<span style="color: #38BDF8;">{ang.leftKnee.toFixed(0)}°</span> /
								<span style="color: #FB923C;">{ang.rightKnee.toFixed(0)}°</span>
							</span>
						</div>
						<div class="flex items-center justify-between gap-2">
							<span style="color: #A78BFA;">{t.stage.ankle}</span>
							<span class="font-semibold">
								<span style="color: #38BDF8;">{ang.leftAnkle.toFixed(0)}°</span> /
								<span style="color: #FB923C;">{ang.rightAnkle.toFixed(0)}°</span>
							</span>
						</div>
					</div>
				{/if}

				<div
					class="absolute bottom-3 left-3 flex flex-wrap items-center gap-1 px-1.5 py-1 rounded-lg max-w-[calc(100%-24px)]"
					style="background: rgba(15, 20, 25, 0.84); border: 1px solid rgba(148,163,184,0.22); backdrop-filter: blur(6px);"
					role="group"
					aria-label={t.stage.cam3dAria}
				>
					{#each (
						[
							['threeQuarter', t.stage.cam3dIso],
							['side', t.stage.cam3dSide],
							['front', t.stage.cam3dFront],
							['rear', t.stage.cam3dRear],
							['top', t.stage.cam3dTop]
						] as const
					) as [pid, label]}
						<button
							type="button"
							class="px-1.5 py-0.5 rounded text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
							style={activePreset3d === pid
								? 'background: #10B981; color: #06281E;'
								: 'background: rgba(51, 65, 85, 0.55); color: #E2E8F0;'}
							aria-pressed={activePreset3d === pid}
							onclick={() => selectPreset3d(pid)}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
		</div>
	{:else}
		<div
			bind:this={containerEl}
			dir="ltr"
			class="relative w-full select-none"
			style="background-color: var(--bg-stage); height: clamp(280px, min(46vw, 52dvh), 500px);"
		>
			{#if result.source === 'video' && videoUrl}
				<video
					bind:this={videoEl}
					src={videoUrl}
					muted
					playsinline
					class="absolute inset-0 w-full h-full object-contain {viewMode === '3d' ? 'hidden' : ''}"
				></video>
			{/if}
			<canvas
				bind:this={canvasEl}
				aria-hidden="true"
				class="absolute inset-0 w-full h-full {viewMode === '3d' ? (isDragging3d ? 'pointer-events-auto cursor-grabbing touch-none' : 'pointer-events-auto cursor-grab touch-none') : isCalibrating ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'}"
				onpointerdown={handle3dPointerDown}
				onpointermove={handle3dPointerMove}
				onpointerup={handle3dPointerUp}
				onpointercancel={handle3dPointerUp}
				onwheel={handle3dWheel}
				onclick={handleCalibrationClick}
				ondblclick={() => {
					if (viewMode === '3d') selectPreset3d('threeQuarter');
				}}
			></canvas>
			<span class="sr-only">{stageAriaLabel}</span>

			{#if isCalibrating && viewMode === '2d' && result.source === 'video'}
				<div
					class="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg text-[12px]"
					style="background: rgba(15, 20, 25, 0.90); color: #F1F5F9; border: 1px solid #10B981; backdrop-filter: blur(6px);"
				>
					<span class="font-semibold" style="color: #34D399;">
						{calPickStep === 'A' ? t.stage.calPickA : t.stage.calPickB}
					</span>
					<label class="inline-flex items-center gap-1" style="color: #CBD5E1;">
						{t.stage.calDistLabel}
						<input
							type="number"
							min="0.5"
							max="20"
							step="0.5"
							value={calDistM}
							onchange={(e) => applyCalDist(Number((e.currentTarget as HTMLInputElement).value))}
							class="w-[54px] px-1.5 py-0.5 rounded border text-right tabular-nums"
							style="background: #1E293B; border-color: #475569; color: #FFFFFF;"
						/>
					</label>
					<button
						type="button"
						class="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
						style="background: #334155; color: #E2E8F0;"
						onclick={resetCalibration}
					>
						{t.stage.calReset}
					</button>
					<button
						type="button"
						class="px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer"
						style="background: #10B981; color: #06281E;"
						onclick={() => (isCalibrating = false)}
					>
						{t.stage.calDone}
					</button>
				</div>
			{/if}

			{#if viewMode === '3d'}
				<div
					class="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-lg max-w-[calc(100%-24px)]"
					style="background: rgba(15, 20, 25, 0.84); border: 1px solid rgba(148,163,184,0.22); backdrop-filter: blur(6px);"
					role="group"
					aria-label={t.stage.cam3dAria}
				>
					{#each (
						[
							['threeQuarter', t.stage.cam3dIso],
							['side', t.stage.cam3dSide],
							['front', t.stage.cam3dFront],
							['rear', t.stage.cam3dRear],
							['top', t.stage.cam3dTop]
						] as const
					) as [pid, label]}
						<button
							type="button"
							class="px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
							style={activePreset3d === pid
								? 'background: #10B981; color: #06281E;'
								: 'background: rgba(51, 65, 85, 0.55); color: #E2E8F0;'}
							aria-pressed={activePreset3d === pid}
							onclick={() => selectPreset3d(pid)}
						>
							{label}
						</button>
					{/each}
					<span class="hidden sm:inline text-[10px] pl-1.5 whitespace-nowrap" style="color: #94A3B8;">
						{t.stage.cam3dDragHint}
					</span>
				</div>
			{/if}

			{#if activeFrame}
				<!-- Top-left Rancho phase HUD -->
				<div
					class="absolute top-3 left-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 px-2.5 py-1.5 rounded-md text-sm-ui tabular-nums max-w-[92%]"
					style="background: rgba(15, 20, 25, 0.82); color: #F1F5F9; border: 1px solid rgba(148,163,184,0.22);"
				>
					<span>
						<strong style="color: #38BDF8;">{t.stage.leftShort}</strong>
						{leftPhase ? `${leftPhase.id} (${getPhaseName(leftPhase.id, i18n.locale)})` : activeFrame.leftStance ? t.stage.stance : t.stage.swing}
					</span>
					<span style="color: rgba(148,163,184,0.45);">|</span>
					<span>
						<strong style="color: #FB923C;">{t.stage.rightShort}</strong>
						{rightPhase ? `${rightPhase.id} (${getPhaseName(rightPhase.id, i18n.locale)})` : activeFrame.rightStance ? t.stage.stance : t.stage.swing}
					</span>
				</div>

				<!-- Top-right Live 5-Joint Angle Telemetry HUD (desktop) -->
				{#if showAngles && ang}
					<div
						class="hidden md:flex flex-col gap-1 absolute top-3 right-3 px-3 py-2.5 rounded-lg text-[12px] tabular-nums min-w-[192px]"
						style="background: rgba(15, 20, 25, 0.84); color: #E2E8F0; border: 1px solid rgba(148,163,184,0.22); backdrop-filter: blur(6px);"
					>
						<div class="flex items-center justify-between gap-3">
							<span style="color: #34D399;">{t.stage.pelvicTilt}</span>
							<span class="font-semibold">{ang.pelvicTilt.toFixed(1)}°</span>
						</div>
						<div class="flex items-center justify-between gap-3">
							<span style="color: #FACC15;">{t.stage.lumbarTrunk}</span>
							<span class="font-semibold">{ang.lumbarAngle.toFixed(1)}° / {ang.trunkLean.toFixed(1)}°</span>
						</div>
						<div class="h-px my-0.5" style="background: rgba(148,163,184,0.2);"></div>
						<div class="flex items-center justify-between gap-3">
							<span style="color: #CBD5E1;">{t.stage.thigh} (L/R)</span>
							<span class="font-semibold">
								<span style="color: #38BDF8;">{ang.leftThigh.toFixed(0)}°</span> /
								<span style="color: #FB923C;">{ang.rightThigh.toFixed(0)}°</span>
							</span>
						</div>
						<div class="flex items-center justify-between gap-3">
							<span style="color: #F472B6;">{t.stage.hip} (L/R)</span>
							<span class="font-semibold">
								<span style="color: #38BDF8;">{ang.leftHip.toFixed(0)}°</span> /
								<span style="color: #FB923C;">{ang.rightHip.toFixed(0)}°</span>
							</span>
						</div>
						<div class="flex items-center justify-between gap-3">
							<span style="color: #CBD5E1;">{t.stage.knee} (L/R)</span>
							<span class="font-semibold">
								<span style="color: #38BDF8;">{ang.leftKnee.toFixed(0)}°</span> /
								<span style="color: #FB923C;">{ang.rightKnee.toFixed(0)}°</span>
							</span>
						</div>
						<div class="flex items-center justify-between gap-3">
							<span style="color: #A78BFA;">{t.stage.ankle} (L/R)</span>
							<span class="font-semibold">
								<span style="color: #38BDF8;">{ang.leftAnkle.toFixed(0)}°</span> /
								<span style="color: #FB923C;">{ang.rightAnkle.toFixed(0)}°</span>
							</span>
						</div>
					</div>
				{/if}
			{/if}
		</div>
	{/if}

	<!-- Mobile compact 5-joint angle readout strip -->
	{#if showAngles && ang}
		<div
			class="flex md:hidden flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 border-t text-[12px] tabular-nums"
			style="border-color: var(--border-hairline); background: var(--bg-subtle); color: var(--ink-primary);"
		>
			<span>{t.stage.pelvis} <strong>{ang.pelvicTilt.toFixed(1)}°</strong></span>
			<span>{t.stage.lumbar} <strong>{ang.lumbarAngle.toFixed(1)}°</strong></span>
			<span>{t.stage.thigh} <strong>{ang.leftThigh.toFixed(0)}/{ang.rightThigh.toFixed(0)}°</strong></span>
			<span>{t.stage.hip} <strong>{ang.leftHip.toFixed(0)}/{ang.rightHip.toFixed(0)}°</strong></span>
			<span>{t.stage.knee} <strong>{ang.leftKnee.toFixed(0)}/{ang.rightKnee.toFixed(0)}°</strong></span>
			<span>{t.stage.ankle} <strong>{ang.leftAnkle.toFixed(0)}/{ang.rightAnkle.toFixed(0)}°</strong></span>
		</div>
	{/if}

	<!-- Transport controls -->
	<div
		dir="ltr"
		class="flex flex-wrap items-center gap-3 px-4 py-3 border-t"
		style="border-color: var(--border-hairline); background-color: var(--bg-surface);"
	>
		<div class="flex items-center gap-1.5">
			<button
				type="button"
				class="btn-ghost"
				aria-label={t.stage.prevFrame}
				title="{t.stage.prevFrame} (←)"
				onclick={() => onStepFrame(-1)}
			>
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<polygon points="19 20 9 12 19 4 19 20"></polygon>
					<line x1="5" y1="19" x2="5" y2="5"></line>
				</svg>
			</button>

			<button
				type="button"
				class="btn-primary min-w-[76px]"
				onclick={onTogglePlay}
				aria-label={isPlaying ? t.stage.pause : t.stage.play}
			>
				{#if isPlaying}
					<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
						<rect x="6" y="4" width="4" height="16" rx="1"></rect>
						<rect x="14" y="4" width="4" height="16" rx="1"></rect>
					</svg>
					{t.stage.pause}
				{:else}
					<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
						<polygon points="6 4 20 12 6 20 6 4"></polygon>
					</svg>
					{t.stage.play}
				{/if}
			</button>

			<button
				type="button"
				class="btn-ghost"
				aria-label={t.stage.nextFrame}
				title="{t.stage.nextFrame} (→)"
				onclick={() => onStepFrame(1)}
			>
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<polygon points="5 4 15 12 5 20 5 4"></polygon>
					<line x1="19" y1="5" x2="19" y2="19"></line>
				</svg>
			</button>
		</div>

		<input
			type="range"
			min="0"
			max={Math.max(0, totalFrames - 1)}
			value={clampedFrame}
			aria-label={t.stage.seekAria}
			aria-valuetext={`${formatTime(activeFrame?.timeSec ?? 0)} / ${formatTime(result.durationSec)} (${clampedFrame + 1}/${totalFrames}f)`}
			class="gait-range flex-1 min-w-[140px]"
			oninput={(e) => onSeekFrame(Number((e.currentTarget as HTMLInputElement).value))}
		/>

		<div class="flex flex-wrap items-center justify-between gap-2 w-full sm:w-auto sm:justify-end">
			<span class="text-sm-ui tabular-nums whitespace-nowrap" style="color: var(--ink-muted);">
				{formatTime(activeFrame?.timeSec ?? 0)} / {formatTime(result.durationSec)}
				<span class="ml-1.5" style="color: var(--ink-primary); font-weight: 600;">
					{clampedFrame + 1}/{totalFrames}f
				</span>
			</span>

			<div class="seg-group" role="group" aria-label={t.stage.speedAria}>
				{#each speedOptions as spd}
					<button
						type="button"
						class="seg-option tabular-nums"
						aria-pressed={playbackSpeed === spd}
						onclick={() => onChangeSpeed(spd)}
					>
						{spd}x
					</button>
				{/each}
			</div>
		</div>
	</div>
</section>
