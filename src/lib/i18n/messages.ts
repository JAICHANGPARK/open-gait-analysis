import type { BmiCategory } from '#lib/gait/normative';
import type { GaitPhaseId, GaitPresetId, ViewpointInfo } from '#lib/gait/types';
import type { Locale } from './locales';
import { getLoadedPack } from './registry';

export interface Messages {
	appTitle: string;
	header: {
		skipToContent: string;
		language: string;
		modeAria: string;
		simulator: string;
		upload: string;
		guideShort: string;
		guideFull: string;
		saveCsv: string;
		printPdf: string;
	};
	controls: {
		patternAria: string;
		presetTabsAria: string;
		age: string;
		yearsUnit: string;
		sexAria: string;
		male: string;
		female: string;
		height: string;
		weight: string;
		bmiTooltip: string;
		severity: string;
		modelLevel: string;
		modelIncline: string;
		modelStairs: string;
		terrain: string;
		terrainAria: string;
		level: string;
		incline: string;
		stairs: string;
		slopeAngle: string;
		riser: string;
		tread: string;
		pitchLabel: string;
		standardStairs: string;
		thigh: string;
		shank: string;
		footSize: string;
		legLength: string;
		resetRatio: string;
	};
	upload: {
		sectionAria: string;
		dropAria: string;
		readyTitle: string;
		doneTitle: string;
		subtitle: string;
		cancel: string;
		viewAria: string;
		viewAuto: string;
		viewSagittal: string;
		viewFrontal: string;
		viewPosterior: string;
		viewOblique: string;
		modelQualityAria: string;
		pickVideo: string;
		otherVideo: string;
		samplesHeading: string;
		samplesSub: string;
		detectedAngle: string;
		world3dApplied: string;
		lowVisibility: string;
		invalidFileError: string;
		loadSampleError: string;
		extractError: string;
		cancelledStatus: string;
		preparingStatus: string;
		modelEngineDescRtmw: string;
		modelEngineDescMp: string;
		modelCached: string;
		modelNotCached: string;
		modelDownloadBtn: string;
		modelDownloading: string;
		modelClearCache: string;
		modelBackendWebgpu: string;
		modelBackendWasm: string;
		modelEngineDescGvhmr: string;
		gvhmrConnected: string;
		gvhmrConnectedNoModel: string;
		gvhmrDisconnected: string;
		gvhmrCheckBtn: string;
		gvhmrImportJsonBtn: string;
		gvhmrUrlAria: string;
		gvhmrQuickStart: string;
		gvhmrColabBtn: string;
		filmingGuide: string;
	};
	stage: {
		sectionAria: string;
		title: string;
		leftLegend: string;
		rightLegend: string;
		comLegend: string;
		normalTargetLegend: string;
		layersAria: string;
		skeleton: string;
		trails: string;
		angles: string;
		normalTarget: string;
		trailLenAria: string;
		viewModeAria: string;
		view2d: string;
		viewSplit: string;
		view3d: string;
		paneVideo: string;
		paneStage3d: string;
		cam3dAria: string;
		cam3dIso: string;
		cam3dSide: string;
		cam3dFront: string;
		cam3dRear: string;
		cam3dTop: string;
		cam3dDragHint: string;
		calBtn: string;
		calPickA: string;
		calPickB: string;
		calDistLabel: string;
		calDone: string;
		calReset: string;
		stance: string;
		swing: string;
		leftShort: string;
		rightShort: string;
		pelvicTilt: string;
		lumbarTrunk: string;
		pelvis: string;
		lumbar: string;
		thigh: string;
		hip: string;
		knee: string;
		ankle: string;
		prevFrame: string;
		nextFrame: string;
		play: string;
		pause: string;
		seekAria: string;
		speedAria: string;
	};
	ribbon: {
		sectionAria: string;
		title: string;
		legend: string;
		hsLegend: string;
		toLegend: string;
		scrubberAria: string;
		left: string;
		right: string;
	};
	kpi: {
		sectionAria: string;
		speed: string;
		horizSpeed: string;
		verticalSpeed: string;
		cadence: string;
		norm: string;
		stanceRatio: string;
		doubleSupport: string;
		normStairsDs: string;
		normInclineDs: string;
		normLevelDs: string;
		mtc: string;
		maxKneeFlex: string;
		stairClearNote: string;
		inclineMtcNote: string;
		levelMtcNote: string;
		symmetryIndex: string;
		cvNote: string;
	};
	inference: {
		sectionAria: string;
		title: string;
		subVideo: string;
		subSim: string;
		confHigh: string;
		confMed: string;
		confLow: string;
		fallHigh: string;
		fallMed: string;
		fallLow: string;
		gpsTitle: string;
		sideRight: string;
		sideLeft: string;
		sideBilateral: string;
		sideNone: string;
		matchPct: string;
		associatedHeading: string;
		ewgsopTitle: string;
		ewgsopBody: string;
		awgsTitle: string;
		awgsBody: string;
		bmiNoteTitle: string;
		bmiNoteBody: string;
		kneeLoadPrefix: string;
		recommendationLabel: string;
		top4Heading: string;
		speedNormLabel: string;
		candidatesAria: string;
		checklistTitle: string;
		colMetric: string;
		colObserved: string;
		colThreshold: string;
		colMet: string;
		metYes: string;
		metNo: string;
		disclaimer: string;
		copySoapBtn: string;
		copiedSoap: string;
		tierHousehold: string;
		tierLimited: string;
		tierCommunity: string;
		tierFull: string;
		mapHeading: string;
		mapHip: string;
		mapKnee: string;
		mapAnkle: string;
		nonSagittalCaution: string;
	};
	correction: {
		sectionAria: string;
		title: string;
		subtitle: string;
		focusLeft: string;
		focusRight: string;
		overallOptimal: string;
		overallMild: string;
		overallPriority: string;
		colArea: string;
		colCurrent: string;
		colTarget: string;
		colDelta: string;
		colGuide: string;
		tipsHeading: string;
		note: string;
	};
	trajectory: {
		sectionAria: string;
		title: string;
		trackPointAria: string;
		toe: string;
		ankle: string;
		modeAria: string;
		loop: string;
		world: string;
		com: string;
		xLoop: string;
		yLevel: string;
		yIncline: string;
		yStairs: string;
		xWorld: string;
		yWorldLevel: string;
		yWorldElev: string;
		xCom: string;
		yCom: string;
		hintLoopToe: string;
		hintLoopAnkle: string;
		hintTerrain: string;
		comVert: string;
		comLat: string;
		leftLabel: string;
		rightLabel: string;
	};
	waveform: {
		sectionAria: string;
		title: string;
		tabsAria: string;
		toe: string;
		knee: string;
		hip: string;
		ankle: string;
		com: string;
		obliquity: string;
		yToe: string;
		yKnee: string;
		yHip: string;
		yAnkle: string;
		yCom: string;
		yObliquity: string;
		curCom: string;
		left: string;
		right: string;
		mtcBand: string;
		dragHint: string;
	};
	kinematics: {
		sectionAria: string;
		titleLevel: string;
		titleIncline: string;
		titleStairs: string;
		subLevel: string;
		subIncline: string;
		subStairs: string;
		deviationToggle: string;
		cycleCount: string;
		leftShort: string;
		rightShort: string;
		chartAria: string;
		hipTitle: string;
		kneeTitle: string;
		ankleTitle: string;
		flexPos: string;
		extNeg: string;
		dorsiPos: string;
		plantarNeg: string;
		hoverHint: string;
		hipShort: string;
		kneeShort: string;
		ankleShort: string;
		normShort: string;
		mtcTitle: string;
		mtcSubLevel: string;
		mtcSubStairs: string;
		mtcXLevel: string;
		mtcXStairs: string;
		mtcY: string;
		mtcPeakLabel: string;
		mtcMidLabel: string;
		refHeight: string;
		cycloTitle: string;
		cycloSub: string;
		cycloX: string;
		cycloY: string;
		cycloDesc: string;
	};
	table: {
		sectionAria: string;
		title: string;
		heightLabel: string;
		weightLabel: string;
		refLabel: string;
		colMetric: string;
		colLeftAll: string;
		colRight: string;
		colNorm: string;
		colFlag: string;
		flagNormal: string;
		flagLow: string;
		flagHigh: string;
		rowVertSpeedSlope: string;
		rowSpeedLevel: string;
		rowSpeedHoriz: string;
		rowCadence: string;
		rowStride: string;
		rowStep: string;
		rowStanceSwing: string;
		rowSingleSupport: string;
		rowDoubleSupport: string;
		rowMtcLevel: string;
		rowMtcStairs: string;
		rowSi: string;
		rowCv: string;
		rowHipRom: string;
		rowKneeRom: string;
		rowAnkleRom: string;
		rowTrunkLean: string;
		normStairsLabel: string;
		normInclineLabel: string;
		normStairSurface: string;
		hofHeading: string;
		hofLeg: string;
		hofFr: string;
		hofNormRange: string;
		hofSpeed: string;
		hofStride: string;
		hofCadence: string;
		hofKneeLoad: string;
		hofKneeLoadTip: string;
		frontalHeading: string;
		frontalObliq: string;
		frontalSway: string;
		frontalStepWidth: string;
		nonSagittalNotice: string;
		milestoneHeading: string;
		milestoneWindow: string;
		msIcKnee: string;
		msStanceMinKnee: string;
		msSwingPeakKnee: string;
		msTstMinHip: string;
		msSwingAnkleDorsi: string;
		msPushoffAnkle: string;
		mcidHeading: string;
		mcidSaveBtn: string;
		mcidClearBtn: string;
		mcidDeltaLabel: string;
		mcidBadge: string;
		safetyMaskToggle: string;
		sideViewReq: string;
	};
	sessions: {
		sectionAria: string;
		title: string;
		subtitle: string;
		patientId: string;
		visitLabel: string;
		saveBtn: string;
		exportJsonBtn: string;
		allFilter: string;
		trendSpeed: string;
		trendGps: string;
		firstToLatest: string;
		colCal: string;
		deleteBtn: string;
		emptyHint: string;
	};
	findings: {
		sectionAria: string;
		title: string;
		disclaimer: string;
	};
	modal: {
		title: string;
		closeAria: string;
		close: string;
		tabsAria: string;
		tabClinical: string;
		tabSample: string;
		secRancho: string;
		secStairs: string;
		secFormulas: string;
		secRefs: string;
		colAbbr: string;
		colName: string;
		colTask: string;
		colSpan: string;
		formulaSignTitle: string;
		formulaSignBody: string;
		formulaEventTitle: string;
		formulaEventBody: string;
		formulaMtcTitle: string;
		formulaMtcBody: string;
		formulaSiTitle: string;
		formulaSiBody: string;
		formulaFilterTitle: string;
		formulaFilterBody: string;
		sampleSecRec: string;
		rec1: string;
		rec2: string;
		rec3: string;
		rec4: string;
		sampleSecData: string;
		gavdDesc: string;
		gaitItDesc: string;
		sampleSecScript: string;
	};
}

export function getMessages(locale: Locale): Messages {
	return getLoadedPack(locale).messages;
}

export function getPresetCopy(id: GaitPresetId, locale: Locale) {
	return getLoadedPack(locale).presets[id];
}

export function getPhaseName(id: GaitPhaseId, locale: Locale): string {
	return getLoadedPack(locale).phases[id]?.name ?? id;
}

export function getPhaseTask(id: GaitPhaseId, locale: Locale): string {
	return getLoadedPack(locale).phases[id]?.task ?? '';
}

export function getBmiCategoryLabel(level: BmiCategory['level'], locale: Locale): string {
	return getLoadedPack(locale).bmi[level];
}

export function getSampleCopy(
	id: string,
	locale: Locale,
	fallback: { title: string; subtitle: string; angle: string }
) {
	const pack = getLoadedPack(locale);
	return pack.samples[id as keyof typeof pack.samples] ?? fallback;
}

export function getViewpointCopy(
	vp: ViewpointInfo,
	locale: Locale
): { label: string; guidance: string } {
	const vpPack = getLoadedPack(locale).viewpoints;
	return {
		label: vpPack[vp.detectedView],
		guidance: vp.effectivePlane === 'sagittal' ? vpPack.guideSagittal : vpPack.guideNonSagittal
	};
}
