import type { Locale } from './locales';
import koPack from './packs/ko.json';
import enPack from './packs/en.json';
import type { LocalePack } from './schema';

const cache = new Map<Locale, LocalePack>([
	['ko', koPack as LocalePack],
	['en', enPack as LocalePack]
]);

const packLoaders = import.meta.glob<{ default: LocalePack }>([
	'./packs/*.json',
	'!./packs/ko.json',
	'!./packs/en.json'
]);

export function registerLocalePack(locale: Locale, pack: LocalePack): void {
	cache.set(locale, pack);
}

export function getLoadedPack(locale: Locale): LocalePack {
	return cache.get(locale) ?? cache.get('en') ?? (koPack as LocalePack);
}

export async function loadLocalePack(locale: Locale): Promise<LocalePack> {
	const existing = cache.get(locale);
	if (existing) return existing;

	const key = `./packs/${locale}.json`;
	const loader = packLoaders[key];
	if (!loader) {
		return getLoadedPack('en');
	}
	const mod = await loader();
	const pack = mod.default ?? (mod as unknown as LocalePack);
	cache.set(locale, pack);
	return pack;
}
