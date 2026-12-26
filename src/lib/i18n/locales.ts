export type Locale =
	| 'ko'
	| 'en'
	| 'ja'
	| 'zh'
	| 'zh-TW'
	| 'es'
	| 'fr'
	| 'de'
	| 'it'
	| 'pt'
	| 'ru'
	| 'ar'
	| 'hi'
	| 'id'
	| 'vi'
	| 'th'
	| 'tr'
	| 'pl'
	| 'nl'
	| 'sv'
	| 'uk'
	| 'cs'
	| 'ro'
	| 'hu'
	| 'el'
	| 'he'
	| 'da'
	| 'fi'
	| 'no'
	| 'ms';

export interface LocaleMeta {
	id: Locale;
	label: string;
	englishName: string;
	htmlLang: string;
	dir: 'ltr' | 'rtl';
}

export const LOCALES: LocaleMeta[] = [
	{ id: 'ko', label: '한국어', englishName: 'Korean', htmlLang: 'ko', dir: 'ltr' },
	{ id: 'en', label: 'English', englishName: 'English', htmlLang: 'en', dir: 'ltr' },
	{ id: 'ja', label: '日本語', englishName: 'Japanese', htmlLang: 'ja', dir: 'ltr' },
	{ id: 'zh', label: '中文 (简体)', englishName: 'Chinese (Simplified)', htmlLang: 'zh-CN', dir: 'ltr' },
	{ id: 'zh-TW', label: '中文 (繁體)', englishName: 'Chinese (Traditional)', htmlLang: 'zh-TW', dir: 'ltr' },
	{ id: 'es', label: 'Español', englishName: 'Spanish', htmlLang: 'es', dir: 'ltr' },
	{ id: 'fr', label: 'Français', englishName: 'French', htmlLang: 'fr', dir: 'ltr' },
	{ id: 'de', label: 'Deutsch', englishName: 'German', htmlLang: 'de', dir: 'ltr' },
	{ id: 'it', label: 'Italiano', englishName: 'Italian', htmlLang: 'it', dir: 'ltr' },
	{ id: 'pt', label: 'Português', englishName: 'Portuguese', htmlLang: 'pt', dir: 'ltr' },
	{ id: 'ru', label: 'Русский', englishName: 'Russian', htmlLang: 'ru', dir: 'ltr' },
	{ id: 'ar', label: 'العربية', englishName: 'Arabic', htmlLang: 'ar', dir: 'rtl' },
	{ id: 'hi', label: 'हिन्दी', englishName: 'Hindi', htmlLang: 'hi', dir: 'ltr' },
	{ id: 'id', label: 'Bahasa Indonesia', englishName: 'Indonesian', htmlLang: 'id', dir: 'ltr' },
	{ id: 'vi', label: 'Tiếng Việt', englishName: 'Vietnamese', htmlLang: 'vi', dir: 'ltr' },
	{ id: 'th', label: 'ไทย', englishName: 'Thai', htmlLang: 'th', dir: 'ltr' },
	{ id: 'tr', label: 'Türkçe', englishName: 'Turkish', htmlLang: 'tr', dir: 'ltr' },
	{ id: 'pl', label: 'Polski', englishName: 'Polish', htmlLang: 'pl', dir: 'ltr' },
	{ id: 'nl', label: 'Nederlands', englishName: 'Dutch', htmlLang: 'nl', dir: 'ltr' },
	{ id: 'sv', label: 'Svenska', englishName: 'Swedish', htmlLang: 'sv', dir: 'ltr' },
	{ id: 'uk', label: 'Українська', englishName: 'Ukrainian', htmlLang: 'uk', dir: 'ltr' },
	{ id: 'cs', label: 'Čeština', englishName: 'Czech', htmlLang: 'cs', dir: 'ltr' },
	{ id: 'ro', label: 'Română', englishName: 'Romanian', htmlLang: 'ro', dir: 'ltr' },
	{ id: 'hu', label: 'Magyar', englishName: 'Hungarian', htmlLang: 'hu', dir: 'ltr' },
	{ id: 'el', label: 'Ελληνικά', englishName: 'Greek', htmlLang: 'el', dir: 'ltr' },
	{ id: 'he', label: 'עברית', englishName: 'Hebrew', htmlLang: 'he', dir: 'rtl' },
	{ id: 'da', label: 'Dansk', englishName: 'Danish', htmlLang: 'da', dir: 'ltr' },
	{ id: 'fi', label: 'Suomi', englishName: 'Finnish', htmlLang: 'fi', dir: 'ltr' },
	{ id: 'no', label: 'Norsk', englishName: 'Norwegian', htmlLang: 'no', dir: 'ltr' },
	{ id: 'ms', label: 'Bahasa Melayu', englishName: 'Malay', htmlLang: 'ms', dir: 'ltr' }
];

const LOCALE_SET = new Set<string>(LOCALES.map((l) => l.id));

export function isLocale(val: unknown): val is Locale {
	return typeof val === 'string' && LOCALE_SET.has(val);
}

export function getLocaleMeta(locale: Locale): LocaleMeta {
	return LOCALES.find((l) => l.id === locale) ?? LOCALES[0];
}
