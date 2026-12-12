import { useEffect, useState } from 'react';
import { en, type Messages } from './en';
import { es } from './es';
import { readLanguage, type Language } from './language';

const MESSAGES: Record<Language, Messages> = { en, es };

/** Follows the navbar's language button, which lives outside React and sets `data-lang` on <html>. */
export const useLanguage = (): Language => {
	const [language, setLanguageState] = useState<Language>(readLanguage);

	useEffect(() => {
		const observer = new MutationObserver(() => setLanguageState(readLanguage()));
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
		return () => observer.disconnect();
	}, []);

	return language;
};

/** The current language's text, e.g. `t.form.invoiceDetails`. Re-renders when the language changes. */
export const useT = (): { t: Messages; language: Language } => {
	const language = useLanguage();
	return { t: MESSAGES[language], language };
};
