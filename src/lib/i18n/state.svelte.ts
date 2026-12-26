export type Locale = 'ko' | 'en' | 'ja' | 'zh';

export interface LocaleMeta {
	id: Locale;
	label: string;
	htmlLang: string;
}

export const LOCALES: LocaleMeta[] = [
	{ id: 'ko', label: '한국어', htmlLang: 'ko' },
	{ id: 'en', label: 'English', htmlLang: 'en' },
	{ id: 'ja', label: '日本語', htmlLang: 'ja' },
	{ id: 'zh', label: '中文', htmlLang: 'zh-CN' }
];

const STORAGE_KEY = 'gaitlab-locale';

function isLocale(val: unknown): val is Locale {
	return val === 'ko' || val === 'en' || val === 'ja' || val === 'zh';
}

class I18nState {
	locale = $state<Locale>('ko');
	private initialized = false;

	initLocale() {
		if (this.initialized || typeof window === 'undefined') return;
		this.initialized = true;
		try {
			const params = new URLSearchParams(window.location.search);
			const fromQuery = params.get('lang');
			if (isLocale(fromQuery)) {
				this.locale = fromQuery;
				this.syncDom(fromQuery);
				window.localStorage.setItem(STORAGE_KEY, fromQuery);
				return;
			}
			const stored = window.localStorage.getItem(STORAGE_KEY);
			if (isLocale(stored)) {
				this.locale = stored;
				this.syncDom(stored);
			}
		} catch {
			// Ignore storage errors in restricted environments
		}
	}

	setLocale(next: Locale) {
		this.locale = next;
		if (typeof window !== 'undefined') {
			this.syncDom(next);
			try {
				window.localStorage.setItem(STORAGE_KEY, next);
			} catch {
				// Ignore storage errors
			}
		}
	}

	private syncDom(next: Locale) {
		const meta = LOCALES.find((l) => l.id === next);
		if (meta && typeof document !== 'undefined') {
			document.documentElement.lang = meta.htmlLang;
		}
	}
}

export const i18n = new I18nState();
