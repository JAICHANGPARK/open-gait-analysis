export interface Landmark2D {
	x: number;
	y: number;
	visibility?: number;
}

export interface Landmark3D {
	x: number;
	y: number;
	z: number;
	visibility?: number;
}

export interface PoseKeypoints {
	nose: Landmark2D;
	leftShoulder: Landmark2D;
	rightShoulder: Landmark2D;
	leftElbow: Landmark2D;
	rightElbow: Landmark2D;
	leftWrist: Landmark2D;
	rightWrist: Landmark2D;
	leftHip: Landmark2D;
	rightHip: Landmark2D;
	leftKnee: Landmark2D;
	rightKnee: Landmark2D;
	leftAnkle: Landmark2D;
	rightAnkle: Landmark2D;
	leftHeel: Landmark2D;
	rightHeel: Landmark2D;
	leftFootIndex: Landmark2D;
	rightFootIndex: Landmark2D;
}

export type PoseKeypoints3D = Record<keyof PoseKeypoints, Landmark3D>;

export type KeypointName = keyof PoseKeypoints;

export const KEYPOINT_NAMES: KeypointName[] = [
	'nose',
	'leftShoulder',
	'rightShoulder',
	'leftElbow',
	'rightElbow',
	'leftWrist',
	'rightWrist',
	'leftHip',
	'rightHip',
	'leftKnee',
	'rightKnee',
	'leftAnkle',
	'rightAnkle',
	'leftHeel',
	'rightHeel',
	'leftFootIndex',
	'rightFootIndex'
];

export interface Anthropometry {
	heightCm: number;
	thighCm: number;
	shankCm: number;
	footMm: number;
}

export type BiologicalSex = 'male' | 'female';

export interface PatientDemographics {
	ageYears: number;
	sex: BiologicalSex;
	weightKg?: number;
}

export interface HofNormalizedMetrics {
	legLengthM: number;
	froudeNumber: number;
	dimensionlessSpeed: number;
	dimensionlessStride: number;
	dimensionlessCadence: number;
	bmi: number | null;
	bmiCategoryKo: string | null;
	relativeKneeLoadFactor: number | null;
}

export type GaitDisorderPatternId =
	| 'normal'
	| 'parkinson'
	| 'hemiplegic'
	| 'crouch'
	| 'steppage'
	| 'antalgic'
	| 'ataxic'
	| 'sarcopenic_slow';

export interface InferenceCriterion {
	label: string;
	observed: string;
	threshold: string;
	met: boolean;
	weight: number;
}

export interface GaitDifferentialCandidate {
	id: GaitDisorderPatternId;
	nameKo: string;
	nameEn: string;
	categoryKo: '정상' | '신경학적 의심' | '근골격계 의심' | '노쇠·기능저하 의심';
	matchPct: number;
	rawScore: number;
	affectedSide: 'left' | 'right' | 'bilateral' | 'none';
	associatedConditions: string[];
	summaryKo: string;
	clinicalRecommendation: string;
	criteria: InferenceCriterion[];
}

export interface GaitProfileScoreSummary {
	gpsDeg: number;
	leftHipGvs: number;
	rightHipGvs: number;
	leftKneeGvs: number;
	rightKneeGvs: number;
	leftAnkleGvs: number;
	rightAnkleGvs: number;
}

export interface GaitInferenceReport {
	primary: GaitDifferentialCandidate;
	candidates: GaitDifferentialCandidate[];
	gps: GaitProfileScoreSummary;
	confidence: 'high' | 'medium' | 'low';
	confidenceReason: string;
	fallRiskLevel: 'low' | 'moderate' | 'high';
	fallRiskReasons: string[];
	speedNormMs: readonly [number, number];
	sarcopeniaCutoffFlag: 'none' | 'awgs_low' | 'ewgsop_severe';
	disclaimer: string;
}

export type TerrainType = 'level' | 'incline' | 'stairs';

export interface TerrainConfig {
	type: TerrainType;
	slopeDeg: number;
	stairRiserCm: number;
	stairTreadCm: number;
}

export interface RawPoseFrame {
	frameIndex: number;
	timeSec: number;
	keypoints: PoseKeypoints;
	/** Optional 3D metric world landmarks (MediaPipe worldLandmarks, hip-centered meters) */
	worldKeypoints?: PoseKeypoints3D;
	/** Optional world-space horizontal pelvis displacement in %Height */
	worldProgressPctH?: number;
	/** Optional world-space vertical pelvis elevation in %Height */
	worldElevationPctH?: number;
	/** Optional smooth stage camera vertical anchor in %Height */
	cameraElevPctH?: number;
	/** Optional exact local clearances above the terrain surface in %Height */
	terrainClearancePctH?: {
		leftToe: number;
		rightToe: number;
		leftHeel: number;
		rightHeel: number;
		leftAnkle: number;
		rightAnkle: number;
	};
	/** Optional world foot elevations in %Height (for climbing world trajectory chart) */
	worldFootElevPctH?: {
		leftToe: number;
		rightToe: number;
	};
	/** Optional simulated sagittal pelvic tilt (anterior + deg) */
	pelvicTiltDeg?: number;
	/** Optional simulated frontal plane metrics for sagittal simulator */
	simulatedFrontal?: {
		pelvicObliquityDeg: number;
		lateralTrunkSwayDeg: number;
		stepWidthPctH: number;
	};
}

export type LimbSide = 'left' | 'right';
export type GaitEventType = 'HS' | 'TO';
export type CameraView = 'auto' | 'sagittal' | 'frontal' | 'posterior' | 'oblique';
export type DetectedViewMode = 'side_right' | 'side_left' | 'front' | 'back' | 'oblique';

export interface ViewpointInfo {
	detectedView: DetectedViewMode;
	effectivePlane: 'sagittal' | 'frontal' | 'oblique';
	/** Median angle between subject heading and camera optical axis (0=front, 90=side, 180=back) */
	azimuthDeg: number;
	/** True when subject turns substantially during the video clip */
	isTurning: boolean;
	/** True when 3D worldLandmarks anatomical projection was used */
	used3DWorld: boolean;
	labelKo: string;
	sagittalReliability: 'high' | 'medium';
	frontalReliability: 'high' | 'medium' | 'low';
	guidanceNote: string;
}
export type GaitPresetId =
	| 'normal'
	| 'parkinson'
	| 'hemiplegic'
	| 'steppage'
	| 'antalgic'
	| 'ataxic';

export type RanchoPhaseId = 'IC' | 'LR' | 'MSt' | 'TSt' | 'PSw' | 'ISw' | 'MSw' | 'TSw';
export type StairPhaseId = 'WA' | 'PU' | 'FCn' | 'FCl' | 'FP';
export type GaitPhaseId = RanchoPhaseId | StairPhaseId;

export interface GaitPhaseSpec<T extends string = GaitPhaseId> {
	id: T;
	nameEn: string;
	nameKo: string;
	taskKo: string;
	startPct: number;
	endPct: number;
}

export type RanchoPhaseSpec = GaitPhaseSpec<RanchoPhaseId>;
export type StairPhaseSpec = GaitPhaseSpec<StairPhaseId>;

export interface GaitEvent {
	type: GaitEventType;
	side: LimbSide;
	frameIndex: number;
	timeSec: number;
}

export interface Point2D {
	x: number;
	y: number;
}

export interface EstimatedFootGrf {
	/** Vertical Ground Reaction Force in Body Weight (BW) units */
	verticalBw: number;
	/** Anterior-posterior shear GRF (+ propulsion, - braking) in BW units */
	apBw: number;
	/** Center of Pressure progression along heel (0) -> toe (1) */
	copFrac: number;
}

export interface FrameGrfEstimate {
	left: EstimatedFootGrf;
	right: EstimatedFootGrf;
	totalVerticalBw: number;
	method: 'com_newton_proxy';
}

export interface KineticsSummary {
	peakVerticalGrfBw: number;
	minMidStanceGrfBw: number;
	peakBrakingBw: number;
	peakPropulsionBw: number;
	isEstimated: true;
}

export interface BiomechanicsMeta {
	hipReference: 'trunk_relative' | 'trunk_monocular';
	pelvicHipAvailable?: boolean;
	gpsVariant: 'sagittal_6gvs';
	comModel: 'winter_14seg';
	grfMethod: 'com_newton_proxy';
}

export interface GaitFrame {
	frameIndex: number;
	timeSec: number;
	keypoints: PoseKeypoints;
	/** Optional smoothed camera-frame metric 3D landmarks when available */
	worldKeypoints?: PoseKeypoints3D;
	/** Unified gravity-aligned anatomical 3D pose in meters (+X forward, +Y up from floor, +Z subject right) */
	pose3D?: PoseKeypoints3D;
	pelvis: Point2D;
	midShoulder: Point2D;
	/** Winter (2009) 14-segment mass-weighted whole-body Center of Mass in display normalized coords */
	com?: Point2D;
	/** Estimated bilateral Ground Reaction Forces (CoM acceleration Newton proxy, NOT force-plate) */
	grf?: FrameGrfEstimate;
	/** Clinical sagittal angles in degrees (ISB convention: flexion/dorsiflexion +) */
	angles: {
		pelvicTilt: number;
		lumbarAngle: number;
		leftThigh: number;
		rightThigh: number;
		leftHip: number;
		rightHip: number;
		/** Optional ISB pelvis-referenced sagittal hip angle (thigh + (pelvicTilt - 10)) */
		leftHipPelvic?: number;
		rightHipPelvic?: number;
		leftKnee: number;
		rightKnee: number;
		leftAnkle: number;
		rightAnkle: number;
		trunkLean: number;
	};
	/** Frontal plane measurements (most reliable on front/back/3D views) */
	frontal: {
		pelvicObliquityDeg: number;
		lateralTrunkSwayDeg: number;
		stepWidthPctH: number;
		leftKneeValgusDeg: number;
		rightKneeValgusDeg: number;
	};
	/** Pelvis-relative foot index (toe) coordinates in %Height; +X forward, +Y above ground */
	leftFootRel: Point2D;
	rightFootRel: Point2D;
	/** Pelvis-relative ankle coordinates in %Height */
	leftAnkleRel: Point2D;
	rightAnkleRel: Point2D;
	/** Pelvis-relative heel coordinates in %Height */
	leftHeelRel: Point2D;
	rightHeelRel: Point2D;
	/** Ground-relative forward progression coordinates in %Height */
	leftWorldFoot: Point2D;
	rightWorldFoot: Point2D;
	pelvisWorld: Point2D;
	/** Center of mass (Winter 14-segment weighted CoM) displacement from mean in %Height */
	comVerticalPctH: number;
	comLateralPctH: number;
	/** Active gait phase flag */
	leftStance: boolean;
	rightStance: boolean;
	/** Current cycle percentage (0-100) for each side, or null if outside complete cycle */
	leftCyclePct: number | null;
	rightCyclePct: number | null;
	/** Active Rancho Los Amigos sub-phase */
	leftPhase: RanchoPhaseId | null;
	rightPhase: RanchoPhaseId | null;
	/** Active McFadyen & Winter stair ascent sub-phase */
	leftStairPhase?: StairPhaseId | null;
	rightStairPhase?: StairPhaseId | null;
	/** Smooth vertical camera elevation anchor in %Height for incline/stairs rendering */
	cameraElevPctH?: number;
}

export interface GaitCycleCurves {
	/** 101 points (0..100% Gait Cycle) */
	leftHip: number[];
	rightHip: number[];
	leftKnee: number[];
	rightKnee: number[];
	leftAnkle: number[];
	rightAnkle: number[];
	leftFootLoop: Point2D[];
	rightFootLoop: Point2D[];
	leftAnkleLoop: Point2D[];
	rightAnkleLoop: Point2D[];
	leftToeHeightCm: number[];
	rightToeHeightCm: number[];
	leftToeOffPct: number;
	rightToeOffPct: number;
	leftCycleCount: number;
	rightCycleCount: number;
}

export interface GaitMetricsSummary {
	gaitSpeedMs: number;
	cadenceSpm: number;
	strideLengthCm: number;
	strideLengthPctH: number;
	leftStepLengthCm: number;
	rightStepLengthCm: number;
	leftStepLengthPctH: number;
	rightStepLengthPctH: number;
	leftStancePct: number;
	rightStancePct: number;
	leftSwingPct: number;
	rightSwingPct: number;
	leftSingleSupportPct: number;
	rightSingleSupportPct: number;
	doubleSupportPct: number;
	/** Mid-Swing Minimum Toe Clearance (MTC) */
	leftMtcCm: number;
	rightMtcCm: number;
	leftMtcPctH: number;
	rightMtcPctH: number;
	leftPeakToeClearancePctH: number;
	rightPeakToeClearancePctH: number;
	leftPeakToeHeightCm: number;
	rightPeakToeHeightCm: number;
	/** Cycle Range of Motion (deg) */
	leftHipRomDeg: number;
	rightHipRomDeg: number;
	leftKneeRomDeg: number;
	rightKneeRomDeg: number;
	leftAnkleRomDeg: number;
	rightAnkleRomDeg: number;
	leftPeakKneeFlexDeg: number;
	rightPeakKneeFlexDeg: number;
	leftMinKneeStanceDeg: number;
	rightMinKneeStanceDeg: number;
	leftMinAnkleDeg: number;
	rightMinAnkleDeg: number;
	/** Robinson Symmetry Index (%) */
	symmetryIndexPct: number;
	stanceSymmetryPct: number;
	stepSymmetryPct: number;
	kneeSymmetryPct: number;
	strideTimeVariabilityCv: number;
	stepLengthVariabilityCv: number;
	meanTrunkLeanDeg: number;
	comVerticalRangeCm: number;
	comVerticalRangePctH: number;
	/** Vertical ascent velocity in m/s (0 on level ground) */
	verticalSpeedMs: number;
	/** Effective terrain inclination angle in degrees (0 on level ground) */
	effectiveSlopeDeg: number;
	frontal: {
		pelvicObliquityRangeDeg: number;
		trunkSwayRangeDeg: number;
		meanStepWidthCm: number;
	};
	hof: HofNormalizedMetrics;
	kinetics?: KineticsSummary;
	findings: string[];
}

export interface GaitAnalysisResult {
	source: 'simulator' | 'video';
	presetId?: GaitPresetId;
	terrain?: TerrainConfig;
	demographics?: PatientDemographics;
	inference?: GaitInferenceReport;
	biomechanicsMeta?: BiomechanicsMeta;
	cameraView: CameraView;
	viewpoint: ViewpointInfo;
	anthropometry?: Anthropometry;
	heightCm: number;
	fps: number;
	durationSec: number;
	walkingDir: 1 | -1;
	bodyScale: number;
	groundY: number;
	frames: GaitFrame[];
	events: GaitEvent[];
	cycleCurves: GaitCycleCurves;
	metrics: GaitMetricsSummary;
	videoWidth?: number;
	videoHeight?: number;
	validFrameRatio: number;
	/** Optional 2-point real-world floor calibration applied to video metrics */
	calibration?: {
		knownDistanceM: number;
		horizonTiltDeg: number;
		metersPerPx: number;
	} | null;
}

export interface GaitPresetMeta {
	id: GaitPresetId;
	nameKo: string;
	nameEn: string;
	summary: string;
	clinicalCause: string;
}
