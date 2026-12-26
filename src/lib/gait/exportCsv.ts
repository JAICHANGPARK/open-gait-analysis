import type { GaitAnalysisResult } from './types';

function fmt(n: number): string {
	return Number.isFinite(n) ? n.toFixed(2) : '';
}

export function buildGaitCsv(result: GaitAnalysisResult): string {
	const scaleCm = result.heightCm / 100;
	const header = [
		'frame',
		'time_sec',
		'left_phase',
		'right_phase',
		'pelvic_tilt_deg',
		'lumbar_deg',
		'trunk_lean_deg',
		'left_thigh_deg',
		'right_thigh_deg',
		'left_hip_deg',
		'right_hip_deg',
		'left_knee_deg',
		'right_knee_deg',
		'left_ankle_deg',
		'right_ankle_deg',
		'left_toe_rel_x_cm',
		'left_toe_rel_y_cm',
		'right_toe_rel_x_cm',
		'right_toe_rel_y_cm',
		'left_ankle_rel_x_cm',
		'left_ankle_rel_y_cm',
		'right_ankle_rel_x_cm',
		'right_ankle_rel_y_cm',
		'com_vertical_cm',
		'pelvic_obliquity_deg',
		'step_width_cm',
		'left_stance',
		'right_stance'
	];

	const lines = [header.join(',')];
	for (const f of result.frames) {
		lines.push(
			[
				f.frameIndex,
				f.timeSec.toFixed(3),
				f.leftPhase ?? '',
				f.rightPhase ?? '',
				fmt(f.angles.pelvicTilt),
				fmt(f.angles.lumbarAngle),
				fmt(f.angles.trunkLean),
				fmt(f.angles.leftThigh),
				fmt(f.angles.rightThigh),
				fmt(f.angles.leftHip),
				fmt(f.angles.rightHip),
				fmt(f.angles.leftKnee),
				fmt(f.angles.rightKnee),
				fmt(f.angles.leftAnkle),
				fmt(f.angles.rightAnkle),
				fmt(f.leftFootRel.x * scaleCm),
				fmt(f.leftFootRel.y * scaleCm),
				fmt(f.rightFootRel.x * scaleCm),
				fmt(f.rightFootRel.y * scaleCm),
				fmt(f.leftAnkleRel.x * scaleCm),
				fmt(f.leftAnkleRel.y * scaleCm),
				fmt(f.rightAnkleRel.x * scaleCm),
				fmt(f.rightAnkleRel.y * scaleCm),
				fmt(f.comVerticalPctH * scaleCm),
				fmt(f.frontal.pelvicObliquityDeg),
				fmt(f.frontal.stepWidthPctH * scaleCm),
				f.leftStance ? 1 : 0,
				f.rightStance ? 1 : 0
			].join(',')
		);
	}

	return '\uFEFF' + lines.join('\n');
}

export function downloadGaitCsv(result: GaitAnalysisResult, filename?: string): void {
	const csv = buildGaitCsv(result);
	const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename ?? `gaitlab-${result.presetId ?? result.source}-${Date.now()}.csv`;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	URL.revokeObjectURL(url);
}
