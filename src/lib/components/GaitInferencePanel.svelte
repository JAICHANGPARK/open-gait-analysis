<script lang="ts">
	import {
		classifyAmbulationTier,
		evaluateMetricReliability,
		formatClinicalSoapNote
	} from '#lib/gait/clinicalReport';
	import { getBmiCategoryKo } from '#lib/gait/normative';
	import { localizeInferenceReport } from '#lib/i18n/clinical';
	import { getBmiCategoryLabel, getMessages } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import { handleRovingKeydown } from '#lib/ui/a11y';
	import type { GaitAnalysisResult, GaitDisorderPatternId } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
	}

	let { result }: Props = $props();

	let selectedId = $state<GaitDisorderPatternId | null>(null);
	let lastPrimaryId = $state<GaitDisorderPatternId | null>(null);
	let copiedSoap = $state(false);
	let copyTimer: ReturnType<typeof setTimeout> | null = null;

	const t = $derived(getMessages(i18n.locale));
	const reliability = $derived(evaluateMetricReliability(result));
	const tierInfo = $derived(classifyAmbulationTier(result.metrics.gaitSpeedMs));
	const tierLabel = $derived(
		tierInfo.id === 'household'
			? t.inference.tierHousehold
			: tierInfo.id === 'limited_community'
				? t.inference.tierLimited
				: tierInfo.id === 'community'
					? t.inference.tierCommunity
					: t.inference.tierFull
	);
	const tierStyle = $derived(
		tierInfo.tone === 'alert'
			? { color: 'var(--status-alert-text)', bg: 'rgba(194, 65, 12, 0.10)' }
			: tierInfo.tone === 'warn'
				? { color: 'var(--status-warn-text)', bg: 'rgba(180, 83, 9, 0.10)' }
				: { color: '#0F766E', bg: 'rgba(15, 118, 110, 0.10)' }
	);

	async function handleCopySoap() {
		const text = formatClinicalSoapNote(result, i18n.locale);
		try {
			await navigator.clipboard.writeText(text);
		} catch {
			const ta = document.createElement('textarea');
			ta.value = text;
			ta.style.position = 'fixed';
			ta.style.opacity = '0';
			document.body.appendChild(ta);
			ta.select();
			document.execCommand('copy');
			document.body.removeChild(ta);
		}
		copiedSoap = true;
		if (copyTimer) clearTimeout(copyTimer);
		copyTimer = setTimeout(() => {
			copiedSoap = false;
		}, 2000);
	}
	const inf = $derived(
		result.inference ? localizeInferenceReport(result.inference, result, i18n.locale) : null
	);
	const isAdultForSarcopenia = $derived((result.demographics?.ageYears ?? 35) >= 50);
	const bmiCatLabel = $derived.by(() => {
		const cat = getBmiCategoryKo(result.metrics.hof.bmi);
		return cat ? getBmiCategoryLabel(cat.level, i18n.locale) : '';
	});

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
		if (c === 'high') return { label: t.inference.confHigh, color: '#0F766E', bg: 'rgba(15, 118, 110, 0.10)' };
		if (c === 'medium') return { label: t.inference.confMed, color: 'var(--status-warn-text)', bg: 'rgba(180, 83, 9, 0.10)' };
		return { label: t.inference.confLow, color: 'var(--status-alert-text)', bg: 'rgba(194, 65, 12, 0.10)' };
	});

	const fallStyle = $derived.by(() => {
		const f = inf?.fallRiskLevel ?? 'low';
		if (f === 'high') return { label: t.inference.fallHigh, color: 'var(--status-alert-text)', bg: 'rgba(194, 65, 12, 0.10)' };
		if (f === 'moderate') return { label: t.inference.fallMed, color: 'var(--status-warn-text)', bg: 'rgba(180, 83, 9, 0.10)' };
		return { label: t.inference.fallLow, color: '#0F766E', bg: 'rgba(15, 118, 110, 0.10)' };
	});

	const gpsTone = $derived(
		(inf?.gps.gpsDeg ?? 0) >= 10
			? 'var(--status-alert-text)'
			: (inf?.gps.gpsDeg ?? 0) >= 7
				? 'var(--status-warn-text)'
				: 'var(--accent-primary)'
	);

	const gvsBars = $derived.by(() => {
		if (!inf) return [];
		const g = inf.gps;
		const items = [
			{ label: `${t.inference.mapHip} L`, val: g.leftHipGvs },
			{ label: `${t.inference.mapHip} R`, val: g.rightHipGvs },
			{ label: `${t.inference.mapKnee} L`, val: g.leftKneeGvs },
			{ label: `${t.inference.mapKnee} R`, val: g.rightKneeGvs },
			{ label: `${t.inference.mapAnkle} L`, val: g.leftAnkleGvs },
			{ label: `${t.inference.mapAnkle} R`, val: g.rightAnkleGvs }
		];
		return items.map((item) => ({
			...item,
			color:
				item.val >= 11
					? 'var(--status-alert-text)'
					: item.val >= 7
						? 'var(--status-warn-text)'
						: 'var(--accent-primary)'
		}));
	});

	function sideLabel(side: 'left' | 'right' | 'bilateral' | 'none'): string {
		if (side === 'right') return t.inference.sideRight;
		if (side === 'left') return t.inference.sideLeft;
		if (side === 'bilateral') return t.inference.sideBilateral;
		return t.inference.sideNone;
	}

	function barColor(id: GaitDisorderPatternId, isPrimary: boolean): string {
		if (id === 'normal') return isPrimary ? '#0F766E' : '#94A3B8';
		return isPrimary ? '#EA580C' : '#64748B';
	}
</script>

{#if inf && activeCandidate}
	<section class="panel-surface overflow-hidden" aria-label={t.inference.sectionAria}>
		<!-- Header bar -->
		<div
			class="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-b"
			style="border-color: var(--border-hairline);"
		>
			<div class="flex flex-wrap items-center gap-2.5">
				<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
					{t.inference.title}
				</h2>
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					{result.source === 'video' ? t.inference.subVideo : t.inference.subSim}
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
					title={t.inference.gpsTitle}
				>
					sGPS {inf.gps.gpsDeg.toFixed(1)}°
				</span>
				{#if result.metrics.gaitSpeedMs > 0}
					<span
						class="px-2.5 py-1 rounded-md"
						style="color: {tierStyle.color}; background: {tierStyle.bg};"
						title={`${tierInfo.rangeText} · ${tierInfo.reference}`}
					>
						{tierLabel}
					</span>
				{/if}
				<button
					type="button"
					class="btn-ghost text-[12px] py-1 px-2.5 font-semibold"
					onclick={handleCopySoap}
				>
					{copiedSoap ? `${t.inference.copiedSoap} ✓` : t.inference.copySoapBtn}
				</button>
			</div>
		</div>

		<!-- Body: Primary summary + Top 4 ranked candidates -->
		{#if reliability.nonSagittalCaution}
			<div
				class="px-4 py-2 border-b text-[12px] font-medium"
				style="border-color: rgba(180, 83, 9, 0.22); background: rgba(180, 83, 9, 0.07); color: #92400E;"
			>
				{t.inference.nonSagittalCaution}
			</div>
		{/if}
		<div class="p-4 grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] gap-5">
			<!-- Left: Primary inferred pattern & clinical recommendations -->
			<div class="flex flex-col gap-3" aria-live="polite">
				<div class="flex flex-col gap-1">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="text-[12px] font-semibold"
							style="color: {inf.primary.id === 'normal' ? 'var(--accent-primary)' : 'var(--status-alert-text)'};"
						>
							{inf.primary.categoryKo} · {sideLabel(inf.primary.affectedSide)}
						</span>
						<span class="text-[12px] tabular-nums" style="color: var(--ink-muted);">
							{t.inference.matchPct} {inf.primary.matchPct.toFixed(1)}%
						</span>
					</div>
					<div class="flex flex-wrap items-baseline gap-2">
						<h3 class="text-[20px] font-bold m-0 tracking-[-0.02em]" style="color: var(--ink-primary);">
							{inf.primary.nameKo}
						</h3>
						{#if i18n.locale !== 'en'}
							<span class="text-sm-ui" style="color: var(--ink-muted);">
								{inf.primary.nameEn}
							</span>
						{/if}
					</div>
					<p class="m-0 text-body mt-0.5" style="color: var(--ink-primary);">
						{inf.primary.summaryKo}
					</p>
				</div>

				<!-- Associated clinical conditions -->
				<div class="flex flex-col gap-1.5">
					<span class="text-[12px] font-semibold" style="color: var(--ink-muted);">
						{t.inference.associatedHeading}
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
							<strong>{t.inference.ewgsopTitle}</strong>
							{result.metrics.gaitSpeedMs.toFixed(2)} m/s — {t.inference.ewgsopBody}
						{:else}
							<strong>{t.inference.awgsTitle}</strong>
							{result.metrics.gaitSpeedMs.toFixed(2)} m/s — {t.inference.awgsBody}
						{/if}
					</div>
				{/if}

				<!-- High BMI biomechanical load note (Browning & Kram 2007; Messier 2014) -->
				{#if result.metrics.hof.bmi !== null && result.metrics.hof.bmi >= 30}
					<div
						class="px-3 py-2 rounded-lg text-[12.5px] border"
						style="background: rgba(15, 118, 110, 0.07); border-color: rgba(15, 118, 110, 0.22); color: var(--ink-primary);"
					>
						<strong>{t.inference.bmiNoteTitle} (BMI {result.metrics.hof.bmi.toFixed(1)} · {bmiCatLabel}):</strong>
						{t.inference.bmiNoteBody}
						{#if result.metrics.hof.relativeKneeLoadFactor !== null}
							{t.inference.kneeLoadPrefix} <strong>{result.metrics.hof.relativeKneeLoadFactor.toFixed(2)}×</strong> (Browning &amp; Kram 2007 · Messier 2014).
						{/if}
					</div>
				{/if}

				<div class="text-sm-ui pt-2 border-t" style="border-color: var(--border-hairline); color: var(--ink-muted);">
					<strong style="color: var(--ink-primary);">{t.inference.recommendationLabel}</strong>
					{inf.primary.clinicalRecommendation}
				</div>
			</div>

			<!-- Right: Ranked Top 4 Differential Candidates (interactive selector) -->
			<div class="flex flex-col gap-2">
				<div class="flex items-center justify-between gap-2">
					<span class="text-[12px] font-semibold" style="color: var(--ink-muted);">
						{t.inference.top4Heading}
					</span>
					<span class="text-[11px] tabular-nums" style="color: var(--ink-muted);">
						{t.inference.speedNormLabel} {inf.speedNormMs[0].toFixed(2)}–{inf.speedNormMs[1].toFixed(2)} m/s
					</span>
				</div>

				<div
					class="flex flex-col gap-1.5"
					role="radiogroup"
					tabindex="-1"
					aria-label={t.inference.candidatesAria}
					onkeydown={(e) => handleRovingKeydown(e, '[role="radio"]', 'vertical')}
				>
					{#each inf.candidates as cand, idx}
						<button
							type="button"
							role="radio"
							aria-checked={activeCandidate.id === cand.id}
							tabindex={activeCandidate.id === cand.id ? 0 : -1}
							onclick={() => (selectedId = cand.id)}
							class="w-full text-left px-3 py-2.5 rounded-lg border cursor-pointer flex flex-col gap-1.5"
							style="background: {activeCandidate.id === cand.id ? 'var(--accent-soft)' : 'var(--bg-surface)'}; border-color: {activeCandidate.id === cand.id ? 'var(--accent-primary)' : 'var(--border-hairline)'}; transition: background-color 150ms var(--ease-out), border-color 150ms var(--ease-out);"
						>
							<div class="flex items-center justify-between gap-2 text-sm-ui">
								<span class="font-semibold truncate" style="color: var(--ink-primary);">
									{idx + 1}. {cand.nameKo}
								</span>
								<span class="font-bold tabular-nums shrink-0" style="color: {idx === 0 && cand.id !== 'normal' ? 'var(--status-alert-text)' : 'var(--ink-primary)'};">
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

		<!-- Baker (2009) MAP 6-Joint GVS Breakdown -->
		{#if result.cycleCurves.leftCycleCount > 0 || result.cycleCurves.rightCycleCount > 0}
			<div
				class="px-4 py-3 border-t flex flex-col gap-2"
				style="border-color: var(--border-hairline); background: var(--bg-surface);"
			>
				<span class="text-[12px] font-semibold" style="color: var(--ink-muted);">
					{t.inference.mapHeading}
				</span>
				<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[12px] tabular-nums">
					{#each gvsBars as bar}
						<div class="flex flex-col gap-1">
							<div class="flex items-center justify-between gap-1">
								<span style="color: var(--ink-muted);">{bar.label}</span>
								<strong style="color: {bar.color};">{bar.val.toFixed(1)}°</strong>
							</div>
							<div class="w-full h-1.5 rounded-full overflow-hidden" style="background: var(--bg-subtle);">
								<div
									class="h-full rounded-full"
									style="width: {Math.min(100, Math.max(4, (bar.val / 25) * 100))}%; background: {bar.color};"
								></div>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/if}

		<!-- Explainable Evidence Breakdown Table for Selected Candidate -->
		<div class="border-t" style="border-color: var(--border-hairline);">
			<div
				class="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]"
				style="background: var(--bg-subtle); color: var(--ink-muted);"
			>
				<span class="font-semibold" style="color: var(--ink-primary);">
					{t.inference.checklistTitle} — {activeCandidate.nameKo}{#if i18n.locale !== 'en'} ({activeCandidate.nameEn}){/if}
				</span>
				<span class="tabular-nums">
					{inf.confidenceReason}
				</span>
			</div>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="table-scroll-wrap" tabindex="0" role="region" aria-label={t.inference.checklistTitle}>
				<table class="w-full min-w-[520px] text-left border-collapse text-sm-ui tabular-nums">
					<thead>
						<tr class="border-b" style="border-color: var(--border-hairline); color: var(--ink-muted);">
							<th scope="col" class="py-1.5 px-4 font-semibold">{t.inference.colMetric}</th>
							<th scope="col" class="py-1.5 px-3 font-semibold text-right">{t.inference.colObserved}</th>
							<th scope="col" class="py-1.5 px-3 font-semibold text-right">{t.inference.colThreshold}</th>
							<th scope="col" class="py-1.5 px-4 font-semibold text-right">{t.inference.colMet}</th>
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
									{c.met ? t.inference.metYes : t.inference.metNo}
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
