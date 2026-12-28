import type {
	Anthropometry,
	GaitPresetId,
	GaitPresetMeta,
	PatientDemographics,
	Point2D,
	RanchoPhaseSpec,
	StairPhaseSpec,
	TerrainConfig
} from './types';

/**
 * David Winter (2009) Table 4.1 anthropometric body segment length ratios
 * relative to total stature H.
 */
export const WINTER_RATIOS = {
	thigh: 0.245,
	shank: 0.246,
	foot: 0.152,
	heelRatio: 0.22,
	toeRatio: 0.78,
	ankleHeight: 0.039
} as const;

export function defaultAnthropometry(heightCm: number): Anthropometry {
	const h = Math.max(110, Math.min(220, heightCm || 170));
	return {
		heightCm: Math.round(h),
		thighCm: Math.round(h * WINTER_RATIOS.thigh * 2) / 2,
		shankCm: Math.round(h * WINTER_RATIOS.shank * 2) / 2,
		footMm: Math.round((h * WINTER_RATIOS.foot * 10) / 5) * 5
	};
}

/**
 * Rancho Los Amigos 8 phases of the gait cycle (Perry & Burnfield, 2010).
 */
export const RANCHO_PHASES: RanchoPhaseSpec[] = [
	{ id: 'IC', nameEn: 'Initial Contact', nameKo: '초기 접지', taskKo: '체중 수용', startPct: 0, endPct: 2 },
	{ id: 'LR', nameEn: 'Loading Response', nameKo: '부하 반응기', taskKo: '체중 수용', startPct: 2, endPct: 12 },
	{ id: 'MSt', nameEn: 'Mid Stance', nameKo: '중간 입각기', taskKo: '단하지 지지', startPct: 12, endPct: 31 },
	{ id: 'TSt', nameEn: 'Terminal Stance', nameKo: '말기 입각기', taskKo: '단하지 지지', startPct: 31, endPct: 50 },
	{ id: 'PSw', nameEn: 'Pre-Swing', nameKo: '전유각기', taskKo: '하지 전진', startPct: 50, endPct: 60 },
	{ id: 'ISw', nameEn: 'Initial Swing', nameKo: '초기 유각기', taskKo: '하지 전진', startPct: 60, endPct: 73 },
	{ id: 'MSw', nameEn: 'Mid Swing', nameKo: '중간 유각기', taskKo: '하지 전진', startPct: 73, endPct: 87 },
	{ id: 'TSw', nameEn: 'Terminal Swing', nameKo: '말기 유각기', taskKo: '하지 전진', startPct: 87, endPct: 100 }
];

export function getRanchoPhase(cyclePct: number | null): RanchoPhaseSpec | null {
	if (cyclePct === null || !Number.isFinite(cyclePct)) return null;
	const p = Math.min(100, Math.max(0, cyclePct));
	for (let i = RANCHO_PHASES.length - 1; i >= 0; i--) {
		const ph = RANCHO_PHASES[i];
		if (p >= ph.startPct) return ph;
	}
	return RANCHO_PHASES[0];
}

/**
 * McFadyen & Winter (1988) 5-phase stair ascent cycle (stance ~64% / swing ~36%).
 */
export const STAIR_ASCENT_PHASES: StairPhaseSpec[] = [
	{ id: 'WA', nameEn: 'Weight Acceptance', nameKo: '체중 수용', taskKo: '체중 이동', startPct: 0, endPct: 14 },
	{ id: 'PU', nameEn: 'Pull-Up', nameKo: '끌어올림', taskKo: '수직 상승', startPct: 14, endPct: 32 },
	{ id: 'FCn', nameEn: 'Forward Continuance', nameKo: '전방 진행', taskKo: '전진·추진', startPct: 32, endPct: 64 },
	{ id: 'FCl', nameEn: 'Foot Clearance', nameKo: '발 여유 통과', taskKo: '계단 모서리 통과', startPct: 64, endPct: 75 },
	{ id: 'FP', nameEn: 'Foot Placement', nameKo: '발 착지 준비', taskKo: '상단 디딤판 착지', startPct: 75, endPct: 100 }
];

export function getStairPhase(cyclePct: number | null): StairPhaseSpec | null {
	if (cyclePct === null || !Number.isFinite(cyclePct)) return null;
	const p = Math.min(100, Math.max(0, cyclePct));
	for (let i = STAIR_ASCENT_PHASES.length - 1; i >= 0; i--) {
		const ph = STAIR_ASCENT_PHASES[i];
		if (p >= ph.startPct) return ph;
	}
	return STAIR_ASCENT_PHASES[0];
}

/**
 * Clinical adult normative reference ranges (Winter 2009; Perry & Burnfield 2010;
 * Mills & Barrett 2001 for MTC).
 */
export const CLINICAL_NORMS = {
	speedMs: [1.2, 1.45] as const,
	cadenceSpm: [100, 120] as const,
	stepLengthCm: [65, 78] as const,
	strideLengthCm: [130, 155] as const,
	stancePct: [58, 62] as const,
	swingPct: [38, 42] as const,
	singleSupportPct: [38, 42] as const,
	doubleSupportPct: [18, 22] as const,
	mtcCm: [1.2, 2.0] as const,
	symmetryIndexPct: [0, 5] as const,
	strideCvPct: [0, 3] as const,
	hipRomDeg: [38, 48] as const,
	kneeRomDeg: [56, 66] as const,
	ankleRomDeg: [22, 32] as const,
	trunkLeanDeg: [0, 8] as const
};

export interface ClinicalNormRanges {
	speedMs: readonly [number, number];
	cadenceSpm: readonly [number, number];
	stepLengthCm: readonly [number, number];
	strideLengthCm: readonly [number, number];
	stancePct: readonly [number, number];
	swingPct: readonly [number, number];
	singleSupportPct: readonly [number, number];
	doubleSupportPct: readonly [number, number];
	mtcCm: readonly [number, number];
	symmetryIndexPct: readonly [number, number];
	strideCvPct: readonly [number, number];
	hipRomDeg: readonly [number, number];
	kneeRomDeg: readonly [number, number];
	ankleRomDeg: readonly [number, number];
	trunkLeanDeg: readonly [number, number];
}

export interface BmiCategory {
	label: string;
	level: 'underweight' | 'normal' | 'overweight' | 'obese1' | 'obese2' | 'obese3';
}

/**
 * Compute BMI (kg/m^2) from body mass and stature.
 */
export function computeBmi(weightKg?: number, heightCm = 170): number | null {
	if (weightKg === undefined || !Number.isFinite(weightKg) || weightKg <= 0) return null;
	const hm = Math.max(0.8, (heightCm || 170) / 100);
	return Math.round((weightKg / (hm * hm)) * 10) / 10;
}

/**
 * Korean Society for the Study of Obesity (KSSO) / WHO Asia-Pacific BMI categories.
 */
export function getBmiCategoryKo(bmi: number | null): BmiCategory | null {
	if (bmi === null || !Number.isFinite(bmi)) return null;
	if (bmi < 18.5) return { label: '저체중', level: 'underweight' };
	if (bmi < 23.0) return { label: '정상', level: 'normal' };
	if (bmi < 25.0) return { label: '과체중', level: 'overweight' };
	if (bmi < 30.0) return { label: '비만 1단계', level: 'obese1' };
	if (bmi < 35.0) return { label: '비만 2단계', level: 'obese2' };
	return { label: '고도비만', level: 'obese3' };
}

/**
 * Frontal step width normal range (cm), widening modestly at high BMI
 * (Browning & Kram 2007; Runhaar et al. 2011).
 */
export function getDemographicStepWidthNormCm(bmi?: number | null): readonly [number, number] {
	if (bmi === null || bmi === undefined || !Number.isFinite(bmi) || bmi < 28) {
		return [6, 13] as const;
	}
	const extra = Math.min(12, bmi - 28);
	const lo = Math.round((6 + extra * 0.2) * 10) / 10;
	const hi = Math.round((13 + extra * 0.5) * 10) / 10;
	return [lo, Math.min(19, hi)] as const;
}

/**
 * Bohannon & Williams Andrews (2011) decade × sex comfortable walking speed reference
 * (DOI: 10.1016/j.physio.2010.12.004, PMID: 21820535), with pediatric height scaling
 * aligned to Sutherland (1997) and high-BMI lower-bound widening (Browning & Kram 2007).
 */
export function getAgeSexSpeedNorm(
	demographics?: PatientDemographics,
	heightCm = 170
): readonly [number, number] {
	if (!demographics || !Number.isFinite(demographics.ageYears)) {
		return CLINICAL_NORMS.speedMs;
	}
	const age = demographics.ageYears;
	if (age < 15) {
		const scale = Math.sqrt(Math.max(0.45, Math.min(1.0, heightCm / 170)));
		const lo = Math.round(1.05 * scale * 100) / 100;
		const hi = Math.round(1.38 * scale * 100) / 100;
		return [lo, hi] as const;
	}
	const maleTable: Array<[number, number]> = [
		[29, 1.36],
		[39, 1.43],
		[49, 1.43],
		[59, 1.43],
		[69, 1.34],
		[79, 1.26],
		[999, 0.97]
	];
	const femaleTable: Array<[number, number]> = [
		[29, 1.34],
		[39, 1.34],
		[49, 1.39],
		[59, 1.31],
		[69, 1.24],
		[79, 1.13],
		[999, 0.94]
	];
	const table = demographics.sex === 'female' ? femaleTable : maleTable;
	const entry = table.find(([maxAge]) => age <= maxAge) ?? table[table.length - 1];
	const mean = entry[1];
	const bmi = computeBmi(demographics.weightKg, heightCm);
	const bmiLoShift = bmi !== null && bmi >= 30 ? Math.min(0.12, (bmi - 28) * 0.009) : 0;
	const lo = Math.max(0.65, Math.round((mean - 0.14 - bmiLoShift) * 100) / 100);
	const hi = Math.round((mean + 0.14) * 100) / 100;
	return [lo, hi] as const;
}

export function getClinicalNormsForTerrain(
	terrain?: TerrainConfig,
	demographics?: PatientDemographics,
	heightCm = 170
): ClinicalNormRanges {
	if (!terrain || terrain.type === 'level') {
		if (!demographics) return CLINICAL_NORMS;
		const speedMs = getAgeSexSpeedNorm(demographics, heightCm);
		const age = demographics.ageYears;
		const bmi = computeBmi(demographics.weightKg, heightCm);
		const hRatio = Math.max(0.65, Math.min(1.3, (heightCm || 170) / 170));
		const ageStrideRatio = age >= 80 ? 0.85 : age >= 70 ? 0.92 : age >= 65 ? 0.96 : 1.0;
		const strideLo = Math.round(CLINICAL_NORMS.strideLengthCm[0] * hRatio * ageStrideRatio);
		const strideHi = Math.round(CLINICAL_NORMS.strideLengthCm[1] * hRatio * ageStrideRatio);
		const stepLo = Math.round(CLINICAL_NORMS.stepLengthCm[0] * hRatio * ageStrideRatio);
		const stepHi = Math.round(CLINICAL_NORMS.stepLengthCm[1] * hRatio * ageStrideRatio);

		const pedScale = age < 15 ? Math.sqrt(170 / Math.max(100, heightCm || 170)) : 1.0;
		const sexCadShift = demographics.sex === 'female' ? 4 : 0;
		const cadenceLo = Math.round(CLINICAL_NORMS.cadenceSpm[0] * pedScale + sexCadShift);
		const cadenceHi = Math.round(CLINICAL_NORMS.cadenceSpm[1] * pedScale + sexCadShift);

		const highBmi = bmi !== null && bmi >= 30;
		const stanceHi = highBmi ? 65 : age >= 70 ? 64 : CLINICAL_NORMS.stancePct[1];
		const dsHi = highBmi ? 28 : age >= 70 ? 26 : CLINICAL_NORMS.doubleSupportPct[1];
		const ankleLo = age >= 70 ? 19 : CLINICAL_NORMS.ankleRomDeg[0];

		return {
			...CLINICAL_NORMS,
			speedMs,
			cadenceSpm: [cadenceLo, cadenceHi] as const,
			stepLengthCm: [stepLo, stepHi] as const,
			strideLengthCm: [strideLo, strideHi] as const,
			stancePct: [CLINICAL_NORMS.stancePct[0], stanceHi] as const,
			doubleSupportPct: [CLINICAL_NORMS.doubleSupportPct[0], dsHi] as const,
			ankleRomDeg: [ankleLo, CLINICAL_NORMS.ankleRomDeg[1]] as const
		};
	}
	if (terrain.type === 'incline') {
		return {
			speedMs: [0.9, 1.35],
			cadenceSpm: [90, 118],
			stepLengthCm: [56, 76],
			strideLengthCm: [112, 152],
			stancePct: [59, 66],
			swingPct: [34, 41],
			singleSupportPct: [34, 41],
			doubleSupportPct: [18, 32],
			mtcCm: [1.0, 2.8],
			symmetryIndexPct: [0, 5],
			strideCvPct: [0, 3],
			hipRomDeg: [40, 58],
			kneeRomDeg: [54, 72],
			ankleRomDeg: [22, 36],
			trunkLeanDeg: [4, 22]
		};
	}
	return {
		speedMs: [0.32, 0.72],
		cadenceSpm: [74, 108],
		stepLengthCm: [24, 35],
		strideLengthCm: [48, 70],
		stancePct: [60, 68],
		swingPct: [32, 40],
		singleSupportPct: [32, 40],
		doubleSupportPct: [20, 36],
		mtcCm: [1.5, 6.5],
		symmetryIndexPct: [0, 5],
		strideCvPct: [0, 3],
		hipRomDeg: [48, 74],
		kneeRomDeg: [66, 96],
		ankleRomDeg: [26, 48],
		trunkLeanDeg: [7, 18]
	};
}

export const GAIT_PRESETS: GaitPresetMeta[] = [
	{
		id: 'normal',
		nameKo: '정상 보행',
		nameEn: 'Normal Gait',
		summary: '대칭적 입각기(60%)/유각기(40%), 양하지 지지 20%, 중간 유각기 MTC 1.2~2.0cm의 표준 보행입니다.',
		clinicalCause: '건강한 성인 참조 기준 (Winter / Perry & Burnfield)'
	},
	{
		id: 'parkinson',
		nameKo: '파킨슨 보행',
		nameEn: 'Parkinsonian Gait',
		summary: '상체 전방 숙임, 굴곡된 입각기 무릎, 짧은 보폭, 낮은 MTC(<1.0cm)와 긴 양하지 지지기가 특징입니다.',
		clinicalCause: '기저핵 도파민 결핍 (서동·강직)'
	},
	{
		id: 'hemiplegic',
		nameKo: '편마비 보행',
		nameEn: 'Hemiplegic Gait',
		summary: '우측 환측 무릎 신전 강직·첨족(Equinus)·낮은 MTC와 좌측 건측의 보상적 입각기 연장이 나타납니다.',
		clinicalCause: '뇌졸중 등 편측 상위운동신경원 병변'
	},
	{
		id: 'steppage',
		nameKo: '계족 보행',
		nameEn: 'Steppage Gait',
		summary: '유각기 발처짐(Foot-drop)을 보상하려 고관절과 무릎을 과굴곡해 MTC가 3.5cm 이상 높아집니다.',
		clinicalCause: '비골신경 마비, L5 신경근병증, 말초신경병증'
	},
	{
		id: 'antalgic',
		nameKo: '진통성 보행',
		nameEn: 'Antalgic Gait',
		summary: '통증이 있는 우측 입각기를 급격히 줄이고 좌측으로 체중을 빨리 옮기되, 무릎 유각 굴곡은 유지됩니다.',
		clinicalCause: '관절염, 하지 외상, 통증 회피 반응'
	},
	{
		id: 'ataxic',
		nameKo: '실조성 보행',
		nameEn: 'Ataxic Gait',
		summary: '걸음마다 주기 시간과 보폭 변동계수(CV)가 크게 증가하며 상체·골반의 불규칙한 동요가 관찰됩니다.',
		clinicalCause: '소뇌 병변, 심부감각 실조'
	}
];

export interface NormativeCurve {
	mean: number[];
	sd: number[];
}

function buildCurveFromKeyframes(
	points: Array<[number, number]>,
	sdPoints: Array<[number, number]>
): NormativeCurve {
	const interpolatePeriodic = (pts: Array<[number, number]>, pct: number) => {
		for (let i = 0; i < pts.length - 1; i++) {
			const [x0, y0] = pts[i];
			const [x1, y1] = pts[i + 1];
			if (pct >= x0 && pct <= x1) {
				const u = (pct - x0) / Math.max(1e-6, x1 - x0);
				const s = u * u * (3 - 2 * u);
				return y0 + (y1 - y0) * s;
			}
		}
		return pts[0][1];
	};

	const mean: number[] = [];
	const sd: number[] = [];
	for (let p = 0; p <= 100; p++) {
		mean.push(interpolatePeriodic(points, p));
		sd.push(interpolatePeriodic(sdPoints, p));
	}
	return { mean, sd };
}

/**
 * Standard adult sagittal gait normative curves (0-100% Gait Cycle, IC at 0%),
 * aligned with David Winter (2009) & Perry & Burnfield (2010).
 * Sign convention: Hip flexion +, Knee flexion +, Ankle dorsiflexion +.
 */
export const NORMATIVE_HIP: NormativeCurve = buildCurveFromKeyframes(
	[
		[0, 28],
		[10, 26],
		[20, 15],
		[30, 2],
		[42, -8],
		[50, -12],
		[60, -4],
		[73, 18],
		[85, 31],
		[95, 30],
		[100, 28]
	],
	[
		[0, 5.2],
		[25, 4.8],
		[50, 5.5],
		[75, 5.8],
		[100, 5.2]
	]
);

export const NORMATIVE_KNEE: NormativeCurve = buildCurveFromKeyframes(
	[
		[0, 4],
		[12, 18],
		[22, 12],
		[30, 6],
		[42, 3],
		[52, 11],
		[60, 36],
		[72, 62],
		[82, 46],
		[94, 8],
		[100, 4]
	],
	[
		[0, 4.2],
		[14, 5.2],
		[40, 4.2],
		[72, 6.2],
		[100, 4.2]
	]
);

export const NORMATIVE_ANKLE: NormativeCurve = buildCurveFromKeyframes(
	[
		[0, 0],
		[7, -6],
		[15, -1],
		[25, 4],
		[46, 10],
		[56, -4],
		[62, -16],
		[72, -4],
		[80, 2],
		[92, 1],
		[100, 0]
	],
	[
		[0, 2.8],
		[28, 3.0],
		[62, 4.5],
		[84, 3.0],
		[100, 2.8]
	]
);

/**
 * Sagittal pelvic tilt reference (anterior tilt + deg) across 0-100% GC,
 * modeled after Kadaba et al. (1990) & Bovi et al. (2011): ~10° mean anterior tilt
 * with ~3–4° double-harmonic oscillation.
 */
export const NORMATIVE_PELVIC_TILT: NormativeCurve = buildCurveFromKeyframes(
	[
		[0, 8.6],
		[12, 9.4],
		[25, 11.4],
		[40, 10.6],
		[50, 8.8],
		[62, 9.8],
		[75, 11.8],
		[90, 10.2],
		[100, 8.6]
	],
	[
		[0, 4.0],
		[50, 4.0],
		[100, 4.0]
	]
);

/**
 * Stair ascent sagittal normative curves (0-100% GC, forefoot IC at 0%, TO ~64%)
 * grounded in McFadyen & Winter (1988), Riener et al. (2002), and Protopapadaki et al. (2007)
 * for standard 17.5 cm riser / 28 cm tread (~32° stair pitch).
 */
export const NORMATIVE_STAIR_HIP: NormativeCurve = buildCurveFromKeyframes(
	[
		[0, 56],
		[14, 52],
		[32, 28],
		[50, 10],
		[64, 8],
		[76, 42],
		[88, 66],
		[96, 61],
		[100, 56]
	],
	[
		[0, 6.5],
		[25, 6.2],
		[50, 6.0],
		[75, 6.8],
		[100, 6.5]
	]
);

export const NORMATIVE_STAIR_KNEE: NormativeCurve = buildCurveFromKeyframes(
	[
		[0, 61],
		[14, 56],
		[32, 26],
		[50, 12],
		[64, 34],
		[76, 86],
		[86, 84],
		[95, 67],
		[100, 61]
	],
	[
		[0, 5.8],
		[25, 5.6],
		[50, 5.2],
		[75, 6.8],
		[100, 5.8]
	]
);

export const NORMATIVE_STAIR_ANKLE: NormativeCurve = buildCurveFromKeyframes(
	[
		[0, 12],
		[14, 18],
		[32, 21],
		[48, 16],
		[62, -16],
		[68, -10],
		[78, 6],
		[90, 13],
		[100, 12]
	],
	[
		[0, 4.4],
		[28, 4.2],
		[62, 5.2],
		[84, 4.4],
		[100, 4.4]
	]
);

export function getStairNormativeCurves(
	riserCm = 17.5,
	treadCm = 28
): { hip: NormativeCurve; knee: NormativeCurve; ankle: NormativeCurve } {
	const refPitch = Math.atan2(17.5, 28);
	const curPitch = Math.atan2(Math.max(12, riserCm), Math.max(22, treadCm));
	const pitchScale = Math.max(0.78, Math.min(1.24, curPitch / refPitch));

	return {
		hip: {
			mean: NORMATIVE_STAIR_HIP.mean.map(
				(v) => 10 + (v - 10) * (1 + (pitchScale - 1) * 0.75)
			),
			sd: NORMATIVE_STAIR_HIP.sd.map((s) => s * (1 + Math.abs(pitchScale - 1) * 0.15))
		},
		knee: {
			mean: NORMATIVE_STAIR_KNEE.mean.map(
				(v) => 12 + (v - 12) * (1 + (pitchScale - 1) * 0.65)
			),
			sd: NORMATIVE_STAIR_KNEE.sd.map((s) => s * (1 + Math.abs(pitchScale - 1) * 0.15))
		},
		ankle: {
			mean: NORMATIVE_STAIR_ANKLE.mean.map((v, p) =>
				p <= 55 ? v + (pitchScale - 1) * 6 : v + (pitchScale - 1) * 2
			),
			sd: [...NORMATIVE_STAIR_ANKLE.sd]
		}
	};
}

const INCLINE_HIP_DELTA_10 = buildCurveFromKeyframes(
	[
		[0, 16.5],
		[14, 15.0],
		[32, 11.0],
		[50, 9.0],
		[64, 9.5],
		[82, 15.5],
		[100, 16.5]
	],
	[
		[0, 0],
		[100, 0]
	]
).mean;

const INCLINE_KNEE_DELTA_10 = buildCurveFromKeyframes(
	[
		[0, 17.5],
		[12, 11.0],
		[28, 5.5],
		[46, 4.5],
		[62, 3.5],
		[75, 5.5],
		[90, 12.5],
		[100, 17.5]
	],
	[
		[0, 0],
		[100, 0]
	]
).mean;

const INCLINE_ANKLE_DELTA_10 = buildCurveFromKeyframes(
	[
		[0, 8.0],
		[15, 9.0],
		[35, 8.5],
		[52, 6.0],
		[62, 4.0],
		[75, 6.5],
		[90, 7.5],
		[100, 8.0]
	],
	[
		[0, 0],
		[100, 0]
	]
).mean;

/**
 * Uphill/Incline normative curves derived by modulating Winter (2009) level curves
 * using Lay, Hass & Gregor (2006), McIntosh et al. (2006), and Leroux et al. (2002).
 */
export function getInclineNormativeCurves(slopeDeg: number): {
	hip: NormativeCurve;
	knee: NormativeCurve;
	ankle: NormativeCurve;
} {
	const g = Math.max(0, Math.min(22, slopeDeg)) / 10;
	const sdMult = 1 + 0.12 * g;
	return {
		hip: {
			mean: NORMATIVE_HIP.mean.map((v, i) => v + INCLINE_HIP_DELTA_10[i] * g),
			sd: NORMATIVE_HIP.sd.map((s) => s * sdMult)
		},
		knee: {
			mean: NORMATIVE_KNEE.mean.map((v, i) => v + INCLINE_KNEE_DELTA_10[i] * g),
			sd: NORMATIVE_KNEE.sd.map((s) => s * sdMult)
		},
		ankle: {
			mean: NORMATIVE_ANKLE.mean.map((v, i) => v + INCLINE_ANKLE_DELTA_10[i] * g),
			sd: NORMATIVE_ANKLE.sd.map((s) => s * sdMult)
		}
	};
}

function interpolateAnchors(anchors: Array<[number, number]>): Point2D[] {
	return Array.from({ length: 101 }, (_, i) => {
		const pos = (i / 100) * (anchors.length - 1);
		const lo = Math.floor(pos);
		const hi = Math.min(anchors.length - 1, lo + 1);
		const u = pos - lo;
		return {
			x: anchors[lo][0] * (1 - u) + anchors[hi][0] * u,
			y: anchors[lo][1] * (1 - u) + anchors[hi][1] * u
		};
	});
}

// Placeholder anchors — immediately replaced with exact calibrated normal loop values after simulator calibration
const NORMATIVE_FOOT_ANCHORS: Array<[number, number]> = [
	[31.0, 7.2], [29.3, 5.6], [25.3, 2.3], [20.5, 0.1], [16.4, 0.1],
	[13.4, 0.2], [9.6, 0.1], [6.5, 0.1], [3.5, 0.1], [0.1, 0.1],
	[-4.3, 0.1], [-8.8, 0.0], [-13.7, 0.4], [-17.6, 1.7], [-15.2, 3.6],
	[-9.8, 4.1], [-1.3, 2.4], [9.8, 1.1], [20.0, 2.5], [28.0, 5.7],
	[31.0, 7.2]
];

const NORMATIVE_ANKLE_ANCHORS: Array<[number, number]> = [
	[20.0, 6.7], [18.4, 5.9], [14.7, 4.6], [10.2, 3.8], [6.2, 3.9],
	[3.2, 3.8], [-0.6, 3.9], [-3.7, 4.0], [-6.6, 4.2], [-10.0, 4.4],
	[-13.8, 5.4], [-16.8, 7.4], [-19.0, 9.8], [-20.1, 12.3], [-17.4, 14.3],
	[-13.2, 14.5], [-7.2, 11.5], [1.3, 8.0], [9.9, 6.6], [17.2, 6.8],
	[20.0, 6.7]
];

/**
 * Reference pelvis-relative foot index (toe) loop over 0-100% gait cycle in %Height.
 */
export const NORMATIVE_FOOT_LOOP: Point2D[] = interpolateAnchors(NORMATIVE_FOOT_ANCHORS);

/**
 * Reference pelvis-relative ankle joint loop over 0-100% gait cycle in %Height.
 */
export const NORMATIVE_ANKLE_LOOP: Point2D[] = interpolateAnchors(NORMATIVE_ANKLE_ANCHORS);

export function getPresetMeta(id: GaitPresetId): GaitPresetMeta {
	return GAIT_PRESETS.find((p) => p.id === id) ?? GAIT_PRESETS[0];
}
