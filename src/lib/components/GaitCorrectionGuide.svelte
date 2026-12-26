<script lang="ts">
	import { buildGaitCorrectionPlan } from '#lib/gait/guidance';
	import { localizeCorrectionPlan } from '#lib/i18n/clinical';
	import { getMessages } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import type { GaitAnalysisResult } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
	}

	let { result }: Props = $props();

	const t = $derived(getMessages(i18n.locale));
	const plan = $derived(localizeCorrectionPlan(buildGaitCorrectionPlan(result), result, i18n.locale));
	const isLevel = $derived((result.terrain?.type ?? 'level') === 'level');

	const overallBadge = $derived.by(() => {
		if (plan.overallStatus === 'optimal') {
			return { text: t.correction.overallOptimal, color: '#0F766E', bg: 'rgba(15, 118, 110, 0.10)' };
		}
		if (plan.overallStatus === 'mild_gap') {
			return { text: t.correction.overallMild, color: '#B45309', bg: 'rgba(180, 83, 9, 0.10)' };
		}
		return { text: t.correction.overallPriority, color: '#C2410C', bg: 'rgba(194, 65, 12, 0.10)' };
	});

	function statusBadge(s: 'ok' | 'adjust' | 'priority') {
		if (s === 'priority') return { color: '#C2410C' };
		if (s === 'adjust') return { color: '#B45309' };
		return { color: '#0F766E' };
	}
</script>

{#if isLevel}
	<section class="panel-surface overflow-hidden" aria-label={t.correction.sectionAria}>
		<!-- Header -->
		<div
			class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b"
			style="border-color: var(--border-hairline);"
		>
			<div class="flex flex-wrap items-center gap-2.5">
				<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					{t.correction.title}
				</h2>
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					{plan.focusSide === 'left' ? t.correction.focusLeft : t.correction.focusRight} · {t.correction.subtitle}
				</span>
			</div>

			<span
				class="px-2.5 py-1 rounded-md text-[12px] font-semibold"
				style="color: {overallBadge.color}; background: {overallBadge.bg};"
			>
				{overallBadge.text}
			</span>
		</div>

		<!-- Summary line -->
		<div
			class="px-4 py-2.5 text-body border-b"
			style="border-color: var(--border-hairline); color: var(--ink-primary);"
		>
			{plan.summaryKo}
		</div>

		<!-- Quantified target correction table -->
		<div class="overflow-x-auto">
			<table class="w-full min-w-[600px] text-left border-collapse text-sm-ui tabular-nums">
				<thead>
					<tr
						class="border-b"
						style="border-color: var(--border-hairline); background: var(--bg-subtle); color: var(--ink-muted);"
					>
						<th class="py-2 px-4 font-semibold whitespace-nowrap">{t.correction.colArea}</th>
						<th class="py-2 px-3 font-semibold text-right whitespace-nowrap">{t.correction.colCurrent}</th>
						<th class="py-2 px-3 font-semibold text-right whitespace-nowrap">{t.correction.colTarget}</th>
						<th class="py-2 px-3 font-semibold text-right whitespace-nowrap">{t.correction.colDelta}</th>
						<th class="py-2 px-4 font-semibold whitespace-nowrap">{t.correction.colGuide}</th>
					</tr>
				</thead>
				<tbody>
					{#each plan.targets as tg}
						<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
							<td class="py-2 px-4 font-semibold whitespace-nowrap" style="color: var(--ink-primary);">
								<span class="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle" style="background: {statusBadge(tg.status).color};"></span>
								{tg.areaKo}
							</td>
							<td class="py-2 px-3 text-right whitespace-nowrap" style="color: var(--ink-primary);">
								{tg.currentText}
							</td>
							<td class="py-2 px-3 text-right whitespace-nowrap" style="color: var(--ink-muted);">
								{tg.targetText}
							</td>
							<td
								class="py-2 px-3 text-right font-semibold whitespace-nowrap"
								style="color: {statusBadge(tg.status).color};"
							>
								{tg.deltaText}
							</td>
							<td class="py-2 px-4" style="color: var(--ink-primary);">
								{tg.guidanceKo}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<!-- Pattern-tailored rehab focus -->
		<div
			class="px-4 py-3 border-t flex flex-col gap-1.5"
			style="border-color: var(--border-hairline); background: var(--bg-subtle);"
		>
			<span class="text-[12px] font-semibold" style="color: var(--ink-primary);">
				{t.correction.tipsHeading}
			</span>
			<ul class="m-0 pl-5 flex flex-col gap-1 text-sm-ui" style="color: var(--ink-muted);">
				{#each plan.rehabTips as tip}
					<li>{tip}</li>
				{/each}
			</ul>
			<p class="m-0 mt-1 text-[11.5px]" style="color: var(--ink-muted);">
				{t.correction.note}
			</p>
		</div>
	</section>
{/if}
