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
import type { GaitAnalysisResult } from './types';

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
		<text x="${padL}" y="11" font-size="9" font-weight="700" fill="#0F172A">Hip-Knee Cyclogram</text>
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
	const rel = evaluateMetricReliability(result);
	const tier = classifyAmbulationTier(m.gaitSpeedMs);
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
				{ label: 'Hip L', val: inf.gps.leftHipGvs },
				{ label: 'Hip R', val: inf.gps.rightHipGvs },
				{ label: 'Knee L', val: inf.gps.leftKneeGvs },
				{ label: 'Knee R', val: inf.gps.rightKneeGvs },
				{ label: 'Ankle L', val: inf.gps.leftAnkleGvs },
				{ label: 'Ankle R', val: inf.gps.rightAnkleGvs }
			]
		: [];

	const calLabel = result.calibration
		? `Calibrated ${result.calibration.knownDistanceM.toFixed(2)} m (Tilt ${result.calibration.horizonTiltDeg.toFixed(1)}°)`
		: result.source === 'simulator'
			? 'Parametric Model'
			: 'Uncalibrated (height ratio)';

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
<title>GaitLab Clinical Report - ${esc(patientCode)}</title>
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
			<h1 class="title">GaitLab Clinical Gait Analysis Report</h1>
			<div class="sub">Patient ID: <strong>${esc(patientCode)}</strong> · Visit: ${esc(visitLabel)} · Date: ${esc(dateStr)}</div>
		</div>
		<div class="meta">
			<div>${result.demographics ? `${result.demographics.ageYears}y ${result.demographics.sex === 'female' ? 'F' : 'M'} · ` : ''}${result.heightCm} cm${result.demographics?.weightKg ? ` · ${result.demographics.weightKg} kg` : ''}${m.hof.bmi !== null ? ` (BMI ${m.hof.bmi.toFixed(1)})` : ''}</div>
			<div>View: ${esc(result.viewpoint.detectedView)} (${Math.round(result.viewpoint.azimuthDeg)}°) · ${esc(calLabel)}</div>
		</div>
	</div>

	<div class="badges">
		<span class="badge ${rel.overall === 'high' ? 'good' : rel.overall === 'moderate' ? 'warn' : 'alert'}">Reliability: ${esc(rel.overall.toUpperCase())}</span>
		<span class="badge ${tier.tone === 'optimal' || tier.tone === 'good' ? 'good' : tier.tone === 'warn' ? 'warn' : 'alert'}">Ambulation: ${esc(tier.id)} (${esc(tier.rangeText)})</span>
		${inf ? `<span class="badge ${inf.fallRiskLevel === 'low' ? 'good' : inf.fallRiskLevel === 'moderate' ? 'warn' : 'alert'}">Fall Risk: ${esc(inf.fallRiskLevel.toUpperCase())}</span>` : ''}
		${inf ? `<span class="badge">GPS: ${inf.gps.gpsDeg.toFixed(1)}°</span>` : ''}
		${inf ? `<span class="badge">Screening: ${esc(inf.primary.nameKo)} (${inf.primary.matchPct.toFixed(1)}%)</span>` : ''}
	</div>

	${rel.nonSagittalCaution ? `<div class="caution">Non-sagittal or low-visibility recording detected: frontal metrics (obliquity, sway, step width) are prioritized; confirm MTC, ankle angles, and differential pattern against a pure side-view capture.</div>` : ''}

	<div class="sec-title">Sagittal Kinematics (0–100% GC · Blue: Left · Orange: Right · Gray: ±1SD Norm)</div>
	<div class="grid-4">
		${buildJointSvg('Hip (°)', normBundle.hip.mean, normBundle.hip.sd, result.cycleCurves.leftHip, result.cycleCurves.rightHip, -25, tType === 'stairs' ? 85 : 65, hasL, hasR)}
		${buildJointSvg('Knee (°)', normBundle.knee.mean, normBundle.knee.sd, result.cycleCurves.leftKnee, result.cycleCurves.rightKnee, -10, tType === 'stairs' ? 105 : 95, hasL, hasR)}
		${buildJointSvg('Ankle (°)', normBundle.ankle.mean, normBundle.ankle.sd, result.cycleCurves.leftAnkle, result.cycleCurves.rightAnkle, -35, 35, hasL, hasR)}
		${buildCyclogramSvg(normBundle.hip.mean, normBundle.knee.mean, result.cycleCurves.leftHip, result.cycleCurves.leftKnee, result.cycleCurves.rightHip, result.cycleCurves.rightKnee, hasL, hasR)}
	</div>

	${gvsItems.length > 0 ? `<div class="sec-title">Baker (2009) MAP · 6-Joint GVS Profile</div>
	<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:6px;">
		${gvsItems.map((g) => `<div class="card"><div class="klabel">${esc(g.label)}</div><div class="kval" style="font-size:12px;color:${g.val >= 11 ? '#991B1B' : g.val >= 7 ? '#92400E' : '#065F46'}">${g.val.toFixed(1)}°</div><div style="height:4px;background:#E2E8F0;border-radius:2px;margin-top:3px;"><div style="height:4px;width:${Math.min(100, Math.round((g.val / 25) * 100))}%;background:${g.val >= 11 ? '#DC2626' : g.val >= 7 ? '#D97706' : '#0F766E'};border-radius:2px;"></div></div></div>`).join('')}
	</div>` : ''}

	<div class="grid-2">
		<div>
			<div class="sec-title">Spatiotemporal Summary</div>
			<table>
				<thead><tr><th>Metric</th><th class="num">L / Total</th><th class="num">R</th><th class="num">Ref</th></tr></thead>
				<tbody>
					<tr><td>Gait Speed (m/s)</td><td class="num">${m.gaitSpeedMs.toFixed(2)}</td><td class="num">—</td><td class="num">${rel.speedStride === 'low' ? 'Low Rel' : '1.20–1.45'}</td></tr>
					<tr><td>Cadence (spm)</td><td class="num">${m.cadenceSpm.toFixed(1)}</td><td class="num">—</td><td class="num">100–120</td></tr>
					<tr><td>Stride / Step (cm)</td><td class="num">${m.strideLengthCm.toFixed(1)} / ${m.leftStepLengthCm.toFixed(1)}</td><td class="num">${m.rightStepLengthCm.toFixed(1)}</td><td class="num">130–155</td></tr>
					<tr><td>Stance / Swing (%)</td><td class="num">${m.leftStancePct.toFixed(1)} / ${m.leftSwingPct.toFixed(1)}</td><td class="num">${m.rightStancePct.toFixed(1)} / ${m.rightSwingPct.toFixed(1)}</td><td class="num">58–62%</td></tr>
					<tr><td>Double Support (%)</td><td class="num">${m.doubleSupportPct.toFixed(1)}</td><td class="num">—</td><td class="num">18–22%</td></tr>
					<tr><td>Mid-Swing MTC (cm)</td><td class="num">${m.leftMtcCm.toFixed(2)}</td><td class="num">${m.rightMtcCm.toFixed(2)}</td><td class="num">${rel.sagittalMtcAnkle === 'low' ? 'Side req' : '1.20–2.00'}</td></tr>
					<tr><td>Symmetry Index / CV (%)</td><td class="num">${m.symmetryIndexPct.toFixed(1)} / ${m.strideTimeVariabilityCv.toFixed(1)}</td><td class="num">—</td><td class="num">&lt;5 / &lt;3</td></tr>
					<tr><td>Trunk Lean / Step Width</td><td class="num">${m.meanTrunkLeanDeg.toFixed(1)}°</td><td class="num">${m.frontal.meanStepWidthCm.toFixed(1)} cm</td><td class="num">0–8° / 6–13</td></tr>
				</tbody>
			</table>
		</div>
		<div>
			<div class="sec-title">PT Phase-Specific Joint Milestones (deg)</div>
			<table>
				<thead><tr><th>Milestone</th><th class="num">%GC</th><th class="num">L</th><th class="num">R</th><th class="num">Norm</th></tr></thead>
				<tbody>
					${milestones
						.map(
							(ms) => `<tr>
								<td>${esc(ms.id)}</td>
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

	${trendRows ? `<div class="sec-title">Longitudinal Progress (${esc(patientCode)})</div>
	<table>
		<thead><tr><th>Visit</th><th>Date</th><th class="num">Speed (m/s)</th><th class="num">Cadence</th><th class="num">GPS (°)</th><th class="num">SI (%)</th><th class="num">min MTC (cm)</th></tr></thead>
		<tbody>${trendRows}</tbody>
	</table>` : ''}

	<div class="sec-title">Priority Rehab Targets</div>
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
			<strong>Non-Diagnostic Disclaimer:</strong> Screening & educational aid only. Not cleared as a medical device (MFDS/FDA SaMD). Confirm clinical decisions with a qualified physician and gold-standard instrumented gait analysis when indicated.
		</div>
		<div class="sig">Clinician / PT Signature: ______________________</div>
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
