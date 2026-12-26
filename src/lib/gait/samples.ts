export interface BundledSampleVideo {
	id: string;
	title: string;
	subtitle: string;
	url: string;
	filename: string;
	angleKo: string;
	durationSec: number;
	defaultHeightCm?: number;
	defaultAgeYears?: number;
	defaultWeightKg?: number;
	license: string;
	sourceNote: string;
}

export const BUNDLED_SAMPLES: BundledSampleVideo[] = [
	{
		id: 'outdoor-multiangle',
		title: '실외 일반 보행 (다각도)',
		subtitle: '후면 → 사선 → 측면 전환 단일 인물 전신 영상',
		url: '/samples/outdoor-multiangle.mp4',
		filename: 'outdoor-multiangle.mp4',
		angleKo: '후면 · 사선 · 측면',
		durationSec: 15,
		defaultHeightCm: 170,
		defaultAgeYears: 30,
		defaultWeightKg: 70,
		license: 'CC BY 3.0',
		sourceNote: 'Wikimedia Commons · Walking in the sands'
	},
	{
		id: 'nih-crouch-gait-lr',
		title: 'NIH 임상 보행실 · 웅크림 보행 (좌→우)',
		subtitle: '뇌성마비 소아 기저 웅크림 보행(Crouch Gait) 순수 측면',
		url: '/samples/nih-crouch-gait-lr.mp4',
		filename: 'nih-crouch-gait-lr.mp4',
		angleKo: '측면 (좌 → 우)',
		durationSec: 5.9,
		defaultHeightCm: 130,
		defaultAgeYears: 9,
		defaultWeightKg: 28,
		license: 'Public Domain',
		sourceNote: 'NIH Clinical Center (FAB Lab)'
	},
	{
		id: 'nih-crouch-gait-rl',
		title: 'NIH 임상 보행실 · 웅크림 보행 (우→좌)',
		subtitle: '반대 방향 측면 통과 — 좌·우 관절 대칭성 교차 비교',
		url: '/samples/nih-crouch-gait-rl.mp4',
		filename: 'nih-crouch-gait-rl.mp4',
		angleKo: '측면 (우 → 좌)',
		durationSec: 6.2,
		defaultHeightCm: 130,
		defaultAgeYears: 9,
		defaultWeightKg: 28,
		license: 'Public Domain',
		sourceNote: 'NIH Clinical Center (FAB Lab)'
	}
];
