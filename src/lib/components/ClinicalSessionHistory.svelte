<script lang="ts">
	import {
		computeLongitudinalTrend,
		deleteClinicalSession,
		exportSessionsResearchJson,
		loadClinicalSessions,
		saveClinicalSession,
		type SavedClinicalSession
	} from '#lib/gait/sessionStore';
	import { getMessages } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import type { GaitAnalysisResult } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
		patientCode?: string;
		sessions?: SavedClinicalSession[];
	}

	let {
		result,
		patientCode = $bindable('PT-001'),
		sessions = $bindable<SavedClinicalSession[]>([])
	}: Props = $props();

	const t = $derived(getMessages(i18n.locale));

	function defaultVisitLabel(visitNum: number, locale: string): string {
		if (locale === 'ko') return visitNum === 1 ? '1주차 초기평가' : `${visitNum}회차 재평가`;
		if (locale === 'ja') return visitNum === 1 ? '初回評価 (1回目)' : `${visitNum}回目 再評価`;
		if (locale === 'zh' || locale === 'zh-TW') return visitNum === 1 ? '第1次 基线评估' : `第${visitNum}次 复评`;
		return visitNum === 1 ? 'Visit 1 (Baseline)' : `Visit ${visitNum} (Follow-up)`;
	}

	let visitLabel = $state(defaultVisitLabel(1, i18n.locale));
	let userEditedLabel = $state(false);
	let filterPatient = $state<string>('ALL');
	let hydrated = $state(false);

	$effect(() => {
		if (!hydrated) {
			hydrated = true;
			sessions = loadClinicalSessions();
		}
	});

	$effect(() => {
		if (!userEditedLabel) {
			const code = patientCode.trim() || 'PT-001';
			const countForPatient = sessions.filter((s) => s.patientCode === code).length;
			visitLabel = defaultVisitLabel(countForPatient + 1, i18n.locale);
		}
	});

	const patientIds = $derived(Array.from(new Set(sessions.map((s) => s.patientCode))).sort());
	const visibleSessions = $derived(
		filterPatient === 'ALL'
			? sessions
			: sessions.filter((s) => s.patientCode === filterPatient)
	);
	const activeTrendCode = $derived(filterPatient !== 'ALL' ? filterPatient : patientCode.trim());
	const trend = $derived(computeLongitudinalTrend(sessions, activeTrendCode));

	const sparkData = $derived.by(() => {
		const list = trend.sessions;
		if (list.length < 2) return null;
		const w = 240;
		const h = 48;
		const pad = 6;
		const buildPath = (vals: number[]) => {
			const minV = Math.min(...vals);
			const maxV = Math.max(...vals);
			const span = Math.max(0.05, maxV - minV);
			return vals
				.map((v, i) => {
					const x = pad + (i / Math.max(1, vals.length - 1)) * (w - pad * 2);
					const y = h - pad - ((v - minV) / span) * (h - pad * 2);
					return `${x.toFixed(1)},${y.toFixed(1)}`;
				})
				.join(' ');
		};
		return {
			w,
			h,
			speedPts: buildPath(list.map((s) => s.speedMs)),
			gpsPts: buildPath(list.map((s) => s.gpsDeg))
		};
	});

	function handleSave() {
		const code = patientCode.trim() || 'PT-001';
		const countBefore = sessions.filter((s) => s.patientCode === code).length;
		const label = visitLabel.trim() || defaultVisitLabel(countBefore + 1, i18n.locale);
		sessions = saveClinicalSession(result, { patientCode: code, visitLabel: label });
		filterPatient = code;
		const countForPatient = sessions.filter((s) => s.patientCode === code).length;
		userEditedLabel = false;
		visitLabel = defaultVisitLabel(countForPatient + 1, i18n.locale);
	}

	function handleDelete(id: string) {
		sessions = deleteClinicalSession(id);
		if (filterPatient !== 'ALL' && !sessions.some((s) => s.patientCode === filterPatient)) {
			filterPatient = 'ALL';
		}
	}

	function handleExportJson() {
		const json = exportSessionsResearchJson(visibleSessions);
		const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `gaitlab-sessions-${filterPatient === 'ALL' ? 'all' : filterPatient}-${new Date().toISOString().slice(0, 10)}.json`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}
</script>

<section class="panel-surface overflow-hidden" aria-label={t.sessions.sectionAria}>
	<div
		class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b"
		style="border-color: var(--border-hairline);"
	>
		<div class="flex flex-wrap items-center gap-2.5">
			<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
				{t.sessions.title}
			</h2>
			<span class="text-sm-ui" style="color: var(--ink-muted);">
				{t.sessions.subtitle}
			</span>
		</div>
		<button
			type="button"
			class="btn-ghost text-[12px] py-1 px-2.5 font-semibold"
			disabled={visibleSessions.length === 0}
			onclick={handleExportJson}
		>
			{t.sessions.exportJsonBtn}
		</button>
	</div>

	<!-- Save controls -->
	<div
		class="px-4 py-3 border-b flex flex-wrap items-center gap-2.5 text-sm-ui"
		style="border-color: var(--border-hairline); background: var(--bg-subtle);"
	>
		<div class="flex items-center gap-1.5">
			<label for="sess-patient-id" class="font-medium whitespace-nowrap" style="color: var(--ink-muted);">
				{t.sessions.patientId}
			</label>
			<input
				id="sess-patient-id"
				type="text"
				bind:value={patientCode}
				placeholder="PT-001"
				class="w-[100px] px-2.5 py-1 rounded-md border text-[12.5px] font-semibold"
				style="border-color: var(--border-strong); background: var(--bg-surface); color: var(--ink-primary);"
			/>
		</div>

		<div class="flex items-center gap-1.5">
			<label for="sess-visit-label" class="font-medium whitespace-nowrap" style="color: var(--ink-muted);">
				{t.sessions.visitLabel}
			</label>
			<input
				id="sess-visit-label"
				type="text"
				bind:value={visitLabel}
				oninput={() => (userEditedLabel = true)}
				class="w-[140px] px-2.5 py-1 rounded-md border text-[12.5px]"
				style="border-color: var(--border-strong); background: var(--bg-surface); color: var(--ink-primary);"
			/>
		</div>

		<button type="button" class="btn-primary text-[12.5px] py-1.5 px-3" onclick={handleSave}>
			{t.sessions.saveBtn}
		</button>

		{#if patientIds.length > 0}
			<div class="flex flex-wrap items-center gap-1 ml-auto">
				<button
					type="button"
					class="px-2 py-0.5 rounded text-[11.5px] font-semibold border cursor-pointer"
					style={filterPatient === 'ALL'
						? 'background: var(--accent-soft); border-color: var(--accent-primary); color: var(--accent-primary);'
						: 'background: var(--bg-surface); border-color: var(--border-hairline); color: var(--ink-muted);'}
					onclick={() => (filterPatient = 'ALL')}
				>
					{t.sessions.allFilter} ({sessions.length})
				</button>
				{#each patientIds as pid}
					<button
						type="button"
						class="px-2 py-0.5 rounded text-[11.5px] font-semibold border cursor-pointer"
						style={filterPatient === pid
							? 'background: var(--accent-soft); border-color: var(--accent-primary); color: var(--accent-primary);'
							: 'background: var(--bg-surface); border-color: var(--border-hairline); color: var(--ink-muted);'}
						onclick={() => (filterPatient = pid)}
					>
						{pid}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<!-- Longitudinal trend sparklines & first->latest MCID delta -->
	{#if sparkData && trend.firstToLatest}
		<div
			class="px-4 py-3 border-b grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-4 items-center"
			style="border-color: var(--border-hairline); background: var(--bg-surface);"
		>
			<div class="flex flex-wrap items-center gap-4">
				<div class="flex flex-col gap-1">
					<span class="text-[11px] font-semibold" style="color: #0F766E;">{t.sessions.trendSpeed} ({activeTrendCode})</span>
					<svg viewBox="0 0 {sparkData.w} {sparkData.h}" class="w-[180px] h-[40px] rounded border" style="border-color: var(--border-hairline); background: var(--bg-subtle);" aria-hidden="true">
						<polyline points={sparkData.speedPts} fill="none" stroke="#0F766E" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />
					</svg>
				</div>
				<div class="flex flex-col gap-1">
					<span class="text-[11px] font-semibold" style="color: #EA580C;">{t.sessions.trendGps}</span>
					<svg viewBox="0 0 {sparkData.w} {sparkData.h}" class="w-[180px] h-[40px] rounded border" style="border-color: var(--border-hairline); background: var(--bg-subtle);" aria-hidden="true">
						<polyline points={sparkData.gpsPts} fill="none" stroke="#EA580C" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />
					</svg>
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] tabular-nums">
				<span class="font-semibold" style="color: var(--ink-muted);">{t.sessions.firstToLatest}</span>
				<span style="color: {trend.firstToLatest.speed.mcidMet ? (trend.firstToLatest.speed.improved ? '#0F766E' : 'var(--status-alert-text)') : 'var(--ink-primary)'};">
					Δ Speed <strong>{trend.firstToLatest.speed.delta >= 0 ? '+' : ''}{trend.firstToLatest.speed.delta.toFixed(2)} m/s</strong>
					{#if trend.firstToLatest.speed.mcidMet}<span class="ml-0.5 text-[10.5px] font-bold">[MCID ✓]</span>{/if}
				</span>
				<span style="color: {trend.firstToLatest.gps.mcidMet ? (trend.firstToLatest.gps.improved ? '#0F766E' : 'var(--status-alert-text)') : 'var(--ink-primary)'};">
					Δ GPS <strong>{trend.firstToLatest.gps.delta >= 0 ? '+' : ''}{trend.firstToLatest.gps.delta.toFixed(1)}°</strong>
					{#if trend.firstToLatest.gps.mcidMet}<span class="ml-0.5 text-[10.5px] font-bold">[MCID ✓]</span>{/if}
				</span>
				<span style="color: {trend.firstToLatest.si.mcidMet ? (trend.firstToLatest.si.improved ? '#0F766E' : 'var(--status-alert-text)') : 'var(--ink-primary)'};">
					Δ SI <strong>{trend.firstToLatest.si.delta >= 0 ? '+' : ''}{trend.firstToLatest.si.delta.toFixed(1)}%</strong>
					{#if trend.firstToLatest.si.mcidMet}<span class="ml-0.5 text-[10.5px] font-bold">[MCID ✓]</span>{/if}
				</span>
				<span style="color: {trend.firstToLatest.minMtc.mcidMet ? (trend.firstToLatest.minMtc.improved ? '#0F766E' : 'var(--status-alert-text)') : 'var(--ink-primary)'};">
					Δ MTC <strong>{trend.firstToLatest.minMtc.delta >= 0 ? '+' : ''}{trend.firstToLatest.minMtc.delta.toFixed(2)} cm</strong>
					{#if trend.firstToLatest.minMtc.mcidMet}<span class="ml-0.5 text-[10.5px] font-bold">[MCID ✓]</span>{/if}
				</span>
			</div>
		</div>
	{/if}

	<!-- Sessions table -->
	{#if visibleSessions.length === 0}
		<div class="px-4 py-4 text-sm-ui" style="color: var(--ink-muted);">
			{t.sessions.emptyHint}
		</div>
	{:else}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="table-scroll-wrap" tabindex="0" role="region" aria-label={t.sessions.title}>
			<table class="w-full min-w-[680px] text-left border-collapse text-sm-ui tabular-nums">
				<thead>
					<tr class="border-b" style="border-color: var(--border-hairline); background: var(--bg-subtle); color: var(--ink-muted);">
						<th scope="col" class="py-1.5 px-4 font-semibold">{t.sessions.patientId}</th>
						<th scope="col" class="py-1.5 px-3 font-semibold">{t.sessions.visitLabel}</th>
						<th scope="col" class="py-1.5 px-3 font-semibold text-right">Speed</th>
						<th scope="col" class="py-1.5 px-3 font-semibold text-right">GPS</th>
						<th scope="col" class="py-1.5 px-3 font-semibold text-right">SI</th>
						<th scope="col" class="py-1.5 px-3 font-semibold text-right">MTC L/R</th>
						<th scope="col" class="py-1.5 px-3 font-semibold">{t.sessions.colCal}</th>
						<th scope="col" class="py-1.5 px-4 font-semibold text-right"></th>
					</tr>
				</thead>
				<tbody>
					{#each visibleSessions as s (s.id)}
						<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
							<td class="py-1.5 px-4 font-semibold" style="color: var(--ink-primary);">{s.patientCode}</td>
							<td class="py-1.5 px-3" style="color: var(--ink-primary);">
								{s.visitLabel}
								<span class="ml-1 text-[11px]" style="color: var(--ink-muted);">{s.savedAtIso.slice(0, 10)}</span>
							</td>
							<td class="py-1.5 px-3 text-right font-semibold">{s.speedMs.toFixed(2)}</td>
							<td class="py-1.5 px-3 text-right">{s.gpsDeg.toFixed(1)}°</td>
							<td class="py-1.5 px-3 text-right">{s.symmetryIndexPct.toFixed(1)}%</td>
							<td class="py-1.5 px-3 text-right">{s.leftMtcCm.toFixed(2)}/{s.rightMtcCm.toFixed(2)}</td>
							<td class="py-1.5 px-3 text-[11.5px]" style="color: {s.calibrated ? '#0F766E' : 'var(--ink-muted)'};">
								{s.calibrated ? `${s.knownDistanceM?.toFixed(1)}m` : s.source === 'simulator' ? 'Sim' : 'Ratio'}
							</td>
							<td class="py-1.5 px-4 text-right">
								<button
									type="button"
									class="btn-ghost text-[11px] py-0.5 px-2"
									onclick={() => handleDelete(s.id)}
								>
									{t.sessions.deleteBtn}
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</section>
