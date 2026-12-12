import '@mantine/core/styles.layer.css';
import '@mantine/dates/styles.layer.css';
import './motion.css';
import { MantineProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import 'dayjs/locale/es';
import { useEffect, useState, type ReactNode } from 'react';
import { useLanguage } from '../../i18n/useT';
import { theme } from './theme';

type ColorScheme = 'light' | 'dark';

const readTheme = (): ColorScheme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

/** Follows the navbar's light/dark toggle, which lives outside React and sets `data-theme` on <html>. */
const useSiteColorScheme = (): ColorScheme => {
	const [colorScheme, setColorScheme] = useState<ColorScheme>(readTheme);

	useEffect(() => {
		const observer = new MutationObserver(() => setColorScheme(readTheme()));
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
		return () => observer.disconnect();
	}, []);

	return colorScheme;
};

/** Wrap every React island in this — Astro islands don't share React context. */
const AppProvider = ({ children }: { children: ReactNode }) => {
	const colorScheme = useSiteColorScheme();
	const language = useLanguage();

	return (
		<MantineProvider theme={theme} forceColorScheme={colorScheme}>
			{/* Date pickers show month and day names in the app's language */}
			<DatesProvider settings={{ locale: language }}>{children}</DatesProvider>
		</MantineProvider>
	);
};

export default AppProvider;
