/** Saves a file through the browser's normal download flow. */
export const downloadBlob = (blob: Blob, filename: string) => {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	link.click();
	URL.revokeObjectURL(url);
};

/** Removes characters that aren't allowed in file names and joins words with dashes. */
const toFileNamePart = (text: string) =>
	text
		.replace(/[\\/:*?"<>|#%&{}$!'@+`=]/g, '')
		.trim()
		.replace(/\s+/g, '-');

/** e.g. `Invoice-INV-2026-001-Sandia-Ridge-Builders.pdf` — the client is the first filled-in Bill to field. */
export const invoiceFileName = (number: string, billTo: { value: string }[]): string => {
	const clientName = billTo.find((field) => field.value.trim() !== '')?.value ?? '';
	return `${['Invoice', number, clientName].map(toFileNamePart).filter(Boolean).join('-')}.pdf`;
};
