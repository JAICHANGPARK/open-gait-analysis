<script lang="ts">
	import { clampToPlot, computeSafeAxisBounds } from '#lib/gait/chartBounds';
	import { CLINICAL_NORMS } from '#lib/gait/normative';
	import { getMessages } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import { handleRovingKeydown } from '#lib/ui/a11y';
	import type { GaitAnalysisResult } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
		currentFrame: number;
		onSeekFrame: (frame: number) => void;
	}

	let { result, currentFrame, onSeekFrame }: Props = $props();

	type MetricKey = 'toe' | 'knee' | 'hip' | 'ankle' | 'com' | 'obliquity';
	let metric = $state<MetricKey>('toe');
	const t = $derived(getMessages(i18n.locale));

	const BASE_METRICS = $derived<Array<{ key: MetricKey; label: string; unit: string; yTitle: string }>>([
		{ key: 'toe', label: t.waveform.toe, unit: 'cm', yTitle: t.waveform.yToe },
		{ key: 'knee', label: t.waveform.knee, unit: '°', yTitle: t.waveform.yKnee },
		{ key: 'hip', label: t.waveform.hip, unit: '°', yTitle: t.waveform.yHip },
		{ key: 'ankle', label: t.waveform.ankle, unit: '°', yTitle: t.waveform.yAnkle },
		{ key: 'com', label: t.waveform.com, unit: 'cm', yTitle: t.waveform.yCom }
	]);

	const METRICS = $derived(
		result.viewpoint.effectivePlane !== 'sagittal'
			? [
					...BASE_METRICS,
					{ key: 'obliquity' as MetricKey, label: t.waveform.obliquity, unit: '°', yTitle: t.waveform.yObliquity }
				]
			: BASE_METRICS
	);

	const meta = $derived(METRICS.find((m) => m.key === metric) ?? METRICS[0]);
	const cmScale = $derived(result.heightCm / 100);

	$effect(() => {
		if (metric === 'obliquity' && result.viewpoint.effectivePlane === 'sagittal') {
			metric = 'toe';
		}
	});

	let wrapEl: HTMLDivElement | undefined = $state();
	let canvasEl: HTMLCanvasElement | undefined = $state();
	let cw = $state(520);
	let ch = $state(290);
	let isDragging = $state(false);

	const pad = { top: 20, right: 16, bottom: 36, left: 52 };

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

	function getSeries(key: MetricKey) {
		const frames = result.frames;
		if (key === 'toe') {
			return {
				left: frames.map((f) => f.leftFootRel.y * cmScale),
				right: frames.map((f) => f.rightFootRel.y * cmScale),
				single: false
			};
		}
		if (key === 'knee') {
			return {
				left: frames.map((f) => f.angles.leftKnee),
				right: frames.map((f) => f.angles.rightKnee),
				single: false
			};
		}
		if (key === 'hip') {
			return {
				left: frames.map((f) => f.angles.leftHip),
				right: frames.map((f) => f.angles.rightHip),
				single: false
			};
		}
		if (key === 'ankle') {
			return {
				left: frames.map((f) => f.angles.leftAnkle),
				right: frames.map((f) => f.angles.rightAnkle),
				single: false
			};
		}
		if (key === 'obliquity') {
			return {
				left: frames.map((f) => f.frontal.pelvicObliquityDeg),
				right: [],
				single: true
			};
		}
		return {
			left: frames.map((f) => f.comVerticalPctH * cmScale),
			right: [],
			single: true
		};
	}

	function drawWaveform() {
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

		const pw = cw - pad.left - pad.right;
		const ph = ch - pad.top - pad.bottom;
		const n = result.frames.length;
		const idx = Math.min(Math.max(0, currentFrame), n - 1);

		const series = getSeries(metric);
		const allVals = (series.single ? series.left : [...series.left, ...series.right]).filter((v) =>
			Number.isFinite(v)
		);
		let yMin = 0;
		let yMax = 16;
		if (metric === 'toe') {
			[yMin, yMax] = computeSafeAxisBounds(allVals, 0, 16, {
				absMin: 0,
				absMax: 45,
				step: 4,
				pad: 2,
				useQuantile: result.source === 'video'
			});
		} else {
			const caps: Record<Exclude<MetricKey, 'toe'>, [number, number, number]> = {
				knee: [-25, 130, 15],
				hip: [-50, 105, 15],
				ankle: [-50, 45, 10],
				com: [-25, 25, 2],
				obliquity: [-25, 25, 5]
			};
			const [absMin, absMax, step] = caps[metric];
			const defMin = metric === 'com' || metric === 'obliquity' ? -4 : metric === 'ankle' ? -20 : -5;
			const defMax = metric === 'com' || metric === 'obliquity' ? 4 : metric === 'ankle' ? 20 : 40;
			[yMin, yMax] = computeSafeAxisBounds(allVals, defMin, defMax, {
				absMin,
				absMax,
				step,
				pad: metric === 'com' ? 1.5 : 4,
				useQuantile: result.source === 'video'
			});
		}

		const tMax = Math.max(0.5, result.frames[n - 1].timeSec);
		const tx = (i: number) => pad.left + (i / Math.max(1, n - 1)) * pw;
		const ty = (v: number) => pad.top + ph - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * ph;

		// Grid
		ctx.strokeStyle = '#E2E6EC';
		ctx.lineWidth = 1;
		ctx.font = '500 11px Pretendard Variable, sans-serif';
		ctx.fillStyle = '#525C6B';

		ctx.textAlign = 'right';
		ctx.textBaseline = 'middle';
		for (let k = 0; k <= 4; k++) {
			const v = yMin + ((yMax - yMin) * k) / 4;
			const y = ty(v);
			ctx.beginPath();
			ctx.moveTo(pad.left, y);
			ctx.lineTo(pad.left + pw, y);
			ctx.stroke();
			ctx.fillText(v.toFixed(yMax - yMin < 10 ? 1 : 0), pad.left - 8, y);
		}

		ctx.textAlign = 'center';
		ctx.textBaseline = 'top';
		const xTicks = 5;
		for (let k = 0; k <= xTicks; k++) {
			const ratio = k / xTicks;
			const x = pad.left + ratio * pw;
			ctx.beginPath();
			ctx.moveTo(x, pad.top);
			ctx.lineTo(x, pad.top + ph);
			ctx.stroke();
			ctx.fillText(`${(ratio * tMax).toFixed(1)}s`, x, pad.top + ph + 6);
		}

		// Normal Mid-Swing MTC reference band (1.2 - 2.0 cm) on toe waveform
		if (metric === 'toe') {
			const [mtcLo, mtcHi] = CLINICAL_NORMS.mtcCm;
			ctx.fillStyle = 'rgba(5, 150, 105, 0.16)';
			ctx.fillRect(pad.left, ty(mtcHi), pw, Math.max(2, ty(mtcLo) - ty(mtcHi)));
		}

		if (yMin < 0 && yMax > 0) {
			ctx.strokeStyle = '#CBD3DF';
			ctx.beginPath();
			ctx.moveTo(pad.left, ty(0));
			ctx.lineTo(pad.left + pw, ty(0));
			ctx.stroke();
		}

		const drawTrace = (vals: number[], color: string, softColor: string) => {
			if (vals.length === 0) return;
			const strokeRange = (endIdx: number, stroke: string, width: number) => {
				ctx.beginPath();
				let started = false;
				for (let i = 0; i <= endIdx; i++) {
					const v = vals[i];
					if (!Number.isFinite(v)) {
						started = false;
						continue;
					}
					if (!started) {
						ctx.moveTo(tx(i), ty(v));
						started = true;
					} else ctx.lineTo(tx(i), ty(v));
				}
				ctx.strokeStyle = stroke;
				ctx.lineWidth = width;
				ctx.stroke();
			};
			strokeRange(vals.length - 1, softColor, 1.5);
			strokeRange(idx, color, 2.4);

			if (Number.isFinite(vals[idx])) {
				ctx.beginPath();
				ctx.arc(
					clampToPlot(tx(idx), pad.left + 5, pad.left + pw - 5),
					clampToPlot(ty(vals[idx]), pad.top + 5, pad.top + ph - 5),
					4.5,
					0,
					Math.PI * 2
				);
				ctx.fillStyle = color;
				ctx.fill();
				ctx.strokeStyle = '#FFFFFF';
				ctx.lineWidth = 1.8;
				ctx.stroke();
			}
		};

		ctx.save();
		ctx.beginPath();
		ctx.rect(pad.left, pad.top, pw, ph);
		ctx.clip();

		if (series.single) {
			drawTrace(series.left, '#059669', 'rgba(5, 150, 105, 0.22)');
		} else {
			drawTrace(series.left, '#0284C7', 'rgba(2, 132, 199, 0.2)');
			drawTrace(series.right, '#EA580C', 'rgba(234, 88, 12, 0.2)');
		}

		ctx.restore();

		const px = tx(idx);
		ctx.strokeStyle = '#111827';
		ctx.lineWidth = 1.4;
		ctx.beginPath();
		ctx.moveTo(px, pad.top);
		ctx.lineTo(px, pad.top + ph);
		ctx.stroke();

		ctx.save();
		ctx.translate(15, pad.top + ph / 2);
		ctx.rotate(-Math.PI / 2);
		ctx.fillStyle = '#525C6B';
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(meta.yTitle, 0, 0);
		ctx.restore();
	}

	$effect(() => {
		void result;
		void currentFrame;
		void metric;
		void cw;
		void ch;
		void i18n.locale;
		drawWaveform();
	});

	function scrubFromPointer(clientX: number) {
		if (!canvasEl || result.frames.length === 0) return;
		const rect = canvasEl.getBoundingClientRect();
		const x = clientX - rect.left - pad.left;
		const pw = Math.max(1, cw - pad.left - pad.right);
		const ratio = Math.min(1, Math.max(0, x / pw));
		onSeekFrame(Math.round(ratio * (result.frames.length - 1)));
	}

	const curSeries = $derived(getSeries(metric));
	const clampedIdx = $derived(Math.min(Math.max(0, currentFrame), Math.max(0, result.frames.length - 1)));
	const maxFrameIdx = $derived(Math.max(0, result.frames.length - 1));
	const waveformValueText = $derived(
		curSeries.single
			? `${meta.label} ${(curSeries.left[clampedIdx] ?? 0).toFixed(1)} ${meta.unit} (${clampedIdx + 1}/${maxFrameIdx + 1}f)`
			: `${meta.label} ${t.waveform.left} ${(curSeries.left[clampedIdx] ?? 0).toFixed(1)} / ${t.waveform.right} ${(curSeries.right[clampedIdx] ?? 0).toFixed(1)} ${meta.unit} (${clampedIdx + 1}/${maxFrameIdx + 1}f)`
	);
</script>

<section class="panel-surface p-4 flex flex-col gap-3" aria-label={t.waveform.sectionAria}>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
			{t.waveform.title}
		</h2>

		<div
			class="seg-group seg-scroll flex-nowrap sm:flex-wrap"
			role="tablist"
			tabindex="-1"
			aria-label={t.waveform.tabsAria}
			onkeydown={(e) => handleRovingKeydown(e, '[role="tab"]', 'horizontal')}
		>
			{#each METRICS as m}
				<button
					type="button"
					role="tab"
					aria-selected={metric === m.key}
					tabindex={metric === m.key ? 0 : -1}
					class="seg-option"
					onclick={() => (metric = m.key)}
				>
					{m.label}
				</button>
			{/each}
		</div>
	</div>

	<div
		bind:this={wrapEl}
		dir="ltr"
		role="slider"
		tabindex="0"
		aria-label={`${t.waveform.title} (${meta.label})`}
		aria-valuemin={0}
		aria-valuemax={maxFrameIdx}
		aria-valuenow={clampedIdx}
		aria-valuetext={waveformValueText}
		class="w-full touch-none cursor-ew-resize rounded-md"
		style="height: clamp(230px, 34vw, 290px);"
		onkeydown={(e) => {
			const step = e.shiftKey ? 10 : 1;
			if (e.key === 'ArrowLeft') {
				e.preventDefault();
				onSeekFrame(Math.max(0, clampedIdx - step));
			} else if (e.key === 'ArrowRight') {
				e.preventDefault();
				onSeekFrame(Math.min(maxFrameIdx, clampedIdx + step));
			} else if (e.key === 'PageDown') {
				e.preventDefault();
				onSeekFrame(Math.max(0, clampedIdx - 10));
			} else if (e.key === 'PageUp') {
				e.preventDefault();
				onSeekFrame(Math.min(maxFrameIdx, clampedIdx + 10));
			} else if (e.key === 'Home') {
				e.preventDefault();
				onSeekFrame(0);
			} else if (e.key === 'End') {
				e.preventDefault();
				onSeekFrame(maxFrameIdx);
			}
		}}
	>
		<canvas
			bind:this={canvasEl}
			aria-hidden="true"
			class="w-full h-full block"
			onpointerdown={(e) => {
				isDragging = true;
				e.currentTarget.setPointerCapture(e.pointerId);
				scrubFromPointer(e.clientX);
			}}
			onpointermove={(e) => {
				if (isDragging) scrubFromPointer(e.clientX);
			}}
			onpointerup={() => (isDragging = false)}
			onpointercancel={() => (isDragging = false)}
		></canvas>
	</div>

	<div
		class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t text-sm-ui tabular-nums"
		style="border-color: var(--border-hairline); color: var(--ink-muted);"
	>
		{#if curSeries.single}
			<span>
				{metric === 'com' ? t.waveform.curCom : `${meta.label}:`}
				<strong style="color: var(--color-com-text);">
					{(curSeries.left[clampedIdx] ?? 0).toFixed(1)} {meta.unit}
				</strong>
			</span>
		{:else}
			<div class="flex items-center gap-4">
				<span>
					{t.waveform.left}
					<strong style="color: var(--color-left-text);">
						{(curSeries.left[clampedIdx] ?? 0).toFixed(1)} {meta.unit}
					</strong>
				</span>
				<span>
					{t.waveform.right}
					<strong style="color: var(--color-right-text);">
						{(curSeries.right[clampedIdx] ?? 0).toFixed(1)} {meta.unit}
					</strong>
				</span>
			</div>
		{/if}
		<span>{metric === 'toe' ? t.waveform.mtcBand : ''}{t.waveform.dragHint}</span>
	</div>
</section>
