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
	},
	{
		id: 'parkinson-outdoor-rear',
		title: '파킨슨병 이상운동성 보행 · 실외 후면',
		subtitle: '레보도파 유발 이상운동증 동반 파킨슨 환자 보행',
		url: '/samples/parkinson-outdoor-rear.mp4',
		filename: 'parkinson-outdoor-rear.mp4',
		angleKo: '후면',
		durationSec: 7.5,
		defaultHeightCm: 164,
		defaultAgeYears: 58,
		defaultWeightKg: 60,
		license: 'CC BY 4.0',
		sourceNote: 'Wikimedia Commons · Cueing in PD Video 1'
	},
	{
		id: 'parkinson-acoustic-cue',
		title: '파킨슨병 청각 큐잉 보행 · 실내',
		subtitle: '음악 리듬 자극(RAS) 중 보행 전환 및 방향 회전',
		url: '/samples/parkinson-acoustic-cue.mp4',
		filename: 'parkinson-acoustic-cue.mp4',
		angleKo: '측면 · 사선 · 정면',
		durationSec: 7.0,
		defaultHeightCm: 164,
		defaultAgeYears: 58,
		defaultWeightKg: 60,
		license: 'CC BY 4.0',
		sourceNote: 'Wikimedia Commons · Cueing in PD Video 1'
	},
	{
		id: 'parkinsonism-walker-hallway',
		title: '파킨슨증(POLG1) 보행기 보행 · 복도',
		subtitle: '고령 환자의 전방 숙임 자세 및 워커 사용 후면→정면 보행',
		url: '/samples/parkinsonism-walker-hallway.mp4',
		filename: 'parkinsonism-walker-hallway.mp4',
		angleKo: '후면 → 정면',
		durationSec: 14.0,
		defaultHeightCm: 170,
		defaultAgeYears: 72,
		defaultWeightKg: 72,
		license: 'CC BY 2.0',
		sourceNote: 'BMC Neurology (2013)'
	},
	{
		id: 'exoskeleton-rehab-gait',
		title: '하지 외골격 보조 보행 · 실내',
		subtitle: '웨어러블 로봇 외골격 착용 재활 보행 (사선→측면)',
		url: '/samples/exoskeleton-rehab-gait.mp4',
		filename: 'exoskeleton-rehab-gait.mp4',
		angleKo: '사선 · 측면',
		durationSec: 5.5,
		defaultHeightCm: 178,
		defaultAgeYears: 28,
		defaultWeightKg: 72,
		license: 'CC BY 2.0',
		sourceNote: 'Wikimedia Commons · Exoskeleton testing'
	}
];
