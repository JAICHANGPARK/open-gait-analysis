import {
	classifyAmbulationTier,
	evaluateMetricReliability,
	extractClinicalMilestones
} from './clinicalReport';
import { buildGaitCorrectionPlan } from './guidance';
import {
	NORMATIVE_ANKLE,
	NORMATIVE_HIP,
	NORMATIVE_KNEE,
	getInclineNormativeCurves,
	getStairNormativeCurves
} from './normative';
import { computeLongitudinalTrend, type SavedClinicalSession } from './sessionStore';
import { localizeCorrectionPlan, localizeInferenceReport } from '../i18n/clinical';
import type { Locale } from '../i18n/locales';
import { getMessages, getViewpointCopy } from '../i18n/messages';
import type { GaitAnalysisResult } from './types';

interface ReportCopy {
	title: string;
	patientId: string;
	visit: string;
	date: string;
	view: string;
	calCalibrated: string;
	calParametric: string;
	calRatio: string;
	reliability: string;
	ambulation: string;
	fallRisk: string;
	screening: string;
	nonSagittalCaution: string;
	secKinematics: string;
	hip: string;
	knee: string;
	ankle: string;
	cyclogram: string;
	secMap: string;
	secSpatio: string;
	secMilestones: string;
	secLongitudinal: string;
	secTargets: string;
	colMetric: string;
	colLeftTotal: string;
	colRight: string;
	colRef: string;
	colMilestone: string;
	colVisit: string;
	colDate: string;
	disclaimerTitle: string;
	disclaimerBody: string;
	signature: string;
}

const REPORT_COPY: Record<'en' | 'ko' | 'ja' | 'zh', ReportCopy> = {
	en: {
		title: 'GaitLab Clinical Gait Analysis Report',
		patientId: 'Patient ID',
		visit: 'Visit',
		date: 'Date',
		view: 'View',
		calCalibrated: 'Calibrated',
		calParametric: 'Parametric Model',
		calRatio: 'Uncalibrated (height ratio)',
		reliability: 'Reliability',
		ambulation: 'Ambulation',
		fallRisk: 'Fall Risk',
		screening: 'Screening',
		nonSagittalCaution:
			'Non-sagittal or low-visibility recording detected: frontal metrics (obliquity, sway, step width) are prioritized; confirm MTC, ankle angles, and differential pattern against a pure side-view capture.',
		secKinematics: 'Sagittal Kinematics (0–100% GC · Blue: Left · Orange: Right · Gray: ±1SD Norm)',
		hip: 'Hip (°)',
		knee: 'Knee (°)',
		ankle: 'Ankle (°)',
		cyclogram: 'Hip-Knee Cyclogram',
		secMap: 'Baker (2009) MAP · 6-Joint GVS Profile',
		secSpatio: 'Spatiotemporal Summary',
		secMilestones: 'PT Phase-Specific Joint Milestones (deg)',
		secLongitudinal: 'Longitudinal Progress',
		secTargets: 'Priority Rehab Targets',
		colMetric: 'Metric',
		colLeftTotal: 'L / Total',
		colRight: 'R',
		colRef: 'Ref',
		colMilestone: 'Milestone',
		colVisit: 'Visit',
		colDate: 'Date',
		disclaimerTitle: 'Non-Diagnostic Disclaimer',
		disclaimerBody:
			'Screening & educational aid only. Not cleared as a medical device (MFDS/FDA SaMD). Confirm clinical decisions with a qualified physician and gold-standard instrumented gait analysis when indicated.',
		signature: 'Clinician / PT Signature'
	},
	ko: {
		title: 'GaitLab 임상 보행 분석 리포트',
		patientId: '환자 ID',
		visit: '평가 회차',
		date: '평가일',
		view: '촬영 각도',
		calCalibrated: '바닥 보정됨',
		calParametric: '파라미터 모델',
		calRatio: '미보정 (신장 비례)',
		reliability: '신뢰도',
		ambulation: '보행 등급',
		fallRisk: '낙상 위험',
		screening: '선별 패턴',
		nonSagittalCaution:
			'비측면 또는 저가시성 영상이 감지되었습니다: 관상면 지표(골반 기울기·동요·보폭 폭)를 우선 해석하고, MTC·발목 각도·질환 감별은 순수 측면 영상으로 교차 확인하세요.',
		secKinematics: '시상면 관절 운동학 (0–100% GC · 청색: 좌 · 주황: 우 · 회색: 정상 ±1SD)',
		hip: '고관절 (°)',
		knee: '무릎 (°)',
		ankle: '발목 (°)',
		cyclogram: '고관절-무릎 협응 루프',
		secMap: 'Baker (2009) MAP · 6관절 GVS 프로파일',
		secSpatio: '시공간 보행 지표 요약',
		secMilestones: '물리치료 시기별 핵심 관절 각도 (°)',
		secLongitudinal: '추적 관찰 변화',
		secTargets: '우선 교정·재활 목표',
		colMetric: '지표',
		colLeftTotal: '좌 / 전체',
		colRight: '우',
		colRef: '참고치',
		colMilestone: '핵심 구간',
		colVisit: '회차',
		colDate: '일자',
		disclaimerTitle: '비진단 면책 안내',
		disclaimerBody:
			'본 리포트는 보행 선별 및 교육 보조용이며 식약처(MFDS)/FDA 인허가 의료기기가 아닙니다. 임상적 결정은 반드시 전문의 진료 및 정밀 보행검사와 병행하여 확인하세요.',
		signature: '담당 의사 / 물리치료사 서명'
	},
	ja: {
		title: 'GaitLab 臨床歩行分析レポート',
		patientId: '患者ID',
		visit: '評価回',
		date: '評価日',
		view: '撮影角度',
		calCalibrated: '床面校正済',
		calParametric: 'パラメトリックモデル',
		calRatio: '未校正（身長比）',
		reliability: '信頼性',
		ambulation: '歩行レベル',
		fallRisk: '転倒リスク',
		screening: 'スクリーニング',
		nonSagittalCaution:
			'非矢状面または低視認性の映像が検出されました：前額面指標を優先し、MTC・足関節角度・鑑別パターンは側面撮影で確認してください。',
		secKinematics: '矢状面関節運動学 (0–100% GC · 青: 左 · 橙: 右 · 灰: 正常 ±1SD)',
		hip: '股関節 (°)',
		knee: '膝関節 (°)',
		ankle: '足関節 (°)',
		cyclogram: '股-膝シクログラム',
		secMap: 'Baker (2009) MAP · 6関節 GVS プロファイル',
		secSpatio: '時空間歩行パラメータ要約',
		secMilestones: 'PT 時期別関節マイルストーン (°)',
		secLongitudinal: '経時的推移',
		secTargets: '優先リハビリ目標',
		colMetric: '指標',
		colLeftTotal: '左 / 全体',
		colRight: '右',
		colRef: '基準値',
		colMilestone: 'マイルストーン',
		colVisit: '評価回',
		colDate: '日付',
		disclaimerTitle: '非診断免責事項',
		disclaimerBody:
			'本レポートはスクリーニングおよび教育補助用であり、医療機器（PMDA/MFDS/FDA）ではありません。臨床判断は必ず専門医の診察と併せて行ってください。',
		signature: '担当医師 / 理学療法士 署名'
	},
	zh: {
		title: 'GaitLab 临床步态分析报告',
		patientId: '患者 ID',
		visit: '评估次数',
		date: '日期',
		view: '拍摄视角',
		calCalibrated: '已地面校准',
		calParametric: '参数化模型',
		calRatio: '未校准（身高比例）',
		reliability: '可靠性',
		ambulation: '步行分级',
		fallRisk: '跌倒风险',
		screening: '筛查模式',
		nonSagittalCaution:
			'检测到非矢状面或低可见度录像：请优先参考冠状面指标（骨盆倾斜、晃动、步宽），并通过纯侧面拍摄复核 MTC、踝角和鉴别模式。',
		secKinematics: '矢状面关节运动学 (0–100% GC · 蓝: 左 · 橙: 右 · 灰: 正常 ±1SD)',
		hip: '髋关节 (°)',
		knee: '膝关节 (°)',
		ankle: '踝关节 (°)',
		cyclogram: '髋-膝协同环',
		secMap: 'Baker (2009) MAP · 6关节 GVS 剖面',
		secSpatio: '时空步态参数摘要',
		secMilestones: '康复分期关键关节里程碑 (°)',
		secLongitudinal: '纵向随访进展',
		secTargets: '优先康复目标',
		colMetric: '指标',
		colLeftTotal: '左 / 总计',
		colRight: '右',
		colRef: '参考值',
		colMilestone: '关键分期',
		colVisit: '评估次',
		colDate: '日期',
		disclaimerTitle: '非诊断免责声明',
		disclaimerBody:
			'本报告仅用于筛查与教学辅助，未经 NMPA/MFDS/FDA 医疗器械批准。临床决策请以专业医师诊断和标准步态分析实验室结果为准。',
		signature: '医师 / 物理治疗师签名'
	}
};

function getReportCopy(locale: Locale): ReportCopy {
	if (locale === 'ko' || locale === 'ja' || locale === 'zh') return REPORT_COPY[locale];
	if (locale === 'zh-TW') return REPORT_COPY.zh;
	return REPORT_COPY.en;
}

function esc(raw: string | number | null | undefined): string {
	return String(raw ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function buildJointSvg(
	title: string,
	normMean: number[],
	normSd: number[],
	left: number[],
	right: number[],
	yMin: number,
	yMax: number,
	hasL: boolean,
	hasR: boolean
): string {
	const w = 230;
	const h = 112;
	const padL = 28;
	const padR = 8;
	const padT = 16;
	const padB = 18;
	const pw = w - padL - padR;
	const ph = h - padT - padB;
	const tx = (p: number) => padL + (p / 100) * pw;
	const ty = (v: number) => padT + ph - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * ph;

	const bandPts: string[] = [];
	for (let i = 0; i <= 100; i += 2) bandPts.push(`${tx(i).toFixed(1)},${ty(normMean[i] + normSd[i]).toFixed(1)}`);
	for (let i = 100; i >= 0; i -= 2) bandPts.push(`${tx(i).toFixed(1)},${ty(normMean[i] - normSd[i]).toFixed(1)}`);

	const linePts = (arr: number[]) =>
		arr
			.filter((_, i) => i % 2 === 0)
			.map((v, k) => `${tx(k * 2).toFixed(1)},${ty(v).toFixed(1)}`)
			.join(' ');

	const y0 = yMin < 0 && yMax > 0 ? `<line x1="${padL}" y1="${ty(0).toFixed(1)}" x2="${padL + pw}" y2="${ty(0).toFixed(1)}" stroke="#CBD5E1" stroke-width="0.9"/>` : '';

	return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block;border:1px solid #E2E8F0;border-radius:4px;background:#fff;">
		<text x="${padL}" y="11" font-size="9" font-weight="700" fill="#0F172A">${esc(title)}</text>
		<text x="2" y="${padT + 4}" font-size="7.5" fill="#64748B">${yMax}°</text>
		<text x="2" y="${padT + ph}" font-size="7.5" fill="#64748B">${yMin}°</text>
		<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" stroke="#E2E8F0" stroke-width="0.8"/>
		<line x1="${padL}" y1="${padT + ph}" x2="${padL + pw}" y2="${padT + ph}" stroke="#E2E8F0" stroke-width="0.8"/>
		${y0}
		<polygon points="${bandPts.join(' ')}" fill="rgba(100,116,139,0.18)"/>
		<polyline points="${linePts(normMean)}" fill="none" stroke="#64748B" stroke-width="1" stroke-dasharray="3,2"/>
		${hasL ? `<polyline points="${linePts(left)}" fill="none" stroke="#0284C7" stroke-width="1.6"/>` : ''}
		${hasR ? `<polyline points="${linePts(right)}" fill="none" stroke="#EA580C" stroke-width="1.6"/>` : ''}
		<text x="${padL}" y="${h - 5}" font-size="7" fill="#64748B">0%</text>
		<text x="${padL + pw / 2 - 8}" y="${h - 5}" font-size="7" fill="#64748B">50%</text>
		<text x="${padL + pw - 14}" y="${h - 5}" font-size="7" fill="#64748B">100%</text>
	</svg>`;
}

function buildCyclogramSvg(
	title: string,
	normHip: number[],
	normKnee: number[],
	leftHip: number[],
	leftKnee: number[],
	rightHip: number[],
	rightKnee: number[],
	hasL: boolean,
	hasR: boolean
): string {
	const w = 180;
	const h = 112;
	const padL = 24;
	const padR = 8;
	const padT = 16;
	const padB = 18;
	const pw = w - padL - padR;
	const ph = h - padT - padB;
	const xMin = -25;
	const xMax = 65;
	const yMin = -10;
	const yMax = 90;
	const tx = (v: number) => padL + ((Math.max(xMin, Math.min(xMax, v)) - xMin) / (xMax - xMin)) * pw;
	const ty = (v: number) => padT + ph - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * ph;

	const loopPts = (xs: number[], ys: number[]) =>
		xs
			.filter((_, i) => i % 2 === 0)
			.map((vx, k) => `${tx(vx).toFixed(1)},${ty(ys[k * 2] ?? 0).toFixed(1)}`)
			.join(' ');

	return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block;border:1px solid #E2E8F0;border-radius:4px;background:#fff;">
		<text x="${padL}" y="11" font-size="9" font-weight="700" fill="#0F172A">${esc(title)}</text>
		<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" stroke="#E2E8F0" stroke-width="0.8"/>
		<line x1="${padL}" y1="${padT + ph}" x2="${padL + pw}" y2="${padT + ph}" stroke="#E2E8F0" stroke-width="0.8"/>
		<polygon points="${loopPts(normHip, normKnee)}" fill="none" stroke="#64748B" stroke-width="1" stroke-dasharray="3,2"/>
		${hasL ? `<polygon points="${loopPts(leftHip, leftKnee)}" fill="none" stroke="#0284C7" stroke-width="1.6"/>` : ''}
		${hasR ? `<polygon points="${loopPts(rightHip, rightKnee)}" fill="none" stroke="#EA580C" stroke-width="1.6"/>` : ''}
		<text x="${padL + pw / 2 - 10}" y="${h - 5}" font-size="7" fill="#64748B">Hip (°)</text>
		<text x="3" y="${padT + ph / 2}" font-size="7" fill="#64748B" transform="rotate(-90 9 ${padT + ph / 2})">Knee</text>
	</svg>`;
}

/**
 * Generates a self-contained A4 printable clinical gait report (HTML + inline vector SVGs).
 * Zero external CDN requests so it renders identically offline inside hospital intranets.
 */
export function buildPrintableReportHtml(
	result: GaitAnalysisResult,
	locale: Locale,
	opts: { patientCode?: string; visitLabel?: string; sessions?: SavedClinicalSession[] } = {}
): string {
	const m = result.metrics;
	const t = getMessages(locale);
	const rc = getReportCopy(locale);
	const vpCopy = getViewpointCopy(result.viewpoint, locale);
	const rel = evaluateMetricReliability(result);
	const tier = classifyAmbulationTier(m.gaitSpeedMs);
	const tierLabel =
		tier.id === 'household'
			? t.inference.tierHousehold
			: tier.id === 'limited_community'
				? t.inference.tierLimited
				: tier.id === 'community'
					? t.inference.tierCommunity
					: t.inference.tierFull;
	const milestoneLabel = (id: ReturnType<typeof extractClinicalMilestones>[number]['id']) => {
		if (id === 'icKnee') return t.table.msIcKnee;
		if (id === 'stanceMinKnee') return t.table.msStanceMinKnee;
		if (id === 'swingPeakKnee') return t.table.msSwingPeakKnee;
		if (id === 'tstMinHip') return t.table.msTstMinHip;
		if (id === 'swingAnkleDorsi') return t.table.msSwingAnkleDorsi;
		return t.table.msPushoffAnkle;
	};
	const inf = result.inference ? localizeInferenceReport(result.inference, result, locale) : null;
	const plan = localizeCorrectionPlan(buildGaitCorrectionPlan(result), result, locale);
	const milestones = extractClinicalMilestones(result);
	const tType = result.terrain?.type ?? 'level';
	const normBundle =
		tType === 'stairs' && result.terrain
			? getStairNormativeCurves(result.terrain.stairRiserCm, result.terrain.stairTreadCm)
			: tType === 'incline' && result.terrain
				? getInclineNormativeCurves(result.terrain.slopeDeg)
				: { hip: NORMATIVE_HIP, knee: NORMATIVE_KNEE, ankle: NORMATIVE_ANKLE };

	const hasL = result.cycleCurves.leftCycleCount > 0;
	const hasR = result.cycleCurves.rightCycleCount > 0;
	const dateStr = new Date().toISOString().slice(0, 10);
	const patientCode = opts.patientCode?.trim() || 'PT-ANON';
	const visitLabel = opts.visitLabel?.trim() || dateStr;
	const trend =
		opts.sessions && opts.patientCode
			? computeLongitudinalTrend(opts.sessions, opts.patientCode.trim())
			: null;

	const gvsItems = inf
		? [
				{ label: `${t.inference.mapHip} L`, val: inf.gps.leftHipGvs },
				{ label: `${t.inference.mapHip} R`, val: inf.gps.rightHipGvs },
				{ label: `${t.inference.mapKnee} L`, val: inf.gps.leftKneeGvs },
				{ label: `${t.inference.mapKnee} R`, val: inf.gps.rightKneeGvs },
				{ label: `${t.inference.mapAnkle} L`, val: inf.gps.leftAnkleGvs },
				{ label: `${t.inference.mapAnkle} R`, val: inf.gps.rightAnkleGvs }
			]
		: [];

	const calLabel = result.calibration
		? `${rc.calCalibrated} ${result.calibration.knownDistanceM.toFixed(2)} m (${result.calibration.horizonTiltDeg.toFixed(1)}°)`
		: result.source === 'simulator'
			? rc.calParametric
			: rc.calRatio;

	const trendRows =
		trend && trend.sessions.length >= 2
			? trend.sessions
					.map(
						(s) => `<tr>
							<td>${esc(s.visitLabel)}</td>
							<td>${esc(s.savedAtIso.slice(0, 10))}</td>
							<td class="num">${s.speedMs.toFixed(2)}</td>
							<td class="num">${s.cadenceSpm.toFixed(0)}</td>
							<td class="num">${s.gpsDeg.toFixed(1)}°</td>
							<td class="num">${s.symmetryIndexPct.toFixed(1)}%</td>
							<td class="num">${Math.min(s.leftMtcCm, s.rightMtcCm).toFixed(2)}</td>
						</tr>`
					)
					.join('')
			: '';

	return `<!doctype html>
<html lang="${esc(locale)}">
<head>
<meta charset="utf-8"/>
<title>${esc(rc.title)} - ${esc(patientCode)}</title>
<style>
	@page { size: A4; margin: 12mm; }
	* { box-sizing: border-box; }
	body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif; color: #0F172A; margin: 0; font-size: 10.5px; line-height: 1.38; background: #fff; }
	.header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F766E; padding-bottom: 8px; margin-bottom: 10px; }
	.title { font-size: 17px; font-weight: 800; letter-spacing: -0.02em; margin: 0; color: #0F172A; }
	.sub { font-size: 9.5px; color: #475569; margin-top: 2px; }
	.meta { text-align: right; font-size: 9.5px; color: #334155; }
	.badges { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0 8px; }
	.badge { padding: 2px 7px; border-radius: 4px; font-size: 9px; font-weight: 700; border: 1px solid #CBD5E1; background: #F8FAFC; }
	.badge.good { background: #ECFDF5; border-color: #6EE7B7; color: #065F46; }
	.badge.warn { background: #FFFBEB; border-color: #FCD34D; color: #92400E; }
	.badge.alert { background: #FEF2F2; border-color: #FCA5A5; color: #991B1B; }
	.sec-title { font-size: 10.5px; font-weight: 700; margin: 10px 0 4px; color: #0F766E; text-transform: uppercase; letter-spacing: 0.02em; }
	.grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 6px; }
	.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
	.card { border: 1px solid #E2E8F0; border-radius: 5px; padding: 6px 8px; background: #F8FAFC; }
	.klabel { font-size: 8.5px; color: #64748B; }
	.kval { font-size: 14px; font-weight: 800; font-variant-numeric: tabular-nums; margin-top: 1px; }
	table { width: 100%; border-collapse: collapse; font-size: 9.5px; }
	th, td { border-bottom: 1px solid #E2E8F0; padding: 3px 5px; text-align: left; }
	th { background: #F1F5F9; font-weight: 700; color: #334155; }
	.num { text-align: right; font-variant-numeric: tabular-nums; }
	.caution { padding: 5px 8px; border-radius: 4px; background: #FFFBEB; border: 1px solid #FCD34D; color: #92400E; font-size: 9px; margin-bottom: 6px; }
	.footer { margin-top: 10px; padding-top: 6px; border-top: 1px solid #CBD5E1; display: flex; justify-content: space-between; font-size: 8.5px; color: #64748B; }
	.sig { min-width: 180px; text-align: right; color: #334155; }
</style>
</head>
<body>
	<div class="header">
		<div>
			<h1 class="title">${esc(rc.title)}</h1>
			<div class="sub">${esc(rc.patientId)}: <strong>${esc(patientCode)}</strong> · ${esc(rc.visit)}: ${esc(visitLabel)} · ${esc(rc.date)}: ${esc(dateStr)}</div>
		</div>
		<div class="meta">
			<div>${result.demographics ? `${result.demographics.ageYears}y ${result.demographics.sex === 'female' ? 'F' : 'M'} · ` : ''}${result.heightCm} cm${result.demographics?.weightKg ? ` · ${result.demographics.weightKg} kg` : ''}${m.hof.bmi !== null ? ` (BMI ${m.hof.bmi.toFixed(1)})` : ''}</div>
			<div>${esc(rc.view)}: ${esc(vpCopy.label)} (${Math.round(result.viewpoint.azimuthDeg)}°) · ${esc(calLabel)}</div>
		</div>
	</div>

	<div class="badges">
		<span class="badge ${rel.overall === 'high' ? 'good' : rel.overall === 'moderate' ? 'warn' : 'alert'}">${esc(rc.reliability)}: ${esc(rel.overall.toUpperCase())}</span>
		<span class="badge ${tier.tone === 'optimal' || tier.tone === 'good' ? 'good' : tier.tone === 'warn' ? 'warn' : 'alert'}">${esc(rc.ambulation)}: ${esc(tierLabel)} (${esc(tier.rangeText)})</span>
		${inf ? `<span class="badge ${inf.fallRiskLevel === 'low' ? 'good' : inf.fallRiskLevel === 'moderate' ? 'warn' : 'alert'}">${esc(rc.fallRisk)}: ${esc(inf.fallRiskLevel.toUpperCase())}</span>` : ''}
		${inf ? `<span class="badge">sGPS (6-GVS): ${inf.gps.gpsDeg.toFixed(1)}°</span>` : ''}
		${inf ? `<span class="badge">${esc(rc.screening)}: ${esc(inf.primary.nameKo)} (${inf.primary.matchPct.toFixed(1)}%)</span>` : ''}
	</div>

	${rel.nonSagittalCaution ? `<div class="caution">${esc(rc.nonSagittalCaution)}</div>` : ''}

	<div class="sec-title">${esc(rc.secKinematics)}</div>
	<div class="grid-4">
		${buildJointSvg(rc.hip, normBundle.hip.mean, normBundle.hip.sd, result.cycleCurves.leftHip, result.cycleCurves.rightHip, -25, tType === 'stairs' ? 85 : 65, hasL, hasR)}
		${buildJointSvg(rc.knee, normBundle.knee.mean, normBundle.knee.sd, result.cycleCurves.leftKnee, result.cycleCurves.rightKnee, -10, tType === 'stairs' ? 105 : 95, hasL, hasR)}
		${buildJointSvg(rc.ankle, normBundle.ankle.mean, normBundle.ankle.sd, result.cycleCurves.leftAnkle, result.cycleCurves.rightAnkle, -35, 35, hasL, hasR)}
		${buildCyclogramSvg(rc.cyclogram, normBundle.hip.mean, normBundle.knee.mean, result.cycleCurves.leftHip, result.cycleCurves.leftKnee, result.cycleCurves.rightHip, result.cycleCurves.rightKnee, hasL, hasR)}
	</div>

	${gvsItems.length > 0 ? `<div class="sec-title">${esc(rc.secMap)}</div>
	<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:6px;">
		${gvsItems.map((g) => `<div class="card"><div class="klabel">${esc(g.label)}</div><div class="kval" style="font-size:12px;color:${g.val >= 11 ? '#991B1B' : g.val >= 7 ? '#92400E' : '#065F46'}">${g.val.toFixed(1)}°</div><div style="height:4px;background:#E2E8F0;border-radius:2px;margin-top:3px;"><div style="height:4px;width:${Math.min(100, Math.round((g.val / 25) * 100))}%;background:${g.val >= 11 ? '#DC2626' : g.val >= 7 ? '#D97706' : '#0F766E'};border-radius:2px;"></div></div></div>`).join('')}
	</div>` : ''}

	<div class="grid-2">
		<div>
			<div class="sec-title">${esc(rc.secSpatio)}</div>
			<table>
				<thead><tr><th>${esc(rc.colMetric)}</th><th class="num">${esc(rc.colLeftTotal)}</th><th class="num">${esc(rc.colRight)}</th><th class="num">${esc(rc.colRef)}</th></tr></thead>
				<tbody>
					<tr><td>${esc(t.table.rowSpeedLevel)}</td><td class="num">${m.gaitSpeedMs.toFixed(2)}</td><td class="num">—</td><td class="num">${rel.speedStride === 'low' ? esc(t.table.sideViewReq) : '1.20–1.45'}</td></tr>
					<tr><td>${esc(t.table.rowCadence)}</td><td class="num">${m.cadenceSpm.toFixed(1)}</td><td class="num">—</td><td class="num">100–120</td></tr>
					<tr><td>${esc(t.table.rowStride)} / ${esc(t.table.rowStep)}</td><td class="num">${m.strideLengthCm.toFixed(1)} / ${m.leftStepLengthCm.toFixed(1)}</td><td class="num">${m.rightStepLengthCm.toFixed(1)}</td><td class="num">130–155</td></tr>
					<tr><td>${esc(t.table.rowStanceSwing)}</td><td class="num">${m.leftStancePct.toFixed(1)} / ${m.leftSwingPct.toFixed(1)}</td><td class="num">${m.rightStancePct.toFixed(1)} / ${m.rightSwingPct.toFixed(1)}</td><td class="num">58–62%</td></tr>
					<tr><td>${esc(t.table.rowDoubleSupport)}</td><td class="num">${m.doubleSupportPct.toFixed(1)}</td><td class="num">—</td><td class="num">18–22%</td></tr>
					<tr><td>${esc(t.table.rowMtcLevel)}</td><td class="num">${m.leftMtcCm.toFixed(2)}</td><td class="num">${m.rightMtcCm.toFixed(2)}</td><td class="num">${rel.sagittalMtcAnkle === 'low' ? esc(t.table.sideViewReq) : '1.20–2.00'}</td></tr>
					<tr><td>${esc(t.table.rowSi)} / ${esc(t.table.rowCv)}</td><td class="num">${m.symmetryIndexPct.toFixed(1)} / ${m.strideTimeVariabilityCv.toFixed(1)}</td><td class="num">—</td><td class="num">&lt;5 / &lt;3</td></tr>
					<tr><td>${esc(t.table.rowTrunkLean)} / ${esc(t.table.frontalStepWidth)}</td><td class="num">${m.meanTrunkLeanDeg.toFixed(1)}°</td><td class="num">${m.frontal.meanStepWidthCm.toFixed(1)} cm</td><td class="num">0–8° / 6–13</td></tr>
				</tbody>
			</table>
		</div>
		<div>
			<div class="sec-title">${esc(rc.secMilestones)}</div>
			<table>
				<thead><tr><th>${esc(rc.colMilestone)}</th><th class="num">%GC</th><th class="num">L</th><th class="num">R</th><th class="num">${esc(rc.colRef)}</th></tr></thead>
				<tbody>
					${milestones
						.map(
							(ms) => `<tr>
								<td>${esc(milestoneLabel(ms.id))}</td>
								<td class="num">${esc(ms.windowPct)}</td>
								<td class="num">${ms.leftDeg === null ? '—' : ms.leftDeg.toFixed(1)}</td>
								<td class="num">${ms.rightDeg === null ? '—' : ms.rightDeg.toFixed(1)}</td>
								<td class="num">${ms.norm[0]}..${ms.norm[1]}°</td>
							</tr>`
						)
						.join('')}
				</tbody>
			</table>
		</div>
	</div>

	${trendRows ? `<div class="sec-title">${esc(rc.secLongitudinal)} (${esc(patientCode)})</div>
	<table>
		<thead><tr><th>${esc(rc.colVisit)}</th><th>${esc(rc.colDate)}</th><th class="num">Speed (m/s)</th><th class="num">Cadence</th><th class="num">sGPS (°)</th><th class="num">SI (%)</th><th class="num">min MTC (cm)</th></tr></thead>
		<tbody>${trendRows}</tbody>
	</table>` : ''}

	<div class="sec-title">${esc(rc.secTargets)}</div>
	<ul style="margin:2px 0 6px;padding-left:16px;font-size:9.5px;">
		${plan.targets
			.slice(0, 4)
			.map(
				(tg) => `<li><strong>${esc(tg.areaKo)}</strong>: ${esc(tg.currentText)} → ${esc(tg.targetText)} (${esc(tg.deltaText)})</li>`
			)
			.join('')}
	</ul>

	<div class="footer">
		<div style="max-width:65%;">
			<div style="margin-bottom:2px;color:#475569;">CoM: Winter 14-seg | Hip ref: ${esc(result.biomechanicsMeta?.hipReference === 'trunk_monocular' ? 'Trunk-rel (video)' : 'Trunk-rel (+ISB pelvic est.)')} | sGPS (6-GVS) | GRF: CoM-accel est. (non-force-plate)</div>
			<strong>${esc(rc.disclaimerTitle)}:</strong> ${esc(rc.disclaimerBody)}
		</div>
		<div class="sig">${esc(rc.signature)}: ______________________</div>
	</div>
</body>
</html>`;
}

export function openPrintableReport(
	result: GaitAnalysisResult,
	locale: Locale,
	opts: { patientCode?: string; visitLabel?: string; sessions?: SavedClinicalSession[] } = {}
): boolean {
	if (typeof window === 'undefined') return false;
	const html = buildPrintableReportHtml(result, locale, opts);
	const win = window.open('', '_blank', 'width=960,height=780');
	if (!win) return false;
	win.document.open();
	win.document.write(html);
	win.document.close();
	win.focus();
	setTimeout(() => {
		try {
			win.print();
		} catch {
			// Leave window open for manual Cmd/Ctrl+P
		}
	}, 280);
	return true;
}
