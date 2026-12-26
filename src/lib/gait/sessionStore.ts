import { MCID_THRESHOLDS, classifyAmbulationTier, type AmbulationTierId, type MetricDelta } from './clinicalReport';
import type { BiologicalSex, GaitAnalysisResult } from './types';

export const CLINICAL_SESSIONS_STORAGE_KEY = 'gaitlab-clinical-sessions-v1';

export interface SavedClinicalSession {
	id: string;
	patientCode: string;
	visitLabel: string;
	notes: string;
	savedAtIso: string;
	source: 'simulator' | 'video';
	viewpointLabel: string;
	calibrated: boolean;
	knownDistanceM: number | null;
	heightCm: number;
	ageYears: number;
	sex: BiologicalSex;
	weightKg: number | null;
	speedMs: number;
	cadenceSpm: number;
	strideLengthCm: number;
	leftStancePct: number;
	rightStancePct: number;
	doubleSupportPct: number;
	leftMtcCm: number;
	rightMtcCm: number;
	symmetryIndexPct: number;
	strideTimeVariabilityCv: number;
	gpsDeg: number;
	ambulationTier: AmbulationTierId;
	primaryPatternName: string;
}

export interface SessionSaveMeta {
	patientCode: string;
	visitLabel: string;
	notes?: string;
}

export interface LongitudinalTrendSummary {
	patientCode: string;
	sessions: SavedClinicalSession[];
	firstToLatest: {
		speed: MetricDelta;
		gps: MetricDelta;
		si: MetricDelta;
		minMtc: MetricDelta;
	} | null;
}

export function createClinicalSessionRecord(
	result: GaitAnalysisResult,
	meta: SessionSaveMeta
): SavedClinicalSession {
	const m = result.metrics;
	const code = meta.patientCode.trim() || 'PT-001';
	const visit = meta.visitLabel.trim() || new Date().toISOString().slice(0, 10);
	const tier = classifyAmbulationTier(m.gaitSpeedMs);

	return {
		id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
		patientCode: code,
		visitLabel: visit,
		notes: (meta.notes ?? '').trim(),
		savedAtIso: new Date().toISOString(),
		source: result.source,
		viewpointLabel: result.viewpoint.labelKo,
		calibrated: Boolean(result.calibration),
		knownDistanceM: result.calibration?.knownDistanceM ?? null,
		heightCm: result.heightCm,
		ageYears: result.demographics?.ageYears ?? 35,
		sex: result.demographics?.sex ?? 'male',
		weightKg: result.demographics?.weightKg ?? null,
		speedMs: Number(m.gaitSpeedMs.toFixed(3)),
		cadenceSpm: Number(m.cadenceSpm.toFixed(1)),
		strideLengthCm: Number(m.strideLengthCm.toFixed(1)),
		leftStancePct: Number(m.leftStancePct.toFixed(1)),
		rightStancePct: Number(m.rightStancePct.toFixed(1)),
		doubleSupportPct: Number(m.doubleSupportPct.toFixed(1)),
		leftMtcCm: Number(m.leftMtcCm.toFixed(2)),
		rightMtcCm: Number(m.rightMtcCm.toFixed(2)),
		symmetryIndexPct: Number(m.symmetryIndexPct.toFixed(1)),
		strideTimeVariabilityCv: Number(m.strideTimeVariabilityCv.toFixed(1)),
		gpsDeg: Number((result.inference?.gps.gpsDeg ?? 0).toFixed(2)),
		ambulationTier: tier.id,
		primaryPatternName: result.inference?.primary.nameKo ?? 'Normal'
	};
}

export function loadClinicalSessions(): SavedClinicalSession[] {
	if (typeof window === 'undefined' || !window.localStorage) return [];
	try {
		const raw = window.localStorage.getItem(CLINICAL_SESSIONS_STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as SavedClinicalSession[]) : [];
	} catch {
		return [];
	}
}

export function persistClinicalSessions(list: SavedClinicalSession[]): void {
	if (typeof window === 'undefined' || !window.localStorage) return;
	try {
		window.localStorage.setItem(CLINICAL_SESSIONS_STORAGE_KEY, JSON.stringify(list));
	} catch {
		// Ignore quota errors gracefully
	}
}

export function saveClinicalSession(
	result: GaitAnalysisResult,
	meta: SessionSaveMeta
): SavedClinicalSession[] {
	const rec = createClinicalSessionRecord(result, meta);
	const next = [...loadClinicalSessions(), rec];
	persistClinicalSessions(next);
	return next;
}

export function deleteClinicalSession(id: string): SavedClinicalSession[] {
	const next = loadClinicalSessions().filter((s) => s.id !== id);
	persistClinicalSessions(next);
	return next;
}

export function computeLongitudinalTrend(
	sessions: SavedClinicalSession[],
	patientCode: string
): LongitudinalTrendSummary {
	const filtered = sessions
		.filter((s) => s.patientCode === patientCode)
		.sort((a, b) => a.savedAtIso.localeCompare(b.savedAtIso));

	if (filtered.length < 2) {
		return { patientCode, sessions: filtered, firstToLatest: null };
	}

	const first = filtered[0];
	const latest = filtered[filtered.length - 1];
	const dSpeed = latest.speedMs - first.speedMs;
	const dGps = latest.gpsDeg - first.gpsDeg;
	const dSi = latest.symmetryIndexPct - first.symmetryIndexPct;
	const dMtc = Math.min(latest.leftMtcCm, latest.rightMtcCm) - Math.min(first.leftMtcCm, first.rightMtcCm);

	return {
		patientCode,
		sessions: filtered,
		firstToLatest: {
			speed: {
				delta: dSpeed,
				mcidMet: Math.abs(dSpeed) >= MCID_THRESHOLDS.speedMs,
				improved: dSpeed > 0
			},
			gps: {
				delta: dGps,
				mcidMet: Math.abs(dGps) >= MCID_THRESHOLDS.gpsDeg,
				improved: dGps < 0
			},
			si: {
				delta: dSi,
				mcidMet: Math.abs(dSi) >= MCID_THRESHOLDS.symmetryIndexPct,
				improved: dSi < 0
			},
			minMtc: {
				delta: dMtc,
				mcidMet: Math.abs(dMtc) >= MCID_THRESHOLDS.mtcCm,
				improved: dMtc > 0
			}
		}
	};
}

export function exportSessionsResearchJson(sessions: SavedClinicalSession[]): string {
	return JSON.stringify(
		{
			schema: 'gaitlab-research-sessions-v1',
			exportedAtIso: new Date().toISOString(),
			count: sessions.length,
			sessions
		},
		null,
		2
	);
}
