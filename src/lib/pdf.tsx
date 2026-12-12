import type { InvoicePdfProps } from '../pdf/InvoicePdf';

/** Builds the invoice PDF. The PDF library (~1 MB) is only downloaded the first time this runs. */
export const renderInvoicePdf = async (props: InvoicePdfProps): Promise<Blob> => {
	const [{ pdf }, { default: InvoicePdf }] = await Promise.all([import('@react-pdf/renderer'), import('../pdf/InvoicePdf')]);
	return pdf(<InvoicePdf {...props} />).toBlob();
};
