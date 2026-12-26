import { getLocaleMeta, isLocale, type Locale } from './locales';
import { loadLocalePack } from './registry';

export { LOCALES, type Locale, type LocaleMeta } from './locales';

const STORAGE_KEY = 'gaitlab-locale';

class I18nState {
	locale = $state<Locale>('ko');
	loading = $state(false);
	private initialized = false;

	initLocale() {
		if (this.initialized || typeof window === 'undefined') return;
		this.initialized = true;
		try {
			const params = new URLSearchParams(window.location.search);
			const fromQuery = params.get('lang');
			if (isLocale(fromQuery)) {
				void this.setLocale(fromQuery);
				return;
			}
			const stored = window.localStorage.getItem(STORAGE_KEY);
			if (isLocale(stored)) {
				void this.setLocale(stored);
			}
		} catch {
			// Ignore storage errors in restricted environments
		}
	}

	async setLocale(next: Locale) {
		if (!isLocale(next)) return;
		this.loading = true;
		try {
			await loadLocalePack(next);
			this.locale = next;
			if (typeof window !== 'undefined') {
				this.syncDom(next);
				try {
					window.localStorage.setItem(STORAGE_KEY, next);
				} catch {
					// Ignore storage errors
				}
			}
		} finally {
			this.loading = false;
		}
	}

	private syncDom(next: Locale) {
		const meta = getLocaleMeta(next);
		if (typeof document !== 'undefined') {
			document.documentElement.lang = meta.htmlLang;
			document.documentElement.dir = meta.dir;
		}
	}
}

export const i18n = new I18nState();
