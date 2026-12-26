import type { BmiCategory } from '#lib/gait/normative';
import type { GaitDisorderPatternId, GaitPhaseId, GaitPresetId } from '#lib/gait/types';
import type { Messages } from './messages';

export interface PatternLocaleMeta {
	name: string;
	category: string;
	conditions: string[];
	summary: string;
	recommendation: string;
	rehabTips: string[];
}

export interface LocalePack {
	messages: Messages;
	presets: Record<GaitPresetId, { name: string; summary: string; clinicalCause: string }>;
	phases: Record<GaitPhaseId, { name: string; task: string }>;
	bmi: Record<BmiCategory['level'], string>;
	samples: Record<
		| 'outdoor-multiangle'
		| 'nih-crouch-gait-lr'
		| 'nih-crouch-gait-rl'
		| 'parkinson-outdoor-rear'
		| 'parkinson-acoustic-cue'
		| 'parkinsonism-walker-hallway'
		| 'exoskeleton-rehab-gait',
		{ title: string; subtitle: string; angle: string }
	>;
	viewpoints: {
		side_right: string;
		side_left: string;
		front: string;
		back: string;
		oblique: string;
		guideSagittal: string;
		guideNonSagittal: string;
	};
	clinical: {
		patterns: Record<GaitDisorderPatternId, PatternLocaleMeta>;
		criteriaLabels: Record<string, string>;
		tokens: {
			or: string;
			and: string;
			diff: string;
			min: string;
			stanceDiff: string;
			stance: string;
			ankle: string;
			sway: string;
			width: string;
		};
		confidence: {
			ok: string;
			nonLevel: string;
			lowQuality: string;
			fewCycles: string;
		};
		fallReasons: {
			lowMtc: string;
			slowSpeed: string;
			highCv: string;
			longDs: string;
			highSi: string;
		};
		correction: {
			areas: {
				step_reach: string;
				mtc_height: string;
				knee_curve: string;
				hip_curve: string;
				ankle_curve: string;
				symmetry_trunk: string;
			};
			sideShort: {
				left: string;
				right: string;
			};
			tokens: {
				onTarget: string;
				longer: string;
				adjust: string;
				lift: string;
				reduce: string;
				stance: string;
				swingMin: string;
				swing: string;
				tst: string;
				pushOff: string;
				push: string;
				dorsi: string;
				extend: string;
				flex: string;
				ext: string;
				upright: string;
				trunk: string;
				improve: string;
				extendFwd: string;
				adjustStep: string;
				liftToe: string;
				reduceLift: string;
				extendStance: string;
				flexSwing: string;
				reduceFlex: string;
				hipExtend: string;
				incRom: string;
				dorsiflex: string;
				pushPlus: string;
				posture: string;
				symmetry: string;
				maintain: string;
			};
			guides: {
				step_reach: string;
				mtc_height: string;
				knee_curve: string;
				hip_curve: string;
				ankle_curve: string;
				symmetry_trunk: string;
				ok: string;
			};
			summaryOptimal: string;
			summaryNeeds: string;
			speedLowNote: string;
		};
		findings: {
			incline1: string;
			incline2: string;
			stairs1: string;
			stairs2: string;
			speedLine: string;
			bmiLoad: string;
			asymHigh: string;
			asymOk: string;
			mtcLow: string;
			mtcHigh: string;
			trunkHigh: string;
			cvHigh: string;
		};
	};
}

export function tpl(template: string, vars: Record<string, string | number>): string {
	return template.replace(/\{(\w+)\}/g, (_, k) =>
		vars[k] !== undefined ? String(vars[k]) : `{${k}}`
	);
}
