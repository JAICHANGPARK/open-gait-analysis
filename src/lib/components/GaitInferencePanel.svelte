<script lang="ts">
	import type { GaitAnalysisResult, GaitDisorderPatternId } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
	}

	let { result }: Props = $props();

	let selectedId = $state<GaitDisorderPatternId | null>(null);
	let lastPrimaryId = $state<GaitDisorderPatternId | null>(null);

	const inf = $derived(result.inference ?? null);
	const isAdultForSarcopenia = $derived((result.demographics?.ageYears ?? 35) >= 50);

	// Reset selected candidate whenever the #1 inferred pattern changes
	$effect(() => {
		const primaryId = inf?.primary.id ?? null;
		if (primaryId !== lastPrimaryId) {
			lastPrimaryId = primaryId;
			selectedId = primaryId;
		} else if (!selectedId || !inf?.candidates.some((c) => c.id === selectedId)) {
			selectedId = primaryId;
		}
	});

	const activeCandidate = $derived.by(() => {
		if (!inf) return null;
		return inf.candidates.find((c) => c.id === selectedId) ?? inf.primary;
	});

	const confStyle = $derived.by(() => {
		const c = inf?.confidence ?? 'low';
		if (c === 'high') return { label: '신뢰도 높음', color: '#0F766E', bg: 'rgba(15, 118, 110, 0.10)' };
		if (c === 'medium') return { label: '신뢰도 보통', color: '#B45309', bg: 'rgba(180, 83, 9, 0.10)' };
		return { label: '신뢰도 낮음', color: '#C2410C', bg: 'rgba(194, 65, 12, 0.10)' };
	});

	const fallStyle = $derived.by(() => {
		const f = inf?.fallRiskLevel ?? 'low';
		if (f === 'high') return { label: '낙상 위험 높음', color: '#C2410C', bg: 'rgba(194, 65, 12, 0.10)' };
		if (f === 'moderate') return { label: '낙상 위험 중등도', color: '#B45309', bg: 'rgba(180, 83, 9, 0.10)' };
		return { label: '낙상 위험 낮음', color: '#0F766E', bg: 'rgba(15, 118, 110, 0.10)' };
	});

	const gpsTone = $derived(
		(inf?.gps.gpsDeg ?? 0) >= 10
			? '#C2410C'
			: (inf?.gps.gpsDeg ?? 0) >= 7
				? '#B45309'
				: 'var(--accent-primary)'
	);

	function sideLabel(side: 'left' | 'right' | 'bilateral' | 'none'): string {
		if (side === 'right') return '우측 환측 의심';
		if (side === 'left') return '좌측 환측 의심';
		if (side === 'bilateral') return '양측성 패턴';
		return '대칭 / 정상';
	}

	function barColor(id: GaitDisorderPatternId, isPrimary: boolean): string {
		if (id === 'normal') return isPrimary ? '#0F766E' : '#94A3B8';
		return isPrimary ? '#EA580C' : '#64748B';
	}
</script>

{#if inf && activeCandidate}
	<section class="panel-surface overflow-hidden" aria-label="역추론 보행 장애 감별 분석">
		<!-- Header bar -->
		<div
			class="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-b"
			style="border-color: var(--border-hairline);"
		>
			<div class="flex flex-wrap items-center gap-2.5">
				<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					역추론 보행 장애 감별 분석
				</h2>
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					{result.source === 'video' ? '영상 측정 지표 기반 자동 추론' : '운동학 블라인드 역추론'}
				</span>
			</div>

			<div class="flex flex-wrap items-center gap-2 text-[12px] font-semibold tabular-nums">
				<span class="px-2.5 py-1 rounded-md" style="color: {confStyle.color}; background: {confStyle.bg};">
					{confStyle.label}
				</span>
				<span class="px-2.5 py-1 rounded-md" style="color: {fallStyle.color}; background: {fallStyle.bg};">
					{fallStyle.label}
				</span>
				<span
					class="px-2.5 py-1 rounded-md border"
					style="border-color: var(--border-hairline); color: {gpsTone}; background: var(--bg-subtle);"
					title="Baker et al. (2009) Gait Profile Score — 정상 성인 참조 < 7.0°"
				>
					GPS {inf.gps.gpsDeg.toFixed(1)}°
				</span>
			</div>
		</div>

		<!-- Body: Primary summary + Top 4 ranked candidates -->
		<div class="p-4 grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] gap-5">
			<!-- Left: Primary inferred pattern & clinical recommendations -->
			<div class="flex flex-col gap-3">
				<div class="flex flex-col gap-1">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="text-[12px] font-semibold"
							style="color: {inf.primary.id === 'normal' ? 'var(--accent-primary)' : '#C2410C'};"
						>
							{inf.primary.categoryKo} · {sideLabel(inf.primary.affectedSide)}
						</span>
						<span class="text-[12px] tabular-nums" style="color: var(--ink-muted);">
							일치도 {inf.primary.matchPct.toFixed(1)}%
						</span>
					</div>
					<div class="flex flex-wrap items-baseline gap-2">
						<h3 class="text-[20px] font-bold m-0 tracking-[-0.02em]" style="color: var(--ink-primary);">
							{inf.primary.nameKo}
						</h3>
						<span class="text-sm-ui" style="color: var(--ink-muted);">
							{inf.primary.nameEn}
						</span>
					</div>
					<p class="m-0 text-body mt-0.5" style="color: var(--ink-primary);">
						{inf.primary.summaryKo}
					</p>
				</div>

				<!-- Associated clinical conditions -->
				<div class="flex flex-col gap-1.5">
					<span class="text-[12px] font-semibold" style="color: var(--ink-muted);">
						연관 의심 질환 (감별 대상)
					</span>
					<div class="flex flex-wrap gap-1.5">
						{#each inf.primary.associatedConditions as cond}
							<span
								class="px-2.5 py-1 rounded-md text-[12px] font-medium border"
								style="background: var(--bg-subtle); border-color: var(--border-hairline); color: var(--ink-primary);"
							>
								{cond}
							</span>
						{/each}
					</div>
				</div>

				<!-- Clinical threshold alert (AWGS 2019 / EWGSOP2 — adults 50+ only) -->
				{#if inf.sarcopeniaCutoffFlag !== 'none' && isAdultForSarcopenia}
					<div
						class="px-3 py-2 rounded-lg text-[12.5px] border"
						style="background: rgba(180, 83, 9, 0.08); border-color: rgba(180, 83, 9, 0.25); color: #92400E;"
					>
						{#if inf.sarcopeniaCutoffFlag === 'ewgsop_severe'}
							<strong>보행 속도 경계 경고 (EWGSOP2 ≤ 0.8 m/s):</strong>
							측정 속도 {result.metrics.gaitSpeedMs.toFixed(2)} m/s는 중증 근감소증 및 기능적 독립성 저하 기준치 이하입니다.
						{:else}
							<strong>보행 속도 경계 알림 (AWGS 2019 &lt; 1.0 m/s):</strong>
							측정 속도 {result.metrics.gaitSpeedMs.toFixed(2)} m/s는 아시아 근감소증 신체기능 저하 선별 기준 미만입니다.
						{/if}
					</div>
				{/if}

				<!-- High BMI biomechanical load note (Browning & Kram 2007; Messier 2014) -->
				{#if result.metrics.hof.bmi !== null && result.metrics.hof.bmi >= 30}
					<div
						class="px-3 py-2 rounded-lg text-[12.5px] border"
						style="background: rgba(15, 118, 110, 0.07); border-color: rgba(15, 118, 110, 0.22); color: var(--ink-primary);"
					>
						<strong>BMI 보정 안내 (BMI {result.metrics.hof.bmi.toFixed(1)} · {result.metrics.hof.bmiCategoryKo ?? '비만'}):</strong>
						속도·보간 폭 정상 기준을 자동 보정했습니다.
						{#if result.metrics.hof.relativeKneeLoadFactor !== null}
							추정 상대 슬관절 부하 지수는 <strong>{result.metrics.hof.relativeKneeLoadFactor.toFixed(2)}×</strong>입니다 (Browning &amp; Kram 2007 · Messier 2014).
						{/if}
					</div>
				{/if}

				<div class="text-sm-ui pt-2 border-t" style="border-color: var(--border-hairline); color: var(--ink-muted);">
					<strong style="color: var(--ink-primary);">권장 평가:</strong>
					{inf.primary.clinicalRecommendation}
				</div>
			</div>

			<!-- Right: Ranked Top 4 Differential Candidates (interactive selector) -->
			<div class="flex flex-col gap-2">
				<div class="flex items-center justify-between gap-2">
					<span class="text-[12px] font-semibold" style="color: var(--ink-muted);">
						상위 4개 감별 후보 (클릭해 근거 지표 비교)
					</span>
					<span class="text-[11px] tabular-nums" style="color: var(--ink-muted);">
						연령·성별 정상 속도 {inf.speedNormMs[0].toFixed(2)}–{inf.speedNormMs[1].toFixed(2)} m/s
					</span>
				</div>

				<div class="flex flex-col gap-1.5" role="radiogroup" aria-label="감별 후보 선택">
					{#each inf.candidates as cand, idx}
						<button
							type="button"
							role="radio"
							aria-checked={activeCandidate.id === cand.id}
							onclick={() => (selectedId = cand.id)}
							class="w-full text-left px-3 py-2.5 rounded-lg border cursor-pointer flex flex-col gap-1.5"
							style="background: {activeCandidate.id === cand.id ? 'var(--accent-soft)' : 'var(--bg-surface)'}; border-color: {activeCandidate.id === cand.id ? 'var(--accent-primary)' : 'var(--border-hairline)'}; transition: background-color 150ms var(--ease-out), border-color 150ms var(--ease-out);"
						>
							<div class="flex items-center justify-between gap-2 text-sm-ui">
								<span class="font-semibold truncate" style="color: var(--ink-primary);">
									{idx + 1}. {cand.nameKo}
								</span>
								<span class="font-bold tabular-nums shrink-0" style="color: {idx === 0 && cand.id !== 'normal' ? '#C2410C' : 'var(--ink-primary)'};">
									{cand.matchPct.toFixed(1)}%
								</span>
							</div>
							<div class="w-full h-1.5 rounded-full overflow-hidden" style="background: var(--bg-subtle);">
								<div
									class="h-full rounded-full"
									style="width: {Math.min(100, Math.max(2, cand.matchPct))}%; background: {barColor(cand.id, idx === 0)}; transition: width 220ms var(--ease-out);"
								></div>
							</div>
						</button>
					{/each}
				</div>
			</div>
		</div>

		<!-- Explainable Evidence Breakdown Table for Selected Candidate -->
		<div class="border-t" style="border-color: var(--border-hairline);">
			<div
				class="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]"
				style="background: var(--bg-subtle); color: var(--ink-muted);"
			>
				<span class="font-semibold" style="color: var(--ink-primary);">
					근거 지표 체크리스트 — {activeCandidate.nameKo} ({activeCandidate.nameEn})
				</span>
				<span class="tabular-nums">
					{inf.confidenceReason}
				</span>
			</div>
			<div class="overflow-x-auto">
				<table class="w-full min-w-[520px] text-left border-collapse text-sm-ui tabular-nums">
					<thead>
						<tr class="border-b" style="border-color: var(--border-hairline); color: var(--ink-muted);">
							<th class="py-1.5 px-4 font-semibold">생체역학 지표</th>
							<th class="py-1.5 px-3 font-semibold text-right">측정값</th>
							<th class="py-1.5 px-3 font-semibold text-right">판별 기준</th>
							<th class="py-1.5 px-4 font-semibold text-right">충족 여부</th>
						</tr>
					</thead>
					<tbody>
						{#each activeCandidate.criteria as c}
							<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
								<td class="py-1.5 px-4 font-medium" style="color: var(--ink-primary);">{c.label}</td>
								<td class="py-1.5 px-3 text-right font-semibold" style="color: var(--ink-primary);">{c.observed}</td>
								<td class="py-1.5 px-3 text-right" style="color: var(--ink-muted);">{c.threshold}</td>
								<td
									class="py-1.5 px-4 text-right font-semibold"
									style="color: {c.met ? 'var(--accent-primary)' : 'var(--ink-muted)'};"
								>
									{c.met ? '일치' : '미충족'}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>

		<!-- Non-diagnostic clinical disclaimer -->
		<div
			class="px-4 py-2.5 border-t text-[12px]"
			style="border-color: var(--border-hairline); background: var(--bg-subtle); color: var(--ink-muted);"
		>
			{inf.disclaimer}
		</div>
	</section>
{/if}
