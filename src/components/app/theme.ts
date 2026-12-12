import { createTheme, Modal, type MantineColorsTuple } from '@mantine/core';

// Matches --color-accent in Layout.astro. Filled buttons use shade 7 in both modes so white text stays readable
const terracotta: MantineColorsTuple = [
	'#fcf1ec',
	'#f6e0d5',
	'#edbfa9',
	'#e39c7a',
	'#da7e53',
	'#e07a4f',
	'#c9622f',
	'#b4532a',
	'#9a4522',
	'#80381b',
];

// Matches the dark tokens in Layout.astro so inputs and popups blend in
const dark: MantineColorsTuple = [
	'#e8e6e3',
	'#c4c2bf',
	'#9aa0a6',
	'#6b7076',
	'#3a3e43',
	'#2a2d31',
	'#1b1d20',
	'#131416',
	'#0f1012',
	'#0b0c0d',
];

export const theme = createTheme({
	primaryColor: 'terracotta',
	primaryShade: { light: 7, dark: 7 },
	colors: { terracotta, dark },
	fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
	headings: { fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif" },
	defaultRadius: 'md',
	// Mantine defaults buttons to the arrow cursor; use the hand like the rest of the site
	cursorType: 'pointer',
	respectReducedMotion: true,
	components: {
		Modal: Modal.extend({ defaultProps: { transitionProps: { transition: 'pop', duration: 200 } } }),
	},
});
