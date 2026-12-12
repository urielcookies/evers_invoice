/**
 * Draws each PDF page as an image, for phones that can't show a PDF in the page
 * (Android Chrome downloads PDFs instead of displaying them). pdf.js only loads on first use.
 */
export const renderPdfPages = async (blob: Blob, targetWidth: number): Promise<string[]> => {
	const [pdfjs, { default: workerUrl }] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
	pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

	const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
	const document = await loadingTask.promise;
	try {
		const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);
		const images: string[] = [];
		for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
			const page = await document.getPage(pageNumber);
			// Sharp on high-density screens: render at the screen's pixel density, display at targetWidth
			const scale = (targetWidth / page.getViewport({ scale: 1 }).width) * pixelRatio;
			const viewport = page.getViewport({ scale });
			const canvas = window.document.createElement('canvas');
			canvas.width = Math.ceil(viewport.width);
			canvas.height = Math.ceil(viewport.height);
			await page.render({ canvas, viewport }).promise;
			images.push(canvas.toDataURL('image/png'));
		}
		return images;
	} finally {
		await loadingTask.destroy();
	}
};
