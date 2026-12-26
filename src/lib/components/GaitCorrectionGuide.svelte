<script lang="ts">
	import { buildGaitCorrectionPlan } from '#lib/gait/guidance';
	import type { GaitAnalysisResult } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
	}

	let { result }: Props = $props();

	const plan = $derived(buildGaitCorrectionPlan(result));
	const isLevel = $derived((result.terrain?.type ?? 'level') === 'level');

	const overallBadge = $derived.by(() => {
		if (plan.overallStatus === 'optimal') {
			return { text: '정상 궤적 범위', color: '#0F766E', bg: 'rgba(15, 118, 110, 0.10)' };
		}
		if (plan.overallStatus === 'mild_gap') {
			return { text: '경도 교정 권장', color: '#B45309', bg: 'rgba(180, 83, 9, 0.10)' };
		}
		return { text: '집중 궤적 교정 필요', color: '#C2410C', bg: 'rgba(194, 65, 12, 0.10)' };
	});

	function statusBadge(s: 'ok' | 'adjust' | 'priority') {
		if (s === 'priority') return { text: '집중 교정', color: '#C2410C' };
		if (s === 'adjust') return { text: '보완', color: '#B45309' };
		return { text: '유지', color: '#0F766E' };
	}
</script>

{#if isLevel}
	<section class="panel-surface overflow-hidden" aria-label="정상 보행 목표 궤적 및 교정 가이드">
		<!-- Header -->
		<div
			class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b"
			style="border-color: var(--border-hairline);"
		>
			<div class="flex flex-wrap items-center gap-2.5">
				<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					정상 보행 목표 궤적 · 교정 가이드
				</h2>
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					기준하지: {plan.focusSide === 'left' ? '좌측 (L)' : '우측 (R)'} · 정상 성인 목표(녹색 점선) 대비 변화량(Δ)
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
						<th class="py-2 px-4 font-semibold whitespace-nowrap">교정 영역</th>
						<th class="py-2 px-3 font-semibold text-right whitespace-nowrap">현재 측정</th>
						<th class="py-2 px-3 font-semibold text-right whitespace-nowrap">정상 목표</th>
						<th class="py-2 px-3 font-semibold text-right whitespace-nowrap">목표 변화량 (Δ)</th>
						<th class="py-2 px-4 font-semibold whitespace-nowrap">정상 궤적 도달 가이드</th>
					</tr>
				</thead>
				<tbody>
					{#each plan.targets as t}
						<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
							<td class="py-2 px-4 font-semibold whitespace-nowrap" style="color: var(--ink-primary);">
								<span class="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle" style="background: {statusBadge(t.status).color};"></span>
								{t.areaKo}
							</td>
							<td class="py-2 px-3 text-right whitespace-nowrap" style="color: var(--ink-primary);">
								{t.currentText}
							</td>
							<td class="py-2 px-3 text-right whitespace-nowrap" style="color: var(--ink-muted);">
								{t.targetText}
							</td>
							<td
								class="py-2 px-3 text-right font-semibold whitespace-nowrap"
								style="color: {statusBadge(t.status).color};"
							>
								{t.deltaText}
							</td>
							<td class="py-2 px-4" style="color: var(--ink-primary);">
								{t.guidanceKo}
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
				정상 보행 회복을 위한 핵심 재활 포인트
			</span>
			<ul class="m-0 pl-5 flex flex-col gap-1 text-sm-ui" style="color: var(--ink-muted);">
				{#each plan.rehabTips as tip}
					<li>{tip}</li>
				{/each}
			</ul>
			<p class="m-0 mt-1 text-[11.5px]" style="color: var(--ink-muted);">
				※ 실제 교정 훈련·보조기(AFO/GRAFO) 처방은 반드시 재활의학과 전문의 및 물리치료사 평가 하에 단계적으로 진행하세요.
			</p>
		</div>
	</section>
{/if}
