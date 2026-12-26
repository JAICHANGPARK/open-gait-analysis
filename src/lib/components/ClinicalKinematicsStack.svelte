<script lang="ts">
	import {
		CLINICAL_NORMS,
		NORMATIVE_ANKLE,
		NORMATIVE_HIP,
		NORMATIVE_KNEE,
		RANCHO_PHASES,
		STAIR_ASCENT_PHASES,
		getInclineNormativeCurves,
		getRanchoPhase,
		getStairNormativeCurves,
		getStairPhase
	} from '#lib/gait/normative';
	import { getMessages, getPhaseName } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import type { GaitAnalysisResult } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
		currentFrame: number;
	}

	let { result, currentFrame }: Props = $props();

	let hoverPct = $state<number | null>(null);
	let showDeviation = $state(true);

	let stackWrapEl: HTMLDivElement | undefined = $state();
	let hipCanvas: HTMLCanvasElement | undefined = $state();
	let kneeCanvas: HTMLCanvasElement | undefined = $state();
	let ankleCanvas: HTMLCanvasElement | undefined = $state();
	let stackW = $state(900);

	let mtcWrapEl: HTMLDivElement | undefined = $state();
	let mtcCanvas: HTMLCanvasElement | undefined = $state();
	let mtcW = $state(480);

	let cycloWrapEl: HTMLDivElement | undefined = $state();
	let cycloCanvas: HTMLCanvasElement | undefined = $state();
	let cycloW = $state(480);

	const JOINT_H = 152;
	const SUB_H = 240;
	const STACK_PAD = { top: 20, right: 20, bottom: 26, left: 50 };

	const terrainType = $derived(result.terrain?.type ?? 'level');
	const isStairs = $derived(terrainType === 'stairs');
	const isIncline = $derived(terrainType === 'incline');
	const t = $derived(getMessages(i18n.locale));

	const activePhases = $derived(isStairs ? STAIR_ASCENT_PHASES : RANCHO_PHASES);
	const normBundle = $derived.by(() => {
		if (terrainType === 'stairs' && result.terrain) {
			return getStairNormativeCurves(result.terrain.stairRiserCm, result.terrain.stairTreadCm);
		}
		if (terrainType === 'incline' && result.terrain) {
			return getInclineNormativeCurves(result.terrain.slopeDeg);
		}
		return {
			hip: NORMATIVE_HIP,
			knee: NORMATIVE_KNEE,
			ankle: NORMATIVE_ANKLE
		};
	});
	const hipRange = $derived<[number, number]>(
		isStairs ? [-10, 85] : isIncline ? [-15, 80] : [-25, 65]
	);
	const kneeRange = $derived<[number, number]>(isStairs ? [0, 105] : [-5, 95]);
	const ankleRange = $derived<[number, number]>(
		isStairs ? [-35, 35] : isIncline ? [-30, 35] : [-35, 25]
	);
	const stackTitle = $derived(
		isStairs
			? t.kinematics.titleStairs
			: isIncline
				? `${t.kinematics.titleIncline} (${result.terrain?.slopeDeg.toFixed(0)}°)`
				: t.kinematics.titleLevel
	);
	const stackSubNote = $derived(
		isStairs
			? t.kinematics.subStairs
			: isIncline
				? t.kinematics.subIncline
				: t.kinematics.subLevel
	);

	$effect(() => {
		const ros: ResizeObserver[] = [];
		if (stackWrapEl) {
			const ro = new ResizeObserver((entries) => {
				for (const e of entries) stackW = Math.max(300, Math.round(e.contentRect.width));
			});
			ro.observe(stackWrapEl);
			ros.push(ro);
		}
		if (mtcWrapEl) {
			const ro = new ResizeObserver((entries) => {
				for (const e of entries) mtcW = Math.max(240, Math.round(e.contentRect.width));
			});
			ro.observe(mtcWrapEl);
			ros.push(ro);
		}
		if (cycloWrapEl) {
			const ro = new ResizeObserver((entries) => {
				for (const e of entries) cycloW = Math.max(240, Math.round(e.contentRect.width));
			});
			ro.observe(cycloWrapEl);
			ros.push(ro);
		}
		return () => ros.forEach((r) => r.disconnect());
	});

	function drawJointPanel(
		canvas: HTMLCanvasElement | undefined,
		title: string,
		posLabel: string,
		negLabel: string,
		norm: { mean: number[]; sd: number[] },
		left: number[],
		right: number[],
		yMin: number,
		yMax: number,
		showXLabels: boolean,
		leftCyclePct: number | null,
		rightCyclePct: number | null
	) {
		if (!canvas || result.frames.length === 0) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const cw = stackW;
		const ch = showXLabels ? JOINT_H + 14 : JOINT_H;
		if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
			canvas.width = Math.round(cw * dpr);
			canvas.height = Math.round(ch * dpr);
		}
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cw, ch);

		const pad = { ...STACK_PAD, bottom: showXLabels ? 28 : 14 };
		const pw = cw - pad.left - pad.right;
		const ph = ch - pad.top - pad.bottom;

		const tx = (pct: number) => pad.left + (pct / 100) * pw;
		const ty = (deg: number) => pad.top + ph - ((deg - yMin) / (yMax - yMin)) * ph;

		// Faint alternating phase shading
		activePhases.forEach((phSpec, i) => {
			if (i % 2 === 1) {
				ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
				ctx.fillRect(tx(phSpec.startPct), pad.top, tx(phSpec.endPct) - tx(phSpec.startPct), ph);
			}
		});

		// Horizontal grid lines & Y ticks
		ctx.strokeStyle = '#E2E6EC';
		ctx.lineWidth = 1;
		ctx.font = '500 11px Pretendard Variable, sans-serif';
		ctx.fillStyle = '#525C6B';
		ctx.textAlign = 'right';
		ctx.textBaseline = 'middle';
		const step = yMax - yMin > 80 ? 20 : 15;
		for (let v = Math.ceil(yMin / step) * step; v <= yMax; v += step) {
			const y = ty(v);
			ctx.beginPath();
			ctx.moveTo(pad.left, y);
			ctx.lineTo(pad.left + pw, y);
			ctx.stroke();
			ctx.fillText(`${v}°`, pad.left - 8, y);
		}

		// Emphasized 0° axis
		if (yMin < 0 && yMax > 0) {
			ctx.strokeStyle = '#94A3B8';
			ctx.lineWidth = 1.1;
			ctx.beginPath();
			ctx.moveTo(pad.left, ty(0));
			ctx.lineTo(pad.left + pw, ty(0));
			ctx.stroke();
		}

		// Phase vertical hairline dividers
		ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
		ctx.lineWidth = 1;
		for (const phSpec of activePhases) {
			if (phSpec.startPct === 0) continue;
			const x = tx(phSpec.startPct);
			ctx.beginPath();
			ctx.moveTo(x, pad.top);
			ctx.lineTo(x, pad.top + ph);
			ctx.stroke();
		}

		// Actual Left & Right Toe-Off (TO) vertical dashed lines
		const lTo = result.cycleCurves.leftToeOffPct;
		const rTo = result.cycleCurves.rightToeOffPct;
		const closeTo = Math.abs(lTo - rTo) < 7;

		const drawToLine = (pct: number, color: string, label: string | null) => {
			if (!Number.isFinite(pct) || pct <= 5 || pct >= 95) return;
			ctx.save();
			ctx.setLineDash([4, 3]);
			ctx.strokeStyle = color;
			ctx.lineWidth = 1.25;
			const x = tx(pct);
			ctx.beginPath();
			ctx.moveTo(x, pad.top);
			ctx.lineTo(x, pad.top + ph);
			ctx.stroke();
			ctx.restore();
			if (label && title === t.kinematics.hipTitle) {
				ctx.font = '600 10px Pretendard Variable, sans-serif';
				ctx.fillStyle = color;
				ctx.textAlign = 'center';
				ctx.textBaseline = 'bottom';
				ctx.fillText(label, x, pad.top - 3);
			}
		};

		if (closeTo) {
			drawToLine(lTo, 'rgba(2, 132, 199, 0.65)', null);
			drawToLine(rTo, 'rgba(234, 88, 12, 0.65)', null);
			if (title === t.kinematics.hipTitle) {
				const midX = tx((lTo + rTo) / 2);
				ctx.font = '600 10px Pretendard Variable, sans-serif';
				ctx.fillStyle = '#334155';
				ctx.textAlign = 'center';
				ctx.textBaseline = 'bottom';
				ctx.fillText(`L/R-TO ${Math.round((lTo + rTo) / 2)}%`, midX, pad.top - 3);
			}
		} else {
			drawToLine(lTo, 'rgba(2, 132, 199, 0.72)', `L-TO ${Math.round(lTo)}%`);
			drawToLine(rTo, 'rgba(234, 88, 12, 0.72)', `R-TO ${Math.round(rTo)}%`);
		}

		// Clip dynamic data curves and bands to the plot area so out-of-range video curves never bleed over axis labels
		ctx.save();
		ctx.beginPath();
		ctx.rect(pad.left, pad.top, pw, ph);
		ctx.clip();

		// Normative ±1SD gray band
		ctx.beginPath();
		for (let p = 0; p <= 100; p++) {
			const x = tx(p);
			const y = ty(norm.mean[p] + norm.sd[p]);
			if (p === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		for (let p = 100; p >= 0; p--) {
			ctx.lineTo(tx(p), ty(norm.mean[p] - norm.sd[p]));
		}
		ctx.closePath();
		ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
		ctx.fill();

		// Normative mean dashed line
		ctx.save();
		ctx.setLineDash([4, 4]);
		ctx.strokeStyle = 'rgba(100, 116, 139, 0.72)';
		ctx.lineWidth = 1.4;
		ctx.beginPath();
		for (let p = 0; p <= 100; p++) {
			if (p === 0) ctx.moveTo(tx(p), ty(norm.mean[p]));
			else ctx.lineTo(tx(p), ty(norm.mean[p]));
		}
		ctx.stroke();
		ctx.restore();

		// Deviation shading vs normative ±1SD band + peak correction arrow (when enabled)
		if (
			showDeviation &&
			(result.cycleCurves.leftCycleCount > 0 || result.cycleCurves.rightCycleCount > 0)
		) {
			const rmsOf = (arr: number[]) => {
				let s = 0;
				for (let p = 0; p <= 100; p++) s += (arr[p] - norm.mean[p]) ** 2;
				return Math.sqrt(s / 101);
			};
			const hasL = result.cycleCurves.leftCycleCount > 0;
			const hasR = result.cycleCurves.rightCycleCount > 0;
			const targetCurve =
				hasL && hasR ? (rmsOf(right) >= rmsOf(left) ? right : left) : hasR ? right : left;

			// Shade only regions falling outside normal ±1SD band
			ctx.fillStyle = 'rgba(234, 88, 12, 0.14)';
			for (let p = 0; p < 100; p++) {
				const v0 = targetCurve[p];
				const v1 = targetCurve[p + 1];
				const hi0 = norm.mean[p] + norm.sd[p];
				const hi1 = norm.mean[p + 1] + norm.sd[p + 1];
				const lo0 = norm.mean[p] - norm.sd[p];
				const lo1 = norm.mean[p + 1] - norm.sd[p + 1];
				if (v0 > hi0 || v1 > hi1) {
					ctx.beginPath();
					ctx.moveTo(tx(p), ty(Math.max(v0, hi0)));
					ctx.lineTo(tx(p + 1), ty(Math.max(v1, hi1)));
					ctx.lineTo(tx(p + 1), ty(hi1));
					ctx.lineTo(tx(p), ty(hi0));
					ctx.closePath();
					ctx.fill();
				} else if (v0 < lo0 || v1 < lo1) {
					ctx.beginPath();
					ctx.moveTo(tx(p), ty(Math.min(v0, lo0)));
					ctx.lineTo(tx(p + 1), ty(Math.min(v1, lo1)));
					ctx.lineTo(tx(p + 1), ty(lo1));
					ctx.lineTo(tx(p), ty(lo0));
					ctx.closePath();
					ctx.fill();
				}
			}

			// Find single largest deviation exceeding SD+5° and >= 9° -> draw vertical correction cue
			let peakP = -1;
			let peakExcess = 0;
			for (let p = 2; p <= 98; p++) {
				const diff = Math.abs(targetCurve[p] - norm.mean[p]);
				const excess = diff - norm.sd[p];
				if (excess > peakExcess && diff >= 9) {
					peakExcess = excess;
					peakP = p;
				}
			}
			if (peakP >= 0 && peakExcess >= 5) {
				const curY = ty(targetCurve[peakP]);
				const refY = ty(norm.mean[peakP]);
				const px = tx(peakP);
				const delta = norm.mean[peakP] - targetCurve[peakP];
				ctx.save();
				ctx.setLineDash([3, 2]);
				ctx.strokeStyle = '#C2410C';
				ctx.lineWidth = 1.5;
				ctx.beginPath();
				ctx.moveTo(px, curY);
				ctx.lineTo(px, refY);
				ctx.stroke();
				ctx.setLineDash([]);
				const dir = delta > 0 ? '▲+' : '▼−';
				const label = `${dir}${Math.abs(delta).toFixed(0)}°`;
				ctx.font = '600 10px Pretendard Variable, sans-serif';
				const tw = ctx.measureText(label).width;
				const ly = Math.min(pad.top + ph - 10, Math.max(pad.top + 10, (curY + refY) / 2));
				const lx = Math.min(pad.left + pw - tw / 2 - 6, Math.max(pad.left + tw / 2 + 6, px + 18));
				ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
				ctx.beginPath();
				ctx.roundRect(lx - tw / 2 - 3, ly - 7, tw + 6, 14, 3);
				ctx.fill();
				ctx.strokeStyle = 'rgba(194, 65, 12, 0.45)';
				ctx.lineWidth = 0.8;
				ctx.stroke();
				ctx.fillStyle = '#C2410C';
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillText(label, lx, ly);
				ctx.restore();
			}
		}

		// Left & Right averaged curves
		const drawSide = (arr: number[], count: number, color: string) => {
			if (count === 0) return;
			ctx.beginPath();
			for (let p = 0; p <= 100; p++) {
				if (p === 0) ctx.moveTo(tx(p), ty(arr[p]));
				else ctx.lineTo(tx(p), ty(arr[p]));
			}
			ctx.strokeStyle = color;
			ctx.lineWidth = 2.2;
			ctx.stroke();
		};
		drawSide(left, result.cycleCurves.leftCycleCount, '#0284C7');
		drawSide(right, result.cycleCurves.rightCycleCount, '#EA580C');

		// Live playback phase marker dots
		if (leftCyclePct !== null && result.cycleCurves.leftCycleCount > 0) {
			const pct = Math.round(Math.min(100, Math.max(0, leftCyclePct)));
			ctx.beginPath();
			ctx.arc(tx(pct), ty(left[pct]), 4.5, 0, Math.PI * 2);
			ctx.fillStyle = '#0284C7';
			ctx.fill();
			ctx.strokeStyle = '#FFFFFF';
			ctx.lineWidth = 1.6;
			ctx.stroke();
		}
		if (rightCyclePct !== null && result.cycleCurves.rightCycleCount > 0) {
			const pct = Math.round(Math.min(100, Math.max(0, rightCyclePct)));
			ctx.beginPath();
			ctx.arc(tx(pct), ty(right[pct]), 4.5, 0, Math.PI * 2);
			ctx.fillStyle = '#EA580C';
			ctx.fill();
			ctx.strokeStyle = '#FFFFFF';
			ctx.lineWidth = 1.6;
			ctx.stroke();
		}

		ctx.restore();

		// Synchronized hover crosshair
		if (hoverPct !== null) {
			const hx = tx(hoverPct);
			ctx.strokeStyle = '#111827';
			ctx.lineWidth = 1.1;
			ctx.beginPath();
			ctx.moveTo(hx, pad.top);
			ctx.lineTo(hx, pad.top + ph);
			ctx.stroke();

			const pIdx = Math.round(hoverPct);
			if (result.cycleCurves.leftCycleCount > 0) {
				ctx.beginPath();
				ctx.arc(hx, ty(left[pIdx]), 3.5, 0, Math.PI * 2);
				ctx.fillStyle = '#0284C7';
				ctx.fill();
			}
			if (result.cycleCurves.rightCycleCount > 0) {
				ctx.beginPath();
				ctx.arc(hx, ty(right[pIdx]), 3.5, 0, Math.PI * 2);
				ctx.fillStyle = '#EA580C';
				ctx.fill();
			}
		}

		// Panel title + clinical sign direction label (compact on narrow mobile)
		const compact = cw < 520;
		const shortTitle = title.split(' (')[0];
		ctx.font = '600 12px Pretendard Variable, sans-serif';
		ctx.fillStyle = '#111827';
		ctx.textAlign = 'left';
		ctx.textBaseline = 'top';
		ctx.fillText(compact ? shortTitle : title, pad.left + 6, pad.top + 4);

		ctx.font = '500 11px Pretendard Variable, sans-serif';
		ctx.fillStyle = '#64748B';
		ctx.textAlign = 'right';
		ctx.fillText(
			compact ? `${posLabel} / ${negLabel}` : `▲ ${posLabel} / ▼ ${negLabel}`,
			pad.left + pw - 6,
			pad.top + 4
		);

		// Bottom X-axis labels (only on ankle bottom panel)
		if (showXLabels) {
			ctx.fillStyle = '#525C6B';
			ctx.font = '500 11px Pretendard Variable, sans-serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'top';
			const ticks = compact ? [0, 20, 40, 60, 80, 100] : [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
			for (const p of ticks) {
				ctx.fillText(`${p}%`, tx(p), pad.top + ph + 7);
			}
		}
	}

	function drawMtcCycle() {
		if (!mtcCanvas || result.frames.length === 0) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const cw = mtcW;
		const ch = SUB_H;
		if (mtcCanvas.width !== Math.round(cw * dpr) || mtcCanvas.height !== Math.round(ch * dpr)) {
			mtcCanvas.width = Math.round(cw * dpr);
			mtcCanvas.height = Math.round(ch * dpr);
		}
		const ctx = mtcCanvas.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cw, ch);

		const pad = { top: 18, right: 16, bottom: 34, left: 46 };
		const pw = cw - pad.left - pad.right;
		const ph = ch - pad.top - pad.bottom;

		const leftH = result.cycleCurves.leftToeHeightCm;
		const rightH = result.cycleCurves.rightToeHeightCm;
		const allH = [...leftH, ...rightH].filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
		const rawMax =
			result.source === 'video' && allH.length > 0
				? allH[Math.min(allH.length - 1, Math.round(0.98 * (allH.length - 1)))]
				: Math.max(0, ...allH);
		const yMax =
			result.source === 'video'
				? Math.min(35, Math.max(16, Math.ceil(rawMax + 2)))
				: Math.ceil(Math.max(16, rawMax) + 2);

		const tx = (pct: number) => pad.left + (pct / 100) * pw;
		const ty = (cm: number) => pad.top + ph - (cm / yMax) * ph;

		// Grid
		ctx.strokeStyle = '#E2E6EC';
		ctx.lineWidth = 1;
		ctx.font = '500 11px Pretendard Variable, sans-serif';
		ctx.fillStyle = '#525C6B';

		ctx.textAlign = 'right';
		ctx.textBaseline = 'middle';
		for (let k = 0; k <= 4; k++) {
			const v = (yMax * k) / 4;
			const y = ty(v);
			ctx.beginPath();
			ctx.moveTo(pad.left, y);
			ctx.lineTo(pad.left + pw, y);
			ctx.stroke();
			ctx.fillText(`${v.toFixed(0)}`, pad.left - 7, y);
		}

		ctx.textAlign = 'center';
		ctx.textBaseline = 'top';
		for (const p of [0, 20, 40, 60, 80, 100]) {
			const x = tx(p);
			ctx.beginPath();
			ctx.moveTo(x, pad.top);
			ctx.lineTo(x, pad.top + ph);
			ctx.stroke();
			ctx.fillText(`${p}%`, x, pad.top + ph + 6);
		}

		// Reference clearance band: green MTC on level ground, FCl stair-nosing phase window on stairs
		if (isStairs) {
			ctx.fillStyle = 'rgba(2, 132, 199, 0.11)';
			ctx.fillRect(tx(64), pad.top, tx(75) - tx(64), ph);
		} else {
			const [mtcLo, mtcHi] = CLINICAL_NORMS.mtcCm;
			ctx.fillStyle = 'rgba(5, 150, 105, 0.12)';
			ctx.fillRect(tx(73), pad.top, tx(87) - tx(73), ph);

			ctx.fillStyle = 'rgba(5, 150, 105, 0.34)';
			ctx.fillRect(tx(60), ty(mtcHi), tx(95) - tx(60), Math.max(2, ty(mtcLo) - ty(mtcHi)));
		}

		ctx.save();
		ctx.beginPath();
		ctx.rect(pad.left, pad.top, pw, ph);
		ctx.clip();
		const drawSide = (arr: number[], count: number, color: string) => {
			if (count === 0) return;
			ctx.beginPath();
			for (let p = 0; p <= 100; p++) {
				if (p === 0) ctx.moveTo(tx(p), ty(arr[p]));
				else ctx.lineTo(tx(p), ty(arr[p]));
			}
			ctx.strokeStyle = color;
			ctx.lineWidth = 2.2;
			ctx.stroke();
		};
		drawSide(leftH, result.cycleCurves.leftCycleCount, '#0284C7');
		drawSide(rightH, result.cycleCurves.rightCycleCount, '#EA580C');
		ctx.restore();

		// Axis titles
		ctx.fillStyle = '#525C6B';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'bottom';
		ctx.fillText(
			isStairs
				? t.kinematics.mtcXStairs
				: t.kinematics.mtcXLevel,
			pad.left + pw / 2,
			ch - 2
		);

		ctx.save();
		ctx.translate(14, pad.top + ph / 2);
		ctx.rotate(-Math.PI / 2);
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(t.kinematics.mtcY, 0, 0);
		ctx.restore();
	}

	function drawCyclogram() {
		if (!cycloCanvas || result.frames.length === 0) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const cw = cycloW;
		const ch = SUB_H;
		if (cycloCanvas.width !== Math.round(cw * dpr) || cycloCanvas.height !== Math.round(ch * dpr)) {
			cycloCanvas.width = Math.round(cw * dpr);
			cycloCanvas.height = Math.round(ch * dpr);
		}
		const ctx = cycloCanvas.getContext('2d');
		if (!ctx) return;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, cw, ch);

		const xMin = -20;
		const xMax = isStairs ? 80 : isIncline ? 70 : 65;
		const yMin = -5;
		const yMax = isStairs ? 105 : 92;

		const pad = { top: 18, right: 16, bottom: 34, left: 46 };
		const pw = cw - pad.left - pad.right;
		const ph = ch - pad.top - pad.bottom;

		const tx = (hip: number) => pad.left + ((hip - xMin) / (xMax - xMin)) * pw;
		const ty = (knee: number) => pad.top + ph - ((knee - yMin) / (yMax - yMin)) * ph;

		ctx.strokeStyle = '#E2E6EC';
		ctx.lineWidth = 1;
		ctx.font = '500 11px Pretendard Variable, sans-serif';
		ctx.fillStyle = '#525C6B';

		ctx.textAlign = 'center';
		ctx.textBaseline = 'top';
		for (const v of [-20, 0, 20, 40, 60]) {
			const x = tx(v);
			ctx.beginPath();
			ctx.moveTo(x, pad.top);
			ctx.lineTo(x, pad.top + ph);
			ctx.stroke();
			ctx.fillText(`${v}°`, x, pad.top + ph + 6);
		}

		ctx.textAlign = 'right';
		ctx.textBaseline = 'middle';
		for (const v of [0, 20, 40, 60, 80]) {
			const y = ty(v);
			ctx.beginPath();
			ctx.moveTo(pad.left, y);
			ctx.lineTo(pad.left + pw, y);
			ctx.stroke();
			ctx.fillText(`${v}°`, pad.left - 7, y);
		}

		ctx.save();
		ctx.beginPath();
		ctx.rect(pad.left, pad.top, pw, ph);
		ctx.clip();

		// Normative loop matching active terrain
		ctx.save();
		ctx.setLineDash([5, 5]);
		ctx.strokeStyle = 'rgba(100, 116, 139, 0.72)';
		ctx.lineWidth = 1.6;
		ctx.beginPath();
		for (let p = 0; p <= 100; p++) {
			if (p === 0) ctx.moveTo(tx(normBundle.hip.mean[p]), ty(normBundle.knee.mean[p]));
			else ctx.lineTo(tx(normBundle.hip.mean[p]), ty(normBundle.knee.mean[p]));
		}
		ctx.closePath();
		ctx.stroke();
		ctx.restore();

		const drawLoop = (hips: number[], knees: number[], count: number, color: string) => {
			if (count === 0) return;
			ctx.beginPath();
			for (let p = 0; p <= 100; p++) {
				if (p === 0) ctx.moveTo(tx(hips[p]), ty(knees[p]));
				else ctx.lineTo(tx(hips[p]), ty(knees[p]));
			}
			ctx.closePath();
			ctx.strokeStyle = color;
			ctx.lineWidth = 2.2;
			ctx.stroke();
		};
		drawLoop(result.cycleCurves.leftHip, result.cycleCurves.leftKnee, result.cycleCurves.leftCycleCount, '#0284C7');
		drawLoop(result.cycleCurves.rightHip, result.cycleCurves.rightKnee, result.cycleCurves.rightCycleCount, '#EA580C');

		const f = result.frames[Math.min(Math.max(0, currentFrame), result.frames.length - 1)];
		ctx.beginPath();
		ctx.arc(tx(f.angles.leftHip), ty(f.angles.leftKnee), 5, 0, Math.PI * 2);
		ctx.fillStyle = '#0284C7';
		ctx.fill();
		ctx.strokeStyle = '#FFFFFF';
		ctx.lineWidth = 1.8;
		ctx.stroke();

		ctx.beginPath();
		ctx.arc(tx(f.angles.rightHip), ty(f.angles.rightKnee), 5, 0, Math.PI * 2);
		ctx.fillStyle = '#EA580C';
		ctx.fill();
		ctx.strokeStyle = '#FFFFFF';
		ctx.lineWidth = 1.8;
		ctx.stroke();

		ctx.restore();

		ctx.fillStyle = '#525C6B';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'bottom';
		ctx.fillText(t.kinematics.cycloX, pad.left + pw / 2, ch - 2);

		ctx.save();
		ctx.translate(14, pad.top + ph / 2);
		ctx.rotate(-Math.PI / 2);
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(t.kinematics.cycloY, 0, 0);
		ctx.restore();
	}

	function handleStackHover(e: PointerEvent) {
		if (!stackWrapEl) return;
		const rect = stackWrapEl.getBoundingClientRect();
		const x = e.clientX - rect.left - STACK_PAD.left;
		const pw = Math.max(1, stackW - STACK_PAD.left - STACK_PAD.right);
		if (x < 0 || x > pw) {
			hoverPct = null;
			return;
		}
		hoverPct = Math.round((x / pw) * 100);
	}

	$effect(() => {
		void result;
		void currentFrame;
		void hoverPct;
		void showDeviation;
		void stackW;
		void mtcW;
		void cycloW;
		void i18n.locale;

		const f = result.frames[Math.min(Math.max(0, currentFrame), Math.max(0, result.frames.length - 1))];
		const lPct = f?.leftCyclePct ?? null;
		const rPct = f?.rightCyclePct ?? null;

		drawJointPanel(
			hipCanvas,
			t.kinematics.hipTitle,
			t.kinematics.flexPos,
			t.kinematics.extNeg,
			normBundle.hip,
			result.cycleCurves.leftHip,
			result.cycleCurves.rightHip,
			hipRange[0],
			hipRange[1],
			false,
			lPct,
			rPct
		);
		drawJointPanel(
			kneeCanvas,
			t.kinematics.kneeTitle,
			t.kinematics.flexPos,
			t.kinematics.extNeg,
			normBundle.knee,
			result.cycleCurves.leftKnee,
			result.cycleCurves.rightKnee,
			kneeRange[0],
			kneeRange[1],
			false,
			lPct,
			rPct
		);
		drawJointPanel(
			ankleCanvas,
			t.kinematics.ankleTitle,
			t.kinematics.dorsiPos,
			t.kinematics.plantarNeg,
			normBundle.ankle,
			result.cycleCurves.leftAnkle,
			result.cycleCurves.rightAnkle,
			ankleRange[0],
			ankleRange[1],
			true,
			lPct,
			rPct
		);
		drawMtcCycle();
		drawCyclogram();
	});

	const hoverInfo = $derived.by(() => {
		if (hoverPct === null) return null;
		const p = Math.min(100, Math.max(0, hoverPct));
		const ph = isStairs ? getStairPhase(p) : getRanchoPhase(p);
		return {
			pct: p,
			phaseLabel: ph ? `${ph.id} (${getPhaseName(ph.id, i18n.locale)})` : '',
			lHip: result.cycleCurves.leftHip[p] ?? 0,
			rHip: result.cycleCurves.rightHip[p] ?? 0,
			nHip: normBundle.hip.mean[p] ?? 0,
			lKnee: result.cycleCurves.leftKnee[p] ?? 0,
			rKnee: result.cycleCurves.rightKnee[p] ?? 0,
			nKnee: normBundle.knee.mean[p] ?? 0,
			lAnk: result.cycleCurves.leftAnkle[p] ?? 0,
			rAnk: result.cycleCurves.rightAnkle[p] ?? 0,
			nAnk: normBundle.ankle.mean[p] ?? 0
		};
	});
</script>

<div class="flex flex-col gap-4">
	<!-- Clinical 3-Joint Vertically Stacked Sagittal Kinematics -->
	<section class="panel-surface p-4 flex flex-col gap-2" aria-label={t.kinematics.sectionAria}>
		<div class="flex flex-wrap items-center justify-between gap-2 pb-1">
			<div class="flex flex-wrap items-center gap-3">
				<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					{stackTitle}
				</h2>
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					{stackSubNote}
				</span>
			</div>
			<div class="flex items-center gap-3">
				<button
					type="button"
					class="btn-ghost text-[12px] py-1 px-2.5"
					aria-pressed={showDeviation}
					onclick={() => (showDeviation = !showDeviation)}
					style={showDeviation ? 'border-color: var(--accent-primary); color: var(--accent-primary); background: var(--accent-soft);' : ''}
				>
					{t.kinematics.deviationToggle}
				</button>
				<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
					{t.kinematics.cycleCount} {t.kinematics.leftShort} {result.cycleCurves.leftCycleCount} · {t.kinematics.rightShort} {result.cycleCurves.rightCycleCount}
				</span>
			</div>
		</div>

		<!-- Rancho Los Amigos 8-phase aligned header bar -->
		<div
			dir="ltr"
			class="hidden sm:flex items-center text-[11px] font-semibold tabular-nums select-none relative"
			style="padding-left: {STACK_PAD.left}px; padding-right: {STACK_PAD.right}px; color: var(--ink-muted);"
		>
			{#each activePhases as ph}
				<div
					class="text-center border-l first:border-l-0 py-1 {ph.id === 'IC' ? 'overflow-visible whitespace-nowrap' : 'truncate'}"
					style="width: {ph.endPct - ph.startPct}%; min-width: {ph.id === 'IC' ? '22px' : '0'}; border-color: var(--border-hairline); background: {ph.startPct < (isStairs ? 64 : 60) ? 'rgba(241,245,249,0.75)' : 'rgba(236,253,245,0.65)'};"
					title="{ph.nameEn} ({getPhaseName(ph.id, i18n.locale)}) · {ph.startPct}–{ph.endPct}% GC"
				>
					{ph.id}
				</div>
			{/each}
		</div>

		<!-- Synchronized 3-joint canvases -->
		<div
			bind:this={stackWrapEl}
			dir="ltr"
			data-kb-interactive
			role="slider"
			tabindex="0"
			aria-label={t.kinematics.chartAria}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={hoverPct ?? 0}
			aria-valuetext={hoverInfo ? `${hoverInfo.pct}% GC · ${hoverInfo.phaseLabel}` : t.kinematics.hoverHint}
			class="w-full flex flex-col cursor-crosshair rounded-md"
			onpointermove={handleStackHover}
			onpointerleave={() => (hoverPct = null)}
			onkeydown={(e) => {
				if (e.key === 'ArrowRight') {
					e.preventDefault();
					hoverPct = hoverPct === null ? 0 : Math.min(100, hoverPct + 5);
				} else if (e.key === 'ArrowLeft') {
					e.preventDefault();
					hoverPct = hoverPct === null ? 100 : Math.max(0, hoverPct - 5);
				} else if (e.key === 'Home') {
					e.preventDefault();
					hoverPct = 0;
				} else if (e.key === 'End') {
					e.preventDefault();
					hoverPct = 100;
				} else if (e.key === 'Escape') {
					hoverPct = null;
				}
			}}
		>
			<canvas bind:this={hipCanvas} aria-hidden="true" class="w-full block" style="height: {JOINT_H}px;"></canvas>
			<canvas bind:this={kneeCanvas} aria-hidden="true" class="w-full block" style="height: {JOINT_H}px;"></canvas>
			<canvas bind:this={ankleCanvas} aria-hidden="true" class="w-full block" style="height: {JOINT_H + 14}px;"></canvas>
		</div>

		<!-- Live synchronized hover readout bar -->
		<div
			class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t text-sm-ui tabular-nums min-h-[28px]"
			style="border-color: var(--border-hairline); color: var(--ink-muted);"
			aria-live="polite"
		>
			{#if hoverInfo}
				<span style="color: var(--ink-primary); font-weight: 600;">
					{hoverInfo.pct}% GC · {hoverInfo.phaseLabel}
				</span>
				<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
					<span>
						{t.kinematics.hipShort}: <strong style="color: var(--color-left-text);">{hoverInfo.lHip.toFixed(1)}°</strong> /
						<strong style="color: var(--color-right-text);">{hoverInfo.rHip.toFixed(1)}°</strong>
						({t.kinematics.normShort} {hoverInfo.nHip.toFixed(0)}°)
					</span>
					<span>
						{t.kinematics.kneeShort}: <strong style="color: var(--color-left-text);">{hoverInfo.lKnee.toFixed(1)}°</strong> /
						<strong style="color: var(--color-right-text);">{hoverInfo.rKnee.toFixed(1)}°</strong>
						({t.kinematics.normShort} {hoverInfo.nKnee.toFixed(0)}°)
					</span>
					<span>
						{t.kinematics.ankleShort}: <strong style="color: var(--color-left-text);">{hoverInfo.lAnk.toFixed(1)}°</strong> /
						<strong style="color: var(--color-right-text);">{hoverInfo.rAnk.toFixed(1)}°</strong>
						({t.kinematics.normShort} {hoverInfo.nAnk.toFixed(0)}°)
					</span>
				</div>
			{:else}
				<span>{t.kinematics.hoverHint}</span>
				<span class="tabular-nums">
					L-TO {result.cycleCurves.leftToeOffPct.toFixed(0)}% · R-TO {result.cycleCurves.rightToeOffPct.toFixed(0)}%
				</span>
			{/if}
		</div>
	</section>

	<!-- Foot Clearance (MTC) Cycle + Hip-Knee Cyclogram -->
	<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
		<section class="panel-surface p-4 flex flex-col gap-2.5" aria-label={t.kinematics.mtcTitle}>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					{t.kinematics.mtcTitle}
				</h2>
				<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
					{isStairs ? t.kinematics.mtcSubStairs : t.kinematics.mtcSubLevel}
				</span>
			</div>
			<div
				bind:this={mtcWrapEl}
				dir="ltr"
				role="img"
				aria-label={`${t.kinematics.mtcTitle} · ${t.kinematics.leftShort} ${result.metrics.leftMtcCm.toFixed(2)} cm, ${t.kinematics.rightShort} ${result.metrics.rightMtcCm.toFixed(2)} cm`}
				class="w-full"
				style="height: clamp(200px, 30vw, 240px);"
			>
				<canvas bind:this={mtcCanvas} aria-hidden="true" class="w-full h-full block"></canvas>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-2 text-sm-ui tabular-nums" style="color: var(--ink-muted);">
				<span>
					{#if isStairs}
						{t.kinematics.mtcPeakLabel}
						<strong style="color: var(--color-left-text);">{t.kinematics.leftShort} {result.metrics.leftPeakToeHeightCm.toFixed(1)} cm</strong> ·
						<strong style="color: var(--color-right-text);">{t.kinematics.rightShort} {result.metrics.rightPeakToeHeightCm.toFixed(1)} cm</strong>
					{:else}
						{t.kinematics.mtcMidLabel}
						<strong style="color: var(--color-left-text);">{t.kinematics.leftShort} {result.metrics.leftMtcCm.toFixed(2)} cm</strong> ·
						<strong style="color: var(--color-right-text);">{t.kinematics.rightShort} {result.metrics.rightMtcCm.toFixed(2)} cm</strong>
					{/if}
				</span>
				<span>{t.kinematics.refHeight} {result.heightCm} cm</span>
			</div>
		</section>

		<section class="panel-surface p-4 flex flex-col gap-2.5" aria-label={t.kinematics.cycloTitle}>
			<div class="flex items-center justify-between gap-2">
				<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					{t.kinematics.cycloTitle}
				</h2>
				<span class="text-sm-ui" style="color: var(--ink-muted);">{t.kinematics.cycloSub}</span>
			</div>
			<div
				bind:this={cycloWrapEl}
				dir="ltr"
				role="img"
				aria-label={`${t.kinematics.cycloTitle} (${t.kinematics.cycloX} vs ${t.kinematics.cycloY})`}
				class="w-full"
				style="height: clamp(200px, 30vw, 240px);"
			>
				<canvas bind:this={cycloCanvas} aria-hidden="true" class="w-full h-full block"></canvas>
			</div>
			<div class="text-sm-ui" style="color: var(--ink-muted);">
				{t.kinematics.cycloDesc}
			</div>
		</section>
	</div>
</div>
