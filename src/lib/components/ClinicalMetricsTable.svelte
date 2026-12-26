<script lang="ts">
	import { getClinicalNormsForTerrain } from '#lib/gait/normative';
	import type { GaitAnalysisResult } from '#lib/gait/types';

	interface Props {
		result: GaitAnalysisResult;
	}

	let { result }: Props = $props();

	type Flag = 'normal' | 'low' | 'high';

	function checkRange(val: number, range: readonly [number, number]): Flag {
		if (!Number.isFinite(val) || val === 0) return 'normal';
		if (val < range[0]) return 'low';
		if (val > range[1]) return 'high';
		return 'normal';
	}

	function flagLabel(f: Flag): { text: string; color: string } {
		if (f === 'low') return { text: '감소', color: '#B45309' };
		if (f === 'high') return { text: '증가', color: '#C2410C' };
		return { text: '정상 범위', color: 'var(--accent-primary)' };
	}

	interface Row {
		name: string;
		left: string;
		right: string;
		norm: string;
		flag: Flag;
	}

	const m = $derived(result.metrics);
	const tType = $derived(result.terrain?.type ?? 'level');
	const norms = $derived(
		getClinicalNormsForTerrain(result.terrain, result.demographics, result.heightCm)
	);

	const refCitation = $derived(
		tType === 'stairs'
			? 'McFadyen & Winter 1988 · Riener 2002'
			: tType === 'incline'
				? 'Lay 2006 · McIntosh 2006'
				: result.demographics
					? `Winter / Perry & Burnfield · Bohannon 2011 (${result.demographics.ageYears}세 ${result.demographics.sex === 'female' ? '여' : '남'})`
					: 'Winter / Perry & Burnfield'
	);

	const rows = $derived.by<Row[]>(() => {
		const list: Row[] = [];
		if (tType !== 'level') {
			list.push({
				name: '수직 등반 속도 (m/s) · 경사각',
				left: `${m.verticalSpeedMs.toFixed(2)} m/s`,
				right: `${m.effectiveSlopeDeg.toFixed(1)}°`,
				norm: tType === 'stairs' ? '계단 오르기' : '경사 오르기',
				flag: 'normal'
			});
		}
		list.push(
			{
				name: tType === 'level' ? '보행 속도 (m/s)' : '수평 전진 속도 (m/s)',
				left: `${m.gaitSpeedMs.toFixed(2)}`,
				right: '—',
				norm: `${norms.speedMs[0].toFixed(2)}–${norms.speedMs[1].toFixed(2)}`,
				flag: checkRange(m.gaitSpeedMs, norms.speedMs)
			},
			{
				name: '케이던스 (spm)',
				left: `${m.cadenceSpm.toFixed(1)}`,
				right: '—',
				norm: `${norms.cadenceSpm[0]}–${norms.cadenceSpm[1]}`,
				flag: checkRange(m.cadenceSpm, norms.cadenceSpm)
			},
			{
				name: '활보장 Stride (cm)',
				left: `${m.strideLengthCm.toFixed(1)}`,
				right: '—',
				norm: `${norms.strideLengthCm[0]}–${norms.strideLengthCm[1]}`,
				flag: checkRange(m.strideLengthCm, norms.strideLengthCm)
			},
			{
				name: '보폭 Step (cm)',
				left: `${m.leftStepLengthCm.toFixed(1)}`,
				right: `${m.rightStepLengthCm.toFixed(1)}`,
				norm: `${norms.stepLengthCm[0]}–${norms.stepLengthCm[1]}`,
				flag:
					checkRange(m.leftStepLengthCm, norms.stepLengthCm) !== 'normal'
						? checkRange(m.leftStepLengthCm, norms.stepLengthCm)
						: checkRange(m.rightStepLengthCm, norms.stepLengthCm)
			},
			{
				name: '입각기 / 유각기 (%)',
				left: `${m.leftStancePct.toFixed(1)} / ${m.leftSwingPct.toFixed(1)}`,
				right: `${m.rightStancePct.toFixed(1)} / ${m.rightSwingPct.toFixed(1)}`,
				norm: `${norms.stancePct[0]}–${norms.stancePct[1]} / ${norms.swingPct[0]}–${norms.swingPct[1]}`,
				flag:
					Math.abs(m.leftStancePct - m.rightStancePct) >= 6
						? 'high'
						: checkRange((m.leftStancePct + m.rightStancePct) / 2, norms.stancePct)
			},
			{
				name: '단하지 지지기 (%)',
				left: `${m.leftSingleSupportPct.toFixed(1)}`,
				right: `${m.rightSingleSupportPct.toFixed(1)}`,
				norm: `${norms.singleSupportPct[0]}–${norms.singleSupportPct[1]}`,
				flag:
					checkRange(m.leftSingleSupportPct, norms.singleSupportPct) !== 'normal'
						? checkRange(m.leftSingleSupportPct, norms.singleSupportPct)
						: checkRange(m.rightSingleSupportPct, norms.singleSupportPct)
			},
			{
				name: '양하지 지지기 (%)',
				left: `${m.doubleSupportPct.toFixed(1)}`,
				right: '—',
				norm: `${norms.doubleSupportPct[0]}–${norms.doubleSupportPct[1]}`,
				flag: checkRange(m.doubleSupportPct, norms.doubleSupportPct)
			},
			{
				name: tType === 'stairs' ? '최대 수직 여유고 (cm)' : '최소 발끝 여유고 MTC (cm)',
				left:
					tType === 'stairs'
						? `${m.leftPeakToeHeightCm.toFixed(1)}`
						: `${m.leftMtcCm.toFixed(2)}`,
				right:
					tType === 'stairs'
						? `${m.rightPeakToeHeightCm.toFixed(1)}`
						: `${m.rightMtcCm.toFixed(2)}`,
				norm: tType === 'stairs' ? '계단면 기준' : `${norms.mtcCm[0].toFixed(2)}–${norms.mtcCm[1].toFixed(2)}`,
				flag:
					tType === 'stairs'
						? 'normal'
						: Math.min(m.leftMtcCm, m.rightMtcCm) < norms.mtcCm[0]
							? 'low'
							: Math.max(m.leftMtcCm, m.rightMtcCm) > norms.mtcCm[1]
								? 'high'
								: 'normal'
			},
			{
				name: '비대칭 지수 SI (%)',
				left: `${m.symmetryIndexPct.toFixed(1)}`,
				right: '—',
				norm: '< 5.0',
				flag: m.symmetryIndexPct >= 5.0 ? 'high' : 'normal'
			},
			{
				name: '주기 변동계수 CV (%)',
				left: `${m.strideTimeVariabilityCv.toFixed(1)}`,
				right: '—',
				norm: '< 3.0',
				flag: m.strideTimeVariabilityCv >= 3.0 ? 'high' : 'normal'
			},
			{
				name: '고관절 ROM (°)',
				left: `${m.leftHipRomDeg.toFixed(1)}`,
				right: `${m.rightHipRomDeg.toFixed(1)}`,
				norm: `${norms.hipRomDeg[0]}–${norms.hipRomDeg[1]}`,
				flag:
					checkRange(m.leftHipRomDeg, norms.hipRomDeg) !== 'normal'
						? checkRange(m.leftHipRomDeg, norms.hipRomDeg)
						: checkRange(m.rightHipRomDeg, norms.hipRomDeg)
			},
			{
				name: '무릎 관절 ROM (°)',
				left: `${m.leftKneeRomDeg.toFixed(1)}`,
				right: `${m.rightKneeRomDeg.toFixed(1)}`,
				norm: `${norms.kneeRomDeg[0]}–${norms.kneeRomDeg[1]}`,
				flag:
					checkRange(m.leftKneeRomDeg, norms.kneeRomDeg) !== 'normal'
						? checkRange(m.leftKneeRomDeg, norms.kneeRomDeg)
						: checkRange(m.rightKneeRomDeg, norms.kneeRomDeg)
			},
			{
				name: '발목 관절 ROM (°)',
				left: `${m.leftAnkleRomDeg.toFixed(1)}`,
				right: `${m.rightAnkleRomDeg.toFixed(1)}`,
				norm: `${norms.ankleRomDeg[0]}–${norms.ankleRomDeg[1]}`,
				flag:
					checkRange(m.leftAnkleRomDeg, norms.ankleRomDeg) !== 'normal'
						? checkRange(m.leftAnkleRomDeg, norms.ankleRomDeg)
						: checkRange(m.rightAnkleRomDeg, norms.ankleRomDeg)
			},
			{
				name: '체간 전방 숙임 (°)',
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

<section class="panel-surface overflow-hidden" aria-label="임상 시공간 및 ROM 리포트 표">
	<div
		class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b"
		style="border-color: var(--border-hairline);"
	>
		<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
			임상 시공간 · 관절 가동범위(ROM) 지표표
		</h2>
		<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
			신장 {result.heightCm} cm{#if result.demographics?.weightKg} · 체중 {result.demographics.weightKg} kg{#if m.hof.bmi !== null} (BMI {m.hof.bmi.toFixed(1)}){/if}{/if} 보정 · 참조 기준: {refCitation}
		</span>
	</div>

	<div class="overflow-x-auto">
		<table class="w-full min-w-[540px] text-left border-collapse text-sm-ui tabular-nums">
			<thead>
				<tr
					class="border-b"
					style="border-color: var(--border-hairline); background-color: var(--bg-subtle); color: var(--ink-muted);"
				>
					<th class="py-2 px-4 font-semibold whitespace-nowrap">임상 지표</th>
					<th class="py-2 px-3 font-semibold text-right whitespace-nowrap" style="color: var(--color-left);">좌측 / 전체</th>
					<th class="py-2 px-3 font-semibold text-right whitespace-nowrap" style="color: var(--color-right);">우측 (R)</th>
					<th class="py-2 px-3 font-semibold text-right whitespace-nowrap">정상 참조</th>
					<th class="py-2 px-4 font-semibold text-right whitespace-nowrap">판정</th>
				</tr>
			</thead>
			<tbody>
				{#each renderedRows as row}
					<tr class="border-b last:border-b-0" style="border-color: var(--border-hairline);">
						<td class="py-2 px-4 font-medium whitespace-nowrap" style="color: var(--ink-primary);">{row.name}</td>
						<td class="py-2 px-3 text-right font-semibold whitespace-nowrap" style="color: var(--ink-primary);">{row.left}</td>
						<td class="py-2 px-3 text-right font-semibold whitespace-nowrap" style="color: var(--ink-primary);">{row.right}</td>
						<td class="py-2 px-3 text-right whitespace-nowrap" style="color: var(--ink-muted);">{row.norm}</td>
						<td class="py-2 px-4 text-right font-semibold whitespace-nowrap" style="color: {row.status.color};">{row.status.text}</td>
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
				Hof (1996) 무차원 정규화 · 신체 부하:
			</span>
			<span>하지장 l₀ <strong>{m.hof.legLengthM.toFixed(2)} m</strong></span>
			<span>Froude 수 Fr <strong>{m.hof.froudeNumber.toFixed(2)}</strong> <span class="text-[11px]" style="color: var(--ink-muted);">(정상 0.14–0.25)</span></span>
			<span>무차원 속도 v̂ <strong>{m.hof.dimensionlessSpeed.toFixed(2)}</strong> <span class="text-[11px]" style="color: var(--ink-muted);">(0.38–0.50)</span></span>
			<span>무차원 활보장 ŝ <strong>{m.hof.dimensionlessStride.toFixed(2)}</strong> <span class="text-[11px]" style="color: var(--ink-muted);">(1.45–1.75)</span></span>
			<span>무차원 케이던스 f̂ <strong>{m.hof.dimensionlessCadence.toFixed(2)}</strong> <span class="text-[11px]" style="color: var(--ink-muted);">(0.50–0.62)</span></span>
			{#if m.hof.bmi !== null}
				<span>
					BMI <strong>{m.hof.bmi.toFixed(1)}</strong>
					{#if m.hof.bmiCategoryKo}
						<span class="text-[11px]" style="color: var(--ink-muted);">({m.hof.bmiCategoryKo})</span>
					{/if}
				</span>
			{/if}
			{#if m.hof.relativeKneeLoadFactor !== null}
				<span
					style="color: {m.hof.relativeKneeLoadFactor >= 1.35 ? '#C2410C' : m.hof.relativeKneeLoadFactor >= 1.15 ? '#B45309' : 'var(--ink-primary)'};"
					title="이상 체중(BMI 22) 및 속도 1.35 m/s 대비 추정 상대 슬관절 부하 지수 (Messier 2014 · Browning & Kram 2007)"
				>
					상대 슬관절 부하 <strong>{m.hof.relativeKneeLoadFactor.toFixed(2)}×</strong>
				</span>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px]" style="color: var(--ink-muted);">
			<span class="font-semibold" style="color: var(--ink-primary);">
				관상면(Frontal) 지표 · {result.viewpoint.labelKo}:
			</span>
			<span>골반 기울기 범위 <strong style="color: var(--ink-primary);">{m.frontal.pelvicObliquityRangeDeg.toFixed(1)}°</strong></span>
			<span>상체 좌우 흔들림 <strong style="color: var(--ink-primary);">{m.frontal.trunkSwayRangeDeg.toFixed(1)}°</strong></span>
			<span>평균 보간 폭 <strong style="color: var(--ink-primary);">{m.frontal.meanStepWidthCm.toFixed(1)} cm</strong></span>
		</div>
	</div>
</section>
