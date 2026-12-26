<script lang="ts">
	import ClinicalKinematicsStack from '#lib/components/ClinicalKinematicsStack.svelte';
	import ClinicalMetricsTable from '#lib/components/ClinicalMetricsTable.svelte';
	import GaitCorrectionGuide from '#lib/components/GaitCorrectionGuide.svelte';
	import GaitEventRibbon from '#lib/components/GaitEventRibbon.svelte';
	import GaitInferencePanel from '#lib/components/GaitInferencePanel.svelte';
	import GaitStage from '#lib/components/GaitStage.svelte';
	import LiveWaveformChart from '#lib/components/LiveWaveformChart.svelte';
	import SampleGuideModal from '#lib/components/SampleGuideModal.svelte';
	import TrajectoryLoopChart from '#lib/components/TrajectoryLoopChart.svelte';
	import { downloadGaitCsv } from '#lib/gait/exportCsv';
	import { analyzeGaitFrames } from '#lib/gait/kinematics';
	import { extractPoseFromVideo } from '#lib/gait/mediapipe';
	import {
		GAIT_PRESETS,
		computeBmi,
		defaultAnthropometry,
		getAgeSexSpeedNorm,
		getBmiCategoryKo,
		getPresetMeta
	} from '#lib/gait/normative';
	import { generateSimulatedGait } from '#lib/gait/simulator';
	import { getEffectiveSlopeDeg, getSlopeGradePct } from '#lib/gait/terrain';
	import { BUNDLED_SAMPLES, type BundledSampleVideo } from '#lib/gait/samples';
	import type {
		BiologicalSex,
		CameraView,
		GaitAnalysisResult,
		GaitPresetId,
		RawPoseFrame,
		TerrainConfig,
		TerrainType
	} from '#lib/gait/types';

	type AppMode = 'simulator' | 'upload';

	let mode = $state<AppMode>('simulator');
	let presetId = $state<GaitPresetId>('normal');
	let terrainType = $state<TerrainType>('level');
	let slopeDeg = $state(10);
	let stairRiserCm = $state(17.5);
	let stairTreadCm = $state(28);
	let severity = $state(0.85);
	let heightCm = $state(170);
	let weightKg = $state(70);
	let ageYears = $state(35);
	let sex = $state<BiologicalSex>('male');
	let thighCm = $state(defaultAnthropometry(170).thighCm);
	let shankCm = $state(defaultAnthropometry(170).shankCm);
	let footMm = $state(defaultAnthropometry(170).footMm);
	let customAnthro = $state(false);
	let cameraView = $state<CameraView>('auto');
	let activeSampleId = $state<string | null>(null);

	// Auto-scale segments to Winter Table 4.1 when height changes unless manually customized
	$effect(() => {
		if (!customAnthro) {
			const def = defaultAnthropometry(heightCm);
			thighCm = def.thighCm;
			shankCm = def.shankCm;
			footMm = def.footMm;
		}
	});

	function resetAnthropometry() {
		customAnthro = false;
		const def = defaultAnthropometry(heightCm);
		thighCm = def.thighCm;
		shankCm = def.shankCm;
		footMm = def.footMm;
	}

	const activeAnthro = $derived({ heightCm, thighCm, shankCm, footMm });
	const activeDemographics = $derived({ ageYears, sex, weightKg });
	const liveBmi = $derived(computeBmi(weightKg, heightCm));
	const liveBmiCat = $derived(getBmiCategoryKo(liveBmi));
	const liveBmiTone = $derived.by(() => {
		const lv = liveBmiCat?.level;
		if (lv === 'obese2' || lv === 'obese3') return { color: '#C2410C', bg: 'rgba(194, 65, 12, 0.10)' };
		if (lv === 'overweight' || lv === 'obese1' || lv === 'underweight')
			return { color: '#B45309', bg: 'rgba(180, 83, 9, 0.10)' };
		return { color: 'var(--accent-primary)', bg: 'var(--accent-soft)' };
	});
	const activeSpeedNorm = $derived(getAgeSexSpeedNorm(activeDemographics, heightCm));
	const activeTerrain = $derived<TerrainConfig>({
		type: terrainType,
		slopeDeg,
		stairRiserCm,
		stairTreadCm
	});
	const stairPitchDeg = $derived(getEffectiveSlopeDeg(activeTerrain));

	function resetStairs() {
		stairRiserCm = 17.5;
		stairTreadCm = 28;
	}

	// Raw video extraction cache so changing heightCm / cameraView instantly re-analyzes
	let rawVideoData = $state<{
		frames: RawPoseFrame[];
		fps: number;
		width: number;
		height: number;
	} | null>(null);

	let simResult = $derived(
		generateSimulatedGait(presetId, {
			severity,
			heightCm,
			anthropometry: activeAnthro,
			terrain: activeTerrain,
			demographics: activeDemographics,
			fps: 30,
			durationSec: 8
		})
	);

	let videoResult = $derived<GaitAnalysisResult | null>(
		rawVideoData
			? analyzeGaitFrames(rawVideoData.frames, {
					fps: rawVideoData.fps,
					cutoffHz: 5.5,
					cameraView,
					heightCm,
					demographics: activeDemographics,
					source: 'video',
					videoWidth: rawVideoData.width,
					videoHeight: rawVideoData.height
				})
			: null
	);

	let videoUrl = $state<string | null>(null);
	let videoFileName = $state('');

	const activeResult = $derived(mode === 'upload' && videoResult ? videoResult : simResult);
	const activePresetMeta = $derived(getPresetMeta(presetId));

	// Playback state
	let currentFrame = $state(0);
	let isPlaying = $state(true);
	let playbackSpeed = $state(1);

	// Visual layer toggles
	let showSkeleton = $state(true);
	let showTrails = $state(true);
	let showAngles = $state(true);
	let showNormalTarget = $state(true);
	let trailSeconds = $state(1.5);

	// Upload / MediaPipe extraction state
	let modelQuality = $state<'lite' | 'full' | 'heavy'>('full');
	let isExtracting = $state(false);
	let extractPct = $state(0);
	let extractStatus = $state('');
	let extractError = $state('');
	let abortController: AbortController | null = null;
	let isDragOver = $state(false);
	let fileInputEl: HTMLInputElement | undefined = $state();

	let guideOpen = $state(false);

	$effect(() => {
		if (!isPlaying || activeResult.frames.length < 2) return;
		const fps = Math.max(1, activeResult.fps);
		const total = activeResult.frames.length;
		let rafId = 0;
		let lastTs = performance.now();
		let acc = 0;

		const tick = (now: number) => {
			const dt = Math.min(0.1, (now - lastTs) / 1000);
			lastTs = now;
			acc += dt * fps * playbackSpeed;
			if (acc >= 1) {
				const step = Math.floor(acc);
				acc -= step;
				currentFrame = (currentFrame + step) % total;
			}
			rafId = requestAnimationFrame(tick);
		};

		rafId = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(rafId);
	});

	$effect(() => {
		const maxIdx = Math.max(0, activeResult.frames.length - 1);
		if (currentFrame > maxIdx) currentFrame = 0;
	});

	$effect(() => {
		const onKey = (e: KeyboardEvent) => {
			const tag = (e.target as HTMLElement | null)?.tagName;
			if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || guideOpen) return;
			if (e.code === 'Space') {
				e.preventDefault();
				isPlaying = !isPlaying;
			} else if (e.code === 'ArrowLeft') {
				e.preventDefault();
				isPlaying = false;
				currentFrame = Math.max(0, currentFrame - 1);
			} else if (e.code === 'ArrowRight') {
				e.preventDefault();
				isPlaying = false;
				currentFrame = Math.min(Math.max(0, activeResult.frames.length - 1), currentFrame + 1);
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	$effect(() => {
		return () => {
			if (videoUrl) URL.revokeObjectURL(videoUrl);
		};
	});

	function selectPreset(id: GaitPresetId) {
		presetId = id;
		mode = 'simulator';
		currentFrame = 0;
	}

	function switchMode(next: AppMode) {
		mode = next;
		currentFrame = 0;
		extractError = '';
		if (next === 'upload' && !videoResult) {
			isPlaying = false;
		}
	}

	async function handleVideoFile(file: File) {
		if (!file.type.startsWith('video/')) {
			extractError = 'MP4, WebM, MOV 등 영상 파일을 선택해 주세요.';
			return;
		}
		extractError = '';
		abortController?.abort();
		abortController = new AbortController();

		if (videoUrl) URL.revokeObjectURL(videoUrl);
		videoUrl = URL.createObjectURL(file);
		videoFileName = file.name;
		isExtracting = true;
		extractPct = 2;
		extractStatus = '영상 준비 중...';
		isPlaying = false;

		try {
			const extracted = await extractPoseFromVideo(file, {
				modelQuality,
				maxDurationSec: 18,
				sampleFps: modelQuality === 'heavy' ? 15 : 20,
				signal: abortController.signal,
				onProgress: (pct, msg) => {
					extractPct = pct;
					extractStatus = msg;
				}
			});

			rawVideoData = {
				frames: extracted.frames,
				fps: extracted.fps,
				width: extracted.width,
				height: extracted.height
			};
			mode = 'upload';
			currentFrame = 0;
			isPlaying = true;
		} catch (err) {
			if ((err as Error)?.name === 'AbortError') {
				extractStatus = '분석이 취소되었습니다.';
			} else {
				extractError =
					err instanceof Error
						? err.message
						: '영상에서 관절을 추출하지 못했습니다. 전신이 잘 보이는 측면 영상을 사용해 주세요.';
			}
		} finally {
			isExtracting = false;
			abortController = null;
		}
	}

	function cancelExtraction() {
		abortController?.abort();
	}

	async function loadBundledSample(sample: BundledSampleVideo) {
		extractError = '';
		activeSampleId = sample.id;
		if (sample.defaultHeightCm) {
			heightCm = sample.defaultHeightCm;
		}
		if (sample.defaultAgeYears) {
			ageYears = sample.defaultAgeYears;
		}
		if (sample.defaultWeightKg) {
			weightKg = sample.defaultWeightKg;
		}
		isExtracting = true;
		extractPct = 2;
		extractStatus = `샘플 영상 불러오는 중: ${sample.title}`;
		isPlaying = false;
		try {
			const res = await fetch(sample.url);
			if (!res.ok) throw new Error(`샘플 영상 로드 실패 (${res.status})`);
			const blob = await res.blob();
			const file = new File([blob], sample.filename, { type: 'video/mp4' });
			await handleVideoFile(file);
		} catch (err) {
			isExtracting = false;
			extractError = err instanceof Error ? err.message : '샘플 영상을 불러오지 못했습니다.';
		}
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		isDragOver = false;
		const f = e.dataTransfer?.files?.[0];
		if (f) {
			activeSampleId = null;
			handleVideoFile(f);
		}
	}

	const m = $derived(activeResult.metrics);
	const symTone = $derived(
		m.symmetryIndexPct >= 14
			? '#C2410C'
			: m.symmetryIndexPct >= 6
				? '#B45309'
				: 'var(--accent-primary)'
	);
	const mtcTone = $derived(
		Math.min(m.leftMtcCm, m.rightMtcCm) < 1.0
			? '#C2410C'
			: Math.max(m.leftMtcCm, m.rightMtcCm) >= 3.2
				? '#B45309'
				: 'var(--ink-primary)'
	);
</script>

<div class="min-h-screen flex flex-col" style="background-color: var(--bg-page);">
	<header
		class="sticky top-0 z-30 border-b backdrop-blur-md"
		style="background-color: rgba(255, 255, 255, 0.94); border-color: var(--border-hairline);"
	>
		<div class="max-w-[1400px] mx-auto px-4 sm:px-6 py-2 sm:py-0 sm:h-14 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4">
			<div class="flex items-center gap-3 sm:gap-4 min-w-0">
				<span
					class="text-[18px] font-bold tracking-[-0.03em] whitespace-nowrap shrink-0"
					style="color: var(--ink-primary);"
				>
					GaitLab
				</span>

				<div class="seg-group" role="tablist" aria-label="분석 모드">
					<button
						type="button"
						role="tab"
						aria-selected={mode === 'simulator'}
						class="seg-option"
						onclick={() => switchMode('simulator')}
					>
						시뮬레이션
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={mode === 'upload'}
						class="seg-option"
						onclick={() => switchMode('upload')}
					>
						영상 업로드
					</button>
				</div>
			</div>

			<div class="flex items-center gap-2 shrink-0">
				<button type="button" class="btn-ghost" onclick={() => (guideOpen = true)}>
					<span class="sm:hidden">임상·가이드</span>
					<span class="hidden sm:inline">임상 기준 · 가이드</span>
				</button>
				<button
					type="button"
					class="btn-ghost"
					onclick={() => downloadGaitCsv(activeResult)}
					disabled={activeResult.frames.length === 0}
				>
					CSV 저장
				</button>
			</div>
		</div>
	</header>

	<main class="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-4 flex flex-col gap-4">
		<!-- Mode Control Strip -->
		{#if mode === 'simulator'}
			<section
				class="panel-surface px-4 py-3 flex flex-col gap-3"
				aria-label="보행 장애 패턴 선택"
			>
				<div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
					<div class="flex flex-col gap-1.5">
						<div class="flex flex-wrap items-center gap-2">
							<div class="seg-group flex-wrap" role="tablist" aria-label="보행 패턴 프리셋">
								{#each GAIT_PRESETS as p}
									<button
										type="button"
										role="tab"
										aria-selected={presetId === p.id}
										class="seg-option"
										onclick={() => selectPreset(p.id)}
									>
										{p.nameKo}
									</button>
								{/each}
							</div>
						</div>
						<p class="m-0 text-sm-ui" style="color: var(--ink-muted);">
							<strong style="color: var(--ink-primary);">{activePresetMeta.nameEn}</strong> · {activePresetMeta.summary}
						</p>
						<p class="m-0 text-[12px]" style="color: var(--ink-muted);">
							{#if terrainType === 'stairs'}
								문헌 기반 계단 오르기 모델 (McFadyen &amp; Winter 1988 · Riener 2002 · Protopapadaki 2007)
							{:else if terrainType === 'incline'}
								문헌 기반 경사 오르기 모델 (Lay 2006 · McIntosh 2006 · Leroux 2002)
							{:else}
								문헌 기반 파라메트릭 모델 (Winter 2009 · Kadaba 1990 · Bovi 2011) · 실제 환자 영상 분석은 상단 「영상 업로드」 탭 사용
							{/if}
						</p>
					</div>

					<div class="flex flex-wrap items-center gap-3 shrink-0">
						<div class="flex items-center gap-1.5">
							<label for="age-input" class="text-sm-ui font-medium whitespace-nowrap" style="color: var(--ink-muted);">
								나이
							</label>
							<input
								id="age-input"
								type="number"
								min="5"
								max="99"
								step="1"
								bind:value={ageYears}
								class="w-[56px] px-2 py-1 rounded-md border text-sm-ui font-semibold text-right tabular-nums"
								style="border-color: var(--border-strong); color: var(--ink-primary); background: var(--bg-surface);"
							/>
							<span class="text-sm-ui" style="color: var(--ink-muted);">세</span>
						</div>

						<div class="seg-group" role="group" aria-label="성별 선택">
							<button
								type="button"
								class="seg-option"
								aria-pressed={sex === 'male'}
								onclick={() => (sex = 'male')}
							>
								남
							</button>
							<button
								type="button"
								class="seg-option"
								aria-pressed={sex === 'female'}
								onclick={() => (sex = 'female')}
							>
								여
							</button>
						</div>

						<div class="flex items-center gap-1.5">
							<label for="height-input" class="text-sm-ui font-medium whitespace-nowrap" style="color: var(--ink-muted);">
								신장
							</label>
							<input
								id="height-input"
								type="number"
								min="110"
								max="210"
								step="1"
								bind:value={heightCm}
								class="w-[62px] px-2 py-1 rounded-md border text-sm-ui font-semibold text-right tabular-nums"
								style="border-color: var(--border-strong); color: var(--ink-primary); background: var(--bg-surface);"
							/>
							<span class="text-sm-ui" style="color: var(--ink-muted);">cm</span>
						</div>

						<div class="flex items-center gap-1.5">
							<label for="weight-input" class="text-sm-ui font-medium whitespace-nowrap" style="color: var(--ink-muted);">
								체중
							</label>
							<input
								id="weight-input"
								type="number"
								min="15"
								max="200"
								step="1"
								bind:value={weightKg}
								class="w-[58px] px-2 py-1 rounded-md border text-sm-ui font-semibold text-right tabular-nums"
								style="border-color: var(--border-strong); color: var(--ink-primary); background: var(--bg-surface);"
							/>
							<span class="text-sm-ui" style="color: var(--ink-muted);">kg</span>
							{#if liveBmi !== null && liveBmiCat}
								<span
									class="px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap tabular-nums"
									style="color: {liveBmiTone.color}; background: {liveBmiTone.bg};"
									title="대한비만학회(KSSO) / WHO 아시아-태평양 BMI 분류"
								>
									BMI {liveBmi.toFixed(1)} · {liveBmiCat.label}
								</span>
							{/if}
						</div>

						{#if presetId !== 'normal'}
							<div class="flex items-center gap-2.5 min-w-[190px]">
								<label
									for="severity-slider"
									class="text-sm-ui font-medium whitespace-nowrap"
									style="color: var(--ink-muted);"
								>
									중증도
								</label>
								<input
									id="severity-slider"
									type="range"
									min="0.25"
									max="1.0"
									step="0.05"
									bind:value={severity}
									class="gait-range flex-1"
								/>
								<span class="text-sm-ui font-semibold tabular-nums w-10 text-right" style="color: var(--ink-primary);">
									{Math.round(severity * 100)}%
								</span>
							</div>
						{/if}
					</div>
				</div>

				<!-- Terrain Environment Controls (Level / Uphill Incline / Stair Ascent) -->
				<div
					class="pt-3 border-t flex flex-col lg:flex-row lg:items-center justify-between gap-3"
					style="border-color: var(--border-hairline);"
				>
					<div class="flex flex-wrap items-center gap-2.5">
						<span class="text-sm-ui font-medium whitespace-nowrap" style="color: var(--ink-muted);">
							지형 환경
						</span>
						<div class="seg-group" role="tablist" aria-label="지형 환경 선택">
							<button
								type="button"
								role="tab"
								aria-selected={terrainType === 'level'}
								class="seg-option"
								onclick={() => {
									terrainType = 'level';
									currentFrame = 0;
								}}
							>
								평지
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={terrainType === 'incline'}
								class="seg-option"
								onclick={() => {
									terrainType = 'incline';
									currentFrame = 0;
								}}
							>
								경사 오르기
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={terrainType === 'stairs'}
								class="seg-option"
								onclick={() => {
									terrainType = 'stairs';
									currentFrame = 0;
								}}
							>
								계단 오르기
							</button>
						</div>
					</div>

					{#if terrainType === 'incline'}
						<div class="flex flex-wrap items-center gap-3 flex-1 lg:max-w-md lg:justify-end">
							<label for="slope-slider" class="text-sm-ui whitespace-nowrap" style="color: var(--ink-muted);">
								경사각
							</label>
							<input
								id="slope-slider"
								type="range"
								min="2"
								max="20"
								step="1"
								bind:value={slopeDeg}
								class="gait-range flex-1 min-w-[120px]"
							/>
							<span class="text-sm-ui font-semibold tabular-nums whitespace-nowrap" style="color: var(--ink-primary);">
								{slopeDeg}° ({getSlopeGradePct(slopeDeg).toFixed(1)}%)
							</span>
						</div>
					{:else if terrainType === 'stairs'}
						<div class="flex flex-wrap items-center gap-x-4 gap-y-2 flex-1 lg:justify-end">
							<div class="flex items-center gap-2 min-w-[180px]">
								<label for="riser-slider" class="text-sm-ui whitespace-nowrap" style="color: var(--ink-muted);">
									단높이
								</label>
								<input
									id="riser-slider"
									type="range"
									min="14"
									max="22"
									step="0.5"
									bind:value={stairRiserCm}
									class="gait-range flex-1"
								/>
								<span class="text-sm-ui font-semibold tabular-nums w-[52px] text-right" style="color: var(--ink-primary);">
									{stairRiserCm.toFixed(1)}cm
								</span>
							</div>

							<div class="flex items-center gap-2 min-w-[170px]">
								<label for="tread-slider" class="text-sm-ui whitespace-nowrap" style="color: var(--ink-muted);">
									디딤판
								</label>
								<input
									id="tread-slider"
									type="range"
									min="25"
									max="34"
									step="1"
									bind:value={stairTreadCm}
									class="gait-range flex-1"
								/>
								<span class="text-sm-ui font-semibold tabular-nums w-[44px] text-right" style="color: var(--ink-primary);">
									{stairTreadCm.toFixed(0)}cm
								</span>
							</div>

							<div class="flex items-center gap-2.5">
								<span class="text-[12px] tabular-nums whitespace-nowrap" style="color: var(--ink-muted);">
									경사 {stairPitchDeg.toFixed(1)}°
								</span>
								<button type="button" class="btn-ghost text-[12px] py-1 px-2.5" onclick={resetStairs}>
									표준 계단
								</button>
							</div>
						</div>
					{/if}
				</div>

				<!-- Interactive Body Segment Length Controls (Winter Table 4.1) -->
				<div
					class="pt-3 border-t grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] gap-x-5 gap-y-2.5 items-center"
					style="border-color: var(--border-hairline);"
				>
					<div class="flex items-center gap-2.5">
						<label for="thigh-slider" class="text-sm-ui whitespace-nowrap w-[68px]" style="color: var(--ink-muted);">
							허벅지
						</label>
						<input
							id="thigh-slider"
							type="range"
							min="30"
							max="55"
							step="0.5"
							value={thighCm}
							class="gait-range flex-1"
							oninput={(e) => {
								customAnthro = true;
								thighCm = Number((e.currentTarget as HTMLInputElement).value);
							}}
						/>
						<span class="text-sm-ui font-semibold tabular-nums w-[54px] text-right" style="color: var(--ink-primary);">
							{thighCm.toFixed(1)}cm
						</span>
					</div>

					<div class="flex items-center gap-2.5">
						<label for="shank-slider" class="text-sm-ui whitespace-nowrap w-[68px]" style="color: var(--ink-muted);">
							종아리
						</label>
						<input
							id="shank-slider"
							type="range"
							min="30"
							max="55"
							step="0.5"
							value={shankCm}
							class="gait-range flex-1"
							oninput={(e) => {
								customAnthro = true;
								shankCm = Number((e.currentTarget as HTMLInputElement).value);
							}}
						/>
						<span class="text-sm-ui font-semibold tabular-nums w-[54px] text-right" style="color: var(--ink-primary);">
							{shankCm.toFixed(1)}cm
						</span>
					</div>

					<div class="flex items-center gap-2.5">
						<label for="foot-slider" class="text-sm-ui whitespace-nowrap w-[68px]" style="color: var(--ink-muted);">
							발 사이즈
						</label>
						<input
							id="foot-slider"
							type="range"
							min="200"
							max="310"
							step="5"
							value={footMm}
							class="gait-range flex-1"
							oninput={(e) => {
								customAnthro = true;
								footMm = Number((e.currentTarget as HTMLInputElement).value);
							}}
						/>
						<span class="text-sm-ui font-semibold tabular-nums w-[58px] text-right" style="color: var(--ink-primary);">
							{footMm}mm
						</span>
					</div>

					<div class="flex items-center justify-between lg:justify-end gap-2.5">
						<span class="text-[12px] tabular-nums whitespace-nowrap" style="color: var(--ink-muted);">
							하지장 {(thighCm + shankCm).toFixed(1)} cm
						</span>
						<button type="button" class="btn-ghost text-[12px] py-1 px-2.5" onclick={resetAnthropometry}>
							표준 비율 복원
						</button>
					</div>
				</div>
			</section>
		{:else}
			<section
				class="panel-surface p-4 flex flex-col gap-3"
				aria-label="영상 업로드 및 관절 분석"
			>
				<input
					bind:this={fileInputEl}
					type="file"
					accept="video/*"
					class="hidden"
					onchange={(e) => {
						const f = (e.currentTarget as HTMLInputElement).files?.[0];
						if (f) handleVideoFile(f);
					}}
				/>

				{#if isExtracting}
					<div class="flex flex-col gap-2.5 py-2">
						<div class="flex items-center justify-between gap-3">
							<span class="text-body font-medium" style="color: var(--ink-primary);">
								{extractStatus}
							</span>
							<div class="flex items-center gap-3">
								<span class="text-sm-ui font-semibold tabular-nums" style="color: var(--accent-primary);">
									{extractPct}%
								</span>
								<button type="button" class="btn-ghost" onclick={cancelExtraction}>취소</button>
							</div>
						</div>
						<div class="w-full h-2 rounded-full overflow-hidden" style="background: var(--bg-subtle);">
							<div
								class="h-full rounded-full"
								style="width: {extractPct}%; background: var(--accent-primary); transition: width 180ms var(--ease-out);"
							></div>
						</div>
					</div>
				{:else}
					<div
						role="region"
						aria-label="영상 파일 드롭 영역"
						class="rounded-lg px-5 py-5 flex flex-col lg:flex-row items-center justify-between gap-4 border-2 border-dashed"
						style="border-color: {isDragOver ? 'var(--accent-primary)' : 'var(--border-strong)'}; background: {isDragOver ? 'var(--accent-soft)' : 'var(--bg-subtle)'}; transition: background-color 160ms var(--ease-out), border-color 160ms var(--ease-out);"
						ondragover={(e) => {
							e.preventDefault();
							isDragOver = true;
						}}
						ondragleave={() => (isDragOver = false)}
						ondrop={onDrop}
					>
						<div class="flex flex-col gap-1 text-center lg:text-left">
							<span class="text-heading font-semibold" style="color: var(--ink-primary);">
								{videoResult ? `분석 완료: ${videoFileName}` : '보행 영상을 끌어다 놓거나 파일을 선택하세요'}
							</span>
							<span class="text-sm-ui" style="color: var(--ink-muted);">
								브라우저 내 MediaPipe Pose 분석 (서버 전송 없음 · 최대 20초) · 신장(cm) 입력으로 SI 단위 보정.
							</span>
						</div>

						<div class="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
							<div class="flex items-center gap-1.5">
								<label for="upload-age" class="text-sm-ui font-medium" style="color: var(--ink-muted);">나이</label>
								<input
									id="upload-age"
									type="number"
									min="5"
									max="99"
									step="1"
									bind:value={ageYears}
									class="w-[54px] px-2 py-1 rounded-md border text-sm-ui font-semibold text-right tabular-nums"
									style="border-color: var(--border-strong); color: var(--ink-primary); background: var(--bg-surface);"
								/>
							</div>

							<div class="seg-group" role="group" aria-label="대상자 성별">
								<button
									type="button"
									class="seg-option"
									aria-pressed={sex === 'male'}
									onclick={() => (sex = 'male')}
								>
									남
								</button>
								<button
									type="button"
									class="seg-option"
									aria-pressed={sex === 'female'}
									onclick={() => (sex = 'female')}
								>
									여
								</button>
							</div>

							<div class="flex items-center gap-1.5">
								<label for="upload-height" class="text-sm-ui font-medium" style="color: var(--ink-muted);">신장</label>
								<input
									id="upload-height"
									type="number"
									min="110"
									max="210"
									step="1"
									bind:value={heightCm}
									class="w-[60px] px-2 py-1 rounded-md border text-sm-ui font-semibold text-right tabular-nums"
									style="border-color: var(--border-strong); color: var(--ink-primary); background: var(--bg-surface);"
								/>
								<span class="text-sm-ui" style="color: var(--ink-muted);">cm</span>
							</div>

							<div class="flex items-center gap-1.5">
								<label for="upload-weight" class="text-sm-ui font-medium" style="color: var(--ink-muted);">체중</label>
								<input
									id="upload-weight"
									type="number"
									min="15"
									max="200"
									step="1"
									bind:value={weightKg}
									class="w-[56px] px-2 py-1 rounded-md border text-sm-ui font-semibold text-right tabular-nums"
									style="border-color: var(--border-strong); color: var(--ink-primary); background: var(--bg-surface);"
								/>
								<span class="text-sm-ui" style="color: var(--ink-muted);">kg</span>
								{#if liveBmi !== null && liveBmiCat}
									<span
										class="px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap tabular-nums"
										style="color: {liveBmiTone.color}; background: {liveBmiTone.bg};"
									>
										BMI {liveBmi.toFixed(1)}
									</span>
								{/if}
							</div>

							<div class="seg-group flex-wrap" role="group" aria-label="촬영 방향">
								<button
									type="button"
									class="seg-option"
									aria-pressed={cameraView === 'auto'}
									onclick={() => (cameraView = 'auto')}
								>
									자동
								</button>
								<button
									type="button"
									class="seg-option"
									aria-pressed={cameraView === 'sagittal'}
									onclick={() => (cameraView = 'sagittal')}
								>
									측면
								</button>
								<button
									type="button"
									class="seg-option"
									aria-pressed={cameraView === 'frontal'}
									onclick={() => (cameraView = 'frontal')}
								>
									정면
								</button>
								<button
									type="button"
									class="seg-option"
									aria-pressed={cameraView === 'posterior'}
									onclick={() => (cameraView = 'posterior')}
								>
									후면
								</button>
								<button
									type="button"
									class="seg-option"
									aria-pressed={cameraView === 'oblique'}
									onclick={() => (cameraView = 'oblique')}
								>
									사선
								</button>
							</div>

							<div class="seg-group" role="group" aria-label="모델 품질">
								<button
									type="button"
									class="seg-option"
									aria-pressed={modelQuality === 'lite'}
									onclick={() => (modelQuality = 'lite')}
								>
									Lite
								</button>
								<button
									type="button"
									class="seg-option"
									aria-pressed={modelQuality === 'full'}
									onclick={() => (modelQuality = 'full')}
								>
									Full
								</button>
								<button
									type="button"
									class="seg-option"
									aria-pressed={modelQuality === 'heavy'}
									onclick={() => (modelQuality = 'heavy')}
								>
									Heavy
								</button>
							</div>

							<button type="button" class="btn-primary" onclick={() => fileInputEl?.click()}>
								{videoResult ? '다른 영상' : '영상 선택'}
							</button>
						</div>
					</div>
				{/if}

				{#if extractError}
					<p class="m-0 text-sm-ui font-medium" style="color: #B91C1C;">
						{extractError}
					</p>
				{/if}

				<!-- Real bundled CC-BY clinical sample videos -->
				<div class="pt-3 border-t flex flex-col gap-2" style="border-color: var(--border-hairline);">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-sm-ui font-semibold" style="color: var(--ink-primary);">
							실제 임상·다각도 샘플 영상 (클릭 즉시 분석)
						</span>
						<span class="text-sm-ui" style="color: var(--ink-muted);">
							CC-BY 오픈 액세스 실제 촬영본 · MediaPipe 3D 관절 보정
						</span>
					</div>
					<div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
						{#each BUNDLED_SAMPLES as sample}
							<button
								type="button"
								disabled={isExtracting}
								onclick={() => loadBundledSample(sample)}
								class="text-left rounded-lg p-3 border cursor-pointer disabled:opacity-50"
								style="background: {activeSampleId === sample.id ? 'var(--accent-soft)' : 'var(--bg-surface)'}; border-color: {activeSampleId === sample.id ? 'var(--accent-primary)' : 'var(--border-hairline)'}; transition: background-color 160ms var(--ease-out), border-color 160ms var(--ease-out);"
							>
								<div class="flex items-center justify-between gap-2 mb-1">
									<span class="text-sm-ui font-semibold" style="color: var(--ink-primary);">
										{sample.title}
									</span>
									<span class="text-[11px] font-semibold whitespace-nowrap tabular-nums" style="color: var(--accent-primary);">
										{sample.durationSec}s
									</span>
								</div>
								<div class="text-sm-ui mb-1" style="color: var(--ink-muted);">
									{sample.subtitle}
								</div>
								<div class="text-[11px]" style="color: var(--ink-muted);">
									{sample.angleKo} · {sample.license} · {sample.sourceNote}
								</div>
							</button>
						{/each}
					</div>
				</div>

				<!-- Auto-detected viewpoint & reliability bar -->
				{#if videoResult}
					<div
						class="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm-ui"
						style="border-color: var(--border-hairline);"
					>
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-semibold" style="color: var(--accent-primary);">
								감지 각도: {videoResult.viewpoint.labelKo}
							</span>
							{#if videoResult.viewpoint.used3DWorld}
								<span style="color: var(--ink-muted);">· 3D 해부학 좌표 보정 적용</span>
							{/if}
							{#if videoResult.validFrameRatio < 0.7}
								<span class="font-semibold" style="color: #B45309;">
									· 관절 감지율 {Math.round(videoResult.validFrameRatio * 100)}% (가림 주의)
								</span>
							{/if}
						</div>
						<span style="color: var(--ink-muted);">{videoResult.viewpoint.guidanceNote}</span>
					</div>
				{/if}
			</section>
		{/if}

		<!-- Primary Motion Stage -->
		<GaitStage
			result={activeResult}
			{currentFrame}
			{isPlaying}
			{playbackSpeed}
			{videoUrl}
			{showSkeleton}
			{showTrails}
			{showAngles}
			{showNormalTarget}
			{trailSeconds}
			onTogglePlay={() => (isPlaying = !isPlaying)}
			onStepFrame={(delta) => {
				isPlaying = false;
				const max = Math.max(0, activeResult.frames.length - 1);
				currentFrame = Math.min(max, Math.max(0, currentFrame + delta));
			}}
			onSeekFrame={(frame) => {
				currentFrame = Math.min(Math.max(0, frame), Math.max(0, activeResult.frames.length - 1));
			}}
			onChangeSpeed={(spd) => (playbackSpeed = spd)}
			onToggleSkeleton={() => (showSkeleton = !showSkeleton)}
			onToggleTrails={() => (showTrails = !showTrails)}
			onToggleAngles={() => (showAngles = !showAngles)}
			onToggleNormalTarget={() => (showNormalTarget = !showNormalTarget)}
			onChangeTrailSeconds={(sec) => (trailSeconds = sec)}
		/>

		<!-- Synchronized Gait Event Timeline Ribbon -->
		<GaitEventRibbon
			result={activeResult}
			{currentFrame}
			onSeekFrame={(frame) => {
				currentFrame = Math.min(Math.max(0, frame), Math.max(0, activeResult.frames.length - 1));
			}}
		/>

		<!-- Primary 4 Clinical KPI Strip -->
		<section
			class="panel-surface grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x"
			style="border-color: var(--border-hairline);"
			aria-label="핵심 임상 보행 지표"
		>
			<div class="p-4 flex flex-col gap-1" style="border-color: var(--border-hairline);">
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					{mode === 'simulator' && terrainType !== 'level' ? '수평 전진 속도' : '보행 속도'}
				</span>
				<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: var(--ink-primary);">
					{m.gaitSpeedMs > 0 ? m.gaitSpeedMs.toFixed(2) : '-'}
					<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">m/s</span>
				</span>
				<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
					{#if mode === 'simulator' && terrainType !== 'level'}
						수직 등반 {m.verticalSpeedMs.toFixed(2)} m/s · {m.cadenceSpm.toFixed(0)} spm
					{:else}
						케이던스 {m.cadenceSpm.toFixed(0)} spm · 정상 {activeSpeedNorm[0].toFixed(2)}–{activeSpeedNorm[1].toFixed(2)}
					{/if}
				</span>
			</div>

			<div class="p-4 flex flex-col gap-1" style="border-color: var(--border-hairline);">
				<span class="text-sm-ui" style="color: var(--ink-muted);">입각기 비율 (좌 / 우)</span>
				<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: var(--ink-primary);">
					<span style="color: var(--color-left);">{m.leftStancePct.toFixed(0)}</span>
					<span style="color: var(--ink-muted);" class="font-normal mx-1">/</span>
					<span style="color: var(--color-right);">{m.rightStancePct.toFixed(0)}</span>
					<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">%</span>
				</span>
				<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
					양하지 지지 {m.doubleSupportPct.toFixed(0)}% · {mode === 'simulator' && terrainType === 'stairs' ? '계단 정상 20–36%' : mode === 'simulator' && terrainType === 'incline' ? '경사 정상 18–32%' : '정상 18–22%'}
				</span>
			</div>

			<div class="p-4 flex flex-col gap-1" style="border-color: var(--border-hairline);">
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					{mode === 'simulator' && terrainType === 'stairs' ? '최대 무릎 굴곡 (좌 / 우)' : '최소 발끝 여유고 MTC (좌 / 우)'}
				</span>
				{#if mode === 'simulator' && terrainType === 'stairs'}
					<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: var(--ink-primary);">
						<span style="color: var(--color-left);">{m.leftPeakKneeFlexDeg.toFixed(0)}</span>
						<span style="color: var(--ink-muted);" class="font-normal mx-1">/</span>
						<span style="color: var(--color-right);">{m.rightPeakKneeFlexDeg.toFixed(0)}</span>
						<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">°</span>
					</span>
					<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
						계단 모서리 통과 · 정상 78–96°
					</span>
				{:else}
					<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: {mtcTone};">
						{m.leftMtcCm.toFixed(2)}
						<span style="color: var(--ink-muted);" class="font-normal mx-1">/</span>
						{m.rightMtcCm.toFixed(2)}
						<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">cm</span>
					</span>
					<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
						{mode === 'simulator' && terrainType === 'incline' ? '경사면 기준 정상 1.00–2.80 cm' : '중간 유각기 정상 1.20–2.00 cm'}
					</span>
				{/if}
			</div>

			<div class="p-4 flex flex-col gap-1" style="border-color: var(--border-hairline);">
				<span class="text-sm-ui" style="color: var(--ink-muted);">좌·우 비대칭 지수 (SI)</span>
				<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: {symTone};">
					{m.symmetryIndexPct.toFixed(1)}
					<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">%</span>
				</span>
				<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
					변동계수 CV {m.strideTimeVariabilityCv.toFixed(1)}% · 정상 &lt; 5%
				</span>
			</div>
		</section>

		<!-- Inverse Gait Disorder Differential Inference Panel -->
		<GaitInferencePanel result={activeResult} />

		<!-- Quantified Normal Target Trajectory & Correction Guide -->
		<GaitCorrectionGuide result={activeResult} />

		<!-- Real-time Trajectory Loop + Synchronized Time-Series Waveform -->
		<div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
			<TrajectoryLoopChart result={activeResult} {currentFrame} />
			<LiveWaveformChart
				result={activeResult}
				{currentFrame}
				onSeekFrame={(frame) => {
					currentFrame = Math.min(Math.max(0, frame), Math.max(0, activeResult.frames.length - 1));
				}}
			/>
		</div>

		<!-- Clinical 3-Joint Rancho Stack + Foot Clearance MTC + Hip-Knee Cyclogram -->
		<ClinicalKinematicsStack result={activeResult} {currentFrame} />

		<!-- Full Clinical Spatiotemporal & ROM Table -->
		<ClinicalMetricsTable result={activeResult} />

		<!-- Clinical Findings & Medical Disclaimer -->
		<section class="panel-surface p-4 flex flex-col gap-2" aria-label="임상 관찰 요약">
			<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
				임상 관찰 요약
			</h2>
			<ul class="m-0 pl-5 flex flex-col gap-1 text-body" style="color: var(--ink-primary);">
				{#each m.findings as note}
					<li>{note}</li>
				{/each}
			</ul>
			<p
				class="m-0 mt-2 pt-3 border-t text-sm-ui"
				style="border-color: var(--border-hairline); color: var(--ink-muted);"
			>
				본 시뮬레이터와 영상 분석 결과는 연구·교육·임상 보조 참고용이며, 식약처/FDA 인허가 의료기기 또는 확정 의학적 진단을 대체하지 않습니다. 실제 환자 적용 전 마커 기반 3D 보행 분석실 데이터와의 교차 검증이 필요합니다.
			</p>
		</section>
	</main>
</div>

<SampleGuideModal open={guideOpen} onClose={() => (guideOpen = false)} />
