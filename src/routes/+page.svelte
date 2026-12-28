<script lang="ts">
	import ClinicalKinematicsStack from '#lib/components/ClinicalKinematicsStack.svelte';
	import ClinicalMetricsTable from '#lib/components/ClinicalMetricsTable.svelte';
	import ClinicalSessionHistory from '#lib/components/ClinicalSessionHistory.svelte';
	import GaitCorrectionGuide from '#lib/components/GaitCorrectionGuide.svelte';
	import GaitEventRibbon from '#lib/components/GaitEventRibbon.svelte';
	import GaitInferencePanel from '#lib/components/GaitInferencePanel.svelte';
	import GaitStage from '#lib/components/GaitStage.svelte';
	import LiveWaveformChart from '#lib/components/LiveWaveformChart.svelte';
	import SampleGuideModal from '#lib/components/SampleGuideModal.svelte';
	import TrajectoryLoopChart from '#lib/components/TrajectoryLoopChart.svelte';
	import { type FloorCalibration } from '#lib/gait/calibration';
	import { downloadGaitCsv } from '#lib/gait/exportCsv';
	import { openPrintableReport } from '#lib/gait/printReport';
	import type { SavedClinicalSession } from '#lib/gait/sessionStore';
	import {
		DEFAULT_GVHMR_BRIDGE_URL,
		checkGvhmrBridgeHealth,
		parseGvhmrExportJson,
		type GvhmrBridgeHealth
	} from '#lib/gait/gvhmrBridge';
	import { analyzeGaitFrames } from '#lib/gait/kinematics';
	import { extractPoseFromVideo } from '#lib/gait/mediapipe';
	import {
		POSE_MODELS,
		clearModelCache,
		detectWebGpuSupport,
		downloadModelBytes,
		formatBytesMb,
		getCachedModelMap,
		type DownloadProgress,
		type PoseModelQuality
	} from '#lib/gait/modelStore';
	import { disposeRtmw3dSession } from '#lib/gait/rtmw3d';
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
	import { buildLocalizedFindings } from '#lib/i18n/clinical';
	import { getMessages, getPresetCopy, getSampleCopy, getViewpointCopy, getBmiCategoryLabel } from '#lib/i18n/messages';
	import { tpl } from '#lib/i18n/schema';
	import { LOCALES, i18n, type Locale } from '#lib/i18n/state.svelte';
	import { handleRovingKeydown } from '#lib/ui/a11y';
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
	let floorCalibration = $state<FloorCalibration | null>(null);
	let patientCode = $state('PT-001');
	let clinicalSessions = $state<SavedClinicalSession[]>([]);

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
		if (lv === 'obese2' || lv === 'obese3')
			return { color: 'var(--status-alert-text)', bg: 'rgba(194, 65, 12, 0.10)' };
		if (lv === 'overweight' || lv === 'obese1' || lv === 'underweight')
			return { color: 'var(--status-warn-text)', bg: 'rgba(180, 83, 9, 0.10)' };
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
					videoHeight: rawVideoData.height,
					floorCalibration
				})
			: null
	);

	let videoUrl = $state<string | null>(null);
	let videoFileName = $state('');
	let lastVideoFile = $state<File | null>(null);
	let analyzedWithModel = $state<PoseModelQuality | null>(null);

	const activeResult = $derived(mode === 'upload' && videoResult ? videoResult : simResult);
	const t = $derived(getMessages(i18n.locale));
	const activePresetMeta = $derived(getPresetMeta(presetId));
	const activePresetCopy = $derived(getPresetCopy(presetId, i18n.locale));
	const localizedFindings = $derived(buildLocalizedFindings(activeResult, i18n.locale));
	const localizedSamples = $derived(
		BUNDLED_SAMPLES.map((sample) => ({
			...sample,
			copy: getSampleCopy(sample.id, i18n.locale, {
				title: sample.title,
				subtitle: sample.subtitle,
				angle: sample.angleKo
			})
		}))
	);
	const activeViewpointCopy = $derived(
		videoResult ? getViewpointCopy(videoResult.viewpoint, i18n.locale) : null
	);

	$effect(() => {
		i18n.initLocale();
	});

	$effect(() => {
		if (typeof document !== 'undefined') {
			document.title = t.appTitle;
		}
	});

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

	// Upload / Pose extraction & model cache state
	let modelQuality = $state<PoseModelQuality>('full');
	let cachedModels = $state<Record<PoseModelQuality, boolean>>({
		lite: false,
		full: false,
		heavy: false,
		rtmw3d: false,
		gvhmr: false
	});
	let webgpuInfo = $state<{ available: boolean; label: string }>({ available: false, label: 'WASM' });
	let gvhmrBridgeUrl = $state(DEFAULT_GVHMR_BRIDGE_URL);
	let gvhmrHealth = $state<GvhmrBridgeHealth | null>(null);
	let isCheckingBridge = $state(false);
	let gvhmrJsonInputEl: HTMLInputElement | undefined = $state();
	let isDownloadingModel = $state(false);
	let downloadProgress = $state<DownloadProgress | null>(null);
	let downloadAbortController: AbortController | null = null;
	let isExtracting = $state(false);
	let extractPct = $state(0);
	let extractStatus = $state('');
	let extractError = $state('');
	let abortController: AbortController | null = null;
	let extractRequestId = 0;
	let isDragOver = $state(false);
	let fileInputEl: HTMLInputElement | undefined = $state();

	const activeModelSpec = $derived(POSE_MODELS[modelQuality]);

	$effect(() => {
		getCachedModelMap()
			.then((map) => (cachedModels = map))
			.catch(() => {});
		detectWebGpuSupport()
			.then((info) => (webgpuInfo = info))
			.catch(() => {});
	});

	async function handleCheckGvhmrBridge() {
		if (isCheckingBridge) return;
		isCheckingBridge = true;
		try {
			gvhmrHealth = await checkGvhmrBridgeHealth(gvhmrBridgeUrl);
		} finally {
			isCheckingBridge = false;
		}
	}

	$effect(() => {
		if (modelQuality === 'gvhmr' && gvhmrHealth === null && !isCheckingBridge) {
			handleCheckGvhmrBridge();
		}
	});

	async function handleGvhmrJsonFile(file: File) {
		extractError = '';
		try {
			const text = await file.text();
			const imported = parseGvhmrExportJson(text, i18n.locale);
			if (videoUrl) {
				URL.revokeObjectURL(videoUrl);
				videoUrl = null;
			}
			activeSampleId = null;
			lastVideoFile = null;
			analyzedWithModel = 'gvhmr';
			videoFileName = file.name;
			rawVideoData = {
				frames: imported.frames,
				fps: imported.fps,
				width: imported.width,
				height: imported.height
			};
			mode = 'upload';
			currentFrame = 0;
			isPlaying = true;
		} catch (err) {
			extractError = err instanceof Error ? err.message : t.upload.extractError;
		}
	}

	async function handlePreDownloadModel() {
		if (isDownloadingModel || isExtracting) return;
		const id = modelQuality;
		extractError = '';
		downloadAbortController?.abort();
		const controller = new AbortController();
		downloadAbortController = controller;
		isDownloadingModel = true;
		downloadProgress = {
			loadedBytes: 0,
			totalBytes: Math.round(POSE_MODELS[id].sizeMb * 1_000_000),
			pct: 0,
			speedMBps: 0,
			fromCache: false
		};
		try {
			await downloadModelBytes(id, {
				signal: controller.signal,
				locale: i18n.locale,
				onProgress: (p) => {
					downloadProgress = p;
				}
			});
			cachedModels = { ...cachedModels, [id]: true };
		} catch (err) {
			if ((err as Error)?.name !== 'AbortError') {
				extractError = err instanceof Error ? err.message : t.upload.extractError;
			}
		} finally {
			isDownloadingModel = false;
			downloadAbortController = null;
			downloadProgress = null;
		}
	}

	function cancelModelDownload() {
		downloadAbortController?.abort();
		downloadAbortController = null;
		isDownloadingModel = false;
		downloadProgress = null;
	}

	async function handleClearModelCache() {
		const id = modelQuality;
		if (id === 'rtmw3d') {
			await disposeRtmw3dSession();
		}
		await clearModelCache(id);
		cachedModels = { ...cachedModels, [id]: false };
	}

	let guideOpen = $state(false);
	let popupAlert = $state('');
	let popupAlertTimer: ReturnType<typeof setTimeout> | null = null;

	function triggerPrintReport() {
		const opened = openPrintableReport(activeResult, i18n.locale, {
			patientCode,
			sessions: clinicalSessions
		});
		if (!opened) {
			popupAlert = t.header.popupBlocked;
			if (popupAlertTimer) clearTimeout(popupAlertTimer);
			popupAlertTimer = setTimeout(() => {
				popupAlert = '';
			}, 6000);
		} else {
			popupAlert = '';
		}
	}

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
			if (guideOpen) return;
			const target = e.target as HTMLElement | null;
			const tag = target?.tagName;
			if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
			const inInteractiveGroup = Boolean(
				target?.closest(
					'[role="tablist"], [role="radiogroup"], [role="slider"], [role="dialog"], [data-kb-interactive]'
				)
			);
			if (e.code === 'Space') {
				if (tag === 'BUTTON' || tag === 'A' || target?.getAttribute('role') || inInteractiveGroup) {
					return;
				}
				e.preventDefault();
				isPlaying = !isPlaying;
			} else if (e.code === 'ArrowLeft') {
				if (inInteractiveGroup) return;
				e.preventDefault();
				isPlaying = false;
				currentFrame = Math.max(0, currentFrame - 1);
			} else if (e.code === 'ArrowRight') {
				if (inInteractiveGroup) return;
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

	async function handleVideoFile(file: File, existingReqId?: number) {
		if (!file.type.startsWith('video/')) {
			extractError = t.upload.invalidFileError;
			return;
		}
		const reqId = existingReqId ?? ++extractRequestId;
		extractError = '';
		floorCalibration = null;
		abortController?.abort();
		const controller = new AbortController();
		abortController = controller;

		isExtracting = true;
		extractPct = 2;
		extractStatus = t.upload.preparingStatus;
		isPlaying = false;

		try {
			const extracted = await extractPoseFromVideo(file, {
				modelQuality,
				maxDurationSec: 18,
				heightCm,
				gvhmrBridgeUrl,
				locale: i18n.locale,
				sampleFps:
					modelQuality === 'rtmw3d' || modelQuality === 'gvhmr'
						? undefined
						: modelQuality === 'heavy'
							? 15
							: 20,
				signal: controller.signal,
				onDownloadProgress: (p) => {
					if (reqId !== extractRequestId) return;
					downloadProgress = p;
					if (p.pct >= 100) {
						cachedModels = { ...cachedModels, [modelQuality]: true };
					}
				},
				onProgress: (pct, msg) => {
					if (reqId !== extractRequestId) return;
					extractPct = pct;
					extractStatus = msg;
				}
			});

			if (reqId !== extractRequestId) return;
			cachedModels = { ...cachedModels, [modelQuality]: true };

			// Atomically commit video URL and extracted pose data together
			const nextUrl = URL.createObjectURL(file);
			if (videoUrl) URL.revokeObjectURL(videoUrl);
			videoUrl = nextUrl;
			videoFileName = file.name;
			lastVideoFile = file;
			analyzedWithModel = modelQuality;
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
			if (reqId !== extractRequestId) return;
			if ((err as Error)?.name === 'AbortError') {
				extractStatus = t.upload.cancelledStatus;
			} else {
				extractError = err instanceof Error ? err.message : t.upload.extractError;
			}
		} finally {
			if (reqId === extractRequestId) {
				isExtracting = false;
				abortController = null;
				downloadProgress = null;
			}
		}
	}

	function cancelExtraction() {
		extractRequestId += 1;
		abortController?.abort();
		abortController = null;
		isExtracting = false;
		extractStatus = t.upload.cancelledStatus;
	}

	async function loadBundledSample(sample: BundledSampleVideo) {
		abortController?.abort();
		abortController = null;
		const reqId = ++extractRequestId;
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
		extractStatus = `${t.upload.preparingStatus} ${getSampleCopy(sample.id, i18n.locale, { title: sample.title, subtitle: sample.subtitle, angle: sample.angleKo }).title}`;
		isPlaying = false;
		try {
			const res = await fetch(sample.url);
			if (reqId !== extractRequestId) return;
			if (!res.ok) throw new Error(`${t.upload.loadSampleError} (${res.status})`);
			const blob = await res.blob();
			if (reqId !== extractRequestId) return;
			const file = new File([blob], sample.filename, { type: 'video/mp4' });
			await handleVideoFile(file, reqId);
		} catch (err) {
			if (reqId !== extractRequestId) return;
			isExtracting = false;
			extractError = err instanceof Error ? err.message : t.upload.loadSampleError;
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
			? 'var(--status-alert-text)'
			: m.symmetryIndexPct >= 6
				? 'var(--status-warn-text)'
				: 'var(--accent-primary)'
	);
	const mtcTone = $derived(
		Math.min(m.leftMtcCm, m.rightMtcCm) < 1.0
			? 'var(--status-alert-text)'
			: Math.max(m.leftMtcCm, m.rightMtcCm) >= 3.2
				? 'var(--status-warn-text)'
				: 'var(--ink-primary)'
	);
</script>

<div class="min-h-dvh flex flex-col pb-[env(safe-area-inset-bottom)]" style="background-color: var(--bg-page);">
	<a href="#main-content" class="skip-link">{t.header.skipToContent}</a>

	<header
		class="sticky top-0 z-30 border-b backdrop-blur-md"
		style="background-color: rgba(255, 255, 255, 0.94); border-color: var(--border-hairline);"
	>
		<div class="max-w-[1400px] mx-auto px-4 sm:px-6 py-2 sm:py-0 sm:min-h-14 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4">
			<div class="flex items-center gap-3 sm:gap-4 min-w-0">
				<h1
					class="text-[18px] font-bold tracking-[-0.03em] whitespace-nowrap shrink-0 m-0"
					style="color: var(--ink-primary);"
				>
					GaitLab
				</h1>

				<div
					class="seg-group"
					role="tablist"
					tabindex="-1"
					aria-label={t.header.modeAria}
					onkeydown={(e) => handleRovingKeydown(e, '[role="tab"]', 'horizontal')}
				>
					<button
						type="button"
						role="tab"
						aria-selected={mode === 'simulator'}
						tabindex={mode === 'simulator' ? 0 : -1}
						class="seg-option"
						onclick={() => switchMode('simulator')}
					>
						{t.header.simulator}
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={mode === 'upload'}
						tabindex={mode === 'upload' ? 0 : -1}
						class="seg-option"
						onclick={() => switchMode('upload')}
					>
						{t.header.upload}
					</button>
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
				<select
					aria-label={t.header.language}
					value={i18n.locale}
					onchange={(e) => {
						void i18n.setLocale((e.currentTarget as HTMLSelectElement).value as Locale);
					}}
					class="btn-ghost py-[5px] px-2 pr-6 text-[13px] cursor-pointer max-w-[148px]"
				>
					{#each LOCALES as loc}
						<option value={loc.id}>{loc.label}</option>
					{/each}
				</select>
				<button type="button" class="btn-ghost" onclick={() => (guideOpen = true)}>
					<span class="sm:hidden">{t.header.guideShort}</span>
					<span class="hidden sm:inline">{t.header.guideFull}</span>
				</button>
				<button
					type="button"
					class="btn-ghost"
					onclick={() => downloadGaitCsv(activeResult)}
					disabled={activeResult.frames.length === 0}
				>
					{t.header.saveCsv}
				</button>
				<button
					type="button"
					class="btn-ghost"
					onclick={triggerPrintReport}
					disabled={activeResult.frames.length === 0}
				>
					{t.header.printPdf}
				</button>
			</div>
		</div>
	</header>

	{#if popupAlert}
		<div
			role="alert"
			class="max-w-[1400px] w-full mx-auto px-4 sm:px-6 pt-3"
		>
			<div
				class="flex items-center justify-between gap-3 rounded-lg border px-4 py-2 text-sm-ui font-medium"
				style="background: rgba(180, 83, 9, 0.08); border-color: rgba(180, 83, 9, 0.30); color: var(--status-warn-text);"
			>
				<span>{popupAlert}</span>
				<button type="button" class="btn-ghost text-[12px] py-0.5 px-2" onclick={() => (popupAlert = '')}>
					×
				</button>
			</div>
		</div>
	{/if}

	<main
		id="main-content"
		tabindex="-1"
		class="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 py-4 flex flex-col gap-4"
	>
		<!-- Mode Control Strip -->
		{#if mode === 'simulator'}
			<section
				class="panel-surface px-4 py-3 flex flex-col gap-3"
				aria-label={t.controls.patternAria}
			>
				<div class="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
					<div class="flex flex-col gap-1.5 min-w-0">
						<div class="flex flex-wrap items-center gap-2 min-w-0">
							<div
								class="seg-group seg-scroll flex-nowrap sm:flex-wrap"
								role="tablist"
								tabindex="-1"
								aria-label={t.controls.presetTabsAria}
								onkeydown={(e) => handleRovingKeydown(e, '[role="tab"]', 'horizontal')}
							>
								{#each GAIT_PRESETS as p}
									<button
										type="button"
										role="tab"
										aria-selected={presetId === p.id}
										tabindex={presetId === p.id ? 0 : -1}
										class="seg-option"
										onclick={() => selectPreset(p.id)}
									>
										{getPresetCopy(p.id, i18n.locale).name}
									</button>
								{/each}
							</div>
						</div>
						<p class="m-0 text-sm-ui" style="color: var(--ink-muted);">
							<strong style="color: var(--ink-primary);">{activePresetMeta.nameEn}</strong> · {activePresetCopy.summary}
						</p>
						<p class="m-0 text-[12px]" style="color: var(--ink-muted);">
							{#if terrainType === 'stairs'}
								{t.controls.modelStairs}
							{:else if terrainType === 'incline'}
								{t.controls.modelIncline}
							{:else}
								{t.controls.modelLevel}
							{/if}
						</p>
					</div>

					<div class="flex flex-wrap items-center gap-3 shrink-0">
						<div class="flex items-center gap-1.5">
							<label for="age-input" class="text-sm-ui font-medium whitespace-nowrap" style="color: var(--ink-muted);">
								{t.controls.age}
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
							<span class="text-sm-ui" style="color: var(--ink-muted);">{t.controls.yearsUnit}</span>
						</div>

						<div class="seg-group" role="group" aria-label={t.controls.sexAria}>
							<button
								type="button"
								class="seg-option"
								aria-pressed={sex === 'male'}
								onclick={() => (sex = 'male')}
							>
								{t.controls.male}
							</button>
							<button
								type="button"
								class="seg-option"
								aria-pressed={sex === 'female'}
								onclick={() => (sex = 'female')}
							>
								{t.controls.female}
							</button>
						</div>

						<div class="flex items-center gap-1.5">
							<label for="height-input" class="text-sm-ui font-medium whitespace-nowrap" style="color: var(--ink-muted);">
								{t.controls.height}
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
								{t.controls.weight}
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
									title={t.controls.bmiTooltip}
								>
									BMI {liveBmi.toFixed(1)} · {getBmiCategoryLabel(liveBmiCat.level, i18n.locale)}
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
									{t.controls.severity}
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
							{t.controls.terrain}
						</span>
						<div
							class="seg-group seg-scroll"
							role="tablist"
							tabindex="-1"
							aria-label={t.controls.terrainAria}
							onkeydown={(e) => handleRovingKeydown(e, '[role="tab"]', 'horizontal')}
						>
							<button
								type="button"
								role="tab"
								aria-selected={terrainType === 'level'}
								tabindex={terrainType === 'level' ? 0 : -1}
								class="seg-option"
								onclick={() => {
									terrainType = 'level';
									currentFrame = 0;
								}}
							>
								{t.controls.level}
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={terrainType === 'incline'}
								tabindex={terrainType === 'incline' ? 0 : -1}
								class="seg-option"
								onclick={() => {
									terrainType = 'incline';
									currentFrame = 0;
								}}
							>
								{t.controls.incline}
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={terrainType === 'stairs'}
								tabindex={terrainType === 'stairs' ? 0 : -1}
								class="seg-option"
								onclick={() => {
									terrainType = 'stairs';
									currentFrame = 0;
								}}
							>
								{t.controls.stairs}
							</button>
						</div>
					</div>

					{#if terrainType === 'incline'}
						<div class="flex flex-wrap items-center gap-3 flex-1 lg:max-w-md lg:justify-end">
							<label for="slope-slider" class="text-sm-ui whitespace-nowrap" style="color: var(--ink-muted);">
								{t.controls.slopeAngle}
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
									{t.controls.riser}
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
									{t.controls.tread}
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
									{t.controls.pitchLabel} {stairPitchDeg.toFixed(1)}°
								</span>
								<button type="button" class="btn-ghost text-[12px] py-1 px-2.5" onclick={resetStairs}>
									{t.controls.standardStairs}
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
							{t.controls.thigh}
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
							{t.controls.shank}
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
							{t.controls.footSize}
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
							{t.controls.legLength} {(thighCm + shankCm).toFixed(1)} cm
						</span>
						<button type="button" class="btn-ghost text-[12px] py-1 px-2.5" onclick={resetAnthropometry}>
							{t.controls.resetRatio}
						</button>
					</div>
				</div>
			</section>
		{:else}
			<section
				class="panel-surface p-4 flex flex-col gap-3"
				aria-label={t.upload.sectionAria}
			>
				<input
					bind:this={fileInputEl}
					type="file"
					accept="video/*"
					aria-label={t.upload.pickVideo}
					class="hidden"
					onchange={(e) => {
						const f = (e.currentTarget as HTMLInputElement).files?.[0];
						if (f) handleVideoFile(f);
					}}
				/>
				<input
					bind:this={gvhmrJsonInputEl}
					type="file"
					accept=".json,application/json"
					aria-label={t.upload.gvhmrImportJsonBtn}
					class="hidden"
					onchange={(e) => {
						const input = e.currentTarget as HTMLInputElement;
						const f = input.files?.[0];
						if (f) handleGvhmrJsonFile(f);
						input.value = '';
					}}
				/>

				{#if isExtracting}
					<div class="flex flex-col gap-2.5 py-2" aria-live="polite">
						<div class="flex items-center justify-between gap-3">
							<span class="text-body font-medium" style="color: var(--ink-primary);">
								{extractStatus}
							</span>
							<div class="flex items-center gap-3">
								<span class="text-sm-ui font-semibold tabular-nums" style="color: var(--accent-primary);">
									{extractPct}%
								</span>
								<button type="button" class="btn-ghost" onclick={cancelExtraction}>{t.upload.cancel}</button>
							</div>
						</div>
						<div
							class="w-full h-2 rounded-full overflow-hidden"
							style="background: var(--bg-subtle);"
							role="progressbar"
							aria-valuenow={extractPct}
							aria-valuemin={0}
							aria-valuemax={100}
							aria-label={extractStatus}
						>
							<div
								class="h-full rounded-full"
								style="width: {extractPct}%; background: var(--accent-primary); transition: width 180ms var(--ease-out);"
							></div>
						</div>
					</div>
				{:else}
					<div
						role="region"
						aria-label={t.upload.dropAria}
						class="rounded-lg px-5 py-4 flex flex-col items-stretch gap-3.5 border-2 border-dashed"
						style="border-color: {isDragOver ? 'var(--accent-primary)' : 'var(--border-strong)'}; background: {isDragOver ? 'var(--accent-soft)' : 'var(--bg-subtle)'}; transition: background-color 160ms var(--ease-out), border-color 160ms var(--ease-out);"
						ondragover={(e) => {
							e.preventDefault();
							isDragOver = true;
						}}
						ondragleave={() => (isDragOver = false)}
						ondrop={onDrop}
					>
						<div class="flex flex-col gap-1 text-left">
							<span class="text-heading font-semibold" style="color: var(--ink-primary);">
								{videoResult ? `${t.upload.doneTitle} ${videoFileName}` : t.upload.readyTitle}
							</span>
							<span class="text-sm-ui" style="color: var(--ink-muted);">
								{#if modelQuality === 'rtmw3d'}
									{t.upload.modelEngineDescRtmw}
								{:else if modelQuality === 'gvhmr'}
									{t.upload.modelEngineDescGvhmr}
								{:else}
									{t.upload.subtitle}
								{/if}
							</span>
						</div>

						<div class="flex flex-wrap items-center justify-start sm:justify-between gap-2.5">
							<div class="flex items-center gap-1.5">
								<label for="upload-age" class="text-sm-ui font-medium" style="color: var(--ink-muted);">{t.controls.age}</label>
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

							<div class="seg-group" role="group" aria-label={t.controls.sexAria}>
								<button
									type="button"
									class="seg-option"
									aria-pressed={sex === 'male'}
									onclick={() => (sex = 'male')}
								>
									{t.controls.male}
								</button>
								<button
									type="button"
									class="seg-option"
									aria-pressed={sex === 'female'}
									onclick={() => (sex = 'female')}
								>
									{t.controls.female}
								</button>
							</div>

							<div class="flex items-center gap-1.5">
								<label for="upload-height" class="text-sm-ui font-medium" style="color: var(--ink-muted);">{t.controls.height}</label>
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
								<label for="upload-weight" class="text-sm-ui font-medium" style="color: var(--ink-muted);">{t.controls.weight}</label>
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

							<div class="flex flex-wrap items-center gap-2 max-w-full">
								<span class="text-sm-ui font-medium whitespace-nowrap" style="color: var(--ink-muted);">
									{t.upload.viewAria}
								</span>
								<div class="seg-group seg-scroll flex-nowrap sm:flex-wrap" role="group" aria-label={t.upload.viewAria}>
									<button
										type="button"
										class="seg-option"
										aria-pressed={cameraView === 'auto'}
										onclick={() => (cameraView = 'auto')}
									>
										{t.upload.viewAuto}
									</button>
									<button
										type="button"
										class="seg-option"
										aria-pressed={cameraView === 'sagittal'}
										onclick={() => (cameraView = 'sagittal')}
									>
										{t.upload.viewSagittal}
									</button>
									<button
										type="button"
										class="seg-option"
										aria-pressed={cameraView === 'frontal'}
										onclick={() => (cameraView = 'frontal')}
									>
										{t.upload.viewFrontal}
									</button>
									<button
										type="button"
										class="seg-option"
										aria-pressed={cameraView === 'posterior'}
										onclick={() => (cameraView = 'posterior')}
									>
										{t.upload.viewPosterior}
									</button>
									<button
										type="button"
										class="seg-option"
										aria-pressed={cameraView === 'oblique'}
										onclick={() => (cameraView = 'oblique')}
									>
										{t.upload.viewOblique}
									</button>
								</div>
							</div>

							<div class="flex flex-wrap items-center gap-2 max-w-full">
								<span class="text-sm-ui font-semibold whitespace-nowrap" style="color: var(--ink-primary);">
									{t.upload.modelQualityAria}
								</span>
								<div class="seg-group seg-scroll flex-nowrap sm:flex-wrap" role="group" aria-label={t.upload.modelQualityAria}>
									<button
										type="button"
										class="seg-option"
										aria-pressed={modelQuality === 'lite'}
										onclick={() => (modelQuality = 'lite')}
									>
										MP Lite
									</button>
									<button
										type="button"
										class="seg-option"
										aria-pressed={modelQuality === 'full'}
										onclick={() => (modelQuality = 'full')}
									>
										MP Full
									</button>
									<button
										type="button"
										class="seg-option"
										aria-pressed={modelQuality === 'heavy'}
										onclick={() => (modelQuality = 'heavy')}
									>
										MP Heavy
									</button>
									<button
										type="button"
										class="seg-option"
										aria-pressed={modelQuality === 'rtmw3d'}
										onclick={() => (modelQuality = 'rtmw3d')}
									>
										RTMW3D-L
									</button>
									<button
										type="button"
										class="seg-option"
										aria-pressed={modelQuality === 'gvhmr'}
										onclick={() => (modelQuality = 'gvhmr')}
									>
										GVHMR 3D
									</button>
								</div>
							</div>

							<div class="flex flex-wrap items-center gap-2">
								{#if lastVideoFile && analyzedWithModel && analyzedWithModel !== modelQuality && !isExtracting}
									<button
										type="button"
										class="btn-primary"
										onclick={() => lastVideoFile && handleVideoFile(lastVideoFile)}
									>
										▶ {activeModelSpec.label}
									</button>
								{/if}
								<button type="button" class="btn-primary" onclick={() => fileInputEl?.click()}>
									{videoResult ? t.upload.otherVideo : t.upload.pickVideo}
								</button>
							</div>
						</div>
					</div>
				{/if}

				<!-- Active Pose Engine & Persistent Model Download / Cache Bar -->
				{#if activeModelSpec.engine === 'gvhmr'}
					<div
						class="rounded-lg px-3.5 py-2.5 border flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
						style="background: var(--bg-surface); border-color: var(--border-hairline);"
					>
						<div class="flex flex-col gap-0.5 min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<span class="text-sm-ui font-semibold" style="color: var(--ink-primary);">
									{t.upload.modelEngineDescGvhmr}
								</span>
								{#if gvhmrHealth?.connected && gvhmrHealth.gvhmrAvailable}
									<span
										class="px-2 py-0.5 rounded-md text-[11px] font-semibold"
										style="color: var(--accent-primary); background: var(--accent-soft);"
									>
										{tpl(t.upload.gvhmrConnected, { device: gvhmrHealth.device.toUpperCase() })}
									</span>
								{:else if gvhmrHealth?.connected}
									<span
										class="px-2 py-0.5 rounded-md text-[11px] font-semibold"
										style="color: var(--status-warn-text); background: rgba(180, 83, 9, 0.08);"
									>
										{t.upload.gvhmrConnectedNoModel}
									</span>
								{:else}
									<span
										class="px-2 py-0.5 rounded-md text-[11px] font-medium"
										style="color: var(--ink-muted); background: var(--bg-subtle);"
									>
										{t.upload.gvhmrDisconnected}
									</span>
								{/if}
							</div>
							<code class="text-[11px]" style="color: var(--ink-muted);">{t.upload.gvhmrQuickStart}</code>
						</div>

						<div class="flex flex-wrap items-center gap-2 shrink-0">
							<input
								type="url"
								bind:value={gvhmrBridgeUrl}
								aria-label={t.upload.gvhmrUrlAria}
								class="w-[195px] px-2.5 py-1 rounded-md border text-[12px] tabular-nums"
								style="border-color: var(--border-strong); color: var(--ink-primary); background: var(--bg-surface);"
							/>
							<button
								type="button"
								class="btn-ghost text-[12px] py-1 px-2.5 font-semibold"
								disabled={isCheckingBridge || isExtracting}
								onclick={handleCheckGvhmrBridge}
							>
								{t.upload.gvhmrCheckBtn}
							</button>
							<button
								type="button"
								class="btn-ghost text-[12px] py-1 px-2.5 font-semibold"
								disabled={isExtracting}
								onclick={() => gvhmrJsonInputEl?.click()}
							>
								{t.upload.gvhmrImportJsonBtn}
							</button>
							<a
								href="https://colab.research.google.com/github/JAICHANGPARK/open-gait-analysis/blob/main/python-bridge/GaitLab_GVHMR_Colab.ipynb"
								target="_blank"
								rel="noopener noreferrer"
								class="btn-ghost text-[12px] py-1 px-2.5 font-semibold no-underline whitespace-nowrap"
							>
								{t.upload.gvhmrColabBtn}
							</a>
						</div>
					</div>
				{:else}
					<div
						class="rounded-lg px-3.5 py-2.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
						style="background: var(--bg-surface); border-color: var(--border-hairline);"
					>
						<div class="flex flex-wrap items-center gap-2 min-w-0">
							<span class="text-sm-ui font-semibold" style="color: var(--ink-primary);">
								{activeModelSpec.engine === 'rtmw3d' ? t.upload.modelEngineDescRtmw : t.upload.modelEngineDescMp}
							</span>
							{#if activeModelSpec.engine === 'rtmw3d'}
								<span
									class="px-2 py-0.5 rounded-md text-[11px] font-semibold"
									style="color: {webgpuInfo.available ? 'var(--accent-primary)' : 'var(--ink-muted)'}; background: {webgpuInfo.available ? 'var(--accent-soft)' : 'var(--bg-subtle)'};"
								>
									{webgpuInfo.available ? t.upload.modelBackendWebgpu : t.upload.modelBackendWasm}
								</span>
							{/if}
							<span class="text-[11px] tabular-nums" style="color: var(--ink-muted);">
								{activeModelSpec.sizeMb.toFixed(1)} MB · {activeModelSpec.license}
							</span>
						</div>

						<div class="flex flex-wrap items-center gap-2 shrink-0">
							{#if isDownloadingModel && downloadProgress}
								<div class="flex items-center gap-2.5 min-w-[210px]" aria-live="polite">
									<div class="flex-1 flex flex-col gap-1">
										<div class="flex items-center justify-between text-[11px] tabular-nums" style="color: var(--ink-muted);">
											<span>{t.upload.modelDownloading}</span>
											<span>
												{formatBytesMb(downloadProgress.loadedBytes)} / {formatBytesMb(downloadProgress.totalBytes)} MB ({downloadProgress.pct}%)
												{#if downloadProgress.speedMBps > 0.1}
													· {downloadProgress.speedMBps.toFixed(1)} MB/s
												{/if}
											</span>
										</div>
										<div
											class="w-full h-1.5 rounded-full overflow-hidden"
											style="background: var(--bg-subtle);"
											role="progressbar"
											aria-valuenow={downloadProgress.pct}
											aria-valuemin={0}
											aria-valuemax={100}
											aria-label={t.upload.modelDownloading}
										>
											<div
												class="h-full rounded-full"
												style="width: {downloadProgress.pct}%; background: var(--accent-primary); transition: width 120ms linear;"
											></div>
										</div>
									</div>
									<button type="button" class="btn-ghost text-[12px] py-1 px-2.5" onclick={cancelModelDownload}>
										{t.upload.cancel}
									</button>
								</div>
							{:else if cachedModels[modelQuality]}
								<span
									class="px-2.5 py-1 rounded-md text-[12px] font-semibold whitespace-nowrap"
									style="color: var(--accent-primary); background: var(--accent-soft);"
								>
									{t.upload.modelCached}
								</span>
								<button
									type="button"
									class="btn-ghost text-[12px] py-1 px-2.5"
									disabled={isExtracting}
									onclick={handleClearModelCache}
								>
									{t.upload.modelClearCache}
								</button>
							{:else}
								<span
									class="px-2.5 py-1 rounded-md text-[12px] font-medium whitespace-nowrap tabular-nums"
									style="color: var(--status-warn-text); background: rgba(180, 83, 9, 0.08);"
								>
									{tpl(t.upload.modelNotCached, { size: activeModelSpec.sizeMb.toFixed(1) })}
								</span>
								<button
									type="button"
									class="btn-ghost text-[12px] py-1 px-2.5 font-semibold"
									disabled={isExtracting}
									onclick={handlePreDownloadModel}
								>
									{t.upload.modelDownloadBtn}
								</button>
							{/if}
						</div>
					</div>
				{/if}

				{#if extractError}
					<p class="m-0 text-sm-ui font-medium" role="alert" aria-live="assertive" style="color: #B91C1C;">
						{extractError}
					</p>
				{/if}

				<!-- Clinical Filming Standard Strip -->
				<div
					class="rounded-md px-3 py-1.5 text-[11.5px] border"
					style="background: var(--bg-subtle); border-color: var(--border-hairline); color: var(--ink-muted);"
				>
					{t.upload.filmingGuide}
				</div>

				<!-- Real bundled CC-BY clinical sample videos -->
				<div class="pt-3 border-t flex flex-col gap-2" style="border-color: var(--border-hairline);">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-sm-ui font-semibold" style="color: var(--ink-primary);">
							{t.upload.samplesHeading}
						</span>
						<span class="text-sm-ui" style="color: var(--ink-muted);">
							{t.upload.samplesSub}
						</span>
					</div>
					<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
						{#each localizedSamples as sample}
							<button
								type="button"
								disabled={isExtracting}
								onclick={() => loadBundledSample(sample)}
								class="text-left rounded-lg p-3 border cursor-pointer disabled:opacity-50"
								style="background: {activeSampleId === sample.id ? 'var(--accent-soft)' : 'var(--bg-surface)'}; border-color: {activeSampleId === sample.id ? 'var(--accent-primary)' : 'var(--border-hairline)'}; transition: background-color 160ms var(--ease-out), border-color 160ms var(--ease-out);"
							>
								<div class="flex items-center justify-between gap-2 mb-1">
									<span class="text-sm-ui font-semibold" style="color: var(--ink-primary);">
										{sample.copy.title}
									</span>
									<span class="text-[11px] font-semibold whitespace-nowrap tabular-nums" style="color: var(--accent-primary);">
										{sample.durationSec}s
									</span>
								</div>
								<div class="text-sm-ui mb-1" style="color: var(--ink-muted);">
									{sample.copy.subtitle}
								</div>
								<div class="text-[11px]" style="color: var(--ink-muted);">
									{sample.copy.angle} · {sample.license} · {sample.sourceNote}
								</div>
							</button>
						{/each}
					</div>
				</div>

				<!-- Auto-detected viewpoint & reliability bar -->
				{#if videoResult && activeViewpointCopy}
					<div
						class="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm-ui"
						style="border-color: var(--border-hairline);"
					>
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-semibold" style="color: var(--accent-primary);">
								{t.upload.detectedAngle} {activeViewpointCopy.label}
							</span>
							{#if videoResult.viewpoint.used3DWorld}
								<span style="color: var(--ink-muted);">{t.upload.world3dApplied}</span>
							{/if}
							{#if videoResult.validFrameRatio < 0.7}
								<span class="font-semibold" style="color: var(--status-warn-text);">
									{t.upload.lowVisibility} {Math.round(videoResult.validFrameRatio * 100)}%
								</span>
							{/if}
						</div>
						<span style="color: var(--ink-muted);">{activeViewpointCopy.guidance}</span>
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
			{floorCalibration}
			onChangeCalibration={(cal) => (floorCalibration = cal)}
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
			class="panel-surface overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px"
			style="background-color: var(--border-hairline);"
			aria-label={t.kpi.sectionAria}
		>
			<div class="p-4 flex flex-col gap-1" style="background-color: var(--bg-surface);">
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					{mode === 'simulator' && terrainType !== 'level' ? t.kpi.horizSpeed : t.kpi.speed}
				</span>
				<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: var(--ink-primary);">
					{m.gaitSpeedMs > 0 ? m.gaitSpeedMs.toFixed(2) : '-'}
					<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">m/s</span>
				</span>
				<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
					{#if mode === 'simulator' && terrainType !== 'level'}
						{t.kpi.verticalSpeed} {m.verticalSpeedMs.toFixed(2)} m/s · {m.cadenceSpm.toFixed(0)} spm
					{:else}
						{t.kpi.cadence} {m.cadenceSpm.toFixed(0)} spm · {t.kpi.norm} {activeSpeedNorm[0].toFixed(2)}–{activeSpeedNorm[1].toFixed(2)}
					{/if}
				</span>
			</div>

			<div class="p-4 flex flex-col gap-1" style="background-color: var(--bg-surface);">
				<span class="text-sm-ui" style="color: var(--ink-muted);">{t.kpi.stanceRatio}</span>
				<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: var(--ink-primary);">
					<span style="color: var(--color-left-text);">{m.leftStancePct.toFixed(0)}</span>
					<span style="color: var(--ink-muted);" class="font-normal mx-1">/</span>
					<span style="color: var(--color-right-text);">{m.rightStancePct.toFixed(0)}</span>
					<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">%</span>
				</span>
				<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
					{t.kpi.doubleSupport} {m.doubleSupportPct.toFixed(0)}% · {mode === 'simulator' && terrainType === 'stairs' ? t.kpi.normStairsDs : mode === 'simulator' && terrainType === 'incline' ? t.kpi.normInclineDs : t.kpi.normLevelDs}
				</span>
			</div>

			<div class="p-4 flex flex-col gap-1" style="background-color: var(--bg-surface);">
				<span class="text-sm-ui" style="color: var(--ink-muted);">
					{mode === 'simulator' && terrainType === 'stairs' ? t.kpi.maxKneeFlex : t.kpi.mtc}
				</span>
				{#if mode === 'simulator' && terrainType === 'stairs'}
					<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: var(--ink-primary);">
						<span style="color: var(--color-left-text);">{m.leftPeakKneeFlexDeg.toFixed(0)}</span>
						<span style="color: var(--ink-muted);" class="font-normal mx-1">/</span>
						<span style="color: var(--color-right-text);">{m.rightPeakKneeFlexDeg.toFixed(0)}</span>
						<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">°</span>
					</span>
					<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
						{t.kpi.stairClearNote}
					</span>
				{:else}
					<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: {mtcTone};">
						{m.leftMtcCm.toFixed(2)}
						<span style="color: var(--ink-muted);" class="font-normal mx-1">/</span>
						{m.rightMtcCm.toFixed(2)}
						<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">cm</span>
					</span>
					<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
						{mode === 'simulator' && terrainType === 'incline' ? t.kpi.inclineMtcNote : t.kpi.levelMtcNote}
					</span>
				{/if}
			</div>

			<div class="p-4 flex flex-col gap-1" style="background-color: var(--bg-surface);">
				<span class="text-sm-ui" style="color: var(--ink-muted);">{t.kpi.symmetryIndex}</span>
				<span class="text-[24px] font-bold tracking-[-0.02em] tabular-nums" style="color: {symTone};">
					{m.symmetryIndexPct.toFixed(1)}
					<span class="text-sm-ui font-normal ml-0.5" style="color: var(--ink-muted);">%</span>
				</span>
				<span class="text-sm-ui tabular-nums" style="color: var(--ink-muted);">
					{t.kpi.cvNote} {m.strideTimeVariabilityCv.toFixed(1)}% · {t.kpi.norm} &lt; 5%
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

		<!-- Anonymous Longitudinal Patient Session History & Research Export -->
		<ClinicalSessionHistory
			result={activeResult}
			bind:patientCode
			bind:sessions={clinicalSessions}
		/>

		<!-- Clinical Findings & Medical Disclaimer -->
		<section class="panel-surface p-4 flex flex-col gap-2" aria-label={t.findings.sectionAria}>
			<h2 class="text-heading font-semibold m-0" style="color: var(--ink-primary);">
				{t.findings.title}
			</h2>
			<ul class="m-0 pl-5 flex flex-col gap-1 text-body" style="color: var(--ink-primary);">
				{#each localizedFindings as note}
					<li>{note}</li>
				{/each}
			</ul>
			<p
				class="m-0 mt-2 pt-3 border-t text-sm-ui"
				style="border-color: var(--border-hairline); color: var(--ink-muted);"
			>
				{t.findings.disclaimer}
			</p>
		</section>
	</main>
</div>

<SampleGuideModal open={guideOpen} onClose={() => (guideOpen = false)} />
