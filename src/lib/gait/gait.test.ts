import { describe, expect, test } from 'bun:test';
import {
	buildAxisTicks,
	computeSafeAxisBounds,
	getCyclogramLivePoint,
	getLoopLivePoint
} from './chartBounds';
import { computeFloorCalibration, derotateKeypoints2D, derotateKeypoints3D } from './calibration';
import {
	captureBaselineSnapshot,
	classifyAmbulationTier,
	compareWithBaseline,
	evaluateMetricReliability,
	extractClinicalMilestones,
	formatClinicalSoapNote
} from './clinicalReport';
import { buildPrintableReportHtml } from './printReport';
import {
	computeLongitudinalTrend,
	createClinicalSessionRecord,
	exportSessionsResearchJson
} from './sessionStore';
import { inferGaitDisorders } from './classifier';
import { buildTriads, classifyViewpoint } from './viewpoint';
import { butterworthLowPassZeroPhase, hampelDespike, interpolateLowVisibility } from './filter';
import { buildGaitCorrectionPlan } from './guidance';
import { analyzeGaitFrames, sanitizeVideoPose3D } from './kinematics';
import {
	WINTER_SEGMENT_MASSES,
	computeWholeBodyCom2D,
	computeWholeBodyCom3D,
	estimateGaitKinetics
} from './kinetics';
import fs from 'node:fs';
import path from 'node:path';
import { defaultAnthropometry, getAgeSexSpeedNorm } from './normative';
import { normalizeBridgeUrl, parseGvhmrExportJson } from './gvhmrBridge';
import { POSE_MODELS, formatBytesMb } from './modelStore';
import {
	RTMW3D_H,
	RTMW3D_W,
	alignRtmw3dCameraPitch,
	computePersonCropRect,
	mapRtmw3dOutputToPose,
	rgbaToRtmw3dTensor
} from './rtmw3d';
import { generateSimulatedGait } from './simulator';
import { STAGE3D_PRESETS, projectPoint3D } from './stage3d';
import { getStairElevationPctH } from './terrain';
import { buildLocalizedFindings, localizeCorrectionPlan, localizeInferenceReport } from '../i18n/clinical';
import { LOCALES } from '../i18n/locales';
import { registerLocalePack } from '../i18n/registry';
import type { LocalePack } from '../i18n/schema';
import { computeRovingIndex } from '../ui/a11y';
import { KEYPOINT_NAMES, type PoseKeypoints3D, type RawPoseFrame } from './types';

describe('signal filter', () => {
	test('interpolates low visibility gaps cleanly', () => {
		const vals = [0, 999, 999, 3, 4];
		const vis = [0.9, 0.1, 0.1, 0.9, 0.9];
		const out = interpolateLowVisibility(vals, vis, 0.3);
		expect(out[1]).toBeCloseTo(1, 5);
		expect(out[2]).toBeCloseTo(2, 5);
		expect(out[3]).toBeCloseTo(3, 5);
	});

	test('zero-phase Butterworth reduces high-frequency noise without phase shift', () => {
		const fps = 60;
		const n = 240;
		const clean: number[] = [];
		const noisy: number[] = [];
		for (let i = 0; i < n; i++) {
			const t = i / fps;
			clean.push(Math.sin(2 * Math.PI * 1.2 * t) * 20);
			noisy.push(Math.sin(2 * Math.PI * 1.2 * t) * 20 + Math.sin(2 * Math.PI * 18 * t) * 8);
		}
		const filtered = butterworthLowPassZeroPhase(noisy, fps, 5.0);
		expect(filtered.every((v) => Number.isFinite(v))).toBe(true);

		const rmse = (a: number[], b: number[]) =>
			Math.sqrt(a.reduce((acc, v, i) => acc + (v - b[i]) ** 2, 0) / a.length);
		expect(rmse(filtered.slice(30, n - 30), clean.slice(30, n - 30))).toBeLessThan(
			rmse(noisy.slice(30, n - 30), clean.slice(30, n - 30)) * 0.25
		);
	});
});

describe('clinical gait accuracy (170cm adult reference)', () => {
	const normal = generateSimulatedGait('normal', { heightCm: 170 });
	const parkinson = generateSimulatedGait('parkinson', { heightCm: 170 });
	const hemiplegic = generateSimulatedGait('hemiplegic', { heightCm: 170 });
	const steppage = generateSimulatedGait('steppage', { heightCm: 170 });
	const antalgic = generateSimulatedGait('antalgic', { heightCm: 170 });
	const ataxic = generateSimulatedGait('ataxic', { heightCm: 170 });

	const summary = (name: string, r: typeof normal) => ({
		name,
		spd: r.metrics.gaitSpeedMs.toFixed(2),
		cad: r.metrics.cadenceSpm.toFixed(1),
		stride: r.metrics.strideLengthCm.toFixed(1),
		stepLR: `${r.metrics.leftStepLengthCm.toFixed(1)}/${r.metrics.rightStepLengthCm.toFixed(1)}`,
		stanceLR: `${r.metrics.leftStancePct.toFixed(1)}/${r.metrics.rightStancePct.toFixed(1)}`,
		singleLR: `${r.metrics.leftSingleSupportPct.toFixed(1)}/${r.metrics.rightSingleSupportPct.toFixed(1)}`,
		ds: r.metrics.doubleSupportPct.toFixed(1),
		mtcLR: `${r.metrics.leftMtcCm.toFixed(2)}/${r.metrics.rightMtcCm.toFixed(2)}`,
		si: r.metrics.symmetryIndexPct.toFixed(1),
		cv: r.metrics.strideTimeVariabilityCv.toFixed(1),
		stepCv: r.metrics.stepLengthVariabilityCv.toFixed(1),
		kneePkLR: `${r.metrics.leftPeakKneeFlexDeg.toFixed(1)}/${r.metrics.rightPeakKneeFlexDeg.toFixed(1)}`,
		kneeMinStLR: `${r.metrics.leftMinKneeStanceDeg.toFixed(1)}/${r.metrics.rightMinKneeStanceDeg.toFixed(1)}`,
		ankMinLR: `${r.metrics.leftMinAnkleDeg.toFixed(1)}/${r.metrics.rightMinAnkleDeg.toFixed(1)}`,
		romHKA: `${r.metrics.leftHipRomDeg.toFixed(0)}/${r.metrics.leftKneeRomDeg.toFixed(0)}/${r.metrics.leftAnkleRomDeg.toFixed(0)}`,
		trunk: r.metrics.meanTrunkLeanDeg.toFixed(1)
	});

	console.table([
		summary('normal', normal),
		summary('parkinson', parkinson),
		summary('hemiplegic', hemiplegic),
		summary('steppage', steppage),
		summary('antalgic', antalgic),
		summary('ataxic', ataxic)
	]);

	test('normal matches Winter / Perry & Burnfield clinical ranges', () => {
		const m = normal.metrics;
		expect(m.gaitSpeedMs).toBeGreaterThanOrEqual(1.15);
		expect(m.gaitSpeedMs).toBeLessThanOrEqual(1.55);
		expect(m.cadenceSpm).toBeGreaterThanOrEqual(100);
		expect(m.cadenceSpm).toBeLessThanOrEqual(120);
		expect(m.leftStancePct).toBeGreaterThanOrEqual(57);
		expect(m.leftStancePct).toBeLessThanOrEqual(63);
		expect(m.rightStancePct).toBeGreaterThanOrEqual(57);
		expect(m.rightStancePct).toBeLessThanOrEqual(63);
		expect(m.doubleSupportPct).toBeGreaterThanOrEqual(15);
		expect(m.doubleSupportPct).toBeLessThanOrEqual(25);
		expect(m.leftSingleSupportPct + m.rightSingleSupportPct + m.doubleSupportPct).toBeCloseTo(100, 0);
		expect(m.leftMtcCm).toBeGreaterThanOrEqual(1.1);
		expect(m.leftMtcCm).toBeLessThanOrEqual(2.2);
		expect(m.symmetryIndexPct).toBeLessThan(4);
		expect(m.strideTimeVariabilityCv).toBeLessThan(2.5);
		expect(m.leftHipRomDeg).toBeGreaterThanOrEqual(36);
		expect(m.leftHipRomDeg).toBeLessThanOrEqual(50);
		expect(m.leftKneeRomDeg).toBeGreaterThanOrEqual(54);
		expect(m.leftKneeRomDeg).toBeLessThanOrEqual(68);
		expect(m.leftAnkleRomDeg).toBeGreaterThanOrEqual(20);
		expect(m.leftAnkleRomDeg).toBeLessThanOrEqual(35);
	});

	test('parkinson shows stooped posture, flexed knee stance, slow speed, short steps, low MTC', () => {
		const m = parkinson.metrics;
		expect(m.gaitSpeedMs).toBeLessThan(0.95);
		expect(m.leftStepLengthCm).toBeLessThan(48);
		expect(m.leftStancePct).toBeGreaterThanOrEqual(64);
		expect(m.doubleSupportPct).toBeGreaterThanOrEqual(28);
		expect(m.meanTrunkLeanDeg).toBeGreaterThanOrEqual(15);
		expect(m.leftMtcCm).toBeLessThan(1.1);
		expect(m.leftMinKneeStanceDeg).toBeGreaterThanOrEqual(8);
	});

	test('hemiplegic shows stiff paretic knee, prolonged sound stance, low paretic MTC, low CV', () => {
		const m = hemiplegic.metrics;
		expect(m.leftStancePct).toBeGreaterThan(m.rightStancePct + 6);
		expect(m.doubleSupportPct).toBeGreaterThanOrEqual(20);
		expect(m.rightPeakKneeFlexDeg).toBeLessThan(35);
		expect(m.leftPeakKneeFlexDeg).toBeGreaterThan(52);
		expect(m.rightMtcCm).toBeLessThan(0.8);
		expect(m.symmetryIndexPct).toBeGreaterThanOrEqual(16);
		expect(m.strideTimeVariabilityCv).toBeLessThan(8);
	});

	test('steppage shows severe ankle foot-drop, high knee flexion, elevated mid-swing MTC', () => {
		const m = steppage.metrics;
		expect(m.rightMinAnkleDeg).toBeLessThanOrEqual(-15);
		expect(m.rightPeakKneeFlexDeg).toBeGreaterThanOrEqual(72);
		expect(m.rightMtcCm).toBeGreaterThanOrEqual(3.5);
	});

	test('antalgic shows shortened painful stance with preserved knee swing flexion', () => {
		const m = antalgic.metrics;
		expect(m.rightStancePct).toBeLessThan(56);
		expect(m.leftStancePct).toBeGreaterThanOrEqual(64);
		expect(m.rightPeakKneeFlexDeg).toBeGreaterThanOrEqual(50);
		expect(m.leftPeakKneeFlexDeg).toBeGreaterThanOrEqual(50);
		expect(m.symmetryIndexPct).toBeGreaterThanOrEqual(12);
	});

	test('ataxic shows markedly elevated stride and step length variability', () => {
		const m = ataxic.metrics;
		expect(m.strideTimeVariabilityCv).toBeGreaterThanOrEqual(8);
		expect(m.stepLengthVariabilityCv).toBeGreaterThanOrEqual(8);
	});
});

describe('multi-angle 3D viewpoint detection & view-invariant kinematics', () => {
	const base = generateSimulatedGait('normal', { heightCm: 170 });

	/**
	 * Convert 2D sagittal normal gait into metric 3D worldKeypoints (hip-centered meters),
	 * rotated around gravity (+Y down) so subject faces camera azimuth `azimuthDeg`
	 * (0=front, 90=side_right walking +X, -90=side_left walking -X, 180=back, 45=oblique).
	 */
	function buildRotated3DFrames(azimuthDeg: number): RawPoseFrame[] {
		const az = (azimuthDeg * Math.PI) / 180;
		// Forward unit vector in MediaPipe world (+X right, +Z away from camera)
		const fx = Math.sin(az);
		const fz = -Math.cos(az);
		// Right unit vector = cross(down=(0,1,0), forward=(fx,0,fz)) = (fz, 0, -fx)
		const rx = fz;
		const rz = -fx;

		const heightM = 1.7;
		return base.frames.map((f) => {
			const kp = f.keypoints;
			const scale = base.bodyScale;
			const pelX = f.pelvis.x;
			const pelY = f.pelvis.y;

			const wkp = {} as PoseKeypoints3D;
			for (const name of KEYPOINT_NAMES) {
				const p = kp[name];
				const forwardM = ((p.x - pelX) / scale) * heightM;
				const downM = ((p.y - pelY) / scale) * heightM;
				const isLeft = name.startsWith('left');
				const isRight = name.startsWith('right');
				const halfW =
					name.includes('Shoulder') ? 0.19 : name.includes('Hip') ? 0.1 : name.includes('Elbow') || name.includes('Wrist') ? 0.21 : isLeft || isRight ? 0.095 : 0;
				const rightM = isLeft ? -halfW : isRight ? halfW : 0;

				wkp[name] = {
					x: forwardM * fx + rightM * rx,
					y: downM,
					z: forwardM * fz + rightM * rz,
					visibility: 0.99
				};
			}

			const kpRot = {} as RawPoseFrame['keypoints'];
			for (const name of KEYPOINT_NAMES) {
				kpRot[name] = {
					x: pelX + (wkp[name].x / heightM) * scale,
					y: pelY + (wkp[name].y / heightM) * scale,
					visibility: 0.99
				};
			}

			return {
				frameIndex: f.frameIndex,
				timeSec: f.timeSec,
				keypoints: kpRot,
				worldKeypoints: wkp
			};
		});
	}

	const frontRes = analyzeGaitFrames(buildRotated3DFrames(0), { fps: 30, cameraView: 'auto', heightCm: 170 });
	const backRes = analyzeGaitFrames(buildRotated3DFrames(180), { fps: 30, cameraView: 'auto', heightCm: 170 });
	const sideRRes = analyzeGaitFrames(buildRotated3DFrames(90), { fps: 30, cameraView: 'auto', heightCm: 170 });
	const sideLRes = analyzeGaitFrames(buildRotated3DFrames(-90), { fps: 30, cameraView: 'auto', heightCm: 170 });
	const obliqRes = analyzeGaitFrames(buildRotated3DFrames(45), { fps: 30, cameraView: 'auto', heightCm: 170 });

	test('classifies front, back, left/right side, and oblique viewpoints accurately', () => {
		expect(frontRes.viewpoint.detectedView).toBe('front');
		expect(frontRes.viewpoint.effectivePlane).toBe('frontal');
		expect(backRes.viewpoint.detectedView).toBe('back');
		expect(backRes.viewpoint.effectivePlane).toBe('frontal');
		expect(sideRRes.viewpoint.detectedView).toBe('side_right');
		expect(sideLRes.viewpoint.detectedView).toBe('side_left');
		expect(obliqRes.viewpoint.detectedView).toBe('oblique');
		expect(obliqRes.viewpoint.effectivePlane).toBe('oblique');
	});

	test('recovers view-invariant sagittal kinematics from front, back, and oblique 3D poses', () => {
		const refKnee = base.metrics.leftKneeRomDeg;
		const refHip = base.metrics.leftHipRomDeg;
		const refCad = base.metrics.cadenceSpm;
		const refStance = base.metrics.leftStancePct;

		for (const res of [frontRes, backRes, obliqRes]) {
			expect(res.viewpoint.used3DWorld).toBe(true);
			expect(Math.abs(res.metrics.leftKneeRomDeg - refKnee)).toBeLessThan(3);
			expect(Math.abs(res.metrics.leftHipRomDeg - refHip)).toBeLessThan(3);
			expect(Math.abs(res.metrics.cadenceSpm - refCad)).toBeLessThan(4);
			expect(Math.abs(res.metrics.leftStancePct - refStance)).toBeLessThan(4);
		}
	});
});

describe('anthropometry & 5-joint anatomical angles', () => {
	test('exposes finite pelvic tilt (7–14° mean anterior), lumbar, and thigh angles', () => {
		const norm = generateSimulatedGait('normal', { heightCm: 170 });
		const avgTilt =
			norm.frames.reduce((acc, f) => acc + f.angles.pelvicTilt, 0) / norm.frames.length;
		expect(avgTilt).toBeGreaterThanOrEqual(7);
		expect(avgTilt).toBeLessThanOrEqual(14);
		expect(norm.frames.every((f) => Number.isFinite(f.angles.lumbarAngle))).toBe(true);
		expect(norm.frames.every((f) => Number.isFinite(f.angles.leftThigh))).toBe(true);
		expect(norm.frames.every((f) => Number.isFinite(f.angles.rightThigh))).toBe(true);
	});

	test('longer thigh & shank segments increase stride length and decrease pendulum cadence', () => {
		const shortLeg = generateSimulatedGait('normal', {
			heightCm: 170,
			anthropometry: { thighCm: 36, shankCm: 36, footMm: 255 }
		});
		const longLeg = generateSimulatedGait('normal', {
			heightCm: 170,
			anthropometry: { thighCm: 48, shankCm: 48, footMm: 255 }
		});
		console.log('SHORT LEG:', {
			stride: shortLeg.metrics.strideLengthCm.toFixed(1),
			cad: shortLeg.metrics.cadenceSpm.toFixed(1)
		});
		console.log('LONG LEG:', {
			stride: longLeg.metrics.strideLengthCm.toFixed(1),
			cad: longLeg.metrics.cadenceSpm.toFixed(1)
		});
		expect(longLeg.metrics.strideLengthCm).toBeGreaterThan(shortLeg.metrics.strideLengthCm * 1.15);
		expect(longLeg.metrics.cadenceSpm).toBeLessThan(shortLeg.metrics.cadenceSpm - 5);
	});

	test('larger foot size extends forefoot reach along the gait trajectory loop', () => {
		const smallFoot = generateSimulatedGait('normal', {
			heightCm: 170,
			anthropometry: { thighCm: 41.5, shankCm: 42, footMm: 220 }
		});
		const bigFoot = generateSimulatedGait('normal', {
			heightCm: 170,
			anthropometry: { thighCm: 41.5, shankCm: 42, footMm: 300 }
		});
		const maxToeX = (r: typeof smallFoot) => Math.max(...r.frames.map((f) => f.leftFootRel.x));
		expect(maxToeX(bigFoot)).toBeGreaterThan(maxToeX(smallFoot) + 1.5);
	});
});

describe('incline (uphill) and stair ascent biomechanics', () => {
	const level = generateSimulatedGait('normal', { heightCm: 170 });
	const inc5 = generateSimulatedGait('normal', {
		heightCm: 170,
		terrain: { type: 'incline', slopeDeg: 5 }
	});
	const inc10 = generateSimulatedGait('normal', {
		heightCm: 170,
		terrain: { type: 'incline', slopeDeg: 10 }
	});
	const inc16 = generateSimulatedGait('normal', {
		heightCm: 170,
		terrain: { type: 'incline', slopeDeg: 16 }
	});

	const st14 = generateSimulatedGait('normal', {
		heightCm: 170,
		terrain: { type: 'stairs', stairRiserCm: 14, stairTreadCm: 28 }
	});
	const st17 = generateSimulatedGait('normal', {
		heightCm: 170,
		terrain: { type: 'stairs', stairRiserCm: 17.5, stairTreadCm: 28 }
	});
	const st21 = generateSimulatedGait('normal', {
		heightCm: 170,
		terrain: { type: 'stairs', stairRiserCm: 21, stairTreadCm: 28 }
	});
	const stHemi = generateSimulatedGait('hemiplegic', {
		heightCm: 170,
		terrain: { type: 'stairs', stairRiserCm: 17.5, stairTreadCm: 28 }
	});

	test('uphill incline walking increases IC hip/knee flexion, ankle dorsiflexion, and trunk lean (Lay 2006 / McIntosh 2006)', () => {
		expect(inc10.metrics.effectiveSlopeDeg).toBe(10);
		expect(inc10.metrics.verticalSpeedMs).toBeGreaterThan(0.1);
		expect(inc10.cycleCurves.leftHip[0]).toBeGreaterThanOrEqual(level.cycleCurves.leftHip[0] + 10);
		expect(inc10.cycleCurves.leftKnee[0]).toBeGreaterThanOrEqual(level.cycleCurves.leftKnee[0] + 10);
		expect(Math.max(...inc10.cycleCurves.leftAnkle.slice(0, 55))).toBeGreaterThanOrEqual(
			Math.max(...level.cycleCurves.leftAnkle.slice(0, 55)) + 5
		);
		expect(inc10.metrics.meanTrunkLeanDeg).toBeGreaterThanOrEqual(level.metrics.meanTrunkLeanDeg + 5);
		expect(inc10.metrics.leftStancePct).toBeGreaterThanOrEqual(59);
		expect(inc10.metrics.leftStancePct).toBeLessThanOrEqual(67);
	});

	test('steeper incline angles demand progressively greater flexion and trunk lean', () => {
		expect(inc16.cycleCurves.leftHip[0]).toBeGreaterThan(inc5.cycleCurves.leftHip[0] + 10);
		expect(inc16.cycleCurves.leftKnee[0]).toBeGreaterThan(inc5.cycleCurves.leftKnee[0] + 10);
		expect(inc16.metrics.meanTrunkLeanDeg).toBeGreaterThan(inc5.metrics.meanTrunkLeanDeg + 5);
		expect(inc16.metrics.verticalSpeedMs).toBeGreaterThan(inc5.metrics.verticalSpeedMs);
	});

	test('stair ascent matches McFadyen & Winter (1988) and Riener (2002) norms', () => {
		expect(st17.metrics.leftPeakKneeFlexDeg).toBeGreaterThanOrEqual(78);
		expect(st17.metrics.leftPeakKneeFlexDeg).toBeLessThanOrEqual(96);
		expect(st17.cycleCurves.leftHip[0]).toBeGreaterThanOrEqual(44);
		expect(st17.cycleCurves.leftHip[0]).toBeLessThanOrEqual(68);
		expect(Math.max(...st17.cycleCurves.leftAnkle.slice(0, 55))).toBeGreaterThanOrEqual(15);
		expect(st17.metrics.leftStancePct).toBeGreaterThanOrEqual(60);
		expect(st17.metrics.leftStancePct).toBeLessThanOrEqual(69);
		expect(st17.metrics.strideLengthCm).toBeGreaterThanOrEqual(48);
		expect(st17.metrics.strideLengthCm).toBeLessThanOrEqual(64);
		expect(st17.metrics.verticalSpeedMs).toBeGreaterThan(0.18);
		expect(st17.metrics.symmetryIndexPct).toBeLessThan(3);
	});

	test('taller stair risers increase required hip/knee flexion and vertical speed', () => {
		expect(st21.metrics.leftPeakKneeFlexDeg).toBeGreaterThan(st14.metrics.leftPeakKneeFlexDeg + 8);
		expect(st21.cycleCurves.leftHip[0]).toBeGreaterThan(st14.cycleCurves.leftHip[0] + 6);
		expect(st21.metrics.verticalSpeedMs).toBeGreaterThan(st14.metrics.verticalSpeedMs);
	});

	test('hemiplegic stair ascent preserves clear paretic asymmetry and reduced right knee flexion', () => {
		expect(stHemi.metrics.symmetryIndexPct).toBeGreaterThanOrEqual(12);
		expect(stHemi.metrics.rightPeakKneeFlexDeg).toBeLessThan(st17.metrics.rightPeakKneeFlexDeg - 15);
		expect(stHemi.metrics.leftStancePct).toBeGreaterThan(stHemi.metrics.rightStancePct + 6);
	});

	test('all 6 presets maintain zero toe penetration, zero stance hovering, and smooth pelvis motion on stairs', () => {
		const presets = ['normal', 'parkinson', 'hemiplegic', 'steppage', 'antalgic', 'ataxic'] as const;
		const riserPctH = (17.5 / 170) * 100;
		const treadPctH = (28 / 170) * 100;
		for (const p of presets) {
			const res = generateSimulatedGait(p, {
				heightCm: 170,
				terrain: { type: 'stairs', stairRiserCm: 17.5, stairTreadCm: 28 }
			});
			let maxPenCm = 0;
			let hoverFrames = 0;
			let maxJumpXCm = 0;
			let maxJumpZCm = 0;
			for (let i = 0; i < res.frames.length; i++) {
				const f = res.frames[i];
				const px = f.pelvisWorld.x;
				const pz = f.pelvisWorld.y;
				if (i > 0) {
					const pf = res.frames[i - 1];
					maxJumpXCm = Math.max(maxJumpXCm, Math.abs(px - pf.pelvisWorld.x) * 1.7);
					maxJumpZCm = Math.max(maxJumpZCm, Math.abs(pz - pf.pelvisWorld.y) * 1.7);
				}
				const lSurf = getStairElevationPctH(px + f.leftFootRel.x, riserPctH, treadPctH);
				const rSurf = getStairElevationPctH(px + f.rightFootRel.x, riserPctH, treadPctH);
				maxPenCm = Math.max(
					maxPenCm,
					(lSurf - f.leftWorldFoot.y) * 1.7,
					(rSurf - f.rightWorldFoot.y) * 1.7
				);
				if (f.leftStance && (f.leftWorldFoot.y - lSurf) * 1.7 > 2.0) hoverFrames++;
				if (f.rightStance && (f.rightWorldFoot.y - rSurf) * 1.7 > 2.0) hoverFrames++;
			}
			expect(maxPenCm).toBeLessThan(0.5);
			expect(hoverFrames).toBe(0);
			expect(maxJumpXCm).toBeLessThan(2.5);
			expect(maxJumpZCm).toBeLessThan(2.5);
		}
	});

	test('all 6 presets stay grounded on uphill incline ramp with preserved groundY', () => {
		const presets = ['normal', 'parkinson', 'hemiplegic', 'steppage', 'antalgic', 'ataxic'] as const;
		const tanS = Math.tan((10 * Math.PI) / 180);
		for (const p of presets) {
			const res = generateSimulatedGait(p, {
				heightCm: 170,
				terrain: { type: 'incline', slopeDeg: 10 }
			});
			expect(res.groundY).toBeCloseTo(0.8, 3);
			let maxPenCm = 0;
			let hoverFrames = 0;
			for (const f of res.frames) {
				const clr = (pt: { x: number; y: number }) =>
					((res.groundY - (pt.x - 0.5) * tanS - pt.y) / res.bodyScale) * 170;
				const lMin = Math.min(clr(f.keypoints.leftHeel), clr(f.keypoints.leftFootIndex));
				const rMin = Math.min(clr(f.keypoints.rightHeel), clr(f.keypoints.rightFootIndex));
				maxPenCm = Math.max(maxPenCm, -lMin, -rMin);
				if (f.leftStance && lMin > 2.0) hoverFrames++;
				if (f.rightStance && rMin > 2.0) hoverFrames++;
			}
			expect(maxPenCm).toBeLessThan(1.0);
			// Single-frame HS/TO Butterworth transition smoothing at most (< 6% of 240 frames)
			expect(hoverFrames).toBeLessThan(15);
		}
	});
});

describe('inverse gait disorder differential inference, GPS & age-sex norms', () => {
	test('blindly recovers all 6 canonical simulator gait patterns with correct affected side', () => {
		const normal = generateSimulatedGait('normal', { heightCm: 170, demographics: { ageYears: 35, sex: 'male' } });
		expect(normal.inference?.primary.id).toBe('normal');
		expect(normal.inference?.gps.gpsDeg).toBeLessThan(6);
		expect(normal.inference?.fallRiskLevel).toBe('low');

		const parkinson = generateSimulatedGait('parkinson', { heightCm: 170, demographics: { ageYears: 70, sex: 'male' } });
		expect(parkinson.inference?.primary.id).toBe('parkinson');
		expect(parkinson.inference?.fallRiskLevel).toBe('high');

		const hemiplegic = generateSimulatedGait('hemiplegic', { heightCm: 170, demographics: { ageYears: 65, sex: 'male' } });
		expect(hemiplegic.inference?.primary.id).toBe('hemiplegic');
		expect(hemiplegic.inference?.primary.affectedSide).toBe('right');

		const steppage = generateSimulatedGait('steppage', { heightCm: 170, demographics: { ageYears: 50, sex: 'male' } });
		expect(steppage.inference?.primary.id).toBe('steppage');

		const antalgic = generateSimulatedGait('antalgic', { heightCm: 170, demographics: { ageYears: 62, sex: 'female' } });
		expect(antalgic.inference?.primary.id).toBe('antalgic');
		expect(antalgic.inference?.primary.affectedSide).toBe('right');

		const ataxic = generateSimulatedGait('ataxic', { heightCm: 170, demographics: { ageYears: 55, sex: 'male' } });
		expect(ataxic.inference?.primary.id).toBe('ataxic');
	});

	test('infers crouch gait from persistent stance knee flexion without severe trunk stoop', () => {
		const base = generateSimulatedGait('normal', { heightCm: 130, demographics: { ageYears: 9, sex: 'male' } });
		const crouchInf = inferGaitDisorders({
			metrics: {
				...base.metrics,
				gaitSpeedMs: 0.72,
				leftMinKneeStanceDeg: 20,
				rightMinKneeStanceDeg: 18,
				meanTrunkLeanDeg: 4.5,
				leftPeakKneeFlexDeg: 52,
				rightPeakKneeFlexDeg: 50
			},
			cycleCurves: {
				...base.cycleCurves,
				leftKnee: base.cycleCurves.leftKnee.map((v, i) => (i >= 10 && i <= 50 ? Math.max(v, 26) : v)),
				rightKnee: base.cycleCurves.rightKnee.map((v, i) => (i >= 10 && i <= 50 ? Math.max(v, 24) : v))
			},
			heightCm: 130,
			validFrameRatio: 0.95,
			viewpoint: base.viewpoint,
			demographics: { ageYears: 9, sex: 'male' }
		});
		// Ensure crouch test also reflects slower dimensionless speed consistently
		expect(crouchInf.primary.id).toBe('crouch');
	});

	test('Bohannon (2011) speed norms differ by age and sex and low tracking ratio lowers confidence', () => {
		const m35 = getAgeSexSpeedNorm({ ageYears: 35, sex: 'male' }, 175);
		const f82 = getAgeSexSpeedNorm({ ageYears: 82, sex: 'female' }, 155);
		expect(m35[0]).toBeGreaterThan(f82[1]);
		expect(f82[0]).toBeCloseTo(0.8, 2);
		expect(f82[1]).toBeCloseTo(1.08, 2);

		const base = generateSimulatedGait('normal', { heightCm: 170 });
		const lowConf = inferGaitDisorders({
			metrics: base.metrics,
			cycleCurves: base.cycleCurves,
			heightCm: 170,
			validFrameRatio: 0.42,
			viewpoint: base.viewpoint
		});
		expect(lowConf.confidence).toBe('low');
	});
});

describe('normal target trajectory & correction guidance', () => {
	test('normal gait shows optimal status and minimal front-reach deviation', () => {
		const r = generateSimulatedGait('normal', { heightCm: 170 });
		const plan = buildGaitCorrectionPlan(r);
		expect(plan.overallStatus).toBe('optimal');
		expect(Math.abs(plan.trajectoryGap.frontReachDiffCm)).toBeLessThan(6);
	});

	test('parkinson gait demands longer forward reach, upright trunk, and higher MTC', () => {
		const r = generateSimulatedGait('parkinson', { heightCm: 170 });
		const plan = buildGaitCorrectionPlan(r);
		expect(plan.overallStatus).toBe('needs_correction');
		expect(plan.trajectoryGap.frontReachDiffCm).toBeLessThan(-10);
		expect(plan.targets.find((t) => t.id === 'symmetry_trunk')?.status).toBe('priority');
		expect(plan.targets.find((t) => t.id === 'mtc_height')?.status).toBe('priority');
	});

	test('hemiplegic gait targets right swing knee flexion increase', () => {
		const r = generateSimulatedGait('hemiplegic', { heightCm: 170 });
		const plan = buildGaitCorrectionPlan(r);
		expect(plan.focusSide).toBe('right');
		const kneeTarget = plan.targets.find((t) => t.id === 'knee_curve');
		expect(kneeTarget?.status).toBe('priority');
		expect(kneeTarget?.deltaText).toContain('▲');
	});

	test('steppage gait targets ankle dorsiflexion recovery and lowers excess MTC', () => {
		const r = generateSimulatedGait('steppage', { heightCm: 170 });
		const plan = buildGaitCorrectionPlan(r);
		const ankleTarget = plan.targets.find((t) => t.id === 'ankle_curve');
		const mtcTarget = plan.targets.find((t) => t.id === 'mtc_height');
		expect(ankleTarget?.status).toBe('priority');
		expect(mtcTarget?.deltaText).toContain('▼');
	});
});

describe('age, sex, BMI & Hof (1996) dimensionless biomechanics', () => {
	test('older adult (82yo) shows slower speed, reduced ankle push-off, longer double support, and remains normal under age norm', () => {
		const young = generateSimulatedGait('normal', {
			heightCm: 170,
			demographics: { ageYears: 35, sex: 'male', weightKg: 70 }
		});
		const elderly = generateSimulatedGait('normal', {
			heightCm: 170,
			demographics: { ageYears: 82, sex: 'male', weightKg: 70 }
		});
		expect(elderly.metrics.gaitSpeedMs).toBeLessThan(young.metrics.gaitSpeedMs - 0.12);
		expect(elderly.metrics.leftMinAnkleDeg).toBeGreaterThan(young.metrics.leftMinAnkleDeg + 2.5);
		expect(elderly.metrics.doubleSupportPct).toBeGreaterThan(young.metrics.doubleSupportPct + 1.5);
		expect(elderly.inference?.primary.id).toBe('normal');
	});

	test('female normal gait shows higher cadence, shorter stride, greater pelvic tilt and frontal obliquity', () => {
		const male = generateSimulatedGait('normal', {
			heightCm: 170,
			demographics: { ageYears: 30, sex: 'male', weightKg: 70 }
		});
		const female = generateSimulatedGait('normal', {
			heightCm: 170,
			demographics: { ageYears: 30, sex: 'female', weightKg: 60 }
		});
		const meanTilt = (r: typeof male) =>
			r.frames.reduce((acc, f) => acc + f.angles.pelvicTilt, 0) / r.frames.length;

		expect(female.metrics.cadenceSpm).toBeGreaterThan(male.metrics.cadenceSpm + 3);
		expect(female.metrics.strideLengthCm).toBeLessThan(male.metrics.strideLengthCm);
		expect(meanTilt(female)).toBeGreaterThan(meanTilt(male) + 1.5);
		expect(female.metrics.frontal.pelvicObliquityRangeDeg).toBeGreaterThan(
			male.metrics.frontal.pelvicObliquityRangeDeg + 1.0
		);
	});

	test('high BMI (115 kg / 170 cm) slows speed, prolongs double support, widens step width, elevates knee load, and stays normal', () => {
		const normalW = generateSimulatedGait('normal', {
			heightCm: 170,
			demographics: { ageYears: 40, sex: 'male', weightKg: 70 }
		});
		const obese = generateSimulatedGait('normal', {
			heightCm: 170,
			demographics: { ageYears: 40, sex: 'male', weightKg: 115 }
		});
		expect(obese.metrics.hof.bmi).toBeCloseTo(39.8, 1);
		expect(obese.metrics.gaitSpeedMs).toBeLessThan(normalW.metrics.gaitSpeedMs - 0.08);
		expect(obese.metrics.doubleSupportPct).toBeGreaterThan(normalW.metrics.doubleSupportPct + 2);
		expect(obese.metrics.frontal.meanStepWidthCm).toBeGreaterThan(14);
		expect(normalW.metrics.frontal.meanStepWidthCm).toBeLessThan(11);
		expect(obese.metrics.hof.relativeKneeLoadFactor ?? 0).toBeGreaterThan(1.5);
		expect(obese.inference?.primary.id).toBe('normal');
	});

	test('Hof (1996) dimensionless speed and stride remain scale-invariant across tall and short healthy adults', () => {
		const shortAdult = generateSimulatedGait('normal', {
			heightCm: 145,
			demographics: { ageYears: 35, sex: 'male', weightKg: 46 }
		});
		const tallAdult = generateSimulatedGait('normal', {
			heightCm: 188,
			demographics: { ageYears: 35, sex: 'male', weightKg: 78 }
		});
		expect(
			Math.abs(shortAdult.metrics.hof.dimensionlessSpeed - tallAdult.metrics.hof.dimensionlessSpeed)
		).toBeLessThan(0.04);
		expect(
			Math.abs(
				shortAdult.metrics.hof.dimensionlessStride - tallAdult.metrics.hof.dimensionlessStride
			)
		).toBeLessThan(0.12);
		expect(shortAdult.metrics.hof.froudeNumber).toBeGreaterThanOrEqual(0.12);
		expect(shortAdult.metrics.hof.froudeNumber).toBeLessThanOrEqual(0.28);
		expect(tallAdult.metrics.hof.froudeNumber).toBeGreaterThanOrEqual(0.12);
		expect(tallAdult.metrics.hof.froudeNumber).toBeLessThanOrEqual(0.28);
	});
});

describe('multilingual i18n (30 languages, key/placeholder parity & RTL)', () => {
	const packDir = path.join(import.meta.dir, '../i18n/packs');

	function flattenStrings(obj: unknown, prefix = '', out: Map<string, string> = new Map()) {
		if (typeof obj === 'string') {
			out.set(prefix, obj);
		} else if (Array.isArray(obj)) {
			obj.forEach((item, i) => flattenStrings(item, `${prefix}[${i}]`, out));
		} else if (obj && typeof obj === 'object') {
			for (const [k, v] of Object.entries(obj)) {
				flattenStrings(v, prefix ? `${prefix}.${k}` : k, out);
			}
		}
		return out;
	}

	function extractPlaceholders(s: string): string[] {
		return [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
	}

	test('defines 30 unique locales with proper RTL flags for ar and he', () => {
		expect(LOCALES.length).toBe(30);
		expect(new Set(LOCALES.map((l) => l.id)).size).toBe(30);
		const rtlIds = LOCALES.filter((l) => l.dir === 'rtl').map((l) => l.id).sort();
		expect(rtlIds).toEqual(['ar', 'he']);
	});

	test('all 30 locale packs match en.json key tree, placeholders, and non-empty strings with zero Hangul outside ko', () => {
		const enRaw = JSON.parse(fs.readFileSync(path.join(packDir, 'en.json'), 'utf8')) as LocalePack;
		const enMap = flattenStrings(enRaw);
		const enKeys = [...enMap.keys()].sort();

		for (const loc of LOCALES) {
			const filePath = path.join(packDir, `${loc.id}.json`);
			expect(fs.existsSync(filePath)).toBe(true);
			const pack = JSON.parse(fs.readFileSync(filePath, 'utf8')) as LocalePack;
			registerLocalePack(loc.id, pack);

			const map = flattenStrings(pack);
			const keys = [...map.keys()].sort();
			expect(keys).toEqual(enKeys);

			for (const [k, enVal] of enMap.entries()) {
				const val = map.get(k) ?? '';
				expect(val.trim().length).toBeGreaterThan(0);
				expect(extractPlaceholders(val)).toEqual(extractPlaceholders(enVal));
			}

			if (loc.id !== 'ko') {
				expect(JSON.stringify(pack)).not.toMatch(/[가-힣]/);
			}
		}
	});

	test('localized inference, correction guide, and findings contain no Hangul across all 29 non-Korean locales', () => {
		const sim = generateSimulatedGait('parkinson', {
			heightCm: 170,
			demographics: { ageYears: 70, sex: 'male', weightKg: 105 }
		});
		const plan = buildGaitCorrectionPlan(sim);
		for (const loc of LOCALES) {
			if (loc.id === 'ko') continue;
			const filePath = path.join(packDir, `${loc.id}.json`);
			const pack = JSON.parse(fs.readFileSync(filePath, 'utf8')) as LocalePack;
			registerLocalePack(loc.id, pack);

			const inf = localizeInferenceReport(sim.inference!, sim, loc.id);
			const cp = localizeCorrectionPlan(plan, sim, loc.id);
			const findings = buildLocalizedFindings(sim, loc.id);
			expect(findings.length).toBeGreaterThan(0);
			expect(JSON.stringify(inf)).not.toMatch(/[가-힣]/);
			expect(JSON.stringify(cp)).not.toMatch(/[가-힣]/);
			expect(JSON.stringify(findings)).not.toMatch(/[가-힣]/);
		}
	});
});

describe('accessibility roving tabindex navigation', () => {
	test('handles horizontal LTR and RTL arrows with wrap-around', () => {
		expect(computeRovingIndex(0, 4, 'ArrowRight', { orientation: 'horizontal' })).toBe(1);
		expect(computeRovingIndex(3, 4, 'ArrowRight', { orientation: 'horizontal' })).toBe(0);
		expect(computeRovingIndex(0, 4, 'ArrowLeft', { orientation: 'horizontal' })).toBe(3);
		expect(computeRovingIndex(0, 4, 'ArrowRight', { orientation: 'horizontal', rtl: true })).toBe(3);
		expect(computeRovingIndex(0, 4, 'ArrowLeft', { orientation: 'horizontal', rtl: true })).toBe(1);
	});

	test('handles vertical arrows, Home/End, and ignores unrelated keys', () => {
		expect(computeRovingIndex(1, 4, 'ArrowDown', { orientation: 'vertical' })).toBe(2);
		expect(computeRovingIndex(0, 4, 'ArrowUp', { orientation: 'vertical' })).toBe(3);
		expect(computeRovingIndex(2, 4, 'Home', { orientation: 'vertical' })).toBe(0);
		expect(computeRovingIndex(1, 4, 'End', { orientation: 'vertical' })).toBe(3);
		expect(computeRovingIndex(1, 4, 'ArrowRight', { orientation: 'vertical' })).toBeNull();
		expect(computeRovingIndex(1, 4, 'Enter', { orientation: 'horizontal' })).toBeNull();
		expect(computeRovingIndex(0, 0, 'ArrowRight', { orientation: 'horizontal' })).toBeNull();
	});
});

describe('real-video robustness regressions', () => {
	test('per-foot rolling ground plane cancels elevated-camera near/far perspective offset', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 6 });
		const shiftedRaw: RawPoseFrame[] = sim.frames.map((f, i) => {
			const kp = structuredClone(f.keypoints);
			// Simulate elevated side-view camera: near (right) foot projects 0.03 lower than far (left) foot
			for (const name of ['rightHip', 'rightKnee', 'rightAnkle', 'rightHeel', 'rightFootIndex'] as const) {
				kp[name] = { ...kp[name], y: kp[name].y + 0.03 };
			}
			return { frameIndex: i, timeSec: f.timeSec, keypoints: kp };
		});

		const res = analyzeGaitFrames(shiftedRaw, {
			fps: 30,
			source: 'video',
			cameraView: 'sagittal',
			heightCm: 170
		});

		expect(Math.abs(res.metrics.leftStancePct - res.metrics.rightStancePct)).toBeLessThan(8);
		expect(res.metrics.leftStancePct).toBeGreaterThanOrEqual(52);
		expect(res.metrics.leftStancePct).toBeLessThanOrEqual(70);
		expect(res.metrics.rightStancePct).toBeGreaterThanOrEqual(52);
		expect(res.metrics.rightStancePct).toBeLessThanOrEqual(70);
		// Both feet touch ~0 cm during stance despite the 0.03 perspective shift
		const leftFloor = Math.min(...res.frames.map((f) => f.leftFootRel.y));
		const rightFloor = Math.min(...res.frames.map((f) => f.rightFootRel.y));
		expect(leftFloor).toBeLessThan(0.5);
		expect(rightFloor).toBeLessThan(0.5);
	});

	test('posterior 3D inverted toe depth keeps ankle angles within physiological bounds', () => {
		const fps = 20;
		const n = 80;
		const raw: RawPoseFrame[] = [];
		for (let i = 0; i < n; i++) {
			const t = i / fps;
			const phase = 2 * Math.PI * 0.9 * t;
			const lSwing = Math.sin(phase);
			const rSwing = -Math.sin(phase);
			const base3D = (): PoseKeypoints3D => ({
				nose: { x: 0, y: -0.65, z: 0, visibility: 0.95 },
				leftShoulder: { x: -0.18, y: -0.45, z: 0, visibility: 0.95 },
				rightShoulder: { x: 0.18, y: -0.45, z: 0, visibility: 0.95 },
				leftElbow: { x: -0.22, y: -0.2, z: 0, visibility: 0.9 },
				rightElbow: { x: 0.22, y: -0.2, z: 0, visibility: 0.9 },
				leftWrist: { x: -0.24, y: 0.05, z: 0, visibility: 0.9 },
				rightWrist: { x: 0.24, y: 0.05, z: 0, visibility: 0.9 },
				leftHip: { x: -0.1, y: 0, z: 0, visibility: 0.95 },
				rightHip: { x: 0.1, y: 0, z: 0, visibility: 0.95 },
				leftKnee: { x: -0.1, y: 0.42, z: lSwing * 0.12, visibility: 0.95 },
				rightKnee: { x: 0.1, y: 0.42, z: rSwing * 0.12, visibility: 0.95 },
				leftAnkle: { x: -0.1, y: 0.84, z: lSwing * 0.22, visibility: 0.95 },
				rightAnkle: { x: 0.1, y: 0.84, z: rSwing * 0.22, visibility: 0.95 },
				leftHeel: { x: -0.1, y: 0.9, z: lSwing * 0.22 - 0.02, visibility: 0.9 },
				rightHeel: { x: 0.1, y: 0.9, z: rSwing * 0.22 - 0.02, visibility: 0.9 },
				// Deliberately invert occluded toe depth behind heel in posterior view
				leftFootIndex: { x: -0.1, y: 0.9, z: lSwing * 0.22 - 0.16, visibility: 0.7 },
				rightFootIndex: { x: 0.1, y: 0.9, z: rSwing * 0.22 - 0.16, visibility: 0.7 }
			});
			const w = base3D();
			const kp2D = {} as RawPoseFrame['keypoints'];
			for (const name of KEYPOINT_NAMES) {
				kp2D[name] = { x: 0.5 + w[name].x * 0.3, y: 0.5 + w[name].y * 0.35, visibility: w[name].visibility };
			}
			raw.push({ frameIndex: i, timeSec: t, keypoints: kp2D, worldKeypoints: w });
		}

		const res = analyzeGaitFrames(raw, {
			fps,
			source: 'video',
			cameraView: 'posterior',
			heightCm: 164
		});
		for (const f of res.frames) {
			expect(f.angles.leftAnkle).toBeGreaterThanOrEqual(-40);
			expect(f.angles.leftAnkle).toBeLessThanOrEqual(38);
			expect(f.angles.rightAnkle).toBeGreaterThanOrEqual(-40);
			expect(f.angles.rightAnkle).toBeLessThanOrEqual(38);
		}
	});

	test('video jitter oscillation does not hallucinate high-cadence phantom strides', () => {
		const fps = 20;
		const n = 200; // 10 seconds
		const raw: RawPoseFrame[] = [];
		for (let i = 0; i < n; i++) {
			const t = i / fps;
			// Small 2.2 Hz jitter (~3% body height) with no real gait step
			const jit = Math.sin(2 * Math.PI * 2.2 * t) * 0.012;
			const kp: RawPoseFrame['keypoints'] = {
				nose: { x: 0.5, y: 0.15, visibility: 0.95 },
				leftShoulder: { x: 0.45, y: 0.25, visibility: 0.95 },
				rightShoulder: { x: 0.55, y: 0.25, visibility: 0.95 },
				leftElbow: { x: 0.44, y: 0.38, visibility: 0.9 },
				rightElbow: { x: 0.56, y: 0.38, visibility: 0.9 },
				leftWrist: { x: 0.44, y: 0.5, visibility: 0.9 },
				rightWrist: { x: 0.56, y: 0.5, visibility: 0.9 },
				leftHip: { x: 0.47, y: 0.5, visibility: 0.95 },
				rightHip: { x: 0.53, y: 0.5, visibility: 0.95 },
				leftKnee: { x: 0.47 + jit, y: 0.7, visibility: 0.95 },
				rightKnee: { x: 0.53 - jit, y: 0.7, visibility: 0.95 },
				leftAnkle: { x: 0.47 + jit, y: 0.88, visibility: 0.95 },
				rightAnkle: { x: 0.53 - jit, y: 0.88, visibility: 0.95 },
				leftHeel: { x: 0.46 + jit, y: 0.9, visibility: 0.95 },
				rightHeel: { x: 0.52 - jit, y: 0.9, visibility: 0.95 },
				leftFootIndex: { x: 0.52 + jit, y: 0.9, visibility: 0.95 },
				rightFootIndex: { x: 0.58 - jit, y: 0.9, visibility: 0.95 }
			};
			raw.push({ frameIndex: i, timeSec: t, keypoints: kp });
		}

		const res = analyzeGaitFrames(raw, {
			fps,
			source: 'video',
			cameraView: 'sagittal',
			heightCm: 170
		});
		expect(res.cycleCurves.leftCycleCount).toBeLessThanOrEqual(1);
		expect(res.cycleCurves.rightCycleCount).toBeLessThanOrEqual(1);
	});
});

describe('RTMW3D-L WebGPU/WASM engine and model store', () => {
	test('POSE_MODELS catalog exposes valid specs and formatBytesMb formats MB cleanly', () => {
		expect(POSE_MODELS.rtmw3d.engine).toBe('rtmw3d');
		expect(POSE_MODELS.rtmw3d.keypointsCount).toBe(133);
		expect(POSE_MODELS.rtmw3d.license).toBe('Apache-2.0');
		expect(POSE_MODELS.rtmw3d.sizeMb).toBeGreaterThan(170);
		expect(POSE_MODELS.rtmw3d.url).toContain('fp16-backbone');
		expect(POSE_MODELS.lite.keypointsCount).toBe(33);
		expect(formatBytesMb(115_118_855)).toBe('115.1');
		expect(formatBytesMb(0)).toBe('0.0');
	});

	test('computePersonCropRect preserves exact 3:4 aspect ratio for bbox and null fallback', () => {
		const c1 = computePersonCropRect({ minX: 100, minY: 40, maxX: 260, maxY: 340 }, 640, 480);
		expect(c1.cropW / c1.cropH).toBeCloseTo(RTMW3D_W / RTMW3D_H, 5);
		expect(c1.cx).toBeCloseTo(180, 5);
		expect(c1.cy).toBeCloseTo(190, 5);

		const c2 = computePersonCropRect(null, 1280, 720);
		expect(c2.cropW / c2.cropH).toBeCloseTo(RTMW3D_W / RTMW3D_H, 5);
		expect(c2.cx).toBeCloseTo(640, 5);
		expect(c2.cy).toBeCloseTo(360, 5);
	});

	test('computePersonCropRect webgpuSafeCrop keeps full bbox above WebGPU ArgMax 287.5px truncation line', () => {
		const bbox = { minX: 100, minY: 40, maxX: 260, maxY: 360 };
		const c = computePersonCropRect(bbox, 640, 480, 1.32, true);
		expect(c.cropW / c.cropH).toBeCloseTo(RTMW3D_W / RTMW3D_H, 5);
		const originY = c.cy - c.cropH * 0.5;
		const mappedMinY = ((bbox.minY - originY) / c.cropH) * RTMW3D_H;
		const mappedMaxY = ((bbox.maxY - originY) / c.cropH) * RTMW3D_H;
		expect(mappedMinY).toBeCloseTo(18, 4);
		expect(mappedMaxY).toBeLessThan(265);
		expect(mappedMaxY).toBeGreaterThan(150);

		const fallback = computePersonCropRect(null, 640, 480, 1.32, true);
		expect(fallback.cropW / fallback.cropH).toBeCloseTo(RTMW3D_W / RTMW3D_H, 5);
		const fbOriginY = fallback.cy - fallback.cropH * 0.5;
		expect(((480 * 0.96 - fbOriginY) / fallback.cropH) * RTMW3D_H).toBeLessThan(265);
	});

	test('rgbaToRtmw3dTensor outputs NCHW float32 normalized with ImageNet RGB mean/std', () => {
		const rgba = new Uint8ClampedArray([255, 128, 0, 255, 123, 116, 103, 255]);
		const t = rgbaToRtmw3dTensor(rgba, 2, 1);
		expect(t.length).toBe(6);
		expect(t[0]).toBeCloseTo((255 - 123.675) / 58.395, 4);
		expect(t[2]).toBeCloseTo((128 - 116.28) / 57.12, 4);
		expect(t[4]).toBeCloseTo((0 - 103.53) / 57.375, 4);
		expect(Math.abs(t[1])).toBeLessThan(0.02);
		expect(Math.abs(t[3])).toBeLessThan(0.02);
		expect(Math.abs(t[5])).toBeLessThan(0.02);
	});

	test('mapRtmw3dOutputToPose maps 133-pt WholeBody joints and blends 6 foot points cleanly', () => {
		const pts = new Float32Array(133 * 3);
		const scs = new Float32Array(133).fill(0.8);
		const setPt = (i: number, x: number, y: number, z: number) => {
			pts[i * 3] = x;
			pts[i * 3 + 1] = y;
			pts[i * 3 + 2] = z;
		};
		setPt(0, 144, 48, 0);
		setPt(5, 116, 100, -0.05);
		setPt(6, 172, 100, 0.05);
		setPt(11, 124, 196, -0.04);
		setPt(12, 164, 196, 0.04);
		setPt(13, 122, 272, 0.02);
		setPt(14, 166, 272, -0.02);
		setPt(15, 120, 344, 0.06);
		setPt(16, 168, 344, -0.04);
		// Left foot: big toe (17), small toe (18), heel (19)
		setPt(17, 112, 358, -0.06);
		setPt(18, 128, 356, -0.04);
		setPt(19, 122, 354, 0.08);
		// Right foot: big toe (20), small toe (21), heel (22)
		setPt(20, 174, 358, -0.1);
		setPt(21, 162, 356, -0.08);
		setPt(22, 166, 354, 0.02);

		const crop = { cx: 320, cy: 240, cropW: 288, cropH: 384 };
		const out = mapRtmw3dOutputToPose(pts, scs, crop, 640, 480, 170);

		expect(out.keypoints.leftHip.x).toBeGreaterThan(0);
		expect(out.keypoints.leftHip.x).toBeLessThan(1);
		expect(out.keypoints.leftFootIndex.x).toBeGreaterThan(0);
		expect(out.keypoints.rightHeel.y).toBeGreaterThan(out.keypoints.rightHip.y);
		expect(out.worldKeypoints.leftHip.y).toBeCloseTo(0, 4);
		expect(out.worldKeypoints.rightHip.y).toBeCloseTo(0, 4);
		expect(out.bbox).not.toBeNull();
		// Toe X lies between big toe (112) and small toe (128), weighted toward big toe
		const toePxX = out.keypoints.leftFootIndex.x * 640;
		expect(toePxX).toBeGreaterThan(320 - 144 + 112);
		expect(toePxX).toBeLessThan(320 - 144 + 120);
	});

	test('mapRtmw3dOutputToPose zeroes visibility on occluded foot above pelvis and clamps extreme Z spikes', () => {
		const pts = new Float32Array(133 * 3);
		const scs = new Float32Array(133).fill(0.8);
		const setPt = (i: number, x: number, y: number, z: number) => {
			pts[i * 3] = x;
			pts[i * 3 + 1] = y;
			pts[i * 3 + 2] = z;
		};
		setPt(5, 116, 100, 0);
		setPt(6, 172, 100, 0);
		setPt(11, 124, 196, 0);
		setPt(12, 164, 196, 0);
		// Corrupt occluded left ankle teleported ABOVE pelvis + extreme Z overflow
		setPt(15, 122, 110, -2.5);
		// Valid right ankle below pelvis with extreme Z spike clamped hierarchically to +/-0.52 m from knee
		setPt(16, 166, 340, 2.2);

		const out = mapRtmw3dOutputToPose(pts, scs, { cx: 320, cy: 240, cropW: 288, cropH: 384 }, 640, 480, 170);
		expect(out.keypoints.leftAnkle.visibility).toBe(0);
		expect(out.worldKeypoints.leftAnkle.visibility).toBe(0);
		expect(out.worldKeypoints.leftAnkle.z).toBeCloseTo(-0.52, 5);
		expect(out.keypoints.rightAnkle.visibility).toBeGreaterThan(0.5);
		expect(out.worldKeypoints.rightAnkle.z).toBeCloseTo(0.52, 5);
	});
});

describe('GVHMR local bridge client and world-grounded JSON importer', () => {
	test('POSE_MODELS exposes gvhmr bridge entry and normalizeBridgeUrl trims trailing slashes', () => {
		expect(POSE_MODELS.gvhmr.engine).toBe('gvhmr');
		expect(POSE_MODELS.gvhmr.keypointsCount).toBe(24);
		expect(POSE_MODELS.gvhmr.sizeMb).toBe(0);
		expect(normalizeBridgeUrl('  http://127.0.0.1:8765///  ')).toBe('http://127.0.0.1:8765');
		expect(normalizeBridgeUrl('')).toBe('http://127.0.0.1:8765');
	});

	test('parseGvhmrExportJson validates schema and feeds world-grounded frames cleanly into analyzeGaitFrames', () => {
		expect(() => parseGvhmrExportJson('not-json')).toThrow();
		expect(() => parseGvhmrExportJson(JSON.stringify({ schema: 'wrong' }))).toThrow();

		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 5 });
		const payload = {
			schema: 'gvhmr-gaitlab-v1',
			engine: 'gvhmr',
			fps: 30,
			durationSec: 5,
			width: 720,
			height: 404,
			frames: sim.frames.map((f) => ({
				frameIndex: f.frameIndex,
				timeSec: f.timeSec,
				keypoints: f.keypoints,
				worldProgressPctH: f.pelvisWorld.x,
				terrainClearancePctH: {
					leftToe: f.leftFootRel.y,
					rightToe: f.rightFootRel.y,
					leftHeel: f.leftHeelRel.y,
					rightHeel: f.rightHeelRel.y,
					leftAnkle: f.leftAnkleRel.y,
					rightAnkle: f.rightAnkleRel.y
				}
			}))
		};
		const parsed = parseGvhmrExportJson(JSON.stringify(payload));
		expect(parsed.backend).toBe('gvhmr');
		expect(parsed.frames.length).toBe(sim.frames.length);

		const res = analyzeGaitFrames(parsed.frames, {
			fps: parsed.fps,
			source: 'video',
			cameraView: 'sagittal',
			heightCm: 170
		});
		expect(res.metrics.gaitSpeedMs).toBeGreaterThan(1.0);
		expect(res.metrics.leftStancePct).toBeGreaterThan(52);
		expect(res.metrics.leftStancePct).toBeLessThan(70);
		expect(Math.min(...res.frames.map((f) => f.leftFootRel.y))).toBeLessThan(0.5);
	});
});

describe('unified anatomical pose3D and pure 3D stage projection', () => {
	test('simulator and multi-angle 3D video frames expose gravity-aligned pose3D coordinates', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 3 });
		expect(sim.frames.every((f) => Boolean(f.pose3D))).toBe(true);
		const p0 = sim.frames[0].pose3D!;
		const midHipY = (p0.leftHip.y + p0.rightHip.y) * 0.5;
		expect(p0.nose.y).toBeGreaterThan(midHipY + 0.35);
		expect(p0.rightHip.z).toBeGreaterThan(0);
		expect(p0.leftHip.z).toBeLessThan(0);

		const minFootSim = Math.min(
			...sim.frames.map((f) =>
				Math.min(f.pose3D!.leftHeel.y, f.pose3D!.rightHeel.y, f.pose3D!.leftFootIndex.y, f.pose3D!.rightFootIndex.y)
			)
		);
		expect(minFootSim).toBeGreaterThanOrEqual(-0.05);
		expect(minFootSim).toBeLessThan(0.08);

		// Multi-angle 3D video (front, back, side_right)
		const mk3D = (azDeg: number): RawPoseFrame[] => {
			const az = (azDeg * Math.PI) / 180;
			const fx = Math.sin(az);
			const fz = -Math.cos(az);
			const rx = fz;
			const rz = -fx;
			return sim.frames.slice(0, 60).map((f, i) => {
				const scale = sim.bodyScale;
				const pelX = f.pelvis.x;
				const pelY = f.pelvis.y;
				const wkp = {} as PoseKeypoints3D;
				for (const name of KEYPOINT_NAMES) {
					const p = f.keypoints[name];
					const fwdM = ((p.x - pelX) / scale) * 1.7;
					const downM = ((p.y - pelY) / scale) * 1.7;
					const halfW = name.includes('Shoulder') ? 0.19 : name.includes('Hip') ? 0.1 : name.startsWith('left') || name.startsWith('right') ? 0.095 : 0;
					const rM = name.startsWith('left') ? -halfW : name.startsWith('right') ? halfW : 0;
					wkp[name] = { x: fwdM * fx + rM * rx, y: downM, z: fwdM * fz + rM * rz, visibility: 0.99 };
				}
				return { frameIndex: i, timeSec: f.timeSec, keypoints: f.keypoints, worldKeypoints: wkp };
			});
		};

		for (const az of [0, 180, 90]) {
			const res = analyzeGaitFrames(mk3D(az), { fps: 30, cameraView: 'auto', heightCm: 170 });
			expect(res.frames.every((f) => Boolean(f.pose3D))).toBe(true);
			const p = res.frames[10].pose3D!;
			expect(p.nose.y).toBeGreaterThan((p.leftHip.y + p.rightHip.y) * 0.5 + 0.35);
			expect(p.rightHip.z).toBeGreaterThan(0);
			expect(p.leftHip.z).toBeLessThan(0);
		}
	});

	test('projectPoint3D satisfies anatomical side, front, and top camera conventions', () => {
		const cw = 800;
		const ch = 480;

		const sideO = projectPoint3D({ x: 0, y: 0.85, z: 0 }, STAGE3D_PRESETS.side, cw, ch, 0.85);
		const sideFwd = projectPoint3D({ x: 0.5, y: 0.85, z: 0 }, STAGE3D_PRESETS.side, cw, ch, 0.85);
		const sideUp = projectPoint3D({ x: 0, y: 1.35, z: 0 }, STAGE3D_PRESETS.side, cw, ch, 0.85);
		expect(sideFwd.x).toBeGreaterThan(sideO.x);
		expect(sideUp.y).toBeLessThan(sideO.y);

		// Front view: subject faces camera (+X), so anatomical right (+Z) projects to viewer LEFT
		const frontR = projectPoint3D({ x: 0, y: 0.85, z: 0.2 }, STAGE3D_PRESETS.front, cw, ch, 0.85);
		const frontL = projectPoint3D({ x: 0, y: 0.85, z: -0.2 }, STAGE3D_PRESETS.front, cw, ch, 0.85);
		expect(frontR.x).toBeLessThan(frontL.x);

		// Top view cleanly separates X horizontally and Z vertically
		const topO = projectPoint3D({ x: 0, y: 0, z: 0 }, STAGE3D_PRESETS.top, cw, ch, 0.85);
		const topX = projectPoint3D({ x: 0.4, y: 0, z: 0 }, STAGE3D_PRESETS.top, cw, ch, 0.85);
		const topZ = projectPoint3D({ x: 0, y: 0, z: 0.4 }, STAGE3D_PRESETS.top, cw, ch, 0.85);
		expect(topX.x).toBeGreaterThan(topO.x + 20);
		expect(Math.abs(topZ.y - topO.y)).toBeGreaterThan(20);
	});
});

describe('safe chart axis bounds and averaged-loop live markers', () => {
	test('computeSafeAxisBounds expands for real extremes, ignores NaN, and suppresses outlier spikes via useQuantile', () => {
		const [lo, hi] = computeSafeAxisBounds([NaN, -12, 10, 75, 110], -5, 90, {
			absMin: -20,
			absMax: 130,
			step: 15,
			pad: 5
		});
		expect(lo).toBeLessThanOrEqual(-17);
		expect(hi).toBeGreaterThanOrEqual(115);

		// 100 normal values around 0..16 cm + 1 wild 90 cm tracking spike
		const noisy = Array.from({ length: 100 }, (_, i) => (i / 99) * 16);
		noisy.push(90);
		const [qLo, qHi] = computeSafeAxisBounds(noisy, 0, 16, {
			absMin: 0,
			absMax: 45,
			step: 4,
			pad: 2,
			useQuantile: true
		});
		expect(qLo).toBe(0);
		expect(qHi).toBeLessThanOrEqual(20);

		const ticks = buildAxisTicks(-20, 100, 20);
		expect(ticks).toEqual([-20, 0, 20, 40, 60, 80, 100]);
	});

	test('getCyclogramLivePoint and getLoopLivePoint stay strictly on averaged cycle loops during valid cycles', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 5 });
		const validIdx = sim.frames.findIndex((f) => f.leftCyclePct !== null && f.leftCyclePct > 20 && f.leftCyclePct < 80);
		expect(validIdx).toBeGreaterThan(0);

		// Mutate raw angle far outside the averaged curve to prove the live dot tracks the averaged loop
		const cloned = structuredClone(sim);
		cloned.frames[validIdx].angles.leftHip = 99;
		cloned.frames[validIdx].angles.leftKnee = -35;
		const pt = getCyclogramLivePoint(cloned, validIdx, 'left');
		expect(pt.onCycle).toBe(true);
		expect(pt.hip).not.toBe(99);
		expect(pt.knee).not.toBe(-35);

		// Video source tracks strictly ON averaged foot loop when inside valid cycle
		const videoClone = structuredClone(sim);
		videoClone.source = 'video';
		videoClone.frames[validIdx].leftFootRel = { x: 250, y: 180 };
		const lp = getLoopLivePoint(videoClone, validIdx, 'left', 'toe', 1.7);
		expect(lp.onCycle).toBe(true);
		expect(lp.x).toBeLessThan(120);
		expect(lp.y).toBeLessThan(60);
	});
});

describe('audited 3D coordinate fixes and MD/PT clinical report', () => {
	test('buildTriads resists occluded 0.94m foot Z spikes without flipping rear-view forward axis', () => {
		const mkRearFrame = (heelZ: number): PoseKeypoints3D => ({
			nose: { x: 0, y: -0.6, z: 0, visibility: 0.2 },
			leftShoulder: { x: -0.18, y: -0.45, z: 0, visibility: 0.95 },
			rightShoulder: { x: 0.18, y: -0.45, z: 0, visibility: 0.95 },
			leftElbow: { x: -0.22, y: -0.2, z: 0, visibility: 0.9 },
			rightElbow: { x: 0.22, y: -0.2, z: 0, visibility: 0.9 },
			leftWrist: { x: -0.24, y: 0.05, z: 0, visibility: 0.9 },
			rightWrist: { x: 0.24, y: 0.05, z: 0, visibility: 0.9 },
			leftHip: { x: -0.12, y: 0, z: 0, visibility: 0.98 },
			rightHip: { x: 0.12, y: 0, z: 0, visibility: 0.98 },
			leftKnee: { x: -0.12, y: 0.42, z: 0.05, visibility: 0.95 },
			rightKnee: { x: 0.12, y: 0.42, z: 0.05, visibility: 0.95 },
			leftAnkle: { x: -0.12, y: 0.84, z: -0.34, visibility: 0.9 },
			rightAnkle: { x: 0.12, y: 0.84, z: 0.03, visibility: 0.95 },
			leftHeel: { x: -0.12, y: 0.9, z: heelZ, visibility: 0.9 },
			rightHeel: { x: 0.12, y: 0.9, z: 0.03, visibility: 0.95 },
			leftFootIndex: { x: -0.12, y: 0.9, z: -0.33, visibility: 0.9 },
			rightFootIndex: { x: 0.12, y: 0.9, z: 0.05, visibility: 0.95 }
		});
		const frames = Array.from({ length: 12 }, () => mkRearFrame(0.604));
		const triads = buildTriads(frames, 15);
		expect(triads[6].forward.z).toBeGreaterThan(0.95);
		expect(triads[6].right.x).toBeGreaterThan(0.95);
	});

	test('mapRtmw3dOutputToPose enforces anatomical ankle-to-heel/toe depth bounds', () => {
		const pts = new Float32Array(133 * 3);
		const scs = new Float32Array(133).fill(0.85);
		const setPt = (i: number, x: number, y: number, z: number) => {
			pts[i * 3] = x;
			pts[i * 3 + 1] = y;
			pts[i * 3 + 2] = z;
		};
		setPt(5, 116, 100, 0);
		setPt(6, 172, 100, 0);
		setPt(11, 124, 196, 0);
		setPt(12, 164, 196, 0);
		setPt(13, 124, 260, 0.05);
		setPt(14, 164, 260, 0.05);
		setPt(15, 124, 325, -0.30);
		setPt(16, 164, 325, 0.03);
		setPt(19, 124, 336, 0.60); // 0.90m phantom heel behind occluded ankle
		setPt(17, 124, 336, -0.95); // 0.65m phantom toe
		setPt(18, 124, 336, -0.95);
		setPt(20, 164, 336, 0.14);
		setPt(21, 164, 336, 0.14);
		setPt(22, 164, 336, 0.02);

		const out = mapRtmw3dOutputToPose(pts, scs, { cx: 320, cy: 240, cropW: 288, cropH: 384 }, 640, 480, 170);
		const w = out.worldKeypoints;
		expect(Math.abs(w.leftHeel.z - w.leftAnkle.z)).toBeLessThanOrEqual(0.161);
		expect(Math.abs(w.leftFootIndex.z - w.leftAnkle.z)).toBeLessThanOrEqual(0.261);
		expect(w.leftHeel.visibility).toBeLessThanOrEqual(0.15);
	});

	test('clinicalReport computes Perry tiers, milestones, MCID deltas, and SOAP note cleanly', () => {
		expect(classifyAmbulationTier(0.32).id).toBe('household');
		expect(classifyAmbulationTier(0.65).id).toBe('limited_community');
		expect(classifyAmbulationTier(1.05).id).toBe('community');
		expect(classifyAmbulationTier(1.32).id).toBe('full_community');

		const pk = generateSimulatedGait('parkinson', { heightCm: 170, demographics: { ageYears: 70, sex: 'male' } });
		const norm = generateSimulatedGait('normal', { heightCm: 170, demographics: { ageYears: 70, sex: 'male' } });

		const ms = extractClinicalMilestones(norm);
		expect(ms.length).toBe(6);
		expect(ms.find((r) => r.id === 'swingPeakKnee')?.leftDeg).toBeGreaterThan(52);

		const base = captureBaselineSnapshot(pk, 'Pre-PT');
		const delta = compareWithBaseline(norm, base);
		expect(delta.speed.mcidMet).toBe(true);
		expect(delta.speed.improved).toBe(true);
		expect(delta.gps.mcidMet).toBe(true);
		expect(delta.gps.improved).toBe(true);

		const note = formatClinicalSoapNote(norm, 'ko', base);
		expect(note).toContain('[Objective - Spatiotemporal]');
		expect(note).toContain('[Objective - sGPS (6-GVS) & MAP (Baker 2009 sagittal subset)]');
		expect(note).toContain('[Pre/Post MCID Comparison vs "Pre-PT"]');
		expect(note).toContain('[MCID]');
	});
});

describe('hospital pilot calibration, reliability masking, session store, and A4 PDF report', () => {
	test('computeFloorCalibration and derotateKeypoints2D handle 16:9 aspect ratio and tilted camera roll', () => {
		const cal = computeFloorCalibration(
			{ pointA: { x: 0.2, y: 0.8 }, pointB: { x: 0.7, y: 0.83 }, knownDistanceM: 4.0 },
			1280,
			720,
			170
		);
		expect(cal).not.toBeNull();
		expect(cal!.valid).toBe(true);
		expect(cal!.horizonTiltDeg).toBeGreaterThan(1.5);
		expect(cal!.horizonTiltDeg).toBeLessThan(3.0);
		expect(cal!.effectiveBodyScale).toBeGreaterThan(0.2);

		const invalid = computeFloorCalibration(
			{ pointA: { x: 0.5, y: 0.5 }, pointB: { x: 0.505, y: 0.5 }, knownDistanceM: 3.0 },
			1280,
			720,
			170
		);
		expect(invalid).toBeNull();

		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 2 });
		const rotated = derotateKeypoints2D(sim.frames[0].keypoints, 5, 1280, 720);
		expect(Number.isFinite(rotated.leftHip.x)).toBe(true);
		expect(rotated.leftHip.y).not.toBe(sim.frames[0].keypoints.leftHip.y);

		// Calibrated video analysis attaches calibration metadata
		const rawFrames: RawPoseFrame[] = sim.frames.map((f, i) => ({
			frameIndex: i,
			timeSec: f.timeSec,
			keypoints: f.keypoints
		}));
		const resCal = analyzeGaitFrames(rawFrames, {
			fps: 30,
			source: 'video',
			cameraView: 'sagittal',
			heightCm: 170,
			videoWidth: 1280,
			videoHeight: 720,
			floorCalibration: { pointA: { x: 0.1, y: 0.8 }, pointB: { x: 0.9, y: 0.8 }, knownDistanceM: 5.0 }
		});
		expect(resCal.calibration?.knownDistanceM).toBe(5.0);
		expect(resCal.calibration?.horizonTiltDeg).toBeCloseTo(0, 3);
	});

	test('evaluateMetricReliability flags uncalibrated rear video and trusts calibrated side video', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 3 });
		expect(evaluateMetricReliability(sim).overall).toBe('high');

		const rearMock = structuredClone(sim);
		rearMock.source = 'video';
		rearMock.viewpoint = { ...sim.viewpoint, detectedView: 'back', effectivePlane: 'frontal' };
		const rearRel = evaluateMetricReliability(rearMock);
		expect(rearRel.nonSagittalCaution).toBe(true);
		expect(rearRel.sagittalMtcAnkle).toBe('low');
		expect(rearRel.frontal).toBe('high');

		const sideCalMock = structuredClone(sim);
		sideCalMock.source = 'video';
		sideCalMock.validFrameRatio = 0.95;
		sideCalMock.calibration = { knownDistanceM: 4.0, horizonTiltDeg: 0.5, metersPerPx: 0.004 };
		const sideRel = evaluateMetricReliability(sideCalMock);
		expect(sideRel.nonSagittalCaution).toBe(false);
		expect(sideRel.overall).toBe('high');
		expect(sideRel.isCalibrated).toBe(true);
	});

	test('sessionStore computes longitudinal MCID trends and exports research JSON cleanly', () => {
		const pk = generateSimulatedGait('parkinson', { heightCm: 170, demographics: { ageYears: 70, sex: 'male' } });
		const norm = generateSimulatedGait('normal', { heightCm: 170, demographics: { ageYears: 70, sex: 'male' } });

		const s1 = createClinicalSessionRecord(pk, { patientCode: 'PT-99', visitLabel: 'Week 1' });
		const s2 = createClinicalSessionRecord(norm, { patientCode: 'PT-99', visitLabel: 'Week 8' });
		s1.savedAtIso = '2026-11-01T09:00:00.000Z';
		s2.savedAtIso = '2026-12-20T09:00:00.000Z';

		const trend = computeLongitudinalTrend([s2, s1], 'PT-99');
		expect(trend.sessions[0].visitLabel).toBe('Week 1');
		expect(trend.firstToLatest?.speed.mcidMet).toBe(true);
		expect(trend.firstToLatest?.speed.improved).toBe(true);
		expect(trend.firstToLatest?.gps.mcidMet).toBe(true);

		const exported = JSON.parse(exportSessionsResearchJson([s1, s2]));
		expect(exported.schema).toBe('gaitlab-research-sessions-v1');
		expect(exported.count).toBe(2);
	});

	test('buildPrintableReportHtml generates self-contained localized A4 HTML with zero raw internal IDs', () => {
		const norm = generateSimulatedGait('normal', { heightCm: 170, demographics: { ageYears: 65, sex: 'female', weightKg: 60 } });
		const s1 = createClinicalSessionRecord(norm, { patientCode: 'PT-42', visitLabel: 'Visit 1' });
		const s2 = createClinicalSessionRecord(norm, { patientCode: 'PT-42', visitLabel: 'Visit 2' });
		const htmlEn = buildPrintableReportHtml(norm, 'en', { patientCode: 'PT-42', visitLabel: 'Visit 2', sessions: [s1, s2] });

		expect(htmlEn).toContain('GaitLab Clinical Gait Analysis Report');
		expect(htmlEn).toContain('PT-42');
		expect(htmlEn).toContain('<svg');
		expect(htmlEn).toContain('Hip-Knee Cyclogram');
		expect(htmlEn).toContain('Baker (2009) MAP');
		expect(htmlEn).toContain('Longitudinal Progress');
		expect(htmlEn).toContain('Non-Diagnostic Disclaimer');
		expect(htmlEn).not.toContain('https://');
		expect(htmlEn).not.toContain('<td>icKnee</td>');
		expect(htmlEn).not.toContain('full_community');
		expect(htmlEn).not.toContain('limited_community');

		const htmlKo = buildPrintableReportHtml(norm, 'ko', { patientCode: 'PT-42', visitLabel: '2회차', sessions: [s1, s2] });
		expect(htmlKo).toContain('GaitLab 임상 보행 분석 리포트');
		expect(htmlKo).toContain('고관절-무릎 협응 루프');
		expect(htmlKo).toContain('비진단 면책 안내');
		expect(htmlKo).not.toContain('<td>icKnee</td>');
		expect(htmlKo).not.toContain('full_community');
		expect(htmlKo).not.toContain('limited_community');
	});
});

describe('RTMW3D-L camera pitch alignment, off-screen/thigh guards, and rear-view pose3D sanitization', () => {
	const makeWorldPose = (pitchDeg: number, upperExtraDeg = 0): PoseKeypoints3D => {
		const rad = (pitchDeg * Math.PI) / 180;
		const urad = ((pitchDeg + upperExtraDeg) * Math.PI) / 180;
		const shY = -0.46 * Math.cos(urad);
		const shZ = -0.46 * Math.sin(urad);
		const ankY = 0.84 * Math.cos(rad);
		const ankZ = 0.84 * Math.sin(rad);
		const kneeY = 0.42 * Math.cos(rad);
		const kneeZ = 0.42 * Math.sin(rad);
		return {
			nose: { x: 0, y: shY - 0.2, z: shZ, visibility: 0.95 },
			leftShoulder: { x: -0.17, y: shY, z: shZ, visibility: 0.95 },
			rightShoulder: { x: 0.17, y: shY, z: shZ, visibility: 0.95 },
			leftElbow: { x: -0.22, y: shY + 0.22, z: shZ, visibility: 0.9 },
			rightElbow: { x: 0.22, y: shY + 0.22, z: shZ, visibility: 0.9 },
			leftWrist: { x: -0.24, y: shY + 0.44, z: shZ, visibility: 0.9 },
			rightWrist: { x: 0.24, y: shY + 0.44, z: shZ, visibility: 0.9 },
			leftHip: { x: -0.1, y: 0, z: 0, visibility: 0.95 },
			rightHip: { x: 0.1, y: 0, z: 0, visibility: 0.95 },
			leftKnee: { x: -0.1, y: kneeY, z: kneeZ, visibility: 0.95 },
			rightKnee: { x: 0.1, y: kneeY, z: kneeZ, visibility: 0.95 },
			leftAnkle: { x: -0.1, y: ankY, z: ankZ, visibility: 0.95 },
			rightAnkle: { x: 0.1, y: ankY, z: ankZ, visibility: 0.95 },
			leftHeel: { x: -0.1, y: ankY + 0.05, z: ankZ - 0.02, visibility: 0.9 },
			rightHeel: { x: 0.1, y: ankY + 0.05, z: ankZ - 0.02, visibility: 0.9 },
			leftFootIndex: { x: -0.1, y: ankY + 0.05, z: ankZ + 0.14, visibility: 0.9 },
			rightFootIndex: { x: 0.1, y: ankY + 0.05, z: ankZ + 0.14, visibility: 0.9 }
		};
	};

	const empty2D = (): RawPoseFrame['keypoints'] => {
		const kp = {} as RawPoseFrame['keypoints'];
		for (const name of KEYPOINT_NAMES) kp[name] = { x: 0.5, y: 0.5, visibility: 0.9 };
		return kp;
	};

	test('alignRtmw3dCameraPitch removes rigid 10° camera pitch but preserves Parkinsonian forward stoop', () => {
		const pitched: RawPoseFrame[] = Array.from({ length: 6 }, (_, i) => ({
			frameIndex: i,
			timeSec: i / 15,
			keypoints: empty2D(),
			worldKeypoints: makeWorldPose(10, 0)
		}));
		const aligned = alignRtmw3dCameraPitch(pitched);
		const aw = aligned[2].worldKeypoints!;
		const ankMidZ = (aw.leftAnkle.z + aw.rightAnkle.z) / 2;
		const shMidZ = (aw.leftShoulder.z + aw.rightShoulder.z) / 2;
		expect(Math.abs(ankMidZ)).toBeLessThan(0.02);
		expect(Math.abs(shMidZ)).toBeLessThan(0.02);

		// Genuine Parkinsonian forward stoop in rear view (vertical legs pitchLower=0, forward-bent trunk shZ > 0) must be preserved
		const stooped: RawPoseFrame[] = Array.from({ length: 6 }, (_, i) => ({
			frameIndex: i,
			timeSec: i / 15,
			keypoints: empty2D(),
			worldKeypoints: makeWorldPose(0, -18)
		}));
		const kept = alignRtmw3dCameraPitch(stooped);
		const kw = kept[2].worldKeypoints!;
		const stoopShZ = (kw.leftShoulder.z + kw.rightShoulder.z) / 2;
		expect(stoopShZ).toBeGreaterThan(0.12);

		// Downward-pitched rear camera (vertical legs, backward-tilted trunk shZ < 0) must be corrected upright
		const rearPitched: RawPoseFrame[] = Array.from({ length: 6 }, (_, i) => ({
			frameIndex: i,
			timeSec: i / 15,
			keypoints: empty2D(),
			worldKeypoints: makeWorldPose(0, 12)
		}));
		const rearFixed = alignRtmw3dCameraPitch(rearPitched);
		const rfw = rearFixed[2].worldKeypoints!;
		const rearShZ = (rfw.leftShoulder.z + rfw.rightShoulder.z) / 2;
		expect(Math.abs(rearShZ)).toBeLessThan(0.04);
	});

	test('mapRtmw3dOutputToPose zeroes visibility on off-screen nose and upper-thigh occluded ankle', () => {
		const pts = new Float32Array(133 * 3);
		const scs = new Float32Array(133).fill(0.9);
		const setPt = (i: number, x: number, y: number, z: number) => {
			pts[i * 3] = x;
			pts[i * 3 + 1] = y;
			pts[i * 3 + 2] = z;
		};
		// Crop matches full 640x480 frame at top edge so nose at y=-20 is off-screen
		setPt(0, 144, -20, 0);
		setPt(5, 120, 90, 0);
		setPt(6, 168, 90, 0);
		setPt(11, 128, 190, 0);
		setPt(12, 160, 190, 0);
		setPt(13, 126, 270, 0);
		setPt(14, 162, 198, 0); // Occluded rear-view right knee teleported near/above hip (pelvis=190)
		setPt(15, 126, 350, 0); // Normal visible left ankle
		setPt(16, 162, 200, 0); // Occluded right ankle teleported just 10px below hip (upper thigh!)
		setPt(17, 120, 365, 0);
		setPt(18, 130, 365, 0);
		setPt(19, 126, 362, 0);
		setPt(20, 162, 205, 0);
		setPt(21, 168, 205, 0);
		setPt(22, 162, 202, 0);

		const out = mapRtmw3dOutputToPose(
			pts,
			scs,
			{ cx: 320, cy: 192, cropW: 288, cropH: 384 },
			640,
			480,
			164
		);
		expect(out.keypoints.nose.visibility).toBe(0);
		expect(out.worldKeypoints.nose.visibility).toBe(0);
		expect(out.keypoints.rightKnee.visibility).toBe(0);
		expect(out.worldKeypoints.rightKnee.visibility).toBe(0);
		expect(out.keypoints.rightAnkle.visibility).toBe(0);
		expect(out.worldKeypoints.rightAnkle.visibility).toBe(0);
		expect(out.keypoints.leftAnkle.visibility).toBeGreaterThan(0.5);
	});

	test('sanitizeVideoPose3D and rear-view ankle offset prevent inverted feet, collapsed legs, and +35° pegged ankles', () => {
		const heightM = 1.64;
		const corrupted = makeWorldPose(0, 0);
		// Flip right leg to upright origin and invert toe backward by 33 cm
		corrupted.rightHip = { x: 0, y: 0.85, z: 0.1, visibility: 0.95 };
		corrupted.rightKnee = { x: 0.01, y: 0.88, z: 0.1, visibility: 0.9 }; // above hip!
		corrupted.rightAnkle = { x: -0.02, y: 0.82, z: 0.1, visibility: 0.9 }; // collapsed near hip!
		corrupted.rightHeel = { x: 0.15, y: 0.95, z: 0.25, visibility: 0.9 };
		corrupted.rightFootIndex = { x: -0.18, y: 0.95, z: -0.05, visibility: 0.9 }; // backward 33 cm!

		const fixed = sanitizeVideoPose3D(corrupted, heightM);
		expect(fixed.rightKnee.y).toBeLessThan(fixed.rightHip.y - 0.1);
		expect(
			Math.abs(fixed.rightKnee.z - fixed.rightHip.z) /
				Math.max(1e-4, Math.abs(fixed.rightKnee.y - fixed.rightHip.y))
		).toBeLessThan(0.5);
		expect(fixed.rightAnkle.y).toBeLessThan(fixed.rightHip.y - 0.15 * heightM);
		expect(fixed.rightFootIndex.x - fixed.rightHeel.x).toBeGreaterThanOrEqual(0.095 * heightM);
		expect(fixed.rightFootIndex.x - fixed.rightHeel.x).toBeLessThanOrEqual(0.18 * heightM);
		expect(Math.abs(fixed.rightFootIndex.z - fixed.rightHeel.z)).toBeLessThanOrEqual(0.055 * heightM);

		// Rear-view elevated camera where toe projects 4 cm above heel (negative y diff in Y-down coords)
		const fps = 15;
		const rawRear: RawPoseFrame[] = [];
		for (let i = 0; i < 60; i++) {
			const t = i / fps;
			const ph = Math.sin(2 * Math.PI * 0.9 * t);
			const w = makeWorldPose(0, 0);
			w.leftKnee.z = ph * 0.08;
			w.rightKnee.z = -ph * 0.08;
			w.leftAnkle.z = ph * 0.14;
			w.rightAnkle.z = -ph * 0.14;
			w.leftHeel.z = w.leftAnkle.z - 0.03;
			w.rightHeel.z = w.rightAnkle.z - 0.03;
			w.leftFootIndex.z = w.leftAnkle.z + 0.02;
			w.rightFootIndex.z = w.rightAnkle.z + 0.02;
			// Elevated rear perspective puts toe 4 cm HIGHER (smaller Y) than heel
			w.leftFootIndex.y = w.leftHeel.y - 0.04;
			w.rightFootIndex.y = w.rightHeel.y - 0.04;
			const kp2D = {} as RawPoseFrame['keypoints'];
			for (const name of KEYPOINT_NAMES) {
				kp2D[name] = { x: 0.5 + w[name].x * 0.3, y: 0.5 + w[name].y * 0.35, visibility: 0.95 };
			}
			rawRear.push({ frameIndex: i, timeSec: t, keypoints: kp2D, worldKeypoints: w });
		}
		const res = analyzeGaitFrames(rawRear, {
			fps,
			source: 'video',
			cameraView: 'posterior',
			heightCm: 164
		});
		const maxAnk = Math.max(...res.frames.map((f) => Math.max(f.angles.leftAnkle, f.angles.rightAnkle)));
		expect(maxAnk).toBeLessThan(20);
	});
});

describe('system audit Unit 1 regressions (aspect ratio, calibration overlay, low-fps filter, pediatric height)', () => {
	test('16:9 side-view video preserves sagittal angles and stride length matching 1:1 reference', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 6 });
		const rawSquare: RawPoseFrame[] = sim.frames.map((f, i) => ({
			frameIndex: i,
			timeSec: f.timeSec,
			keypoints: f.keypoints
		}));
		const aspect = 1280 / 720;
		const rawWide: RawPoseFrame[] = sim.frames.map((f, i) => {
			const kp = {} as RawPoseFrame['keypoints'];
			for (const name of KEYPOINT_NAMES) {
				const p = f.keypoints[name];
				kp[name] = { x: 0.5 + (p.x - 0.5) / aspect, y: p.y, visibility: p.visibility };
			}
			return { frameIndex: i, timeSec: f.timeSec, keypoints: kp };
		});

		const resSquare = analyzeGaitFrames(rawSquare, {
			fps: 30,
			source: 'video',
			cameraView: 'sagittal',
			heightCm: 170,
			videoWidth: 720,
			videoHeight: 720
		});
		const resWide = analyzeGaitFrames(rawWide, {
			fps: 30,
			source: 'video',
			cameraView: 'sagittal',
			heightCm: 170,
			videoWidth: 1280,
			videoHeight: 720
		});

		expect(Math.abs(resWide.metrics.leftHipRomDeg - resSquare.metrics.leftHipRomDeg)).toBeLessThan(1.5);
		expect(Math.abs(resWide.metrics.leftKneeRomDeg - resSquare.metrics.leftKneeRomDeg)).toBeLessThan(1.5);
		expect(Math.abs(resWide.metrics.meanTrunkLeanDeg - resSquare.metrics.meanTrunkLeanDeg)).toBeLessThan(1.5);
		expect(Math.abs(resWide.metrics.strideLengthCm - resSquare.metrics.strideLengthCm)).toBeLessThan(3.0);

		// Viewpoint classifier must respect aspect ratio when checking 2D frontal torso width
		const wideSideFrames = rawWide.map((f) => f.keypoints);
		const vpWide = classifyViewpoint(null, [], wideSideFrames, 'auto', aspect);
		expect(vpWide.effectivePlane).toBe('sagittal');
	});

	test('tilted 2-point floor calibration levels trunkLean while keeping display keypoints aligned to original video', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 4 });
		const tiltDeg = 8;
		const W = 1280;
		const H = 720;
		const aspect = W / H;
		const rad = (tiltDeg * Math.PI) / 180;
		const cosT = Math.cos(rad);
		const sinT = Math.sin(rad);
		const rotPt = (x: number, y: number) => {
			const dx = x * W - W * 0.5;
			const dy = y * H - H * 0.5;
			return { x: (dx * cosT - dy * sinT + W * 0.5) / W, y: (dx * sinT + dy * cosT + H * 0.5) / H };
		};

		const tiltedRaw: RawPoseFrame[] = sim.frames.map((f, i) => {
			const kp = {} as RawPoseFrame['keypoints'];
			for (const name of KEYPOINT_NAMES) {
				const sqX = 0.5 + (f.keypoints[name].x - 0.5) / aspect;
				const r = rotPt(sqX, f.keypoints[name].y);
				kp[name] = { x: r.x, y: r.y, visibility: f.keypoints[name].visibility };
			}
			return { frameIndex: i, timeSec: f.timeSec, keypoints: kp };
		});

		const calA = rotPt(0.2, 0.85);
		const calB = rotPt(0.8, 0.85);

		const resUncal = analyzeGaitFrames(tiltedRaw, {
			fps: 30,
			source: 'video',
			cameraView: 'sagittal',
			heightCm: 170,
			videoWidth: W,
			videoHeight: H
		});
		const resCal = analyzeGaitFrames(tiltedRaw, {
			fps: 30,
			source: 'video',
			cameraView: 'sagittal',
			heightCm: 170,
			videoWidth: W,
			videoHeight: H,
			floorCalibration: { pointA: calA, pointB: calB, knownDistanceM: 4.0 }
		});

		// Calibration removes the 8° camera roll from measured trunk lean
		expect(Math.abs(resCal.metrics.meanTrunkLeanDeg - sim.metrics.meanTrunkLeanDeg)).toBeLessThan(2.5);
		expect(Math.abs(resUncal.metrics.meanTrunkLeanDeg - sim.metrics.meanTrunkLeanDeg)).toBeGreaterThan(5.0);
		// Display keypoints remain aligned with original un-rotated video coordinates
		const idx = 20;
		expect(Math.abs(resCal.frames[idx].keypoints.leftHip.x - resUncal.frames[idx].keypoints.leftHip.x)).toBeLessThan(0.002);
		expect(Math.abs(resCal.frames[idx].keypoints.leftHip.y - resUncal.frames[idx].keypoints.leftHip.y)).toBeLessThan(0.002);
	});

	test('butterworthLowPassZeroPhase attenuates high-frequency jitter even at 10 fps WASM fallback rate', () => {
		const n = 40;
		const noisy = Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 1.0 : -1.0));
		const filtered = butterworthLowPassZeroPhase(noisy, 10, 5.5);
		const rms = (arr: number[]) => Math.sqrt(arr.slice(6, -6).reduce((s, v) => s + v * v, 0) / (arr.length - 12));
		expect(rms(filtered)).toBeLessThan(rms(noisy) * 0.35);
	});

	test('pediatric height 115 cm is preserved without clamping to 120 cm', () => {
		const anthro = defaultAnthropometry(115);
		expect(anthro.heightCm).toBe(115);
		const sim = generateSimulatedGait('normal', { heightCm: 115, fps: 30, durationSec: 4 });
		expect(sim.heightCm).toBe(115);
		const res = analyzeGaitFrames(
			sim.frames.map((f, i) => ({ frameIndex: i, timeSec: f.timeSec, keypoints: f.keypoints })),
			{ fps: 30, source: 'video', cameraView: 'sagittal', heightCm: 115 }
		);
		expect(res.heightCm).toBe(115);
	});
});

describe('video accuracy & 3D coordinate overhaul regressions', () => {
	test('hampelDespike rejects single-frame outlier spike while preserving smooth waveform', () => {
		const n = 20;
		const clean = Array.from({ length: n }, (_, i) => Math.sin((i / n) * Math.PI * 2) * 0.15);
		const spiked = clean.slice();
		spiked[10] = 2.4;
		const vis = new Array<number>(n).fill(0.95);
		const out = hampelDespike(spiked, vis, 2, 3.0, 0.05);
		expect(Math.abs(out[10] - clean[10])).toBeLessThan(0.15);
		expect(Math.abs(out[5] - clean[5])).toBeLessThan(1e-6);
	});

	test('derotateKeypoints3D removes 10° camera roll in 3D world space', () => {
		const rad = (10 * Math.PI) / 180;
		const wkp = {} as PoseKeypoints3D;
		for (const name of KEYPOINT_NAMES) wkp[name] = { x: 0, y: 0, z: 0, visibility: 0.95 };
		// Subject spine tilted +10° clockwise in camera XY plane
		wkp.leftShoulder = { x: -Math.sin(rad) * 0.45, y: -Math.cos(rad) * 0.45, z: 0, visibility: 0.95 };
		wkp.rightShoulder = { x: -Math.sin(rad) * 0.45, y: -Math.cos(rad) * 0.45, z: 0, visibility: 0.95 };
		const leveled = derotateKeypoints3D(wkp, -10);
		expect(Math.abs(leveled.leftShoulder.x)).toBeLessThan(0.01);
		expect(leveled.leftShoulder.y).toBeCloseTo(-0.45, 3);
	});

	test('rotation-invariant 3D hinge knee preserves ~60° flexion despite 60° heading twist', () => {
		const fps = 20;
		const n = 40;
		const raw: RawPoseFrame[] = [];
		const kneeFlexRad = (60 * Math.PI) / 180;
		const thighLen = 0.42;
		const shankLen = 0.42;
		const twist = (60 * Math.PI) / 180;
		for (let i = 0; i < n; i++) {
			const t = i / fps;
			// Torso hip vector twisted 60° away from the true leg bending plane (oblique/turning error)
			const w: PoseKeypoints3D = {
				nose: { x: 0, y: -0.65, z: 0, visibility: 0.95 },
				leftShoulder: { x: -0.18 * Math.cos(twist), y: -0.46, z: -0.18 * Math.sin(twist), visibility: 0.95 },
				rightShoulder: { x: 0.18 * Math.cos(twist), y: -0.46, z: 0.18 * Math.sin(twist), visibility: 0.95 },
				leftElbow: { x: -0.22, y: -0.22, z: 0, visibility: 0.9 },
				rightElbow: { x: 0.22, y: -0.22, z: 0, visibility: 0.9 },
				leftWrist: { x: -0.24, y: 0.0, z: 0, visibility: 0.9 },
				rightWrist: { x: 0.24, y: 0.0, z: 0, visibility: 0.9 },
				leftHip: { x: -0.1 * Math.cos(twist), y: 0, z: -0.1 * Math.sin(twist), visibility: 0.95 },
				rightHip: { x: 0.1 * Math.cos(twist), y: 0, z: 0.1 * Math.sin(twist), visibility: 0.95 },
				// Bend left knee backward relative to subject heading (eFwd = (-sin(twist), 0, cos(twist)))
				leftKnee: { x: -0.1 * Math.cos(twist), y: thighLen, z: -0.1 * Math.sin(twist), visibility: 0.95 },
				leftAnkle: {
					x: -0.1 * Math.cos(twist) + shankLen * Math.sin(kneeFlexRad),
					y: thighLen + shankLen * Math.cos(kneeFlexRad),
					z: -0.1 * Math.sin(twist),
					visibility: 0.95
				},
				rightKnee: { x: 0.1 * Math.cos(twist), y: thighLen, z: 0.1 * Math.sin(twist), visibility: 0.95 },
				rightAnkle: { x: 0.1 * Math.cos(twist), y: thighLen + shankLen, z: 0.1 * Math.sin(twist), visibility: 0.95 },
				leftHeel: { x: -0.1 * Math.cos(twist) + shankLen * Math.sin(kneeFlexRad) + 0.02, y: thighLen + shankLen * Math.cos(kneeFlexRad) + 0.05, z: -0.1 * Math.sin(twist), visibility: 0.9 },
				rightHeel: { x: 0.1 * Math.cos(twist) + 0.02, y: thighLen + shankLen + 0.05, z: 0.1 * Math.sin(twist), visibility: 0.9 },
				leftFootIndex: { x: -0.1 * Math.cos(twist) + shankLen * Math.sin(kneeFlexRad) - 0.12, y: thighLen + shankLen * Math.cos(kneeFlexRad) + 0.05, z: -0.1 * Math.sin(twist), visibility: 0.9 },
				rightFootIndex: { x: 0.1 * Math.cos(twist) - 0.12, y: thighLen + shankLen + 0.05, z: 0.1 * Math.sin(twist), visibility: 0.9 }
			};
			const kp2D = {} as RawPoseFrame['keypoints'];
			for (const name of KEYPOINT_NAMES) {
				kp2D[name] = { x: 0.5 + w[name].x * 0.3, y: 0.5 + w[name].y * 0.35, visibility: 0.95 };
			}
			raw.push({ frameIndex: i, timeSec: t, keypoints: kp2D, worldKeypoints: w });
		}
		const res = analyzeGaitFrames(raw, {
			fps,
			source: 'video',
			cameraView: 'oblique',
			heightCm: 170
		});
		const midKneeL = res.frames[20].angles.leftKnee;
		expect(midKneeL).toBeGreaterThan(50);
		expect(midKneeL).toBeLessThan(70);
	});

	test('true-metric pose3D scales canonical 1.70m world landmarks to 130cm child stature', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 2 });
		const raw: RawPoseFrame[] = sim.frames.map((f, i) => {
			const wkp = {} as PoseKeypoints3D;
			const scale = sim.bodyScale;
			for (const name of KEYPOINT_NAMES) {
				const p = f.keypoints[name];
				const halfW = name.includes('Shoulder') ? 0.18 : name.includes('Hip') ? 0.1 : name.startsWith('left') || name.startsWith('right') ? 0.09 : 0;
				wkp[name] = {
					x: name.startsWith('left') ? -halfW : name.startsWith('right') ? halfW : 0,
					y: ((p.y - f.pelvis.y) / scale) * 1.7,
					z: -(((p.x - f.pelvis.x) / scale) * 1.7),
					visibility: 0.95
				};
			}
			return { frameIndex: i, timeSec: f.timeSec, keypoints: f.keypoints, worldKeypoints: wkp };
		});
		const childRes = analyzeGaitFrames(raw, {
			fps: 30,
			source: 'video',
			cameraView: 'auto',
			heightCm: 130
		});
		const p = childRes.frames[20].pose3D!;
		const span = p.nose.y - Math.min(p.leftHeel.y, p.rightHeel.y);
		expect(span).toBeGreaterThan(1.05);
		expect(span).toBeLessThan(1.36);
	});

	test('robust 3D rolling floor resists downward depth spikes without inflating MTC', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 5 });
		const raw: RawPoseFrame[] = sim.frames.map((f, i) => {
			const wkp = {} as PoseKeypoints3D;
			const scale = sim.bodyScale;
			const spike = i % 10 === 0 ? 0.18 : 0; // 10% frames drop 18 cm downward in 3D depth
			for (const name of KEYPOINT_NAMES) {
				const p = f.keypoints[name];
				const halfW = name.includes('Shoulder') ? 0.18 : name.includes('Hip') ? 0.1 : name.startsWith('left') || name.startsWith('right') ? 0.09 : 0;
				const isDistal = name.includes('FootIndex') || name.includes('Heel');
				wkp[name] = {
					x: name.startsWith('left') ? -halfW : name.startsWith('right') ? halfW : 0,
					y: ((p.y - f.pelvis.y) / scale) * 1.7 + (isDistal ? spike : 0),
					z: -(((p.x - f.pelvis.x) / scale) * 1.7),
					visibility: 0.95
				};
			}
			return { frameIndex: i, timeSec: f.timeSec, keypoints: f.keypoints, worldKeypoints: wkp };
		});
		const res = analyzeGaitFrames(raw, {
			fps: 30,
			source: 'video',
			cameraView: 'frontal',
			heightCm: 170
		});
		expect(res.metrics.leftMtcCm).toBeLessThan(3.5);
		expect(res.metrics.rightMtcCm).toBeLessThan(3.5);
	});

	test('steady-state turn gating prevents a rapid 180° turn from distorting stride CV', () => {
		const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 7 });
		const raw: RawPoseFrame[] = sim.frames.map((f, i) => {
			const t = f.timeSec;
			// Smooth straight walk for 0..4.8s, rapid 180° turn during 4.8..6.0s
			const turnProgress = clamp01((t - 4.8) / 1.2);
			const az = turnProgress * Math.PI;
			const cosA = Math.cos(az);
			const sinA = Math.sin(az);
			const wkp = {} as PoseKeypoints3D;
			const scale = sim.bodyScale;
			for (const name of KEYPOINT_NAMES) {
				const p = f.keypoints[name];
				const fwd = ((p.x - f.pelvis.x) / scale) * 1.7;
				const down = ((p.y - f.pelvis.y) / scale) * 1.7;
				const halfW = name.includes('Shoulder') ? 0.18 : name.includes('Hip') ? 0.1 : name.startsWith('left') || name.startsWith('right') ? 0.09 : 0;
				const r = name.startsWith('left') ? -halfW : name.startsWith('right') ? halfW : 0;
				wkp[name] = {
					x: fwd * sinA + r * cosA,
					y: down,
					z: -fwd * cosA + r * sinA,
					visibility: 0.95
				};
			}
			return { frameIndex: i, timeSec: t, keypoints: f.keypoints, worldKeypoints: wkp };
		});
		const res = analyzeGaitFrames(raw, {
			fps: 30,
			source: 'video',
			cameraView: 'auto',
			heightCm: 170
		});
		expect(res.metrics.strideTimeVariabilityCv).toBeLessThan(8.0);
		expect(res.cycleCurves.leftCycleCount).toBeGreaterThanOrEqual(2);
	});

	test('hinge knee 3D recovers ~50° flexion even when heading error flips projection sign, while preserving mild hyperextension', () => {
		const rad = Math.PI / 180;
		const makeFrame = (
			idx: number,
			bendDeg: number,
			ankleBackX: number
		): RawPoseFrame => {
			const kp2D = {} as RawPoseFrame['keypoints'];
			for (const name of KEYPOINT_NAMES) {
				kp2D[name] = { x: 0.5, y: 0.5, visibility: 0.95 };
			}
			const thighLen = 0.42;
			const shankLen = 0.42;
			// Person faces camera (-Z): left side is +X, right side is -X so eFwd = (0, 0, -1)
			const wkp: PoseKeypoints3D = {
				nose: { x: 0, y: -0.68, z: 0, visibility: 0.95 },
				leftShoulder: { x: 0.18, y: -0.5, z: 0, visibility: 0.95 },
				rightShoulder: { x: -0.18, y: -0.5, z: 0, visibility: 0.95 },
				leftElbow: { x: 0.22, y: -0.24, z: 0, visibility: 0.95 },
				rightElbow: { x: -0.22, y: -0.24, z: 0, visibility: 0.95 },
				leftWrist: { x: 0.22, y: 0.0, z: 0, visibility: 0.95 },
				rightWrist: { x: -0.22, y: 0.0, z: 0, visibility: 0.95 },
				leftHip: { x: 0.1, y: 0, z: 0, visibility: 0.95 },
				rightHip: { x: -0.1, y: 0, z: 0, visibility: 0.95 },
				leftKnee: { x: 0.1, y: thighLen, z: 0, visibility: 0.95 },
				rightKnee: { x: -0.1, y: thighLen, z: 0, visibility: 0.95 },
				leftAnkle: {
					x: 0.1,
					y: thighLen + shankLen * Math.cos(bendDeg * rad),
					z: ankleBackX * shankLen * Math.sin(bendDeg * rad),
					visibility: 0.95
				},
				rightAnkle: {
					x: -0.1,
					y: thighLen + shankLen * Math.cos(7 * rad),
					z: -shankLen * Math.sin(7 * rad), // mild 7° hyperextension along forward (-Z)
					visibility: 0.95
				},
				leftHeel: { x: 0.1, y: thighLen + shankLen * Math.cos(bendDeg * rad) + 0.04, z: ankleBackX * shankLen * Math.sin(bendDeg * rad), visibility: 0.95 },
				rightHeel: { x: -0.1, y: thighLen + shankLen * Math.cos(7 * rad) + 0.04, z: -shankLen * Math.sin(7 * rad), visibility: 0.95 },
				leftFootIndex: { x: 0.1, y: thighLen + shankLen * Math.cos(bendDeg * rad) + 0.04, z: ankleBackX * shankLen * Math.sin(bendDeg * rad) - 0.14, visibility: 0.95 },
				rightFootIndex: { x: -0.1, y: thighLen + shankLen * Math.cos(7 * rad) + 0.04, z: -shankLen * Math.sin(7 * rad) - 0.14, visibility: 0.95 }
			};
			return { frameIndex: idx, timeSec: idx / 30, keypoints: kp2D, worldKeypoints: wkp };
		};
		// Left knee bends 50° toward -Z (same sign as forward, so projKneeDeg ≈ -50° < -2°),
		// simulating inverted/noisy oblique heading while true 3D angle mag3D = 50° > 14°
		const raw = Array.from({ length: 40 }, (_, i) => makeFrame(i, 50, -1));
		const res = analyzeGaitFrames(raw, {
			fps: 30,
			source: 'video',
			cameraView: 'frontal',
			heightCm: 170
		});
		const midL = res.frames[20].angles.leftKnee;
		const midR = res.frames[20].angles.rightKnee;
		expect(midL).toBeGreaterThan(42);
		expect(midL).toBeLessThan(58);
		expect(midR).toBeLessThan(0);
		expect(midR).toBeGreaterThan(-10);
	});

	test('per-landmark 3D rolling floor prevents static 10cm heel-vs-toe pitch offset from inflating MTC', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 5 });
		const raw: RawPoseFrame[] = sim.frames.map((f, i) => {
			const wkp = {} as PoseKeypoints3D;
			const scale = sim.bodyScale;
			for (const name of KEYPOINT_NAMES) {
				const p = f.keypoints[name];
				const halfW = name.includes('Shoulder') ? 0.18 : name.includes('Hip') ? 0.1 : name.startsWith('left') || name.startsWith('right') ? 0.09 : 0;
				// Static 10 cm vertical pitch offset where heel sits 10 cm lower (+Y down) than toe
				const pitchOffset = name.includes('Heel') ? 0.1 : 0;
				wkp[name] = {
					x: name.startsWith('left') ? -halfW : name.startsWith('right') ? halfW : 0,
					y: ((p.y - f.pelvis.y) / scale) * 1.7 + pitchOffset,
					z: -(((p.x - f.pelvis.x) / scale) * 1.7),
					visibility: 0.95
				};
			}
			return { frameIndex: i, timeSec: f.timeSec, keypoints: f.keypoints, worldKeypoints: wkp };
		});
		const res = analyzeGaitFrames(raw, {
			fps: 30,
			source: 'video',
			cameraView: 'posterior',
			heightCm: 170
		});
		expect(res.metrics.leftMtcCm).toBeLessThan(4.0);
		expect(res.metrics.rightMtcCm).toBeLessThan(4.0);
	});
});

describe('Winter 14-segment CoM, Newton GRF estimation, and biomechanics provenance', () => {
	test('WINTER_SEGMENT_MASSES sums strictly to 1.000 and CoM responds to upper-body lean', () => {
		const m = WINTER_SEGMENT_MASSES;
		const total =
			m.headNeck +
			m.trunk +
			2 * (m.upperArm + m.forearmHand + m.thigh + m.shank + m.foot);
		expect(Math.abs(total - 1.0)).toBeLessThan(1e-9);

		const upright = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 2 });
		const stooped = generateSimulatedGait('parkinson', { heightCm: 170, fps: 30, durationSec: 2 });
		const upF = upright.frames[15];
		const stF = stooped.frames[15];
		const comUp2 = computeWholeBodyCom2D(upF.keypoints);
		const comSt2 = computeWholeBodyCom2D(stF.keypoints);
		// Stooped trunk shifts whole-body CoM significantly further forward from pelvis midpoint than upright
		expect(comSt2.x - stF.pelvis.x).toBeGreaterThan((comUp2.x - upF.pelvis.x) + 0.015);
		expect(comUp2.massCoverage).toBeGreaterThan(0.95);

		if (upF.pose3D) {
			const com3 = computeWholeBodyCom3D(upF.pose3D);
			expect(Number.isFinite(com3.y)).toBe(true);
			expect(com3.massCoverage).toBeGreaterThan(0.95);
		}
	});

	test('estimateGaitKinetics satisfies bilateral equilibrium, M-shaped normal vGRF, shear polarity, and uphill bias', () => {
		const level = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 6 });
		const uphill = generateSimulatedGait('normal', {
			heightCm: 170,
			fps: 30,
			durationSec: 6,
			terrain: { type: 'incline', slopeDeg: 12, stairRiserCm: 17.5, stairTreadCm: 28 }
		});
		const kin = level.metrics.kinetics!;
		expect(kin.isEstimated).toBe(true);
		expect(kin.peakVerticalGrfBw).toBeGreaterThanOrEqual(1.05);
		expect(kin.peakVerticalGrfBw).toBeLessThanOrEqual(1.55);
		expect(kin.minMidStanceGrfBw).toBeLessThan(0.96);
		expect(kin.peakBrakingBw).toBeLessThan(-0.05);
		expect(kin.peakPropulsionBw).toBeGreaterThan(0.05);
		expect(uphill.metrics.kinetics!.peakPropulsionBw).toBeGreaterThan(kin.peakPropulsionBw);

		// Strict bilateral equilibrium & zero force on swing foot
		for (const f of level.frames) {
			const g = f.grf!;
			expect(g.method).toBe('com_newton_proxy');
			expect(Math.abs(g.left.verticalBw + g.right.verticalBw - g.totalVerticalBw)).toBeLessThan(1e-9);
			if (!f.leftStance) expect(g.left.verticalBw).toBe(0);
			if (!f.rightStance) expect(g.right.verticalBw).toBe(0);
		}

		// Direct synthetic double-support sanity check
		const syn = estimateGaitKinetics({
			comVerticalPctH: Array.from({ length: 60 }, (_, i) => Math.sin((i / 15) * 2 * Math.PI) * 1.4),
			leftStance: Array.from({ length: 60 }, () => true),
			rightStance: Array.from({ length: 60 }, (_, i) => i % 20 < 8),
			leftCyclePct: Array.from({ length: 60 }, (_, i) => (i % 30) * 2),
			rightCyclePct: Array.from({ length: 60 }, (_, i) => (i % 20) * 3),
			leftToeOffPct: 60,
			rightToeOffPct: 60,
			fps: 30,
			heightCm: 170,
			gaitSpeedMs: 1.35
		});
		expect(syn.summary.peakVerticalGrfBw).toBeGreaterThan(1.05);
	});

	test('biomechanicsMeta reports sGPS 6-GVS, Winter 14-seg CoM, CoM Newton GRF, and honest hip reference', () => {
		const sim = generateSimulatedGait('normal', { heightCm: 170, fps: 30, durationSec: 4 });
		expect(sim.biomechanicsMeta?.comModel).toBe('winter_14seg');
		expect(sim.biomechanicsMeta?.gpsVariant).toBe('sagittal_6gvs');
		expect(sim.biomechanicsMeta?.grfMethod).toBe('com_newton_proxy');
		expect(sim.biomechanicsMeta?.hipReference).toBe('trunk_relative');
		expect(sim.biomechanicsMeta?.pelvicHipAvailable).toBe(true);
		expect(Number.isFinite(sim.frames[10].angles.leftHipPelvic)).toBe(true);
		expect(sim.frames[10].com).toBeDefined();

		const rawVideo: RawPoseFrame[] = sim.frames.map((f, i) => ({
			frameIndex: i,
			timeSec: f.timeSec,
			keypoints: f.keypoints
		}));
		const vid = analyzeGaitFrames(rawVideo, { fps: 30, source: 'video', heightCm: 170 });
		expect(vid.biomechanicsMeta?.hipReference).toBe('trunk_monocular');
	});
});
