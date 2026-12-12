export type Language = 'en' | 'es';

export const LANGUAGE_KEY = 'evers_invoice:lang';

const isLanguage = (value: unknown): value is Language => value === 'en' || value === 'es';

/** The language currently shown. Set on <html data-lang> by Layout.astro before the page draws. */
export const readLanguage = (): Language => (document.documentElement.dataset.lang === 'es' ? 'es' : 'en');

/** True once the person has picked a language on this device (via the navbar button or a share link). */
export const hasSavedLanguage = (): boolean => {
	try {
		return isLanguage(localStorage.getItem(LANGUAGE_KEY));
	} catch {
		return false;
	}
};

/** Switches the whole app (Astro pages and React islands both follow `data-lang`) and remembers it. */
export const setLanguage = (language: Language) => {
	document.documentElement.dataset.lang = language;
	document.documentElement.lang = language;
	try {
		localStorage.setItem(LANGUAGE_KEY, language);
	} catch {
		// Storage blocked — the switch still applies for this visit
	}
};
