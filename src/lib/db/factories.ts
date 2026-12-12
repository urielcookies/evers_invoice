import { padStart } from 'lodash-es';
import type { EstimateInput, InvoiceInput, ProfileInput } from './repositories';
import { createDefaultContext } from './schema';
import type { Field, FieldDefinition, LineItem, Payment, Profile } from './schema';

const DEFAULT_PAYMENT_DAYS = 30;
const DEFAULT_DEPOSIT_PERCENT = 50;

/** Local calendar date as `YYYY-MM-DD` (not UTC, so late-evening dates don't jump a day). */
export const toIsoDate = (date: Date): string =>
	`${date.getFullYear()}-${padStart(String(date.getMonth() + 1), 2, '0')}-${padStart(String(date.getDate()), 2, '0')}`;

export const today = (): string => toIsoDate(new Date());

export const addDays = (isoDate: string, days: number): string => {
	const [year, month, day] = isoDate.split('-').map(Number);
	return toIsoDate(new Date(year ?? 0, (month ?? 1) - 1, (day ?? 1) + days));
};

/** Blank fields to fill in, one per field name set up in Context. */
export const fieldsFromDefinitions = (definitions: FieldDefinition[]): Field[] =>
	definitions.map(({ label }) => ({ id: crypto.randomUUID(), label, value: '' }));

export const createLineItem = (overrides: Partial<Omit<LineItem, 'id'>> = {}): LineItem => ({
	id: crypto.randomUUID(),
	description: '',
	quantity: 1,
	unit: '',
	unitPrice: 0,
	...overrides,
});

export const createPayment = (overrides: Partial<Omit<Payment, 'id'>> = {}): Payment => ({
	id: crypto.randomUUID(),
	label: '',
	amount: 0,
	date: '',
	...overrides,
});

export const createField = (overrides: Partial<Omit<Field, 'id'>> = {}): Field => ({
	id: crypto.randomUUID(),
	label: '',
	value: '',
	...overrides,
});

export const createFieldDefinition = (label = ''): FieldDefinition => ({ id: crypto.randomUUID(), label });

export const createEmptyProfile = (): ProfileInput => ({
	name: '',
	tagline: '',
	logo: '',
	defaults: {
		inclusions: '',
		exclusions: '',
		estimateTerms:
			'Pricing is subject to the stated scope and validity period. Additional work requires written approval.',
		invoiceTerms: 'Payment is due by the date listed above. Please include the invoice number with your payment.',
		taxRate: 0,
		thankYouNote: 'Thank you for your business.',
	},
});

/** A blank estimate with the standard fields and the business's default wording. */
export const createEstimateInput = (
	profile: Profile | null,
	issueDate: string = today(),
): EstimateInput => {
	const defaults = profile?.defaults ?? createEmptyProfile().defaults;
	return {
		type: 'estimate',
		status: 'draft',
		issueDate,
		clientId: null,
		billTo: fieldsFromDefinitions(createDefaultContext().billTo),
		project: fieldsFromDefinitions(createDefaultContext().project),
		pricingMode: 'itemized',
		lineItems: [createLineItem()],
		lumpSumTotal: 0,
		notes: '',
		terms: defaults.estimateTerms,
		depositPercent: DEFAULT_DEPOSIT_PERCENT,
		inclusions: defaults.inclusions,
		exclusions: defaults.exclusions,
		paymentSchedule: '',
	};
};

/** A blank invoice due 30 days after its issue date, with the standard fields and default wording. */
export const createInvoiceInput = (
	profile: Profile | null,
	issueDate: string = today(),
): InvoiceInput => {
	const defaults = profile?.defaults ?? createEmptyProfile().defaults;
	return {
		type: 'invoice',
		status: 'draft',
		issueDate,
		dueDate: addDays(issueDate, DEFAULT_PAYMENT_DAYS),
		clientId: null,
		billTo: fieldsFromDefinitions(createDefaultContext().billTo),
		project: fieldsFromDefinitions(createDefaultContext().project),
		pricingMode: 'itemized',
		lineItems: [createLineItem()],
		lumpSumTotal: 0,
		notes: '',
		terms: defaults.invoiceTerms,
		taxRate: defaults.taxRate,
		otherCharges: 0,
		payments: [],
		sourceEstimateId: null,
	};
};
