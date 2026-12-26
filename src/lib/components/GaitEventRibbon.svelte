<script lang="ts">
	import { getMessages } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import type { GaitAnalysisResult } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
		currentFrame: number;
		onSeekFrame: (frame: number) => void;
	}

	let { result, currentFrame, onSeekFrame }: Props = $props();

	let trackEl: HTMLDivElement | undefined = $state();
	let isDragging = $state(false);

	const total = $derived(Math.max(1, result.frames.length - 1));
	const t = $derived(getMessages(i18n.locale));
	const playheadPct = $derived(Math.min(100, Math.max(0, (currentFrame / total) * 100)));
	const currentTimeSec = $derived(result.frames[Math.min(currentFrame, total)]?.timeSec ?? 0);

	interface Segment {
		startPct: number;
		widthPct: number;
		stance: boolean;
	}

	function buildSegments(side: 'left' | 'right'): Segment[] {
		const frames = result.frames;
		if (frames.length === 0) return [];
		const segs: Segment[] = [];
		let start = 0;
		let cur = side === 'left' ? frames[0].leftStance : frames[0].rightStance;

		for (let i = 1; i < frames.length; i++) {
			const val = side === 'left' ? frames[i].leftStance : frames[i].rightStance;
			if (val !== cur) {
				segs.push({
					startPct: (start / total) * 100,
					widthPct: ((i - start) / total) * 100,
					stance: cur
				});
				start = i;
				cur = val;
			}
		}
		segs.push({
			startPct: (start / total) * 100,
			widthPct: ((frames.length - 1 - start) / total) * 100,
			stance: cur
		});
		return segs;
	}

	const leftSegments = $derived(buildSegments('left'));
	const rightSegments = $derived(buildSegments('right'));

	const leftEvents = $derived(result.events.filter((e) => e.side === 'left'));
	const rightEvents = $derived(result.events.filter((e) => e.side === 'right'));

	function scrubFromClientX(clientX: number) {
		if (!trackEl || result.frames.length === 0) return;
		const rect = trackEl.getBoundingClientRect();
		const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
		onSeekFrame(Math.round(ratio * total));
	}

	function handlePointerDown(e: PointerEvent) {
		isDragging = true;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		scrubFromClientX(e.clientX);
	}

	function handlePointerMove(e: PointerEvent) {
		if (!isDragging) return;
		scrubFromClientX(e.clientX);
	}

	function handlePointerUp() {
		isDragging = false;
	}
</script>

<section class="panel-surface px-4 py-3" aria-label={t.ribbon.sectionAria}>
	<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
		<div class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 min-w-0">
			<h2 class="text-heading font-semibold m-0 whitespace-nowrap shrink-0" style="color: var(--ink-primary);">
				{t.ribbon.title}
			</h2>
			<span class="text-sm-ui" style="color: var(--ink-muted);">
				{t.ribbon.legend}
			</span>
		</div>
		<div class="flex items-center gap-3 text-sm-ui tabular-nums" style="color: var(--ink-muted);">
			<span>{t.ribbon.hsLegend}</span>
			<span>{t.ribbon.toLegend}</span>
		</div>
	</div>

	<div
		bind:this={trackEl}
		dir="ltr"
		class="relative cursor-ew-resize select-none py-1 touch-none"
		role="slider"
		tabindex="0"
		aria-label={t.ribbon.scrubberAria}
		aria-valuemin={0}
		aria-valuemax={total}
		aria-valuenow={currentFrame}
		aria-valuetext={`${currentTimeSec.toFixed(2)}s (${currentFrame + 1}/${total + 1}f)`}
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
		onpointercancel={handlePointerUp}
		onkeydown={(e) => {
			const step = e.shiftKey ? 10 : 1;
			if (e.key === 'ArrowLeft') {
				e.preventDefault();
				onSeekFrame(Math.max(0, currentFrame - step));
			} else if (e.key === 'ArrowRight') {
				e.preventDefault();
				onSeekFrame(Math.min(total, currentFrame + step));
			} else if (e.key === 'PageDown') {
				e.preventDefault();
				onSeekFrame(Math.max(0, currentFrame - 10));
			} else if (e.key === 'PageUp') {
				e.preventDefault();
				onSeekFrame(Math.min(total, currentFrame + 10));
			} else if (e.key === 'Home') {
				e.preventDefault();
				onSeekFrame(0);
			} else if (e.key === 'End') {
				e.preventDefault();
				onSeekFrame(total);
			}
		}}
	>
		<!-- Left Track -->
		<div class="flex items-center gap-2.5 mb-2.5">
			<span class="text-sm-ui font-semibold w-10 shrink-0" style="color: var(--color-left-text);">
				{t.ribbon.left}
			</span>
			<div class="relative flex-1 h-5 rounded-sm" style="background: var(--bg-subtle);">
				{#each leftSegments as seg}
					<div
						class="absolute top-1/2 -translate-y-1/2 rounded-[3px]"
						style="left: {seg.startPct}%; width: {Math.max(seg.widthPct, 0.25)}%; height: {seg.stance ? '14px' : '3px'}; background: {seg.stance ? 'var(--color-left)' : 'rgba(2, 132, 199, 0.32)'};"
					></div>
				{/each}
				{#each leftEvents as ev}
					<div
						class="absolute -top-0.5 -translate-x-1/2 w-[2px] h-6"
						style="left: {(ev.frameIndex / total) * 100}%; background: {ev.type === 'HS' ? '#0C4A6E' : '#38BDF8'};"
						title="{t.ribbon.left} {ev.type} ({ev.timeSec.toFixed(2)}s)"
					></div>
				{/each}
			</div>
		</div>

		<!-- Right Track -->
		<div class="flex items-center gap-2.5">
			<span class="text-sm-ui font-semibold w-10 shrink-0" style="color: var(--color-right-text);">
				{t.ribbon.right}
			</span>
			<div class="relative flex-1 h-5 rounded-sm" style="background: var(--bg-subtle);">
				{#each rightSegments as seg}
					<div
						class="absolute top-1/2 -translate-y-1/2 rounded-[3px]"
						style="left: {seg.startPct}%; width: {Math.max(seg.widthPct, 0.25)}%; height: {seg.stance ? '14px' : '3px'}; background: {seg.stance ? 'var(--color-right)' : 'rgba(234, 88, 12, 0.32)'};"
					></div>
				{/each}
				{#each rightEvents as ev}
					<div
						class="absolute -top-0.5 -translate-x-1/2 w-[2px] h-6"
						style="left: {(ev.frameIndex / total) * 100}%; background: {ev.type === 'HS' ? '#7C2D12' : '#FB923C'};"
						title="{t.ribbon.right} {ev.type} ({ev.timeSec.toFixed(2)}s)"
					></div>
				{/each}
			</div>
		</div>

		<!-- Playhead overlaid across both tracks -->
		<div class="absolute inset-y-0 left-[50px] right-0 pointer-events-none">
			<div
				class="absolute top-0 bottom-0 -translate-x-1/2 w-[2px]"
				style="left: {playheadPct}%; background: var(--ink-primary);"
			>
				<div
					class="absolute -top-1 -left-[4px] w-2.5 h-2.5 rounded-full"
					style="background: var(--ink-primary);"
				></div>
			</div>
		</div>
	</div>
</section>
