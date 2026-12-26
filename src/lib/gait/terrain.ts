import type { TerrainConfig } from './types';

export const DEFAULT_TERRAIN: TerrainConfig = {
	type: 'level',
	slopeDeg: 10,
	stairRiserCm: 17.5,
	stairTreadCm: 28
};

/**
 * Nosing of step k sits 0.38 * tread ahead of step k's landing center so forefoot
 * lands ~38% behind the nosing and ~62% ahead of the next riser.
 */
export const STAIR_NOSING_OFFSET = 0.38;

export function normalizeTerrainConfig(partial?: Partial<TerrainConfig>): TerrainConfig {
	const type = partial?.type ?? 'level';
	const slopeDeg = Math.max(2, Math.min(20, partial?.slopeDeg ?? DEFAULT_TERRAIN.slopeDeg));
	const stairRiserCm = Math.max(
		14,
		Math.min(22, partial?.stairRiserCm ?? DEFAULT_TERRAIN.stairRiserCm)
	);
	const stairTreadCm = Math.max(
		25,
		Math.min(34, partial?.stairTreadCm ?? DEFAULT_TERRAIN.stairTreadCm)
	);
	return { type, slopeDeg, stairRiserCm, stairTreadCm };
}

export function getEffectiveSlopeDeg(terrain?: TerrainConfig): number {
	if (!terrain || terrain.type === 'level') return 0;
	if (terrain.type === 'incline') return terrain.slopeDeg;
	return Math.atan2(terrain.stairRiserCm, terrain.stairTreadCm) * (180 / Math.PI);
}

export function getSlopeGradePct(slopeDeg: number): number {
	return Math.tan((slopeDeg * Math.PI) / 180) * 100;
}

export function getStairStepIndex(worldXPctH: number, treadPctH: number): number {
	return Math.floor(worldXPctH / Math.max(1e-4, treadPctH) + STAIR_NOSING_OFFSET);
}

export function getStairElevationPctH(
	worldXPctH: number,
	riserPctH: number,
	treadPctH: number
): number {
	return getStairStepIndex(worldXPctH, treadPctH) * riserPctH;
}

export function getTerrainSurfacePctH(
	worldXPctH: number,
	terrain: TerrainConfig | undefined,
	heightCm: number
): number {
	if (!terrain || terrain.type === 'level') return 0;
	if (terrain.type === 'incline') {
		return worldXPctH * Math.tan((terrain.slopeDeg * Math.PI) / 180);
	}
	const h = Math.max(100, heightCm);
	const riserPctH = (terrain.stairRiserCm / h) * 100;
	const treadPctH = (terrain.stairTreadCm / h) * 100;
	return getStairElevationPctH(worldXPctH, riserPctH, treadPctH);
}
