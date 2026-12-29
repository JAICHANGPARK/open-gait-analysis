/**
 * Signal smoothing and missing-landmark interpolation utilities
 * for biomechanical pose time-series.
 */

/**
 * Hampel median-absolute-deviation (MAD) despiker for rejecting single-frame
 * pose-estimation outlier spikes prior to zero-phase Butterworth filtering.
 */
export function hampelDespike(
	values: number[],
	visibility: number[],
	halfWindow = 2,
	nSigma = 3.2,
	minAbsDev = 0.03
): number[] {
	const n = values.length;
	const out = values.slice();
	if (n < 3) return out;

	const medianOf = (arr: number[]): number => {
		const s = arr.slice().sort((a, b) => a - b);
		const mid = Math.floor(s.length / 2);
		return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) * 0.5 : s[mid];
	};

	for (let i = 0; i < n; i++) {
		const cur = values[i];
		if (!Number.isFinite(cur)) continue;
		const start = Math.max(0, i - halfWindow);
		const end = Math.min(n - 1, i + halfWindow);
		const neighbors: number[] = [];
		for (let j = start; j <= end; j++) {
			if ((visibility[j] ?? 1) >= 0.2 && Number.isFinite(values[j])) {
				neighbors.push(values[j]);
			}
		}
		if (neighbors.length < 3) continue;
		const med = medianOf(neighbors);
		const mad = 1.4826 * medianOf(neighbors.map((v) => Math.abs(v - med)));
		const thresh = Math.max(minAbsDev, nSigma * mad);
		if (Math.abs(cur - med) > thresh) {
			out[i] = med;
		}
	}
	return out;
}

export function interpolateLowVisibility(
	values: number[],
	visibility: number[],
	threshold = 0.3
): number[] {
	const n = values.length;
	const out = values.slice();
	if (n === 0) return out;

	const validIdx: number[] = [];
	for (let i = 0; i < n; i++) {
		const v = visibility[i] ?? 1;
		if (Number.isFinite(values[i]) && v >= threshold) {
			validIdx.push(i);
		}
	}

	if (validIdx.length === 0) return out;
	if (validIdx.length === 1) {
		out.fill(values[validIdx[0]]);
		return out;
	}

	// Hold leading / trailing gaps
	for (let i = 0; i < validIdx[0]; i++) out[i] = values[validIdx[0]];
	for (let i = validIdx[validIdx.length - 1] + 1; i < n; i++) {
		out[i] = values[validIdx[validIdx.length - 1]];
	}

	// Linear interpolation across interior gaps
	for (let k = 0; k < validIdx.length - 1; k++) {
		const a = validIdx[k];
		const b = validIdx[k + 1];
		if (b - a > 1) {
			const va = values[a];
			const vb = values[b];
			for (let i = a + 1; i < b; i++) {
				const u = (i - a) / (b - a);
				out[i] = va + (vb - va) * u;
			}
		}
	}

	return out;
}

interface BiquadCoeffs {
	b0: number;
	b1: number;
	b2: number;
	a1: number;
	a2: number;
}

function designButterworthLowPass(sampleRate: number, cutoffHz: number): BiquadCoeffs {
	const ita = 1 / Math.tan((Math.PI * cutoffHz) / sampleRate);
	const q = Math.SQRT2;
	const b0 = 1 / (1 + q * ita + ita * ita);
	const b1 = 2 * b0;
	const b2 = b0;
	const a1 = 2 * (1 - ita * ita) * b0;
	const a2 = (1 - q * ita + ita * ita) * b0;
	return { b0, b1, b2, a1, a2 };
}

function applyBiquadForward(data: number[], c: BiquadCoeffs): number[] {
	const n = data.length;
	const y = new Array<number>(n);
	if (n === 0) return y;

	// Steady-state initialization to prevent step transients
	let x1 = data[0];
	let x2 = data[0];
	let y1 = data[0];
	let y2 = data[0];

	for (let i = 0; i < n; i++) {
		const x0 = data[i];
		const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
		y[i] = y0;
		x2 = x1;
		x1 = x0;
		y2 = y1;
		y1 = y0;
	}
	return y;
}

/**
 * Zero-phase 2nd-order Butterworth low-pass filter (forward-backward `filtfilt`)
 * with odd-symmetric edge reflection padding to eliminate phase lag and startup ringing.
 */
export function butterworthLowPassZeroPhase(
	signal: number[],
	sampleRate: number,
	cutoffHz = 5.5
): number[] {
	const n = signal.length;
	if (
		n < 8 ||
		!Number.isFinite(sampleRate) ||
		sampleRate <= 2 ||
		!Number.isFinite(cutoffHz) ||
		cutoffHz <= 0
	) {
		return signal.slice();
	}

	const effectiveCutoff = Math.min(cutoffHz, sampleRate * 0.42);
	const c = designButterworthLowPass(sampleRate, effectiveCutoff);
	const padLen = Math.min(n - 1, Math.max(6, Math.round(sampleRate * 0.35)));

	const padded = new Array<number>(n + padLen * 2);
	const first = signal[0];
	const last = signal[n - 1];

	for (let i = 0; i < padLen; i++) {
		padded[i] = 2 * first - signal[padLen - i];
	}
	for (let i = 0; i < n; i++) {
		padded[padLen + i] = signal[i];
	}
	for (let i = 0; i < padLen; i++) {
		padded[padLen + n + i] = 2 * last - signal[n - 2 - i];
	}

	const fwd = applyBiquadForward(padded, c);
	fwd.reverse();
	const bwd = applyBiquadForward(fwd, c);
	bwd.reverse();

	return bwd.slice(padLen, padLen + n);
}
