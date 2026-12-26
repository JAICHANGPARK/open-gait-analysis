import type { BmiCategory } from '#lib/gait/normative';
import type { GaitPhaseId, GaitPresetId, ViewpointInfo } from '#lib/gait/types';
import type { Locale } from './state.svelte';

export interface Messages {
	appTitle: string;
	header: {
		language: string;
		modeAria: string;
		simulator: string;
		upload: string;
		guideShort: string;
		guideFull: string;
		saveCsv: string;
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

export const MESSAGES: Record<Locale, Messages> = {
	ko: {
		appTitle: 'GaitLab — 보행 장애 궤적 분석 시뮬레이터',
		header: {
			language: '언어 선택',
			modeAria: '분석 모드',
			simulator: '시뮬레이션',
			upload: '영상 업로드',
			guideShort: '임상·가이드',
			guideFull: '임상 기준 · 가이드',
			saveCsv: 'CSV 저장'
		},
		controls: {
			patternAria: '보행 장애 패턴 선택',
			presetTabsAria: '보행 패턴 프리셋',
			age: '나이',
			yearsUnit: '세',
			sexAria: '성별 선택',
			male: '남',
			female: '여',
			height: '신장',
			weight: '체중',
			bmiTooltip: '대한비만학회(KSSO) / WHO 아시아-태평양 BMI 분류',
			severity: '중증도',
			modelLevel: '문헌 기반 파라메트릭 모델 (Winter 2009 · Kadaba 1990 · Bovi 2011) · 실제 환자 영상 분석은 상단 「영상 업로드」 탭 사용',
			modelIncline: '문헌 기반 경사 오르기 모델 (Lay 2006 · McIntosh 2006 · Leroux 2002)',
			modelStairs: '문헌 기반 계단 오르기 모델 (McFadyen & Winter 1988 · Riener 2002 · Protopapadaki 2007)',
			terrain: '지형 환경',
			terrainAria: '지형 환경 선택',
			level: '평지',
			incline: '경사 오르기',
			stairs: '계단 오르기',
			slopeAngle: '경사각',
			riser: '단높이',
			tread: '디딤판',
			pitchLabel: '경사',
			standardStairs: '표준 계단',
			thigh: '허벅지',
			shank: '종아리',
			footSize: '발 사이즈',
			legLength: '하지장',
			resetRatio: '표준 비율 복원'
		},
		upload: {
			sectionAria: '영상 업로드 및 관절 분석',
			dropAria: '영상 파일 드롭 영역',
			readyTitle: '보행 영상을 끌어다 놓거나 파일을 선택하세요',
			doneTitle: '분석 완료:',
			subtitle: '브라우저 내 MediaPipe Pose 분석 (서버 전송 없음 · 최대 20초) · 신장(cm) 입력으로 SI 단위 보정.',
			cancel: '취소',
			viewAria: '촬영 방향',
			viewAuto: '자동',
			viewSagittal: '측면',
			viewFrontal: '정면',
			viewPosterior: '후면',
			viewOblique: '사선',
			modelQualityAria: '모델 품질',
			pickVideo: '영상 선택',
			otherVideo: '다른 영상',
			samplesHeading: '실제 임상·다각도 샘플 영상 (클릭 즉시 분석)',
			samplesSub: 'CC-BY 오픈 액세스 실제 촬영본 · MediaPipe 3D 관절 보정',
			detectedAngle: '감지 각도:',
			world3dApplied: '· 3D 해부학 좌표 보정 적용',
			lowVisibility: '· 관절 감지율',
			invalidFileError: 'MP4, WebM, MOV 등 영상 파일을 선택해 주세요.',
			loadSampleError: '샘플 영상을 불러오지 못했습니다.',
			extractError: '영상에서 관절을 추출하지 못했습니다. 전신이 잘 보이는 측면 영상을 사용해 주세요.',
			cancelledStatus: '분석이 취소되었습니다.',
			preparingStatus: '영상 준비 중...'
		},
		stage: {
			sectionAria: '보행 분석 스테이지',
			title: '모션 스테이지',
			leftLegend: '좌측 (L)',
			rightLegend: '우측 (R)',
			comLegend: '골반 (CoM)',
			normalTargetLegend: '정상 목표',
			layersAria: '시각화 레이어',
			skeleton: '뼈대',
			trails: '궤적 잔상',
			angles: '관절 각도',
			normalTarget: '정상 목표',
			trailLenAria: '궤적 잔상 길이',
			stance: '입각기',
			swing: '유각기',
			leftShort: '좌',
			rightShort: '우',
			pelvicTilt: '골반 경사',
			lumbarTrunk: '허리 / 체간',
			pelvis: '골반',
			lumbar: '허리',
			thigh: '허벅지',
			hip: '고관절',
			knee: '무릎',
			ankle: '발목',
			prevFrame: '이전 프레임',
			nextFrame: '다음 프레임',
			play: '재생',
			pause: '정지',
			seekAria: '보행 프레임 탐색',
			speedAria: '재생 속도'
		},
		ribbon: {
			sectionAria: '보행 이벤트 타임라인',
			title: '보행 이벤트 리본',
			legend: '진한 막대 = 입각기(Stance), 얇은 선 = 유각기(Swing) · 클릭/드래그로 프레임 이동',
			hsLegend: 'HS: 발뒤꿈치 접지',
			toLegend: 'TO: 발끝 이지',
			scrubberAria: '보행 주기 타임라인 스크러버',
			left: '좌측',
			right: '우측'
		},
		kpi: {
			sectionAria: '핵심 임상 보행 지표',
			speed: '보행 속도',
			horizSpeed: '수평 전진 속도',
			verticalSpeed: '수직 등반',
			cadence: '케이던스',
			norm: '정상',
			stanceRatio: '입각기 비율 (좌 / 우)',
			doubleSupport: '양하지 지지',
			normStairsDs: '계단 정상 20–36%',
			normInclineDs: '경사 정상 18–32%',
			normLevelDs: '정상 18–22%',
			mtc: '최소 발끝 여유고 MTC (좌 / 우)',
			maxKneeFlex: '최대 무릎 굴곡 (좌 / 우)',
			stairClearNote: '계단 모서리 통과 · 정상 78–96°',
			inclineMtcNote: '경사면 기준 정상 1.00–2.80 cm',
			levelMtcNote: '중간 유각기 정상 1.20–2.00 cm',
			symmetryIndex: '좌·우 비대칭 지수 (SI)',
			cvNote: '변동계수 CV'
		},
		inference: {
			sectionAria: '역추론 보행 장애 감별 분석',
			title: '역추론 보행 장애 감별 분석',
			subVideo: '영상 측정 지표 기반 자동 추론',
			subSim: '운동학 블라인드 역추론',
			confHigh: '신뢰도 높음',
			confMed: '신뢰도 보통',
			confLow: '신뢰도 낮음',
			fallHigh: '낙상 위험 높음',
			fallMed: '낙상 위험 중등도',
			fallLow: '낙상 위험 낮음',
			gpsTitle: 'Baker et al. (2009) Gait Profile Score — 정상 성인 참조 < 7.0°',
			sideRight: '우측 환측 의심',
			sideLeft: '좌측 환측 의심',
			sideBilateral: '양측성 패턴',
			sideNone: '대칭 / 정상',
			matchPct: '일치도',
			associatedHeading: '연관 의심 질환 (감별 대상)',
			ewgsopTitle: '보행 속도 경계 경고 (EWGSOP2 ≤ 0.8 m/s):',
			ewgsopBody: '중증 근감소증 및 기능적 독립성 저하 기준치 이하입니다.',
			awgsTitle: '보행 속도 경계 알림 (AWGS 2019 < 1.0 m/s):',
			awgsBody: '아시아 근감소증 신체기능 저하 선별 기준 미만입니다.',
			bmiNoteTitle: 'BMI 보정 안내',
			bmiNoteBody: '속도·보간 폭 정상 기준을 자동 보정했습니다.',
			kneeLoadPrefix: '추정 상대 슬관절 부하 지수는',
			recommendationLabel: '권장 평가:',
			top4Heading: '상위 4개 감별 후보 (클릭해 근거 지표 비교)',
			speedNormLabel: '연령·성별 정상 속도',
			candidatesAria: '감별 후보 선택',
			checklistTitle: '근거 지표 체크리스트',
			colMetric: '생체역학 지표',
			colObserved: '측정값',
			colThreshold: '판별 기준',
			colMet: '충족 여부',
			metYes: '일치',
			metNo: '미충족',
			disclaimer:
				'본 역추론 결과는 운동학적 지표 기반의 패턴 선별(Screening) 참고치이며, 의학적 확진이나 식약처(MFDS)/FDA 인허가 진단을 대체하지 않습니다. 정확한 질환 감별은 신경과·재활의학과·정형외과 전문의 진료가 필요합니다.'
		},
		correction: {
			sectionAria: '정상 보행 목표 궤적 및 교정 가이드',
			title: '정상 보행 목표 궤적 · 교정 가이드',
			subtitle: '정상 성인 목표(녹색 점선) 대비 변화량(Δ)',
			focusLeft: '기준하지: 좌측 (L)',
			focusRight: '기준하지: 우측 (R)',
			overallOptimal: '정상 궤적 범위',
			overallMild: '경도 교정 권장',
			overallPriority: '집중 궤적 교정 필요',
			colArea: '교정 영역',
			colCurrent: '현재 측정',
			colTarget: '정상 목표',
			colDelta: '목표 변화량 (Δ)',
			colGuide: '정상 궤적 도달 가이드',
			tipsHeading: '정상 보행 회복을 위한 핵심 재활 포인트',
			note: '※ 실제 교정 훈련·보조기(AFO/GRAFO) 처방은 반드시 재활의학과 전문의 및 물리치료사 평가 하에 단계적으로 진행하세요.'
		},
		trajectory: {
			sectionAria: '실시간 보행 궤적 그래프',
			title: '실시간 발·골반 궤적 (cm)',
			trackPointAria: '추적 기준점',
			toe: '발끝',
			ankle: '발목',
			modeAria: '궤적 보기 전환',
			loop: '궤적 루프',
			world: '공간 이동',
			com: '골반 CoM',
			xLoop: '골반 기준 전후 위치 (cm) — 앞쪽 +',
			yLevel: '지면 기준 높이 (cm)',
			yIncline: '경사면 기준 수직 높이 (cm)',
			yStairs: '계단면 기준 수직 높이 (cm)',
			xWorld: '수평 진행 거리 (cm)',
			yWorldLevel: '발끝 높이 (cm)',
			yWorldElev: '지면 절대 고도 (cm)',
			xCom: '골반 수평 흔들림 (cm)',
			yCom: '골반 상하 이동 (cm)',
			hintLoopToe: '녹색 점선: 정상 목표 궤적 · 화살표: 교정 방향',
			hintLoopAnkle: '녹색 점선: 정상 발목 목표 궤적',
			hintTerrain: '지형 표면 대비 수직 여유고 (cm)',
			comVert: '골반 상하:',
			comLat: '골반 수평:',
			leftLabel: '좌측',
			rightLabel: '우측'
		},
		waveform: {
			sectionAria: '실시간 보행 파형 그래프',
			title: '실시간 시계열 파형',
			tabsAria: '시계열 지표 선택',
			toe: '발끝 높이',
			knee: '무릎',
			hip: '고관절',
			ankle: '발목',
			com: '골반',
			obliquity: '골반 기울기',
			yToe: '발끝 높이 (cm)',
			yKnee: '무릎 각도 (°)',
			yHip: '고관절 각도 (°)',
			yAnkle: '발목 각도 (°)',
			yCom: '골반 이동 (cm)',
			yObliquity: '골반 기울기 (°)',
			curCom: '현재 골반 변위:',
			left: '좌측:',
			right: '우측:',
			mtcBand: '녹색 띠: 정상 MTC 1.2–2.0 cm · ',
			dragHint: '드래그로 프레임 동기화'
		},
		kinematics: {
			sectionAria: '임상 3관절 보행 주기 그래프',
			titleLevel: '임상 3관절 운동학 (Rancho Los Amigos 8단계 · 0–100% GC)',
			titleIncline: '임상 3관절 운동학 (오르막 경사 · 0–100% GC)',
			titleStairs: '임상 3관절 운동학 (McFadyen & Winter 계단 오르기 5단계 · 0–100% GC)',
			subLevel: '음영: 정상 참조 (±1SD) · 점선 세로: 실제 발끝 이지(L-TO / R-TO)',
			subIncline: '음영: 경사 참조(Lay 2006 · McIntosh 2006) · 점선 세로: L/R-TO',
			subStairs: '음영: 계단 참조(McFadyen & Winter 1988 · Riener 2002) · 점선 세로: L/R-TO',
			deviationToggle: '정상 교정 영역',
			cycleCount: '평균 주기:',
			leftShort: '좌',
			rightShort: '우',
			chartAria: '고관절 무릎 발목 동기화 차트',
			hipTitle: '고관절 (Hip Flexion / Extension)',
			kneeTitle: '무릎 관절 (Knee Flexion / Extension)',
			ankleTitle: '발목 관절 (Ankle Dorsi / Plantarflexion)',
			flexPos: '굴곡 +',
			extNeg: '신전 −',
			dorsiPos: '배측굴곡 +',
			plantarNeg: '저측굴곡 −',
			hoverHint: '그래프 위에 마우스를 올리면 3개 관절의 %GC 각도와 정상 참조값을 동시에 비교합니다.',
			hipShort: '고관절',
			kneeShort: '무릎',
			ankleShort: '발목',
			normShort: '정상',
			mtcTitle: '발끝 여유고 주기 (Foot Clearance)',
			mtcSubLevel: '정상 MTC 1.2–2.0 cm',
			mtcSubStairs: '계단면 기준 수직 여유고',
			mtcXLevel: '보행 주기 (% GC) · 녹색 구간: 중간 유각기(MSw)',
			mtcXStairs: '보행 주기 (% GC) · 파란 구간: 계단 모서리 통과(FCl)',
			mtcY: '발끝 높이 (cm)',
			mtcPeakLabel: '최대 수직 여유고:',
			mtcMidLabel: '중간 유각기 MTC:',
			refHeight: '기준 신장',
			cycloTitle: '관절 협응 루프 (Hip–Knee Cyclogram)',
			cycloSub: '점선: 정상 참조',
			cycloX: '고관절 각도 (신전 − / 굴곡 +)',
			cycloY: '무릎 각도 (°)',
			cycloDesc: '좌·우 루프의 면적·대칭성으로 무릎 강직, 과굴곡 보상, 협응 저하를 즉시 판별합니다.'
		},
		table: {
			sectionAria: '임상 시공간 및 ROM 리포트 표',
			title: '임상 시공간 · 관절 가동범위(ROM) 지표표',
			heightLabel: '신장',
			weightLabel: '체중',
			refLabel: '보정 · 참조 기준:',
			colMetric: '임상 지표',
			colLeftAll: '좌측 / 전체',
			colRight: '우측 (R)',
			colNorm: '정상 참조',
			colFlag: '판정',
			flagNormal: '정상 범위',
			flagLow: '감소',
			flagHigh: '증가',
			rowVertSpeedSlope: '수직 등반 속도 (m/s) · 경사각',
			rowSpeedLevel: '보행 속도 (m/s)',
			rowSpeedHoriz: '수평 전진 속도 (m/s)',
			rowCadence: '케이던스 (spm)',
			rowStride: '활보장 Stride (cm)',
			rowStep: '보폭 Step (cm)',
			rowStanceSwing: '입각기 / 유각기 (%)',
			rowSingleSupport: '단하지 지지기 (%)',
			rowDoubleSupport: '양하지 지지기 (%)',
			rowMtcLevel: '최소 발끝 여유고 MTC (cm)',
			rowMtcStairs: '최대 수직 여유고 (cm)',
			rowSi: '비대칭 지수 SI (%)',
			rowCv: '주기 변동계수 CV (%)',
			rowHipRom: '고관절 ROM (°)',
			rowKneeRom: '무릎 관절 ROM (°)',
			rowAnkleRom: '발목 관절 ROM (°)',
			rowTrunkLean: '체간 전방 숙임 (°)',
			normStairsLabel: '계단 오르기',
			normInclineLabel: '경사 오르기',
			normStairSurface: '계단면 기준',
			hofHeading: 'Hof (1996) 무차원 정규화 · 신체 부하:',
			hofLeg: '하지장 l₀',
			hofFr: 'Froude 수 Fr',
			hofNormRange: '정상 0.14–0.25',
			hofSpeed: '무차원 속도 v̂',
			hofStride: '무차원 활보장 ŝ',
			hofCadence: '무차원 케이던스 f̂',
			hofKneeLoad: '상대 슬관절 부하',
			hofKneeLoadTip: '이상 체중(BMI 22) 및 속도 1.35 m/s 대비 추정 상대 슬관절 부하 지수 (Messier 2014 · Browning & Kram 2007)',
			frontalHeading: '관상면(Frontal) 지표',
			frontalObliq: '골반 기울기 범위',
			frontalSway: '상체 좌우 흔들림',
			frontalStepWidth: '평균 보간 폭'
		},
		findings: {
			sectionAria: '임상 관찰 요약',
			title: '임상 관찰 요약',
			disclaimer:
				'본 시뮬레이터와 영상 분석 결과는 연구·교육·임상 보조 참고용이며, 식약처/FDA 인허가 의료기기 또는 확정 의학적 진단을 대체하지 않습니다. 실제 환자 적용 전 마커 기반 3D 보행 분석실 데이터와의 교차 검증이 필요합니다.'
		},
		modal: {
			title: '임상 기준 · 샘플 가이드',
			closeAria: '가이드 닫기',
			close: '닫기',
			tabsAria: '가이드 탭',
			tabClinical: '임상 기준·수식 검증',
			tabSample: '샘플 영상 가이드',
			secRancho: '1. Rancho Los Amigos 8단계 보행 주기',
			secStairs: '2. 계단 오르기 5단계 (McFadyen & Winter 1988)',
			secFormulas: '3. 생체역학 계산식 및 부호 규약',
			secRefs: '4. 참고 문헌',
			colAbbr: '약어',
			colName: '명칭',
			colTask: '기능 과제',
			colSpan: '구간 (% GC)',
			formulaSignTitle: '시상면 관절 부호 (ISB/Winter 규약):',
			formulaSignBody: '고관절·무릎 굴곡(+), 신전(−), 발목 배측굴곡(+), 저측굴곡(−), 체간 전방 숙임(+).',
			formulaEventTitle: '이벤트 검출 (Zeni + 지면 이지 하이브리드):',
			formulaEventBody: 'Initial Contact(HS)는 골반 기준 뒤꿈치 전방 최대점, Toe-Off(TO)는 적응형 지면 이지 전환점.',
			formulaMtcTitle: '최소 발끝 여유고 (MTC):',
			formulaMtcBody: '유각기 25–78%(중간 유각기) 구간에서 발끝 높이 극소값 평균(cm). 정상 성인 약 1.2–2.0 cm.',
			formulaSiTitle: '대칭성 지수 (Robinson SI):',
			formulaSiBody: '|L − R| / (0.5 × (|L| + |R|)) × 100 (%). 정상 성인 < 5%.',
			formulaFilterTitle: '신호 필터링:',
			formulaFilterBody: '2차 제로-위상 Butterworth 저역통과 필터 (filtfilt, 기본 5.5 Hz).',
			sampleSecRec: '1. 영상 촬영 권장 조건',
			rec1: '측면(Sagittal) 고정 카메라로 머리부터 발끝(신발)까지 전신이 들어오게 촬영합니다.',
			rec2: '최소 30fps 이상, 5~15초 길이로 4~6걸음 이상 포함되면 0–100% 주기 곡선이 안정화됩니다.',
			rec3: '정면(Frontal) 촬영 시 골반 기울기(Trendelenburg)·상체 흔들림·보간 폭 지표가 함께 표시됩니다.',
			rec4: '상단 입력란에 대상자 신장(cm)을 맞추면 속도(m/s)·보폭(cm)·MTC(cm)가 보정됩니다.',
			sampleSecData: '2. 보행 장애 공개 데이터셋',
			gavdDesc: '실제 임상·일상 환경의 파킨슨, 뇌졸중(편마비), 뇌성마비 등 RGB 보행 영상 URL 및 임상 라벨 모음.',
			gaitItDesc: '정상·파킨슨·편마비·가위보행·계족보행을 스튜디오 배경에서 중증도별로 촬영한 828개 측면 시퀀스.',
			sampleSecScript: '3. 프로젝트 내 GAVD 목록 조회 스크립트'
		}
	},
	en: {
		appTitle: 'GaitLab — Gait Disorder Trajectory Simulator',
		header: {
			language: 'Language',
			modeAria: 'Analysis mode',
			simulator: 'Simulation',
			upload: 'Video Upload',
			guideShort: 'Guide',
			guideFull: 'Clinical Guide',
			saveCsv: 'Export CSV'
		},
		controls: {
			patternAria: 'Gait disorder pattern',
			presetTabsAria: 'Gait pattern presets',
			age: 'Age',
			yearsUnit: 'yr',
			sexAria: 'Biological sex',
			male: 'M',
			female: 'F',
			height: 'Height',
			weight: 'Weight',
			bmiTooltip: 'KSSO / WHO Asia-Pacific BMI Classification',
			severity: 'Severity',
			modelLevel: 'Literature-grounded parametric model (Winter 2009 · Kadaba 1990 · Bovi 2011) · Use Video Upload for real patient clips',
			modelIncline: 'Literature-grounded incline ascent model (Lay 2006 · McIntosh 2006 · Leroux 2002)',
			modelStairs: 'Literature-grounded stair ascent model (McFadyen & Winter 1988 · Riener 2002 · Protopapadaki 2007)',
			terrain: 'Terrain',
			terrainAria: 'Terrain selection',
			level: 'Level',
			incline: 'Incline',
			stairs: 'Stairs',
			slopeAngle: 'Slope',
			riser: 'Riser',
			tread: 'Tread',
			pitchLabel: 'Pitch',
			standardStairs: 'Std. Stairs',
			thigh: 'Thigh',
			shank: 'Shank',
			footSize: 'Foot Size',
			legLength: 'Leg length',
			resetRatio: 'Reset Ratio'
		},
		upload: {
			sectionAria: 'Video upload and pose analysis',
			dropAria: 'Video file drop zone',
			readyTitle: 'Drop a walking video or select a file',
			doneTitle: 'Analyzed:',
			subtitle: 'On-device MediaPipe Pose (zero server upload · up to 20s) · Enter height (cm) for SI unit calibration.',
			cancel: 'Cancel',
			viewAria: 'Camera angle',
			viewAuto: 'Auto',
			viewSagittal: 'Side',
			viewFrontal: 'Front',
			viewPosterior: 'Back',
			viewOblique: 'Oblique',
			modelQualityAria: 'Model quality',
			pickVideo: 'Select Video',
			otherVideo: 'Change Video',
			samplesHeading: 'Real clinical & multi-angle samples (click to analyze)',
			samplesSub: 'Open-access real footage · MediaPipe 3D pose calibration',
			detectedAngle: 'Detected view:',
			world3dApplied: '· 3D anatomical projection active',
			lowVisibility: '· Detection rate',
			invalidFileError: 'Please choose an MP4, WebM, or MOV video file.',
			loadSampleError: 'Failed to load sample video.',
			extractError: 'Could not extract body landmarks. Please use a clear full-body walking clip.',
			cancelledStatus: 'Analysis cancelled.',
			preparingStatus: 'Preparing video...'
		},
		stage: {
			sectionAria: 'Gait analysis stage',
			title: 'Motion Stage',
			leftLegend: 'Left (L)',
			rightLegend: 'Right (R)',
			comLegend: 'Pelvis (CoM)',
			normalTargetLegend: 'Normal Target',
			layersAria: 'Visualization layers',
			skeleton: 'Skeleton',
			trails: 'Trails',
			angles: 'Joint Angles',
			normalTarget: 'Target',
			trailLenAria: 'Trail length',
			stance: 'Stance',
			swing: 'Swing',
			leftShort: 'L',
			rightShort: 'R',
			pelvicTilt: 'Pelvic Tilt',
			lumbarTrunk: 'Lumbar / Trunk',
			pelvis: 'Pelvis',
			lumbar: 'Lumbar',
			thigh: 'Thigh',
			hip: 'Hip',
			knee: 'Knee',
			ankle: 'Ankle',
			prevFrame: 'Previous frame',
			nextFrame: 'Next frame',
			play: 'Play',
			pause: 'Pause',
			seekAria: 'Seek gait frame',
			speedAria: 'Playback speed'
		},
		ribbon: {
			sectionAria: 'Gait event timeline',
			title: 'Gait Event Ribbon',
			legend: 'Thick bar = Stance, thin line = Swing · Click or drag to scrub',
			hsLegend: 'HS: Heel Strike',
			toLegend: 'TO: Toe Off',
			scrubberAria: 'Gait cycle timeline scrubber',
			left: 'Left',
			right: 'Right'
		},
		kpi: {
			sectionAria: 'Primary clinical gait metrics',
			speed: 'Gait Speed',
			horizSpeed: 'Horizontal Speed',
			verticalSpeed: 'Ascent',
			cadence: 'Cadence',
			norm: 'Norm',
			stanceRatio: 'Stance Ratio (L / R)',
			doubleSupport: 'Double support',
			normStairsDs: 'Stairs norm 20–36%',
			normInclineDs: 'Incline norm 18–32%',
			normLevelDs: 'Norm 18–22%',
			mtc: 'Min Toe Clearance MTC (L / R)',
			maxKneeFlex: 'Peak Knee Flexion (L / R)',
			stairClearNote: 'Nosing clearance · Norm 78–96°',
			inclineMtcNote: 'Incline norm 1.00–2.80 cm',
			levelMtcNote: 'Mid-swing norm 1.20–2.00 cm',
			symmetryIndex: 'Symmetry Index (SI)',
			cvNote: 'Stride CV'
		},
		inference: {
			sectionAria: 'Inverse gait disorder differential screening',
			title: 'Inverse Gait Disorder Screening',
			subVideo: 'Automated inference from measured kinematics',
			subSim: 'Blind kinematic inference',
			confHigh: 'High Confidence',
			confMed: 'Moderate Confidence',
			confLow: 'Low Confidence',
			fallHigh: 'High Fall Risk',
			fallMed: 'Moderate Fall Risk',
			fallLow: 'Low Fall Risk',
			gpsTitle: 'Baker et al. (2009) Gait Profile Score — Healthy adult ref < 7.0°',
			sideRight: 'Right affected suspected',
			sideLeft: 'Left affected suspected',
			sideBilateral: 'Bilateral pattern',
			sideNone: 'Symmetric / Normal',
			matchPct: 'Match',
			associatedHeading: 'Associated Conditions (Differential)',
			ewgsopTitle: 'Gait Speed Alert (EWGSOP2 ≤ 0.8 m/s):',
			ewgsopBody: 'Below threshold for severe sarcopenia and reduced independence.',
			awgsTitle: 'Gait Speed Notice (AWGS 2019 < 1.0 m/s):',
			awgsBody: 'Below the Asian Working Group low physical performance cutoff.',
			bmiNoteTitle: 'BMI Adjustment',
			bmiNoteBody: 'Speed and step-width norms were automatically adjusted.',
			kneeLoadPrefix: 'Estimated relative medial knee load factor:',
			recommendationLabel: 'Recommended follow-up:',
			top4Heading: 'Top 4 Differential Candidates (click to inspect)',
			speedNormLabel: 'Age/Sex speed norm',
			candidatesAria: 'Select differential candidate',
			checklistTitle: 'Criteria Checklist',
			colMetric: 'Biomechanical Metric',
			colObserved: 'Observed',
			colThreshold: 'Criterion',
			colMet: 'Status',
			metYes: 'Met',
			metNo: 'Not met',
			disclaimer:
				'This inverse inference is a kinematic screening reference and does not replace clinical diagnosis or MFDS/FDA-cleared medical devices. Consult neurology, physiatry, or orthopedics for formal evaluation.'
		},
		correction: {
			sectionAria: 'Normal target trajectory and correction guide',
			title: 'Normal Target Trajectory · Correction Guide',
			subtitle: 'Delta (Δ) vs healthy adult target (dashed emerald)',
			focusLeft: 'Focus limb: Left (L)',
			focusRight: 'Focus limb: Right (R)',
			overallOptimal: 'Within Normal Loop',
			overallMild: 'Minor Adjustment',
			overallPriority: 'Correction Priority',
			colArea: 'Target Domain',
			colCurrent: 'Current',
			colTarget: 'Normal Target',
			colDelta: 'Required Δ',
			colGuide: 'Path to Normal Trajectory',
			tipsHeading: 'Key Rehabilitation Pointers',
			note: 'Note: Perform corrective gait training or orthotic (AFO/GRAFO) prescriptions under physiatrist and physical therapist supervision.'
		},
		trajectory: {
			sectionAria: 'Real-time gait trajectory chart',
			title: 'Real-Time Foot & Pelvis Trajectory (cm)',
			trackPointAria: 'Tracked landmark',
			toe: 'Toe',
			ankle: 'Ankle',
			modeAria: 'Trajectory view',
			loop: 'Loop',
			world: 'World Path',
			com: 'Pelvis CoM',
			xLoop: 'AP Position vs Pelvis (cm) — Forward +',
			yLevel: 'Height above Ground (cm)',
			yIncline: 'Clearance above Slope (cm)',
			yStairs: 'Clearance above Steps (cm)',
			xWorld: 'Horizontal Progression (cm)',
			yWorldLevel: 'Toe Height (cm)',
			yWorldElev: 'World Elevation (cm)',
			xCom: 'Lateral Pelvis Sway (cm)',
			yCom: 'Vertical Pelvis Shift (cm)',
			hintLoopToe: 'Dashed green: target loop · Arrow: correction',
			hintLoopAnkle: 'Dashed green: normal ankle loop',
			hintTerrain: 'Perpendicular clearance above terrain (cm)',
			comVert: 'Pelvis vertical:',
			comLat: 'Pelvis lateral:',
			leftLabel: 'Left',
			rightLabel: 'Right'
		},
		waveform: {
			sectionAria: 'Real-time time-series waveform',
			title: 'Real-Time Time-Series Waveform',
			tabsAria: 'Waveform metric selector',
			toe: 'Toe H',
			knee: 'Knee',
			hip: 'Hip',
			ankle: 'Ankle',
			com: 'Pelvis',
			obliquity: 'Obliquity',
			yToe: 'Toe Height (cm)',
			yKnee: 'Knee Angle (°)',
			yHip: 'Hip Angle (°)',
			yAnkle: 'Ankle Angle (°)',
			yCom: 'Pelvis Shift (cm)',
			yObliquity: 'Pelvic Obliquity (°)',
			curCom: 'Pelvis displacement:',
			left: 'Left:',
			right: 'Right:',
			mtcBand: 'Green band: norm MTC 1.2–2.0 cm · ',
			dragHint: 'Drag to scrub frames'
		},
		kinematics: {
			sectionAria: 'Clinical 3-joint gait cycle charts',
			titleLevel: 'Clinical 3-Joint Kinematics (Rancho Los Amigos 8-Phase · 0–100% GC)',
			titleIncline: 'Clinical 3-Joint Kinematics (Uphill Incline · 0–100% GC)',
			titleStairs: 'Clinical 3-Joint Kinematics (McFadyen & Winter 5-Phase Stairs · 0–100% GC)',
			subLevel: 'Band: normal ref (±1SD) · Dashed vertical: L-TO / R-TO',
			subIncline: 'Band: incline ref (Lay 2006 · McIntosh 2006) · Dashed: L/R-TO',
			subStairs: 'Band: stair ref (McFadyen & Winter 1988 · Riener 2002) · Dashed: L/R-TO',
			deviationToggle: 'Deviation Guide',
			cycleCount: 'Averaged cycles:',
			leftShort: 'L',
			rightShort: 'R',
			chartAria: 'Synchronized hip, knee, and ankle charts',
			hipTitle: 'Hip (Flexion / Extension)',
			kneeTitle: 'Knee (Flexion / Extension)',
			ankleTitle: 'Ankle (Dorsi / Plantarflexion)',
			flexPos: 'Flex +',
			extNeg: 'Ext −',
			dorsiPos: 'Dorsi +',
			plantarNeg: 'Plantar −',
			hoverHint: 'Hover over the charts to compare all 3 joint angles and normative values at the same %GC.',
			hipShort: 'Hip',
			kneeShort: 'Knee',
			ankleShort: 'Ankle',
			normShort: 'Norm',
			mtcTitle: 'Foot Clearance Cycle (MTC)',
			mtcSubLevel: 'Normal MTC 1.2–2.0 cm',
			mtcSubStairs: 'Vertical clearance above step',
			mtcXLevel: 'Gait Cycle (% GC) · Green zone: Mid-Swing (MSw)',
			mtcXStairs: 'Gait Cycle (% GC) · Blue zone: Foot Clearance (FCl)',
			mtcY: 'Toe Height (cm)',
			mtcPeakLabel: 'Peak clearance:',
			mtcMidLabel: 'Mid-swing MTC:',
			refHeight: 'Height ref',
			cycloTitle: 'Hip–Knee Cyclogram',
			cycloSub: 'Dashed: normal ref',
			cycloX: 'Hip Angle (Ext − / Flex +)',
			cycloY: 'Knee Angle (°)',
			cycloDesc: 'Loop area and symmetry reveal stiff-knee gait, compensatory flexion, and coordination loss.'
		},
		table: {
			sectionAria: 'Clinical spatiotemporal and ROM table',
			title: 'Clinical Spatiotemporal · Joint ROM Table',
			heightLabel: 'Height',
			weightLabel: 'Weight',
			refLabel: 'calibrated · Ref:',
			colMetric: 'Clinical Metric',
			colLeftAll: 'Left / All',
			colRight: 'Right (R)',
			colNorm: 'Reference',
			colFlag: 'Status',
			flagNormal: 'Normal',
			flagLow: 'Low',
			flagHigh: 'High',
			rowVertSpeedSlope: 'Vertical Speed (m/s) · Slope',
			rowSpeedLevel: 'Gait Speed (m/s)',
			rowSpeedHoriz: 'Horizontal Speed (m/s)',
			rowCadence: 'Cadence (spm)',
			rowStride: 'Stride Length (cm)',
			rowStep: 'Step Length (cm)',
			rowStanceSwing: 'Stance / Swing (%)',
			rowSingleSupport: 'Single Support (%)',
			rowDoubleSupport: 'Double Support (%)',
			rowMtcLevel: 'Min Toe Clearance MTC (cm)',
			rowMtcStairs: 'Peak Vertical Clearance (cm)',
			rowSi: 'Symmetry Index SI (%)',
			rowCv: 'Stride Time CV (%)',
			rowHipRom: 'Hip ROM (°)',
			rowKneeRom: 'Knee ROM (°)',
			rowAnkleRom: 'Ankle ROM (°)',
			rowTrunkLean: 'Trunk Forward Lean (°)',
			normStairsLabel: 'Stair Ascent',
			normInclineLabel: 'Incline',
			normStairSurface: 'Step ref',
			hofHeading: 'Hof (1996) Dimensionless Scaling · Load:',
			hofLeg: 'Leg l₀',
			hofFr: 'Froude Fr',
			hofNormRange: 'Norm 0.14–0.25',
			hofSpeed: 'Dim. Speed v̂',
			hofStride: 'Dim. Stride ŝ',
			hofCadence: 'Dim. Cadence f̂',
			hofKneeLoad: 'Rel. Knee Load',
			hofKneeLoadTip: 'Estimated relative medial knee load vs ideal BMI 22 and 1.35 m/s (Messier 2014 · Browning & Kram 2007)',
			frontalHeading: 'Frontal Plane Metrics',
			frontalObliq: 'Pelvic obliquity range',
			frontalSway: 'Lateral trunk sway',
			frontalStepWidth: 'Mean step width'
		},
		findings: {
			sectionAria: 'Clinical observations summary',
			title: 'Clinical Observations',
			disclaimer:
				'This simulator and video analyzer are for research, education, and screening reference only. They do not replace MFDS/FDA-cleared medical devices or clinical diagnosis. Validate against 3D optical motion capture before patient use.'
		},
		modal: {
			title: 'Clinical Standards · Sample Guide',
			closeAria: 'Close guide',
			close: 'Close',
			tabsAria: 'Guide tabs',
			tabClinical: 'Standards & Formulas',
			tabSample: 'Sample Video Guide',
			secRancho: '1. Rancho Los Amigos 8-Phase Gait Cycle',
			secStairs: '2. 5-Phase Stair Ascent (McFadyen & Winter 1988)',
			secFormulas: '3. Biomechanical Formulas & Sign Convention',
			secRefs: '4. Key References',
			colAbbr: 'Code',
			colName: 'Phase',
			colTask: 'Task',
			colSpan: 'Window (% GC)',
			formulaSignTitle: 'Sagittal sign convention (ISB/Winter):',
			formulaSignBody: 'Hip & knee flexion (+), extension (−); ankle dorsiflexion (+), plantarflexion (−); trunk forward lean (+).',
			formulaEventTitle: 'Event detection (Zeni + liftoff hybrid):',
			formulaEventBody: 'Initial Contact (HS) uses anterior heel maximum relative to pelvis; Toe-Off (TO) uses adaptive ground-liftoff.',
			formulaMtcTitle: 'Minimum Toe Clearance (MTC):',
			formulaMtcBody: 'Mean local minimum toe height across 25–78% of swing. Healthy adult norm: 1.2–2.0 cm.',
			formulaSiTitle: 'Robinson Symmetry Index (SI):',
			formulaSiBody: '|L − R| / (0.5 × (|L| + |R|)) × 100 (%). Healthy adult norm < 5%.',
			formulaFilterTitle: 'Signal filtering:',
			formulaFilterBody: '2nd-order zero-phase Butterworth low-pass filter (filtfilt, default 5.5 Hz).',
			sampleSecRec: '1. Recommended Recording Conditions',
			rec1: 'Record full body head-to-toe with a fixed side-view (sagittal) camera.',
			rec2: 'Use ≥ 30 fps and 5–15 seconds (4–6+ strides) for stable 0–100% cycle curves.',
			rec3: 'Front-view clips automatically enable pelvic obliquity, lateral sway, and step width metrics.',
			rec4: 'Set subject height (cm) above to calibrate speed (m/s), stride (cm), and MTC (cm).',
			sampleSecData: '2. Public Gait Disorder Datasets',
			gavdDesc: 'Real-world clinical & everyday RGB walking video URLs with Parkinson’s, stroke, and CP labels.',
			gaitItDesc: '828 studio side-view sequences across normal, Parkinson’s, hemiplegic, scissoring, and steppage gait.',
			sampleSecScript: '3. Bundled GAVD Index Script'
		}
	},
	ja: {
		appTitle: 'GaitLab — 歩行障害軌跡解析シミュレーター',
		header: {
			language: '言語',
			modeAria: '解析モード',
			simulator: 'シミュレーション',
			upload: '動画解析',
			guideShort: 'ガイド',
			guideFull: '臨床基準・ガイド',
			saveCsv: 'CSV保存'
		},
		controls: {
			patternAria: '歩行障害パターン選択',
			presetTabsAria: '歩行パターンプリセット',
			age: '年齢',
			yearsUnit: '歳',
			sexAria: '性別',
			male: '男',
			female: '女',
			height: '身長',
			weight: '体重',
			bmiTooltip: 'KSSO / WHO アジア太平洋 BMI 分類',
			severity: '重症度',
			modelLevel: '文献ベース数理モデル (Winter 2009 · Kadaba 1990 · Bovi 2011) · 実動画解析は「動画解析」タブ',
			modelIncline: '文献ベース坂道歩行モデル (Lay 2006 · McIntosh 2006 · Leroux 2002)',
			modelStairs: '文献ベース階段昇段モデル (McFadyen & Winter 1988 · Riener 2002 · Protopapadaki 2007)',
			terrain: '地形環境',
			terrainAria: '地形環境選択',
			level: '平地',
			incline: '坂道',
			stairs: '階段',
			slopeAngle: '勾配角',
			riser: '蹴上げ',
			tread: '踏面',
			pitchLabel: '勾配',
			standardStairs: '標準階段',
			thigh: '大腿',
			shank: '下腿',
			footSize: '足サイズ',
			legLength: '下肢長',
			resetRatio: '標準比に戻す'
		},
		upload: {
			sectionAria: '動画アップロードと関節解析',
			dropAria: '動画ドロップ領域',
			readyTitle: '歩行動画をドラッグ＆ドロップまたは選択',
			doneTitle: '解析完了:',
			subtitle: 'ブラウザ内 MediaPipe Pose 解析（サーバー送信なし・最大20秒）· 身長(cm)でSI単位補正。',
			cancel: '中止',
			viewAria: '撮影方向',
			viewAuto: '自動',
			viewSagittal: '側面',
			viewFrontal: '正面',
			viewPosterior: '背面',
			viewOblique: '斜め',
			modelQualityAria: 'モデル品質',
			pickVideo: '動画を選択',
			otherVideo: '別の動画',
			samplesHeading: '実臨床・多角度サンプル動画（クリックで解析）',
			samplesSub: 'オープンライセンス実写映像 · MediaPipe 3D 姿勢補正',
			detectedAngle: '検出角度:',
			world3dApplied: '· 3D解剖学座標補正を適用',
			lowVisibility: '· 関節検出率',
			invalidFileError: 'MP4・WebM・MOV などの動画ファイルを選択してください。',
			loadSampleError: 'サンプル動画の読み込みに失敗しました。',
			extractError: '関節を抽出できませんでした。全身が映る動画を使用してください。',
			cancelledStatus: '解析をキャンセルしました。',
			preparingStatus: '動画を準備中...'
		},
		stage: {
			sectionAria: '歩行解析ステージ',
			title: 'モーションステージ',
			leftLegend: '左脚 (L)',
			rightLegend: '右脚 (R)',
			comLegend: '骨盤 (CoM)',
			normalTargetLegend: '正常目標',
			layersAria: '表示レイヤー',
			skeleton: '骨格',
			trails: '軌跡残像',
			angles: '関節角度',
			normalTarget: '目標軌跡',
			trailLenAria: '軌跡の長さ',
			stance: '立脚期',
			swing: '遊脚期',
			leftShort: '左',
			rightShort: '右',
			pelvicTilt: '骨盤傾斜',
			lumbarTrunk: '腰部・体幹',
			pelvis: '骨盤',
			lumbar: '腰部',
			thigh: '大腿',
			hip: '股関節',
			knee: '膝関節',
			ankle: '足関節',
			prevFrame: '前フレーム',
			nextFrame: '次フレーム',
			play: '再生',
			pause: '停止',
			seekAria: 'フレーム移動',
			speedAria: '再生速度'
		},
		ribbon: {
			sectionAria: '歩行イベントタイムライン',
			title: '歩行イベントリボン',
			legend: '太線 = 立脚期 (Stance)、細線 = 遊脚期 (Swing) · クリック／ドラッグで移動',
			hsLegend: 'HS: 踵接地',
			toLegend: 'TO: つま先離地',
			scrubberAria: '歩行周期スクラバー',
			left: '左脚',
			right: '右脚'
		},
		kpi: {
			sectionAria: '主要臨床歩行指標',
			speed: '歩行速度',
			horizSpeed: '水平速度',
			verticalSpeed: '上昇速度',
			cadence: 'ケイデンス',
			norm: '基準',
			stanceRatio: '立脚期比率 (左 / 右)',
			doubleSupport: '両脚支持期',
			normStairsDs: '階段基準 20–36%',
			normInclineDs: '坂道基準 18–32%',
			normLevelDs: '基準 18–22%',
			mtc: '最小つま先クリアランス MTC (左 / 右)',
			maxKneeFlex: '最大膝屈曲 (左 / 右)',
			stairClearNote: '段鼻通過 · 基準 78–96°',
			inclineMtcNote: '坂道基準 1.00–2.80 cm',
			levelMtcNote: '遊脚中期基準 1.20–2.00 cm',
			symmetryIndex: '左右非対称指数 (SI)',
			cvNote: '変動係数 CV'
		},
		inference: {
			sectionAria: '逆推論・歩行障害鑑別スクリーニング',
			title: '逆推論 歩行障害鑑別解析',
			subVideo: '実測指標から自動推論',
			subSim: '運動学ブラインド逆推論',
			confHigh: '信頼度 高',
			confMed: '信頼度 中',
			confLow: '信頼度 低',
			fallHigh: '転倒リスク 高',
			fallMed: '転倒リスク 中',
			fallLow: '転倒リスク 低',
			gpsTitle: 'Baker et al. (2009) Gait Profile Score — 健常成人基準 < 7.0°',
			sideRight: '右側患肢の疑い',
			sideLeft: '左側患肢の疑い',
			sideBilateral: '両側性パターン',
			sideNone: '対称・正常',
			matchPct: '一致度',
			associatedHeading: '関連が疑われる疾患（鑑別対象）',
			ewgsopTitle: '歩行速度警告 (EWGSOP2 ≤ 0.8 m/s):',
			ewgsopBody: '重症サルコペニアおよび自立度低下の基準値以下です。',
			awgsTitle: '歩行速度注意 (AWGS 2019 < 1.0 m/s):',
			awgsBody: 'アジア人サルコペニア身体機能低下の基準未満です。',
			bmiNoteTitle: 'BMI補正案内',
			bmiNoteBody: '速度・歩隔の正常基準を自動補正しました。',
			kneeLoadPrefix: '推定相対膝関節負荷指数:',
			recommendationLabel: '推奨評価:',
			top4Heading: '上位4つの鑑別候補（クリックで比較）',
			speedNormLabel: '年齢・性別基準速度',
			candidatesAria: '鑑別候補選択',
			checklistTitle: '根拠指標チェックリスト',
			colMetric: '生体力学指標',
			colObserved: '実測値',
			colThreshold: '判定基準',
			colMet: '一致',
			metYes: '該当',
			metNo: '非該当',
			disclaimer:
				'本結果は運動学的指標に基づくスクリーニング参考値であり、確定診断や承認医療機器の代替にはなりません。正確な鑑別は神経内科・リハビリテーション科・整形外科を受診してください。'
		},
		correction: {
			sectionAria: '正常目標軌跡・矯正ガイド',
			title: '正常歩行目標軌跡・矯正ガイド',
			subtitle: '健常成人目標（緑破線）との差分（Δ）',
			focusLeft: '対象下肢: 左脚 (L)',
			focusRight: '対象下肢: 右脚 (R)',
			overallOptimal: '正常軌跡範囲',
			overallMild: '軽度調整を推奨',
			overallPriority: '重点矯正が必要',
			colArea: '評価領域',
			colCurrent: '現在値',
			colTarget: '正常目標',
			colDelta: '目標変化量 (Δ)',
			colGuide: '正常軌跡へのガイド',
			tipsHeading: '正常歩行回復のためのリハビリ指針',
			note: '※ 実際の矯正訓練や装具(AFO/GRAFO)処方は必ず専門医・理学療法士の評価下で実施してください。'
		},
		trajectory: {
			sectionAria: 'リアルタイム歩行軌跡グラフ',
			title: 'リアルタイム足部・骨盤軌跡 (cm)',
			trackPointAria: '追跡部位',
			toe: 'つま先',
			ankle: '足首',
			modeAria: '表示切替',
			loop: '軌跡ループ',
			world: '空間移動',
			com: '骨盤 CoM',
			xLoop: '骨盤基準 前後位置 (cm) — 前方 +',
			yLevel: '床面からの高さ (cm)',
			yIncline: '坂道表面からの高さ (cm)',
			yStairs: '階段面からの高さ (cm)',
			xWorld: '水平進行距離 (cm)',
			yWorldLevel: 'つま先高さ (cm)',
			yWorldElev: '絶対高度 (cm)',
			xCom: '骨盤左右揺れ (cm)',
			yCom: '骨盤上下動 (cm)',
			hintLoopToe: '緑破線: 正常目標 · 矢印: 矯正方向',
			hintLoopAnkle: '緑破線: 正常足首軌跡',
			hintTerrain: '地形表面に対するクリアランス (cm)',
			comVert: '骨盤上下:',
			comLat: '骨盤左右:',
			leftLabel: '左脚',
			rightLabel: '右脚'
		},
		waveform: {
			sectionAria: 'リアルタイム時系列波形',
			title: 'リアルタイム時系列波形',
			tabsAria: '波形指標選択',
			toe: 'つま先高',
			knee: '膝関節',
			hip: '股関節',
			ankle: '足関節',
			com: '骨盤',
			obliquity: '骨盤傾斜',
			yToe: 'つま先高さ (cm)',
			yKnee: '膝角度 (°)',
			yHip: '股関節角度 (°)',
			yAnkle: '足関節角度 (°)',
			yCom: '骨盤変位 (cm)',
			yObliquity: '骨盤傾斜角 (°)',
			curCom: '現在骨盤変位:',
			left: '左脚:',
			right: '右脚:',
			mtcBand: '緑帯: 正常 MTC 1.2–2.0 cm · ',
			dragHint: 'ドラッグでフレーム同期'
		},
		kinematics: {
			sectionAria: '臨床3関節歩行周期グラフ',
			titleLevel: '臨床3関節運動学 (Rancho Los Amigos 8相 · 0–100% GC)',
			titleIncline: '臨床3関節運動学 (坂道昇り · 0–100% GC)',
			titleStairs: '臨床3関節運動学 (McFadyen & Winter 階段5相 · 0–100% GC)',
			subLevel: '網掛け: 正常参照 (±1SD) · 破線: L-TO / R-TO',
			subIncline: '網掛け: 坂道参照 (Lay 2006 · McIntosh 2006) · 破線: L/R-TO',
			subStairs: '網掛け: 階段参照 (McFadyen & Winter 1988 · Riener 2002) · 破線: L/R-TO',
			deviationToggle: '逸脱ガイド',
			cycleCount: '平均周期:',
			leftShort: '左',
			rightShort: '右',
			chartAria: '股関節・膝・足関節同期チャート',
			hipTitle: '股関節 (屈曲 / 伸展)',
			kneeTitle: '膝関節 (屈曲 / 伸展)',
			ankleTitle: '足関節 (背屈 / 底屈)',
			flexPos: '屈曲 +',
			extNeg: '伸展 −',
			dorsiPos: '背屈 +',
			plantarNeg: '底屈 −',
			hoverHint: 'グラフにカーソルを合わせると同一 %GC の3関節角度と正常値を比較できます。',
			hipShort: '股関節',
			kneeShort: '膝',
			ankleShort: '足関節',
			normShort: '正常',
			mtcTitle: 'つま先クリアランス周期 (MTC)',
			mtcSubLevel: '正常 MTC 1.2–2.0 cm',
			mtcSubStairs: '段面からの垂直クリアランス',
			mtcXLevel: '歩行周期 (% GC) · 緑帯: 遊脚中期 (MSw)',
			mtcXStairs: '歩行周期 (% GC) · 青帯: 足部通過 (FCl)',
			mtcY: 'つま先高さ (cm)',
			mtcPeakLabel: '最大クリアランス:',
			mtcMidLabel: '遊脚中期 MTC:',
			refHeight: '基準身長',
			cycloTitle: '関節協調ループ (Hip–Knee Cyclogram)',
			cycloSub: '破線: 正常参照',
			cycloX: '股関節角度 (伸展 − / 屈曲 +)',
			cycloY: '膝角度 (°)',
			cycloDesc: '左右ループの面積・対称性から膝硬直や過屈曲代償、協調性低下を把握できます。'
		},
		table: {
			sectionAria: '臨床時空間・ROM指標表',
			title: '臨床時空間・関節可動域(ROM) 指標表',
			heightLabel: '身長',
			weightLabel: '体重',
			refLabel: '補正 · 参照基準:',
			colMetric: '臨床指標',
			colLeftAll: '左 / 全体',
			colRight: '右 (R)',
			colNorm: '正常参照',
			colFlag: '判定',
			flagNormal: '正常範囲',
			flagLow: '低下',
			flagHigh: '増加',
			rowVertSpeedSlope: '垂直上昇速度 (m/s)・勾配角',
			rowSpeedLevel: '歩行速度 (m/s)',
			rowSpeedHoriz: '水平進行速度 (m/s)',
			rowCadence: 'ケイデンス (spm)',
			rowStride: 'ストライド長 (cm)',
			rowStep: 'ステップ長 (cm)',
			rowStanceSwing: '立脚期 / 遊脚期 (%)',
			rowSingleSupport: '単脚支持期 (%)',
			rowDoubleSupport: '両脚支持期 (%)',
			rowMtcLevel: '最小つま先余裕高 MTC (cm)',
			rowMtcStairs: '最大垂直余裕高 (cm)',
			rowSi: '非対称指数 SI (%)',
			rowCv: '周期変動係数 CV (%)',
			rowHipRom: '股関節 ROM (°)',
			rowKneeRom: '膝関節 ROM (°)',
			rowAnkleRom: '足関節 ROM (°)',
			rowTrunkLean: '体幹前傾角 (°)',
			normStairsLabel: '階段昇段',
			normInclineLabel: '坂道歩行',
			normStairSurface: '段面基準',
			hofHeading: 'Hof (1996) 無次元正規化・負荷指標:',
			hofLeg: '下肢長 l₀',
			hofFr: 'Froude数 Fr',
			hofNormRange: '正常 0.14–0.25',
			hofSpeed: '無次元速度 v̂',
			hofStride: '無次元ストライド ŝ',
			hofCadence: '無次元ケイデンス f̂',
			hofKneeLoad: '相対膝関節負荷',
			hofKneeLoadTip: '理想体重(BMI 22)・速度 1.35 m/s 比の推定相対膝負荷指数 (Messier 2014 · Browning & Kram 2007)',
			frontalHeading: '前額面(Frontal)指標',
			frontalObliq: '骨盤傾斜範囲',
			frontalSway: '体幹左右揺れ',
			frontalStepWidth: '平均歩隔'
		},
		findings: {
			sectionAria: '臨床観察サマリー',
			title: '臨床観察サマリー',
			disclaimer:
				'本シミュレーターおよび動画解析結果は研究・教育・補助スクリーニング目的であり、医療機器または確定診断を代替しません。臨床適用前に3D光学式モーションキャプチャとの交差検証が必要です。'
		},
		modal: {
			title: '臨床基準・サンプルガイド',
			closeAria: 'ガイドを閉じる',
			close: '閉じる',
			tabsAria: 'ガイドタブ',
			tabClinical: '臨床基準・数式',
			tabSample: 'サンプル動画ガイド',
			secRancho: '1. Rancho Los Amigos 8相歩行周期',
			secStairs: '2. 階段昇段 5相 (McFadyen & Winter 1988)',
			secFormulas: '3. 生体力学計算式と符号規約',
			secRefs: '4. 参考文献',
			colAbbr: '略語',
			colName: '名称',
			colTask: '機能課題',
			colSpan: '区間 (% GC)',
			formulaSignTitle: '矢状面角度符号 (ISB/Winter):',
			formulaSignBody: '股関節・膝屈曲(+)、伸展(−)、足関節背屈(+)、底屈(−)、体幹前傾(+)。',
			formulaEventTitle: 'イベント検出 (Zeni + 離地ハイブリッド):',
			formulaEventBody: '踵接地(HS)は骨盤基準の踵前方最大点、離地(TO)は適応型床面離地判定を使用。',
			formulaMtcTitle: '最小つま先クリアランス (MTC):',
			formulaMtcBody: '遊脚期 25–78% のつま先高さ極小値の平均(cm)。健常成人基準 1.2–2.0 cm。',
			formulaSiTitle: '対称性指数 (Robinson SI):',
			formulaSiBody: '|L − R| / (0.5 × (|L| + |R|)) × 100 (%)。健常成人基準 < 5%。',
			formulaFilterTitle: '信号フィルタリング:',
			formulaFilterBody: '2次ゼロ位相 Butterworth ローパスフィルタ (filtfilt, 既定 5.5 Hz)。',
			sampleSecRec: '1. 推奨撮影条件',
			rec1: '固定カメラで側面(Sagittal)から頭からつま先まで全身が映るように撮影してください。',
			rec2: '30fps以上、5〜15秒(4〜6歩以上)で 0–100% 周期曲線が安定します。',
			rec3: '正面映像では骨盤傾斜・体幹左右揺れ・歩隔指標も併せて算出します。',
			rec4: '身長(cm)を入力すると速度(m/s)・歩幅(cm)・MTC(cm)が補正されます。',
			sampleSecData: '2. 公開歩行障害データセット',
			gavdDesc: 'パーキンソン病・脳卒中・脳性麻痺などの実環境歩行動画URLと臨床ラベル集。',
			gaitItDesc: '正常・パーキンソン・片麻痺・はさみ足・鶏歩の828側面シーケンス。',
			sampleSecScript: '3. GAVDインデックス取得スクリプト'
		}
	},
	zh: {
		appTitle: 'GaitLab — 步态障碍轨迹分析模拟器',
		header: {
			language: '语言',
			modeAria: '分析模式',
			simulator: '模拟',
			upload: '视频上传',
			guideShort: '指南',
			guideFull: '临床标准 · 指南',
			saveCsv: '导出 CSV'
		},
		controls: {
			patternAria: '步态障碍模式选择',
			presetTabsAria: '步态模式预设',
			age: '年龄',
			yearsUnit: '岁',
			sexAria: '性别',
			male: '男',
			female: '女',
			height: '身高',
			weight: '体重',
			bmiTooltip: 'KSSO / WHO 亚太地区 BMI 分类标准',
			severity: '严重度',
			modelLevel: '基于文献的参数化模型 (Winter 2009 · Kadaba 1990 · Bovi 2011) · 真实视频分析请切换至“视频上传”',
			modelIncline: '基于文献的上坡模型 (Lay 2006 · McIntosh 2006 · Leroux 2002)',
			modelStairs: '基于文献的上楼模型 (McFadyen & Winter 1988 · Riener 2002 · Protopapadaki 2007)',
			terrain: '地形环境',
			terrainAria: '地形选择',
			level: '平地',
			incline: '上坡',
			stairs: '上楼',
			slopeAngle: '坡度角',
			riser: '踢面高',
			tread: '踏面宽',
			pitchLabel: '倾角',
			standardStairs: '标准楼梯',
			thigh: '大腿',
			shank: '小腿',
			footSize: '鞋码脚长',
			legLength: '下肢长',
			resetRatio: '恢复标准比例'
		},
		upload: {
			sectionAria: '视频上传与姿态分析',
			dropAria: '视频拖拽区域',
			readyTitle: '拖拽步态视频至此或选择文件',
			doneTitle: '分析完成:',
			subtitle: '浏览器本地 MediaPipe Pose 推理（零上传 · 最长20秒）· 输入身高(cm)进行 SI 单位标定。',
			cancel: '取消',
			viewAria: '拍摄视角',
			viewAuto: '自动',
			viewSagittal: '侧面',
			viewFrontal: '正面',
			viewPosterior: '背面',
			viewOblique: '斜向',
			modelQualityAria: '模型精度',
			pickVideo: '选择视频',
			otherVideo: '更换视频',
			samplesHeading: '真实临床与多角度示例视频（点击即析）',
			samplesSub: '开源真实拍摄视频 · MediaPipe 3D 解剖坐标标定',
			detectedAngle: '检测视角:',
			world3dApplied: '· 已启用 3D 解剖坐标校正',
			lowVisibility: '· 检出率',
			invalidFileError: '请选择 MP4、WebM 或 MOV 格式的视频文件。',
			loadSampleError: '示例视频加载失败。',
			extractError: '未能提取人体关键点，请使用全身清晰可见的视频。',
			cancelledStatus: '已取消分析。',
			preparingStatus: '正在准备视频...'
		},
		stage: {
			sectionAria: '步态分析舞台',
			title: '动作舞台',
			leftLegend: '左侧 (L)',
			rightLegend: '右侧 (R)',
			comLegend: '骨盆 (CoM)',
			normalTargetLegend: '正常目标',
			layersAria: '显示图层',
			skeleton: '骨架',
			trails: '轨迹残影',
			angles: '关节角度',
			normalTarget: '目标轨迹',
			trailLenAria: '轨迹时长',
			stance: '支撑期',
			swing: '摆动期',
			leftShort: '左',
			rightShort: '右',
			pelvicTilt: '骨盆倾斜',
			lumbarTrunk: '腰部 / 躯干',
			pelvis: '骨盆',
			lumbar: '腰部',
			thigh: '大腿',
			hip: '髋关节',
			knee: '膝关节',
			ankle: '踝关节',
			prevFrame: '上一帧',
			nextFrame: '下一帧',
			play: '播放',
			pause: '暂停',
			seekAria: '跳转帧',
			speedAria: '播放速度'
		},
		ribbon: {
			sectionAria: '步态事件时间轴',
			title: '步态事件时间带',
			legend: '粗条 = 支撑期 (Stance)，细线 = 摆动期 (Swing) · 点击/拖动跳转',
			hsLegend: 'HS: 足跟着地',
			toLegend: 'TO: 足尖离地',
			scrubberAria: '步态周期进度条',
			left: '左侧',
			right: '右侧'
		},
		kpi: {
			sectionAria: '核心临床步态指标',
			speed: '步速',
			horizSpeed: '水平速度',
			verticalSpeed: '上升速度',
			cadence: '步频',
			norm: '参考',
			stanceRatio: '支撑期占比 (左 / 右)',
			doubleSupport: '双支撑期',
			normStairsDs: '楼梯参考 20–36%',
			normInclineDs: '上坡参考 18–32%',
			normLevelDs: '参考 18–22%',
			mtc: '最小足尖离地高度 MTC (左 / 右)',
			maxKneeFlex: '最大屈膝角 (左 / 右)',
			stairClearNote: '跨越踏步沿 · 参考 78–96°',
			inclineMtcNote: '上坡参考 1.00–2.80 cm',
			levelMtcNote: '摆动中期参考 1.20–2.00 cm',
			symmetryIndex: '左右不对称指数 (SI)',
			cvNote: '变异系数 CV'
		},
		inference: {
			sectionAria: '逆向步态障碍鉴别筛查',
			title: '逆向步态障碍鉴别分析',
			subVideo: '基于实测指标自动推断',
			subSim: '运动学盲测逆向推断',
			confHigh: '置信度 高',
			confMed: '置信度 中',
			confLow: '置信度 低',
			fallHigh: '跌倒风险 高',
			fallMed: '跌倒风险 中',
			fallLow: '跌倒风险 低',
			gpsTitle: 'Baker et al. (2009) 步态轮廓评分 (GPS) — 健康成人参考 < 7.0°',
			sideRight: '疑似右侧受累',
			sideLeft: '疑似左侧受累',
			sideBilateral: '双侧模式',
			sideNone: '对称 / 正常',
			matchPct: '匹配度',
			associatedHeading: '关联疑似疾病（鉴别方向）',
			ewgsopTitle: '步速警戒 (EWGSOP2 ≤ 0.8 m/s):',
			ewgsopBody: '低于重度肌少症与功能独立性下降阈值。',
			awgsTitle: '步速提示 (AWGS 2019 < 1.0 m/s):',
			awgsBody: '低于亚洲肌少症躯体功能低下筛查阈值。',
			bmiNoteTitle: 'BMI 校正提示',
			bmiNoteBody: '已自动调整步速与步宽参考范围。',
			kneeLoadPrefix: '估算相对膝关节负荷指数:',
			recommendationLabel: '建议评估:',
			top4Heading: '前 4 项鉴别候选（点击对比依据）',
			speedNormLabel: '年龄/性别参考步速',
			candidatesAria: '选择鉴别候选',
			checklistTitle: '依据指标清单',
			colMetric: '生物力学指标',
			colObserved: '实测值',
			colThreshold: '判定标准',
			colMet: '符合',
			metYes: '符合',
			metNo: '未符合',
			disclaimer:
				'本结果仅基于运动学指标用于模式筛查与教学参考，不构成医疗诊断或替代获批医疗器械。请咨询神经内科、康复医学科或骨科医师进行确诊。'
		},
		correction: {
			sectionAria: '正常目标轨迹与矫正指南',
			title: '正常步态目标轨迹 · 矫正指南',
			subtitle: '相对健康成人目标（绿色虚线）的变化量 (Δ)',
			focusLeft: '参考下肢: 左侧 (L)',
			focusRight: '参考下肢: 右侧 (R)',
			overallOptimal: '处于正常轨迹',
			overallMild: '建议轻度调整',
			overallPriority: '需重点矫正',
			colArea: '矫正维度',
			colCurrent: '当前实测',
			colTarget: '正常目标',
			colDelta: '目标差值 (Δ)',
			colGuide: '趋近正常轨迹建议',
			tipsHeading: '恢复正常步态的康复要点',
			note: '※ 实际步态矫正训练及矫形器(AFO/GRAFO)处方须在康复医师与治疗师指导下进行。'
		},
		trajectory: {
			sectionAria: '实时步态轨迹图',
			title: '实时足部与骨盆轨迹 (cm)',
			trackPointAria: '追踪点',
			toe: '足尖',
			ankle: '踝部',
			modeAria: '轨迹视图',
			loop: '轨迹闭环',
			world: '空间位移',
			com: '骨盆 CoM',
			xLoop: '相对骨盆前后位置 (cm) — 向前 +',
			yLevel: '离地高度 (cm)',
			yIncline: '相对坡面高度 (cm)',
			yStairs: '相对台阶高度 (cm)',
			xWorld: '水平行进距离 (cm)',
			yWorldLevel: '足尖高度 (cm)',
			yWorldElev: '绝对高程 (cm)',
			xCom: '骨盆左右晃动 (cm)',
			yCom: '骨盆上下起伏 (cm)',
			hintLoopToe: '绿色虚线: 正常目标 · 箭头: 矫正方向',
			hintLoopAnkle: '绿色虚线: 正常踝轨迹',
			hintTerrain: '相对地形表面的垂直间隙 (cm)',
			comVert: '骨盆垂直:',
			comLat: '骨盆横向:',
			leftLabel: '左侧',
			rightLabel: '右侧'
		},
		waveform: {
			sectionAria: '实时时间序列波形',
			title: '实时时间序列波形',
			tabsAria: '波形指标选择',
			toe: '足尖高',
			knee: '膝关节',
			hip: '髋关节',
			ankle: '踝关节',
			com: '骨盆',
			obliquity: '骨盆倾斜',
			yToe: '足尖高度 (cm)',
			yKnee: '膝角度 (°)',
			yHip: '髋角度 (°)',
			yAnkle: '踝角度 (°)',
			yCom: '骨盆位移 (cm)',
			yObliquity: '骨盆倾斜角 (°)',
			curCom: '当前骨盆位移:',
			left: '左侧:',
			right: '右侧:',
			mtcBand: '绿色带: 正常 MTC 1.2–2.0 cm · ',
			dragHint: '拖动同步帧'
		},
		kinematics: {
			sectionAria: '临床三关节步态周期曲线',
			titleLevel: '临床三关节运动学 (Rancho Los Amigos 8期 · 0–100% GC)',
			titleIncline: '临床三关节运动学 (上坡 · 0–100% GC)',
			titleStairs: '临床三关节运动学 (McFadyen & Winter 上楼5期 · 0–100% GC)',
			subLevel: '阴影: 正常参考 (±1SD) · 虚线: L-TO / R-TO',
			subIncline: '阴影: 上坡参考 (Lay 2006 · McIntosh 2006) · 虚线: L/R-TO',
			subStairs: '阴影: 楼梯参考 (McFadyen & Winter 1988 · Riener 2002) · 虚线: L/R-TO',
			deviationToggle: '偏差引导',
			cycleCount: '平均周期:',
			leftShort: '左',
			rightShort: '右',
			chartAria: '髋膝踝同步曲线图',
			hipTitle: '髋关节 (屈曲 / 伸展)',
			kneeTitle: '膝关节 (屈曲 / 伸展)',
			ankleTitle: '踝关节 (背屈 / 跖屈)',
			flexPos: '屈曲 +',
			extNeg: '伸展 −',
			dorsiPos: '背屈 +',
			plantarNeg: '跖屈 −',
			hoverHint: '将鼠标悬停于曲线上可同步对比同一 %GC 下三关节角度与正常参考值。',
			hipShort: '髋关节',
			kneeShort: '膝',
			ankleShort: '踝关节',
			normShort: '参考',
			mtcTitle: '足尖离地周期 (MTC)',
			mtcSubLevel: '正常 MTC 1.2–2.0 cm',
			mtcSubStairs: '相对踏步面的垂直间隙',
			mtcXLevel: '步态周期 (% GC) · 绿区: 摆动中期 (MSw)',
			mtcXStairs: '步态周期 (% GC) · 蓝区: 足部通过 (FCl)',
			mtcY: '足尖高度 (cm)',
			mtcPeakLabel: '最大垂直间隙:',
			mtcMidLabel: '摆动中期 MTC:',
			refHeight: '参考身高',
			cycloTitle: '髋–膝协同环 (Cyclogram)',
			cycloSub: '虚线: 正常参考',
			cycloX: '髋角度 (伸展 − / 屈曲 +)',
			cycloY: '膝角度 (°)',
			cycloDesc: '通过左右闭环面积与对称性直观判断僵直膝、过屈代偿及协调性下降。'
		},
		table: {
			sectionAria: '临床时空与ROM指标表',
			title: '临床时空 · 关节活动度 (ROM) 指标表',
			heightLabel: '身高',
			weightLabel: '体重',
			refLabel: '标定 · 参考:',
			colMetric: '临床指标',
			colLeftAll: '左侧 / 总体',
			colRight: '右侧 (R)',
			colNorm: '参考范围',
			colFlag: '判定',
			flagNormal: '正常范围',
			flagLow: '偏低',
			flagHigh: '偏高',
			rowVertSpeedSlope: '垂直爬升速度 (m/s) · 坡角',
			rowSpeedLevel: '步速 (m/s)',
			rowSpeedHoriz: '水平速度 (m/s)',
			rowCadence: '步频 (spm)',
			rowStride: '步幅 Stride (cm)',
			rowStep: '步长 Step (cm)',
			rowStanceSwing: '支撑期 / 摆动期 (%)',
			rowSingleSupport: '单支撑期 (%)',
			rowDoubleSupport: '双支撑期 (%)',
			rowMtcLevel: '最小足尖高度 MTC (cm)',
			rowMtcStairs: '最大垂直间隙 (cm)',
			rowSi: '不对称指数 SI (%)',
			rowCv: '周期变异系数 CV (%)',
			rowHipRom: '髋关节 ROM (°)',
			rowKneeRom: '膝关节 ROM (°)',
			rowAnkleRom: '踝关节 ROM (°)',
			rowTrunkLean: '躯干前倾 (°)',
			normStairsLabel: '上楼',
			normInclineLabel: '上坡',
			normStairSurface: '踏步参考',
			hofHeading: 'Hof (1996) 无量纲归一化 · 身体负荷:',
			hofLeg: '下肢长 l₀',
			hofFr: '弗劳德数 Fr',
			hofNormRange: '参考 0.14–0.25',
			hofSpeed: '无量纲速度 v̂',
			hofStride: '无量纲步幅 ŝ',
			hofCadence: '无量纲步频 f̂',
			hofKneeLoad: '相对膝负荷',
			hofKneeLoadTip: '相对理想体重(BMI 22)与 1.35 m/s 的估算相对膝负荷指数 (Messier 2014 · Browning & Kram 2007)',
			frontalHeading: '冠状面 (Frontal) 指标',
			frontalObliq: '骨盆倾斜范围',
			frontalSway: '躯干左右晃动',
			frontalStepWidth: '平均步宽'
		},
		findings: {
			sectionAria: '临床观察摘要',
			title: '临床观察摘要',
			disclaimer:
				'本模拟器及视频分析结果仅用于科研、教学与辅助筛查参考，不替代获批医疗器械或临床确诊。实际临床应用前需与光学 3D 动捕系统交叉验证。'
		},
		modal: {
			title: '临床标准 · 示例指南',
			closeAria: '关闭指南',
			close: '关闭',
			tabsAria: '指南标签',
			tabClinical: '临床标准 · 公式',
			tabSample: '示例视频指南',
			secRancho: '1. Rancho Los Amigos 8 期步态周期',
			secStairs: '2. 上楼 5 期 (McFadyen & Winter 1988)',
			secFormulas: '3. 生物力学公式与符号约定',
			secRefs: '4. 核心参考文献',
			colAbbr: '缩写',
			colName: '名称',
			colTask: '功能任务',
			colSpan: '区间 (% GC)',
			formulaSignTitle: '矢状面符号约定 (ISB/Winter):',
			formulaSignBody: '髋膝屈曲(+)、伸展(−)；踝背屈(+)、跖屈(−)；躯干前倾(+)。',
			formulaEventTitle: '步态事件检测 (Zeni + 离地混合):',
			formulaEventBody: '足跟着地(HS)取相对骨盆的足跟前向极大值；离地(TO)采用自适应地面抬升点。',
			formulaMtcTitle: '最小足尖高度 (MTC):',
			formulaMtcBody: '摆动期 25–78% 区间足尖高度极小值均值(cm)，健康成人约 1.2–2.0 cm。',
			formulaSiTitle: '对称性指数 (Robinson SI):',
			formulaSiBody: '|L − R| / (0.5 × (|L| + |R|)) × 100 (%)，健康成人 < 5%。',
			formulaFilterTitle: '信号滤波:',
			formulaFilterBody: '二阶零相位 Butterworth 低通滤波 (filtfilt，默认 5.5 Hz)。',
			sampleSecRec: '1. 推荐拍摄条件',
			rec1: '固定机位从侧面(Sagittal)完整拍摄从头到脚全身画面。',
			rec2: '建议 ≥ 30 fps，时长 5–15 秒（4–6 个步幅以上）以获得稳定周期曲线。',
			rec3: '正面视频会自动显示骨盆倾斜、躯干晃动及步宽等冠状面指标。',
			rec4: '在上方输入身高(cm)即可将速度、步幅与 MTC 标定为 SI 单位。',
			sampleSecData: '2. 公开步态障碍数据集',
			gavdDesc: '涵盖帕金森、卒中偏瘫、脑瘫等真实环境 RGB 步态视频链接与标注。',
			gaitItDesc: '包含正常、帕金森、偏瘫、剪刀步与跨阈步态共 828 条棚拍侧面序列。',
			sampleSecScript: '3. 项目内置 GAVD 索引脚本'
		}
	}
};

export function getMessages(locale: Locale): Messages {
	return MESSAGES[locale] ?? MESSAGES.ko;
}

const PRESET_COPY: Record<
	GaitPresetId,
	Record<Locale, { name: string; summary: string; clinicalCause: string }>
> = {
	normal: {
		ko: {
			name: '정상 보행',
			summary: '대칭적 입각기(60%)/유각기(40%), 양하지 지지 20%, 중간 유각기 MTC 1.2~2.0cm의 표준 보행입니다.',
			clinicalCause: '건강한 성인 참조 기준 (Winter / Perry & Burnfield)'
		},
		en: {
			name: 'Normal',
			summary: 'Symmetric 60% stance / 40% swing, 20% double support, and 1.2–2.0 cm mid-swing MTC reference gait.',
			clinicalCause: 'Healthy adult reference (Winter / Perry & Burnfield)'
		},
		ja: {
			name: '正常歩行',
			summary: '対称な立脚60%・遊脚40%、両脚支持20%、遊脚中期 MTC 1.2–2.0cm の標準歩行です。',
			clinicalCause: '健常成人基準 (Winter / Perry & Burnfield)'
		},
		zh: {
			name: '正常步态',
			summary: '对称的60%支撑期/40%摆动期、20%双支撑期，以及 1.2–2.0 cm 摆动中期 MTC 标准步态。',
			clinicalCause: '健康成人参考标准 (Winter / Perry & Burnfield)'
		}
	},
	parkinson: {
		ko: {
			name: '파킨슨 보행',
			summary: '상체 전방 숙임, 굴곡된 입각기 무릎, 짧은 보폭, 낮은 MTC(<1.0cm)와 긴 양하지 지지기가 특징입니다.',
			clinicalCause: '기저핵 도파민 결핍 (서동·강직)'
		},
		en: {
			name: 'Parkinsonian',
			summary: 'Stooped posture, flexed stance knees, short shuffling steps, low MTC (<1.0 cm), and prolonged double support.',
			clinicalCause: 'Basal ganglia dopamine deficiency'
		},
		ja: {
			name: 'パーキンソン',
			summary: '前傾姿勢、立脚期の膝屈曲、小刻み歩幅、低い MTC (<1.0cm)、両脚支持の延長が特徴です。',
			clinicalCause: '大脳基底核ドパミン欠乏'
		},
		zh: {
			name: '帕金森步态',
			summary: '表现为躯干前倾、支撑期屈膝、碎步短步长、低 MTC (<1.0 cm) 及双支撑期延长。',
			clinicalCause: '基底节多巴胺能通路受损'
		}
	},
	hemiplegic: {
		ko: {
			name: '편마비 보행',
			summary: '우측 환측 무릎 신전 강직·첨족(Equinus)·낮은 MTC와 좌측 건측의 보상적 입각기 연장이 나타납니다.',
			clinicalCause: '뇌졸중 등 편측 상위운동신경원 병변'
		},
		en: {
			name: 'Hemiplegic',
			summary: 'Right stiff-knee extension, equinus ankle, low paretic MTC, and compensatory prolonged left stance.',
			clinicalCause: 'Unilateral upper motor neuron lesion (e.g., stroke)'
		},
		ja: {
			name: '片麻痺歩行',
			summary: '右側患肢の膝伸展硬直・尖足・低MTCと、左側健肢の代償的立脚延長が見られます。',
			clinicalCause: '脳卒中など一側上位運動ニューロン障害'
		},
		zh: {
			name: '偏瘫步态',
			summary: '右侧患肢僵直膝、马蹄足与低 MTC，伴左侧健肢代偿性支撑期延长。',
			clinicalCause: '脑卒中等单侧上运动神经元损伤'
		}
	},
	steppage: {
		ko: {
			name: '계족 보행',
			summary: '유각기 발처짐(Foot-drop)을 보상하려 고관절과 무릎을 과굴곡해 MTC가 3.5cm 이상 높아집니다.',
			clinicalCause: '비골신경 마비, L5 신경근병증, 말초신경병증'
		},
		en: {
			name: 'Steppage',
			summary: 'Excessive hip and knee flexion compensates for swing foot-drop, raising MTC above 3.5 cm.',
			clinicalCause: 'Peroneal neuropathy, L5 radiculopathy, peripheral neuropathy'
		},
		ja: {
			name: '鶏歩（下垂足）',
			summary: '遊脚期の下垂足を補うため股・膝関節を過屈曲し、MTCが3.5cm以上に上昇します。',
			clinicalCause: '腓骨神経麻痺・L5神経根症・末梢神経障害'
		},
		zh: {
			name: '跨阈步态',
			summary: '摆动期足下垂诱发代偿性高屈髋屈膝，使 MTC 超过 3.5 cm。',
			clinicalCause: '腓总神经麻痹、L5 神经根病、周围神经病变'
		}
	},
	antalgic: {
		ko: {
			name: '진통성 보행',
			summary: '통증이 있는 우측 입각기를 급격히 줄이고 좌측으로 체중을 빨리 옮기되, 무릎 유각 굴곡은 유지됩니다.',
			clinicalCause: '관절염, 하지 외상, 통증 회피 반응'
		},
		en: {
			name: 'Antalgic',
			summary: 'Abruptly shortened painful right stance shifting load to the left while knee swing flexion remains intact.',
			clinicalCause: 'Osteoarthritis, lower-limb trauma, pain avoidance'
		},
		ja: {
			name: '逃避性跛行',
			summary: '疼痛のある右立脚期を短縮して左へ素早く荷重移動しますが、膝遊脚屈曲は保持されます。',
			clinicalCause: '関節炎・下肢外傷・疼痛回避'
		},
		zh: {
			name: '避痛步态',
			summary: '疼痛右侧支撑期明显缩短并快速转移重心至左侧，双侧摆动屈膝仍保留。',
			clinicalCause: '关节炎、下肢外伤、疼痛回避反应'
		}
	},
	ataxic: {
		ko: {
			name: '실조성 보행',
			summary: '걸음마다 주기 시간과 보폭 변동계수(CV)가 크게 증가하며 상체·골반의 불규칙한 동요가 관찰됩니다.',
			clinicalCause: '소뇌 병변, 심부감각 실조'
		},
		en: {
			name: 'Ataxic',
			summary: 'Markedly elevated stride-time and step-length variability (CV) with irregular trunk and pelvis sway.',
			clinicalCause: 'Cerebellar lesion, sensory ataxia'
		},
		ja: {
			name: '失調性歩行',
			summary: '歩行ごとの周期時間・歩幅の変動係数(CV)が著増し、体幹・骨盤の不規則な動揺を伴います。',
			clinicalCause: '小脳病変・深部感覚失調'
		},
		zh: {
			name: '共济失调步态',
			summary: '步态周期与步长变异系数 (CV) 显著升高，伴不规则躯干与骨盆摇晃。',
			clinicalCause: '小脑病变、深感觉性共济失调'
		}
	}
};

export function getPresetCopy(id: GaitPresetId, locale: Locale) {
	return PRESET_COPY[id][locale] ?? PRESET_COPY[id].ko;
}

const PHASE_COPY: Record<
	GaitPhaseId,
	Record<Locale, { name: string; task: string }>
> = {
	IC: {
		ko: { name: '초기 접지', task: '체중 수용' },
		en: { name: 'Initial Contact', task: 'Weight Acceptance' },
		ja: { name: '初期接地', task: '荷重応答' },
		zh: { name: '初次着地', task: '承重接收' }
	},
	LR: {
		ko: { name: '부하 반응기', task: '체중 수용' },
		en: { name: 'Loading Response', task: 'Weight Acceptance' },
		ja: { name: '荷重応答期', task: '荷重応答' },
		zh: { name: '承重反应期', task: '承重接收' }
	},
	MSt: {
		ko: { name: '중간 입각기', task: '단하지 지지' },
		en: { name: 'Mid Stance', task: 'Single Support' },
		ja: { name: '立脚中期', task: '単脚支持' },
		zh: { name: '支撑中期', task: '单腿支撑' }
	},
	TSt: {
		ko: { name: '말기 입각기', task: '단하지 지지' },
		en: { name: 'Terminal Stance', task: 'Single Support' },
		ja: { name: '立脚終期', task: '単脚支持' },
		zh: { name: '支撑末期', task: '单腿支撑' }
	},
	PSw: {
		ko: { name: '전유각기', task: '하지 전진' },
		en: { name: 'Pre-Swing', task: 'Limb Advancement' },
		ja: { name: '前遊脚期', task: '下肢振出' },
		zh: { name: '摆动前期', task: '下肢前进' }
	},
	ISw: {
		ko: { name: '초기 유각기', task: '하지 전진' },
		en: { name: 'Initial Swing', task: 'Limb Advancement' },
		ja: { name: '遊脚初期', task: '下肢振出' },
		zh: { name: '摆动初期', task: '下肢前进' }
	},
	MSw: {
		ko: { name: '중간 유각기', task: '하지 전진' },
		en: { name: 'Mid Swing', task: 'Limb Advancement' },
		ja: { name: '遊脚中期', task: '下肢振出' },
		zh: { name: '摆动中期', task: '下肢前进' }
	},
	TSw: {
		ko: { name: '말기 유각기', task: '하지 전진' },
		en: { name: 'Terminal Swing', task: 'Limb Advancement' },
		ja: { name: '遊脚終期', task: '下肢振出' },
		zh: { name: '摆动末期', task: '下肢前进' }
	},
	WA: {
		ko: { name: '체중 수용', task: '체중 이동' },
		en: { name: 'Weight Acceptance', task: 'Weight Transfer' },
		ja: { name: '体重受容', task: '荷重移動' },
		zh: { name: '承重接收', task: '重心转移' }
	},
	PU: {
		ko: { name: '끌어올림', task: '수직 상승' },
		en: { name: 'Pull-Up', task: 'Vertical Lift' },
		ja: { name: '引き上げ', task: '垂直上昇' },
		zh: { name: '拉起期', task: '垂直抬升' }
	},
	FCn: {
		ko: { name: '전방 진행', task: '전진·추진' },
		en: { name: 'Forward Continuance', task: 'Progression' },
		ja: { name: '前方進行', task: '推進' },
		zh: { name: '前向推进', task: '前进推进' }
	},
	FCl: {
		ko: { name: '발 여유 통과', task: '계단 모서리 통과' },
		en: { name: 'Foot Clearance', task: 'Nosing Clearance' },
		ja: { name: '足部通過', task: '段鼻通過' },
		zh: { name: '足部跨越', task: '跨越踏沿' }
	},
	FP: {
		ko: { name: '발 착지 준비', task: '상단 디딤판 착지' },
		en: { name: 'Foot Placement', task: 'Step Landing' },
		ja: { name: '着地準備', task: '踏面接地' },
		zh: { name: '落足准备', task: '踏面着地' }
	}
};

export function getPhaseName(id: GaitPhaseId, locale: Locale): string {
	return PHASE_COPY[id]?.[locale]?.name ?? PHASE_COPY[id].en.name;
}

export function getPhaseTask(id: GaitPhaseId, locale: Locale): string {
	return PHASE_COPY[id]?.[locale]?.task ?? PHASE_COPY[id].en.task;
}

const BMI_LABELS: Record<BmiCategory['level'], Record<Locale, string>> = {
	underweight: { ko: '저체중', en: 'Underweight', ja: '低体重', zh: '偏瘦' },
	normal: { ko: '정상', en: 'Normal', ja: '標準', zh: '正常' },
	overweight: { ko: '과체중', en: 'Overweight', ja: '過体重', zh: '超重' },
	obese1: { ko: '비만 1단계', en: 'Obese I', ja: '肥満 1度', zh: '肥胖 I级' },
	obese2: { ko: '비만 2단계', en: 'Obese II', ja: '肥満 2度', zh: '肥胖 II级' },
	obese3: { ko: '고도비만', en: 'Severe Obese', ja: '高度肥満', zh: '重度肥胖' }
};

export function getBmiCategoryLabel(level: BmiCategory['level'], locale: Locale): string {
	return BMI_LABELS[level][locale] ?? BMI_LABELS[level].en;
}

const SAMPLE_COPY: Record<
	string,
	Record<Locale, { title: string; subtitle: string; angle: string }>
> = {
	'outdoor-multiangle': {
		ko: {
			title: '실외 일반 보행 (다각도)',
			subtitle: '후면 → 사선 → 측면 전환 단일 인물 전신 영상',
			angle: '후면 · 사선 · 측면'
		},
		en: {
			title: 'Outdoor Walking (Multi-Angle)',
			subtitle: 'Back → oblique → side transition full-body single subject',
			angle: 'Back · Oblique · Side'
		},
		ja: {
			title: '屋外通常歩行（多角度）',
			subtitle: '背面→斜め→側面に切り替わる単一人物の全身映像',
			angle: '背面・斜め・側面'
		},
		zh: {
			title: '室外常规行走（多角度）',
			subtitle: '背面→斜向→侧面切换的单人全身视频',
			angle: '背面 · 斜向 · 侧面'
		}
	},
	'nih-crouch-gait-lr': {
		ko: {
			title: 'NIH 임상 보행실 · 웅크림 보행 (좌→우)',
			subtitle: '뇌성마비 소아 기저 웅크림 보행(Crouch Gait) 순수 측면',
			angle: '측면 (좌 → 우)'
		},
		en: {
			title: 'NIH Lab · Crouch Gait (L → R)',
			subtitle: 'Pediatric cerebral palsy baseline crouch gait, pure side view',
			angle: 'Side (L → R)'
		},
		ja: {
			title: 'NIH 臨床歩行室・クラウチ歩行（左→右）',
			subtitle: '脳性麻痺小児のクラウチ歩行（純側面映像）',
			angle: '側面（左→右）'
		},
		zh: {
			title: 'NIH 临床实验室 · 蹲伏步态（左→右）',
			subtitle: '脑瘫儿童基线蹲伏步态纯侧面影像',
			angle: '侧面（左→右）'
		}
	},
	'nih-crouch-gait-rl': {
		ko: {
			title: 'NIH 임상 보행실 · 웅크림 보행 (우→좌)',
			subtitle: '반대 방향 측면 통과 — 좌·우 관절 대칭성 교차 비교',
			angle: '측면 (우 → 좌)'
		},
		en: {
			title: 'NIH Lab · Crouch Gait (R → L)',
			subtitle: 'Opposite-direction pass for left/right symmetry cross-check',
			angle: 'Side (R → L)'
		},
		ja: {
			title: 'NIH 臨床歩行室・クラウチ歩行（右→左）',
			subtitle: '逆方向側面通過による左右対称性の交差比較',
			angle: '側面（右→左）'
		},
		zh: {
			title: 'NIH 临床实验室 · 蹲伏步态（右→左）',
			subtitle: '反方向侧面通过，用于左右关节对称性交叉对比',
			angle: '侧面（右→左）'
		}
	}
};

export function getSampleCopy(
	id: string,
	locale: Locale,
	fallback: { title: string; subtitle: string; angle: string }
) {
	return SAMPLE_COPY[id]?.[locale] ?? fallback;
}

export function getViewpointCopy(vp: ViewpointInfo, locale: Locale): { label: string; guidance: string } {
	if (locale === 'ko') return { label: vp.labelKo, guidance: vp.guidanceNote };
	const labels: Record<ViewpointInfo['detectedView'], Record<Exclude<Locale, 'ko'>, string>> = {
		side_right: { en: 'Side (Facing Right)', ja: '側面（右向き）', zh: '侧面（向右）' },
		side_left: { en: 'Side (Facing Left)', ja: '側面（左向き）', zh: '侧面（向左）' },
		front: { en: 'Front View', ja: '正面', zh: '正面' },
		back: { en: 'Rear View', ja: '背面', zh: '背面' },
		oblique: { en: 'Oblique View', ja: '斜め', zh: '斜向' }
	};
	const guide =
		vp.effectivePlane === 'sagittal'
			? {
					en: 'Sagittal joint angles (hip/knee/ankle) are optimal from a fixed side view.',
					ja: '矢状面の関節角度（股・膝・足）は固定側面撮影で最も高精度に算出されます。',
					zh: '固定侧面视角下矢状面关节角度（髋/膝/踝）精度最高。'
				}[locale]
			: {
					en: 'Non-sagittal view: 3D anatomical projection is used; cross-check with a pure side clip.',
					ja: '非側面映像のため3D解剖座標で補正中。側面映像との併用を推奨します。',
					zh: '非侧面视角已启用 3D 解剖投影，建议结合纯侧面视频交叉核验。'
				}[locale];
	return {
		label: labels[vp.detectedView][locale],
		guidance: guide
	};
}
