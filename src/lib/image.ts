const MAX_LOGO_WIDTH = 600;
const MAX_LOGO_HEIGHT = 300;

const loadImage = (src: string): Promise<HTMLImageElement> =>
	new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => reject(new Error('This file could not be read as an image.'));
		image.src = src;
	});

/**
 * Shrinks a logo to fit 600×300 and returns it as a PNG data URL (keeps transparency).
 * Keeps saved data small, and converts SVG/WebP to PNG, which the PDF library needs.
 */
export const resizeLogo = async (file: File): Promise<string> => {
	const objectUrl = URL.createObjectURL(file);
	try {
		const image = await loadImage(objectUrl);
		const scale = Math.min(1, MAX_LOGO_WIDTH / image.naturalWidth, MAX_LOGO_HEIGHT / image.naturalHeight);
		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
		canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
		canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
		return canvas.toDataURL('image/png');
	} finally {
		URL.revokeObjectURL(objectUrl);
	}
};
