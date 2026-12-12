import { z } from 'zod';
import {
	addDays,
	createDefaultContext,
	createLineItem,
	fieldsFromDefinitions,
	fieldSchema,
	getDb,
	lineItemSchema,
	peekNextNumber,
	today,
	type InvoiceInput,
	type Profile,
} from './db';
import type { PrintableInvoice } from '../pdf/InvoicePdf';
import { sharedBusinessSchema } from './share';

const DRAFT_KEY = 'evers_invoice:draft';
const DEFAULT_PAYMENT_DAYS = 30;

/** What the homepage invoice form edits. Money is integer cents, like everywhere else. */
export const invoiceFormSchema = z.object({
	number: z.string(),
	issueDate: z.string(),
	dueDate: z.string(),
	billTo: z.array(fieldSchema),
	project: z.array(fieldSchema),
	lineItems: z.array(lineItemSchema),
	taxRate: z.number().min(0).max(100),
	deposit: z.int().nonnegative(),
	notes: z.string(),
	terms: z.string(),
});

const draftSchema = z.object({
	values: invoiceFormSchema,
	/** Set once the invoice has been downloaded, so later downloads update it instead of duplicating it. */
	savedId: z.uuid().nullable(),
	/** Business details used for this invoice only (from a shared link); null means use the Business profile. */
	businessOverride: sharedBusinessSchema.nullable().default(null),
});

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;
export type InvoiceDraft = z.infer<typeof draftSchema>;

/** A new invoice always starts with the standard Bill to / Project fields; they can be changed per invoice. */
export const createBlankInvoiceForm = (profile: Profile | null): InvoiceFormValues => {
	const issueDate = today();
	const standard = createDefaultContext();
	return {
		number: peekNextNumber(getDb(), 'invoice', issueDate),
		issueDate,
		dueDate: addDays(issueDate, DEFAULT_PAYMENT_DAYS),
		billTo: fieldsFromDefinitions(standard.billTo),
		project: fieldsFromDefinitions(standard.project),
		lineItems: [createLineItem()],
		taxRate: profile?.defaults.taxRate ?? 0,
		deposit: 0,
		notes: '',
		terms: profile?.defaults.invoiceTerms ?? '',
	};
};

/** The first Bill to / Project field is the locked headline, so it always has the standard name. */
export const withStandardHeadlines = (values: InvoiceFormValues): InvoiceFormValues => {
	const standard = createDefaultContext();
	const rename = (fields: InvoiceFormValues['billTo'], label: string) =>
		fields.map((field, index) => (index === 0 ? { ...field, label } : field));
	return {
		...values,
		billTo: rename(values.billTo, standard.billTo[0]?.label ?? ''),
		project: rename(values.project, standard.project[0]?.label ?? ''),
	};
};

export const toPrintableInvoice = (values: InvoiceFormValues): PrintableInvoice => ({
	number: values.number.trim(),
	issueDate: values.issueDate,
	dueDate: values.dueDate,
	billTo: values.billTo,
	project: values.project,
	pricingMode: 'itemized',
	lineItems: values.lineItems,
	lumpSumTotal: 0,
	taxRate: values.taxRate,
	otherCharges: 0,
	payments: values.deposit > 0 ? [{ id: crypto.randomUUID(), label: 'Deposit received', amount: values.deposit, date: '' }] : [],
	notes: values.notes,
	terms: values.terms,
});

export const toInvoiceInput = (values: InvoiceFormValues): InvoiceInput => ({
	...toPrintableInvoice(values),
	type: 'invoice',
	status: 'draft',
	clientId: null,
	sourceEstimateId: null,
});

export const fromPrintableInvoice = (invoice: PrintableInvoice): InvoiceFormValues => ({
	number: invoice.number,
	issueDate: invoice.issueDate,
	dueDate: invoice.dueDate,
	billTo: invoice.billTo,
	project: invoice.project,
	lineItems: invoice.lineItems,
	taxRate: invoice.taxRate,
	deposit: invoice.payments.reduce((total, payment) => total + payment.amount, 0),
	notes: invoice.notes,
	terms: invoice.terms,
});

/** Which field blocks creating the PDF. Each screen shows its own (translated) message for it. */
export interface FormProblem {
	field: 'number' | 'issueDate' | 'dueDate' | 'lineItems';
}

/** The first thing that blocks creating the PDF — or null when it's ready. */
export const findFormProblem = (values: InvoiceFormValues): FormProblem | null => {
	if (values.number.trim() === '') return { field: 'number' };
	if (values.issueDate === '') return { field: 'issueDate' };
	if (values.dueDate === '') return { field: 'dueDate' };
	if (!values.lineItems.some((item) => item.description.trim() !== '')) return { field: 'lineItems' };
	return null;
};

/** True when anything has been typed beyond the defaults. */
export const hasFormContent = (values: InvoiceFormValues): boolean =>
	[...values.billTo, ...values.project].some((field) => field.value.trim() !== '') ||
	values.lineItems.some((item) => item.description.trim() !== '' || item.unitPrice > 0) ||
	values.notes.trim() !== '' ||
	values.deposit > 0;

export const loadDraft = (): InvoiceDraft | null => {
	try {
		const raw = localStorage.getItem(DRAFT_KEY);
		if (raw === null) return null;
		const result = draftSchema.safeParse(JSON.parse(raw));
		return result.success ? { ...result.data, values: withStandardHeadlines(result.data.values) } : null;
	} catch {
		return null;
	}
};

export const saveDraft = (draft: InvoiceDraft) => {
	try {
		localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
	} catch {
		// Storage full or blocked — the form still works, it just won't survive a refresh
	}
};

export const clearDraft = () => {
	try {
		localStorage.removeItem(DRAFT_KEY);
	} catch {
		// Nothing to clear
	}
};
