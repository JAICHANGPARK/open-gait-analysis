<script lang="ts">
	import {
		captureBaselineSnapshot,
		compareWithBaseline,
		evaluateMetricReliability,
		extractClinicalMilestones,
		type ClinicalBaselineSnapshot
	} from '#lib/gait/clinicalReport';
	import { getBmiCategoryKo, getClinicalNormsForTerrain } from '#lib/gait/normative';
	import { getBmiCategoryLabel, getMessages, getViewpointCopy } from '#lib/i18n/messages';
	import { i18n } from '#lib/i18n/state.svelte';
	import type { GaitAnalysisResult } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
	}

	let { result }: Props = $props();
	const t = $derived(getMessages(i18n.locale));
	let baseline = $state<ClinicalBaselineSnapshot | null>(null);
	let safetyMask = $state(true);
	const reliability = $derived(evaluateMetricReliability(result));
	const hasCycles = $derived(
		result.cycleCurves.leftCycleCount > 0 || result.cycleCurves.rightCycleCount > 0
	);
	const milestones = $derived(extractClinicalMilestones(result));
	const mcidDelta = $derived(baseline ? compareWithBaseline(result, baseline) : null);

	function milestoneLabel(id: (typeof milestones)[number]['id']): string {
		if (id === 'icKnee') return t.table.msIcKnee;
		if (id === 'stanceMinKnee') return t.table.msStanceMinKnee;
		if (id === 'swingPeakKnee') return t.table.msSwingPeakKnee;
		if (id === 'tstMinHip') return t.table.msTstMinHip;
		if (id === 'swingAnkleDorsi') return t.table.msSwingAnkleDorsi;
		return t.table.msPushoffAnkle;
	}

	type Flag = 'normal' | 'low' | 'high';

	function checkRange(val: number, range: readonly [number, number], allowZero = true): Flag {
		if (!Number.isFinite(val)) return 'normal';
		if (val === 0 && allowZero) return 'normal';
		if (val < range[0]) return 'low';
		if (val > range[1]) return 'high';
		return 'normal';
	}

	const renderedMilestones = $derived(
		milestones.map((ms) => ({
			...ms,
			label: milestoneLabel(ms.id),
			lFlag: ms.leftDeg === null ? 'normal' : checkRange(ms.leftDeg, ms.norm, false),
			rFlag: ms.rightDeg === null ? 'normal' : checkRange(ms.rightDeg, ms.norm, false)
		}))
	);

	function flagLabel(f: Flag): { text: string; color: string } {
		if (f === 'low') return { text: t.table.flagLow, color: 'var(--status-warn-text)' };
		if (f === 'high') return { text: t.table.flagHigh, color: 'var(--status-alert-text)' };
		return { text: t.table.flagNormal, color: 'var(--accent-primary)' };
	}

	interface Row {
		name: string;
		left: string;
		right: string;
		norm: string;
		flag: Flag;
		maskedText?: string;
	}

	const m = $derived(result.metrics);
	const tType = $derived(result.terrain?.type ?? 'level');
	const norms = $derived(
		getClinicalNormsForTerrain(result.terrain, result.demographics, result.heightCm)
	);

	const bmiCatLabel = $derived.by(() => {
		const cat = getBmiCategoryKo(m.hof.bmi);
		return cat ? getBmiCategoryLabel(cat.level, i18n.locale) : '';
	});
	const vpCopy = $derived(getViewpointCopy(result.viewpoint, i18n.locale));

	const refCitation = $derived(
		tType === 'stairs'
			? 'McFadyen & Winter 1988 · Riener 2002'
			: tType === 'incline'
				? 'Lay 2006 · McIntosh 2006'
				: result.demographics
					? `Winter / Perry & Burnfield · Bohannon 2011 (${result.demographics.ageYears}${t.controls.yearsUnit} ${result.demographics.sex === 'female' ? t.controls.female : t.controls.male})`
					: 'Winter / Perry & Burnfield'
	);

	const rows = $derived.by<Row[]>(() => {
		const list: Row[] = [];
		if (tType !== 'level') {
			list.push({
				name: t.table.rowVertSpeedSlope,
				left: `${m.verticalSpeedMs.toFixed(2)} m/s`,
				right: `${m.effectiveSlopeDeg.toFixed(1)}°`,
				norm: tType === 'stairs' ? t.table.normStairsLabel : t.table.normInclineLabel,
				flag: 'normal'
			});
		}
		list.push(
			{
				name: tType === 'level' ? t.table.rowSpeedLevel : t.table.rowSpeedHoriz,
				left: `${m.gaitSpeedMs.toFixed(2)}`,
				right: '—',
				norm: `${norms.speedMs[0].toFixed(2)}–${norms.speedMs[1].toFixed(2)}`,
				flag: checkRange(m.gaitSpeedMs, norms.speedMs),
				maskedText: safetyMask && reliability.speedStride === 'low' ? t.table.sideViewReq : undefined
			},
			{
				name: t.table.rowCadence,
				left: `${m.cadenceSpm.toFixed(1)}`,
				right: '—',
				norm: `${norms.cadenceSpm[0]}–${norms.cadenceSpm[1]}`,
				flag: checkRange(m.cadenceSpm, norms.cadenceSpm)
			},
			{
				name: t.table.rowStride,
				left: `${m.strideLengthCm.toFixed(1)}`,
				right: '—',
				norm: `${norms.strideLengthCm[0]}–${norms.strideLengthCm[1]}`,
				flag: checkRange(m.strideLengthCm, norms.strideLengthCm)
			},
			{
				name: t.table.rowStep,
				left: `${m.leftStepLengthCm.toFixed(1)}`,
				right: `${m.rightStepLengthCm.toFixed(1)}`,
				norm: `${norms.stepLengthCm[0]}–${norms.stepLengthCm[1]}`,
				flag:
					checkRange(m.leftStepLengthCm, norms.stepLengthCm) !== 'normal'
						? checkRange(m.leftStepLengthCm, norms.stepLengthCm)
						: checkRange(m.rightStepLengthCm, norms.stepLengthCm)
			},
			{
				name: t.table.rowStanceSwing,
				left: `${m.leftStancePct.toFixed(1)} / ${m.leftSwingPct.toFixed(1)}`,
				right: `${m.rightStancePct.toFixed(1)} / ${m.rightSwingPct.toFixed(1)}`,
				norm: `${norms.stancePct[0]}–${norms.stancePct[1]} / ${norms.swingPct[0]}–${norms.swingPct[1]}`,
				flag:
					Math.abs(m.leftStancePct - m.rightStancePct) >= 6
						? 'high'
						: checkRange((m.leftStancePct + m.rightStancePct) / 2, norms.stancePct)
			},
			{
				name: t.table.rowSingleSupport,
				left: `${m.leftSingleSupportPct.toFixed(1)}`,
				right: `${m.rightSingleSupportPct.toFixed(1)}`,
				norm: `${norms.singleSupportPct[0]}–${norms.singleSupportPct[1]}`,
				flag:
					checkRange(m.leftSingleSupportPct, norms.singleSupportPct) !== 'normal'
						? checkRange(m.leftSingleSupportPct, norms.singleSupportPct)
						: checkRange(m.rightSingleSupportPct, norms.singleSupportPct)
			},
			{
				name: t.table.rowDoubleSupport,
				left: `${m.doubleSupportPct.toFixed(1)}`,
				right: '—',
				norm: `${norms.doubleSupportPct[0]}–${norms.doubleSupportPct[1]}`,
				flag: checkRange(m.doubleSupportPct, norms.doubleSupportPct)
			},
			{
				name: tType === 'stairs' ? t.table.rowMtcStairs : t.table.rowMtcLevel,
				left:
					tType === 'stairs'
						? `${m.leftPeakToeHeightCm.toFixed(1)}`
						: `${m.leftMtcCm.toFixed(2)}`,
				right:
					tType === 'stairs'
						? `${m.rightPeakToeHeightCm.toFixed(1)}`
						: `${m.rightMtcCm.toFixed(2)}`,
				norm: tType === 'stairs' ? t.table.normStairSurface : `${norms.mtcCm[0].toFixed(2)}–${norms.mtcCm[1].toFixed(2)}`,
				flag:
					tType === 'stairs'
						? 'normal'
						: Math.min(m.leftMtcCm, m.rightMtcCm) < norms.mtcCm[0]
							? 'low'
							: Math.max(m.leftMtcCm, m.rightMtcCm) > norms.mtcCm[1]
								? 'high'
								: 'normal',
				maskedText:
					tType !== 'stairs' && safetyMask && reliability.sagittalMtcAnkle === 'low'
						? t.table.sideViewReq
						: undefined
			},
			{
				name: t.table.rowSi,
				left: `${m.symmetryIndexPct.toFixed(1)}`,
				right: '—',
				norm: '< 5.0',
				flag: m.symmetryIndexPct >= 5.0 ? 'high' : 'normal'
			},
			{
				name: t.table.rowCv,
				left: `${m.strideTimeVariabilityCv.toFixed(1)}`,
				right: '—',
				norm: '< 3.0',
				flag: m.strideTimeVariabilityCv >= 3.0 ? 'high' : 'normal'
			},
			{
				name: t.table.rowHipRom,
				left: `${m.leftHipRomDeg.toFixed(1)}`,
				right: `${m.rightHipRomDeg.toFixed(1)}`,
				norm: `${norms.hipRomDeg[0]}–${norms.hipRomDeg[1]}`,
				flag:
					checkRange(m.leftHipRomDeg, norms.hipRomDeg, !hasCycles) !== 'normal'
						? checkRange(m.leftHipRomDeg, norms.hipRomDeg, !hasCycles)
						: checkRange(m.rightHipRomDeg, norms.hipRomDeg, !hasCycles)
			},
			{
				name: t.table.rowKneeRom,
				left: `${m.leftKneeRomDeg.toFixed(1)}`,
				right: `${m.rightKneeRomDeg.toFixed(1)}`,
				norm: `${norms.kneeRomDeg[0]}–${norms.kneeRomDeg[1]}`,
				flag:
					checkRange(m.leftKneeRomDeg, norms.kneeRomDeg, !hasCycles) !== 'normal'
						? checkRange(m.leftKneeRomDeg, norms.kneeRomDeg, !hasCycles)
						: checkRange(m.rightKneeRomDeg, norms.kneeRomDeg, !hasCycles)
			},
			{
				name: t.table.rowAnkleRom,
				left: `${m.leftAnkleRomDeg.toFixed(1)}`,
				right: `${m.rightAnkleRomDeg.toFixed(1)}`,
				norm: `${norms.ankleRomDeg[0]}–${norms.ankleRomDeg[1]}`,
				flag:
					checkRange(m.leftAnkleRomDeg, norms.ankleRomDeg, !hasCycles) !== 'normal'
						? checkRange(m.leftAnkleRomDeg, norms.ankleRomDeg, !hasCycles)
						: checkRange(m.rightAnkleRomDeg, norms.ankleRomDeg, !hasCycles),
				maskedText: safetyMask && reliability.sagittalMtcAnkle === 'low' ? t.table.sideViewReq : undefined
			},
			{
				name: t.table.rowTrunkLean,
				left: `${m.meanTrunkLeanDeg.toFixed(1)}`,
				right: '—',
				norm: `${norms.trunkLeanDeg[0].toFixed(1)}–${norms.trunkLeanDeg[1].toFixed(1)}`,
				flag: m.meanTrunkLeanDeg > norms.trunkLeanDeg[1] ? 'high' : 'normal'
			}
		);
		return list;
	});
	const renderedRows = $derived(
		rows.map((row) => ({ ...row, status: flagLabel(row.flag) }))
	);
</script>

<section class="panel-surface overflow-hidden" aria-label={t.table.sectionAria}>
	<div
		class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b"
		style="border-color: var(--border-hairline);"
	>
		<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
			{t.table.title}
		</h2>
		<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
			{t.table.heightLabel} {result.heightCm} cm{#if result.demographics?.weightKg} · {t.table.weightLabel} {result.demographics.weightKg} kg{#if m.hof.bmi !== null} (BMI {m.hof.bmi.toFixed(1)}){/if}{/if} {t.table.refLabel} {refCitation}
		</span>
	</div>

	{#if result.source === 'video' && (result.viewpoint.effectivePlane !== 'sagittal' || reliability.nonSagittalCaution)}
		<div
			class="px-4 py-2 border-b text-[12px] font-medium flex flex-wrap items-center justify-between gap-2"
			style="border-color: rgba(180, 83, 9, 0.22); background: rgba(180, 83, 9, 0.07); color: #92400E;"
		>
			<span>{t.table.nonSagittalNotice}</span>
			{#if reliability.nonSagittalCaution}
				<button
					type="button"
					class="px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer"
					aria-pressed={safetyMask}
					style={safetyMask ? 'background: rgba(180, 83, 9, 0.14); border-color: rgba(180, 83, 9, 0.35); color: #92400E;' : 'background: #fff; border-color: rgba(180, 83, 9, 0.25); color: #78350F;'}
					onclick={() => (safetyMask = !safetyMask)}
				>
					{t.table.safetyMaskToggle}: {safetyMask ? 'ON' : 'OFF'}
				</button>
			{/if}
		</div>
	{/if}

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div class="table-scroll-wrap" tabindex="0" role="region" aria-label={t.table.title}>
		<table class="w-full min-w-[540px] text-left border-collapse text-sm-ui tabular-nums">
			<thead>
				<tr
					class="border-b"
					style="border-color: var(--border-hairline); background-color: var(--bg-subtle); color: var(--ink-muted);"
				>
					<th scope="col" class="py-2 px-4 font-semibold whitespace-nowrap">{t.table.colMetric}</th>
					<th scope="col" class="py-2 px-3 font-semibold text-right whitespace-nowrap" style="color: var(--color-left-text);">{t.table.colLeftAll}</th>
					<th scope="col" class="py-2 px-3 font-semibold text-right whitespace-nowrap" style="color: var(--color-right-text);">{t.table.colRight}</th>
					<th scope="col" class="py-2 px-3 font-semibold text-right whitespace-nowrap">{t.table.colNorm}</th>
					<th scope="col" class="py-2 px-4 font-semibold text-right whitespace-nowrap">{t.table.colFlag}</th>
				</tr>
			</thead>
			<tbody>
				{#each renderedRows as row}
					<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
						<td class="py-2 px-4 font-medium whitespace-nowrap" style="color: var(--ink-primary);">{row.name}</td>
						<td class="py-2 px-3 text-right font-semibold whitespace-nowrap" style="color: var(--ink-primary);">{row.left}</td>
						<td class="py-2 px-3 text-right font-semibold whitespace-nowrap" style="color: var(--ink-primary);">{row.right}</td>
						<td class="py-2 px-3 text-right whitespace-nowrap" style="color: var(--ink-muted);">{row.norm}</td>
						<td class="py-2 px-4 text-right font-semibold whitespace-nowrap" style="color: {row.maskedText ? 'var(--status-warn-text)' : row.status.color};">
							{row.maskedText ?? row.status.text}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div
		class="px-4 py-3 border-t flex flex-col gap-2 text-sm-ui tabular-nums"
		style="border-color: var(--border-hairline); background: var(--bg-subtle); color: var(--ink-primary);"
	>
		<div class="flex flex-wrap items-center gap-x-5 gap-y-1.5">
			<span class="font-semibold" style="color: var(--ink-primary);">
				{t.table.hofHeading}
			</span>
			<span>{t.table.hofLeg} <strong>{m.hof.legLengthM.toFixed(2)} m</strong></span>
			<span>{t.table.hofFr} <strong>{m.hof.froudeNumber.toFixed(2)}</strong> <span class="text-[11px]" style="color: var(--ink-muted);">({t.table.hofNormRange})</span></span>
			<span>{t.table.hofSpeed} <strong>{m.hof.dimensionlessSpeed.toFixed(2)}</strong> <span class="text-[11px]" style="color: var(--ink-muted);">(0.38–0.50)</span></span>
			<span>{t.table.hofStride} <strong>{m.hof.dimensionlessStride.toFixed(2)}</strong> <span class="text-[11px]" style="color: var(--ink-muted);">(1.45–1.75)</span></span>
			<span>{t.table.hofCadence} <strong>{m.hof.dimensionlessCadence.toFixed(2)}</strong> <span class="text-[11px]" style="color: var(--ink-muted);">(0.50–0.62)</span></span>
			{#if m.hof.bmi !== null}
				<span>
					BMI <strong>{m.hof.bmi.toFixed(1)}</strong>
					{#if bmiCatLabel}
						<span class="text-[11px]" style="color: var(--ink-muted);">({bmiCatLabel})</span>
					{/if}
				</span>
			{/if}
			{#if m.hof.relativeKneeLoadFactor !== null}
				<span
					style="color: {m.hof.relativeKneeLoadFactor >= 1.35 ? 'var(--status-alert-text)' : m.hof.relativeKneeLoadFactor >= 1.15 ? 'var(--status-warn-text)' : 'var(--ink-primary)'};"
					title={t.table.hofKneeLoadTip}
				>
					{t.table.hofKneeLoad} <strong>{m.hof.relativeKneeLoadFactor.toFixed(2)}×</strong>
				</span>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px]" style="color: var(--ink-muted);">
			<span class="font-semibold" style="color: var(--ink-primary);">
				{t.table.frontalHeading} · {vpCopy.label}:
			</span>
			<span>{t.table.frontalObliq} <strong style="color: var(--ink-primary);">{m.frontal.pelvicObliquityRangeDeg.toFixed(1)}°</strong></span>
			<span>{t.table.frontalSway} <strong style="color: var(--ink-primary);">{m.frontal.trunkSwayRangeDeg.toFixed(1)}°</strong></span>
			<span>{t.table.frontalStepWidth} <strong style="color: var(--ink-primary);">{m.frontal.meanStepWidthCm.toFixed(1)} cm</strong></span>
		</div>

		<!-- Biomechanics & Kinetics Provenance Strip -->
		<div
			class="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11.5px] pt-1 border-t"
			style="border-color: var(--border-hairline); color: var(--ink-muted);"
		>
			<span>CoM: <strong style="color: var(--ink-primary);">Winter 14-seg</strong></span>
			<span>
				Hip ref:
				<strong style="color: var(--ink-primary);">
					{result.biomechanicsMeta?.hipReference === 'trunk_monocular' ? 'Trunk-rel (video)' : 'Trunk-rel (+ISB pelvic est.)'}
				</strong>
			</span>
			<span>Gait index: <strong style="color: var(--ink-primary);">sGPS (6-GVS)</strong></span>
			{#if m.kinetics && m.kinetics.peakVerticalGrfBw > 0}
				<span title="CoM vertical acceleration Newton 2nd-law proxy (NOT force-plate measured)">
					GRF (CoM est.):
					<strong style="color: var(--ink-primary);">
						Peak {m.kinetics.peakVerticalGrfBw.toFixed(2)} BW · Brake {m.kinetics.peakBrakingBw.toFixed(2)} · Prop +{m.kinetics.peakPropulsionBw.toFixed(2)} BW
					</strong>
				</span>
			{/if}
		</div>

		<!-- Pre/Post MCID Baseline Comparison Bar -->
		<div
			class="pt-2 mt-1 border-t flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
			style="border-color: var(--border-hairline);"
		>
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
				<span class="font-semibold" style="color: var(--ink-primary);">{t.table.mcidHeading}</span>
				{#if baseline && mcidDelta}
					<span class="text-[11.5px]" style="color: var(--ink-muted);">
						{t.table.mcidDeltaLabel} ({baseline.label}):
					</span>
					<span style="color: {mcidDelta.speed.mcidMet ? (mcidDelta.speed.improved ? '#0F766E' : 'var(--status-alert-text)') : 'var(--ink-primary)'};">
						Δ Speed <strong>{mcidDelta.speed.delta >= 0 ? '+' : ''}{mcidDelta.speed.delta.toFixed(2)} m/s</strong>
						{#if mcidDelta.speed.mcidMet}<span class="ml-1 text-[10.5px] font-bold">[{t.table.mcidBadge} ✓]</span>{/if}
					</span>
					<span style="color: {mcidDelta.gps.mcidMet ? (mcidDelta.gps.improved ? '#0F766E' : 'var(--status-alert-text)') : 'var(--ink-primary)'};">
						Δ sGPS <strong>{mcidDelta.gps.delta >= 0 ? '+' : ''}{mcidDelta.gps.delta.toFixed(1)}°</strong>
						{#if mcidDelta.gps.mcidMet}<span class="ml-1 text-[10.5px] font-bold">[{t.table.mcidBadge} ✓]</span>{/if}
					</span>
					<span style="color: {mcidDelta.si.mcidMet ? (mcidDelta.si.improved ? '#0F766E' : 'var(--status-alert-text)') : 'var(--ink-primary)'};">
						Δ SI <strong>{mcidDelta.si.delta >= 0 ? '+' : ''}{mcidDelta.si.delta.toFixed(1)}%</strong>
						{#if mcidDelta.si.mcidMet}<span class="ml-1 text-[10.5px] font-bold">[{t.table.mcidBadge} ✓]</span>{/if}
					</span>
					<span style="color: {mcidDelta.minMtc.mcidMet ? (mcidDelta.minMtc.improved ? '#0F766E' : 'var(--status-alert-text)') : 'var(--ink-primary)'};">
						Δ MTC <strong>{mcidDelta.minMtc.delta >= 0 ? '+' : ''}{mcidDelta.minMtc.delta.toFixed(2)} cm</strong>
						{#if mcidDelta.minMtc.mcidMet}<span class="ml-1 text-[10.5px] font-bold">[{t.table.mcidBadge} ✓]</span>{/if}
					</span>
				{/if}
			</div>
			<div class="flex items-center gap-1.5">
				<button
					type="button"
					class="btn-ghost text-[12px] py-1 px-2.5 font-semibold"
					onclick={() => {
						baseline = captureBaselineSnapshot(
							result,
							result.source === 'video' ? 'Video' : (result.presetId ?? 'Sim')
						);
					}}
				>
					{t.table.mcidSaveBtn}
				</button>
				{#if baseline}
					<button
						type="button"
						class="btn-ghost text-[12px] py-1 px-2"
						onclick={() => (baseline = null)}
					>
						{t.table.mcidClearBtn}
					</button>
				{/if}
			</div>
		</div>
	</div>

	{#if hasCycles}
		<div class="border-t" style="border-color: var(--border-hairline);">
			<div
				class="px-4 py-2 text-[12px] font-semibold"
				style="background: var(--bg-surface); color: var(--ink-muted);"
			>
				{t.table.milestoneHeading}
			</div>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div class="table-scroll-wrap" tabindex="0" role="region" aria-label={t.table.milestoneHeading}>
				<table class="w-full min-w-[520px] text-left border-collapse text-sm-ui tabular-nums">
					<thead>
						<tr
							class="border-y"
							style="border-color: var(--border-hairline); background-color: var(--bg-subtle); color: var(--ink-muted);"
						>
							<th scope="col" class="py-1.5 px-4 font-semibold">{t.table.colMetric}</th>
							<th scope="col" class="py-1.5 px-3 font-semibold text-center">{t.table.milestoneWindow}</th>
							<th scope="col" class="py-1.5 px-3 font-semibold text-right" style="color: var(--color-left-text);">L (°)</th>
							<th scope="col" class="py-1.5 px-3 font-semibold text-right" style="color: var(--color-right-text);">R (°)</th>
							<th scope="col" class="py-1.5 px-4 font-semibold text-right">{t.table.colNorm}</th>
						</tr>
					</thead>
					<tbody>
						{#each renderedMilestones as ms}
							<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
								<td class="py-1.5 px-4 font-medium" style="color: var(--ink-primary);">{ms.label}</td>
								<td class="py-1.5 px-3 text-center" style="color: var(--ink-muted);">{ms.windowPct}</td>
								<td
									class="py-1.5 px-3 text-right font-semibold"
									style="color: {ms.lFlag === 'normal' ? 'var(--ink-primary)' : 'var(--status-alert-text)'};"
								>
									{ms.leftDeg === null ? '—' : ms.leftDeg.toFixed(1)}
								</td>
								<td
									class="py-1.5 px-3 text-right font-semibold"
									style="color: {ms.rFlag === 'normal' ? 'var(--ink-primary)' : 'var(--status-alert-text)'};"
								>
									{ms.rightDeg === null ? '—' : ms.rightDeg.toFixed(1)}
								</td>
								<td class="py-1.5 px-4 text-right" style="color: var(--ink-muted);">{ms.norm[0]}–{ms.norm[1]}°</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}
</section>
