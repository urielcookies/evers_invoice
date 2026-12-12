import { createDefaultContext, createField, createLineItem, createPayment, addDays, today, type Field, type FieldDefinition, type Profile } from './db';
import type { PrintableInvoice } from '../pdf/InvoicePdf';

/** Made-up values for previewing the PDF design. 555 numbers are reserved for fiction. */
const SAMPLE_VALUES: Record<string, string> = {
	'company name': 'Sandia Ridge Builders',
	company: 'Sandia Ridge Builders',
	'contact person': 'Tom Reyes',
	'billing contact': 'Tom Reyes',
	contact: 'Tom Reyes',
	address: '88 Industrial Ave, Albuquerque, NM 87107',
	phone: '(505) 555-0187',
	email: 'tom@sandiaridge.example',
	'account #': '4471',
	'job name': 'Stucco – parapets & roof walls',
	'job address': '742 Mesa Verde Ct NE, Rio Rancho, NM 87144',
	'project #': 'SRB-2026-031',
	'permit #': 'RR-26-0918',
	'estimated duration': '5–7 working days',
};

/** Fills the standard field names with made-up values; any other name gets a placeholder. */
const sampleFields = (definitions: FieldDefinition[]) =>
	definitions.map(({ label }) => ({
		id: crypto.randomUUID(),
		label,
		value: SAMPLE_VALUES[label.trim().toLowerCase()] ?? `Sample ${label.toLowerCase()}`,
	}));

export const createSampleInvoice = (profile: Profile | null): PrintableInvoice => {
	const standard = createDefaultContext();
	const issueDate = today();
	return {
		number: 'INV-SAMPLE-001',
		issueDate,
		dueDate: addDays(issueDate, 30),
		billTo: sampleFields(standard.billTo),
		project: sampleFields(standard.project),
		pricingMode: 'itemized',
		lineItems: [
			createLineItem({ description: 'Surface prep & lath repair', quantity: 1, unit: 'job', unitPrice: 650_00 }),
			createLineItem({ description: 'Brown coat, parapet walls', quantity: 420, unit: 'sq ft', unitPrice: 4_25 }),
			createLineItem({ description: 'Color coat, Santa Fe finish', quantity: 420, unit: 'sq ft', unitPrice: 3_75 }),
			createLineItem({ description: 'Jobsite cleanup', quantity: 1, unit: 'job', unitPrice: 250_00 }),
		],
		lumpSumTotal: 0,
		// Sample rate only — not an actual New Mexico rate
		taxRate: profile?.defaults.taxRate || 7.5,
		otherCharges: 0,
		payments: [createPayment({ label: 'Deposit received', amount: 1500_00, date: issueDate })],
		notes: 'Color: Santa Fe "Buckskin". Customer to provide water and power on site.',
		terms:
			profile?.defaults.invoiceTerms ||
			'Payment is due by the date listed above. Please include the invoice number with your payment.',
	};
};

export const createSampleBusiness = (): { name: string; tagline: string; fields: Field[] } => ({
	name: 'Desert Finishes Co.',
	tagline: 'Stucco • Plaster • Exterior finishes',
	fields: [
		createField({ label: 'Owner', value: 'Maria Lopez' }),
		createField({ label: 'Phone', value: '(505) 555-0142' }),
		createField({ label: 'Email', value: 'maria@desertfinishes.example' }),
		createField({ label: 'Address', value: '1200 Sunset Mesa Dr, Albuquerque, NM 87120' }),
		createField({ label: 'License #', value: 'NM-GB98-123456' }),
	],
});
