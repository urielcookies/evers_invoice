import { z } from 'zod';

// Bump when the stored shape changes, and add a step to `migrate()`.
export const DB_VERSION = 1;

/** Money is always stored as integer cents — never floats. */
const cents = z.int().nonnegative();
const timestamp = z.iso.datetime();
const isoDate = z.iso.date();

/** A label/value pair, e.g. "Phone" → "(505) 555-0100". List order is the print order. */
export const fieldSchema = z.object({
	id: z.uuid(),
	label: z.string(),
	value: z.string(),
	/** Print the name next to the value on the invoice. Unset = automatic (see `printsLabel`). */
	showLabel: z.boolean().optional(),
});

/** A field name set up in Context; its value is filled in on each document. */
export const fieldDefinitionSchema = z.object({
	id: z.uuid(),
	label: z.string(),
});

export const contextOptionsSchema = z.object({
	showUnit: z.boolean(),
	showTax: z.boolean(),
	showDeposit: z.boolean(),
});

/** Everything the user customizes in the Context popup. */
export const contextSchema = z.object({
	/** Business details, filled in once and printed on every document. */
	business: z.array(fieldSchema),
	/** Which "Bill to" fields each new document asks for. */
	billTo: z.array(fieldDefinitionSchema),
	/** Which "Project" fields each new document asks for. */
	project: z.array(fieldDefinitionSchema),
	options: contextOptionsSchema,
});

export const profileDefaultsSchema = z.object({
	inclusions: z.string(),
	exclusions: z.string(),
	estimateTerms: z.string(),
	invoiceTerms: z.string(),
	/** Sales tax %, e.g. 7.625. New invoices start with it; each invoice can override. */
	taxRate: z.number().min(0).max(100),
	thankYouNote: z.string(),
});

/**
 * Only what the app or PDF layout treats specially. Contact details (owner, phone,
 * email, address, license #, …) are user-defined business fields in Context instead.
 */
export const profileSchema = z.object({
	name: z.string(),
	tagline: z.string(),
	/** Resized image as a data URL, or empty when no logo is set. */
	logo: z.string(),
	defaults: profileDefaultsSchema,
	updatedAt: timestamp,
});

/** A saved client, so their details can be reused on new documents. */
export const clientSchema = z.object({
	id: z.uuid(),
	fields: z.array(fieldSchema),
	createdAt: timestamp,
	updatedAt: timestamp,
});

export const lineItemSchema = z.object({
	id: z.uuid(),
	description: z.string(),
	/** Allows decimals, e.g. 1250.5 sq ft. */
	quantity: z.number().nonnegative(),
	unit: z.string(),
	unitPrice: cents,
});

export const paymentSchema = z.object({
	id: z.uuid(),
	label: z.string(),
	amount: cents,
	date: isoDate.or(z.literal('')),
});

const documentBaseSchema = z.object({
	id: z.uuid(),
	number: z.string(),
	issueDate: isoDate,
	clientId: z.uuid().nullable(),
	/** The document's own copy, so it never changes when Context or a saved client is edited later. */
	billTo: z.array(fieldSchema),
	project: z.array(fieldSchema),
	pricingMode: z.enum(['itemized', 'lumpSum']),
	lineItems: z.array(lineItemSchema),
	lumpSumTotal: cents,
	notes: z.string(),
	terms: z.string(),
	createdAt: timestamp,
	updatedAt: timestamp,
});

export const estimateSchema = documentBaseSchema.extend({
	type: z.literal('estimate'),
	status: z.enum(['draft', 'sent', 'accepted', 'declined']),
	depositPercent: z.number().min(0).max(100),
	inclusions: z.string(),
	exclusions: z.string(),
	paymentSchedule: z.string(),
});

export const invoiceSchema = documentBaseSchema.extend({
	type: z.literal('invoice'),
	status: z.enum(['draft', 'sent', 'paid']),
	dueDate: isoDate.or(z.literal('')),
	/** Sales tax % applied to the subtotal; the dollar amount is always calculated. */
	taxRate: z.number().min(0).max(100),
	otherCharges: cents,
	payments: z.array(paymentSchema),
	sourceEstimateId: z.uuid().nullable(),
});

export const documentSchema = z.discriminatedUnion('type', [estimateSchema, invoiceSchema]);

export const dbSchema = z.object({
	version: z.literal(DB_VERSION),
	profile: profileSchema.nullable(),
	clients: z.record(z.uuid(), clientSchema),
	documents: z.record(z.uuid(), documentSchema),
	context: contextSchema,
	/** Last number used per type and year, keyed like `estimate:2026`. */
	counters: z.record(z.string(), z.int().nonnegative()),
});

export type Field = z.infer<typeof fieldSchema>;
export type FieldDefinition = z.infer<typeof fieldDefinitionSchema>;
export type ContextOptions = z.infer<typeof contextOptionsSchema>;
export type Context = z.infer<typeof contextSchema>;
export type ProfileDefaults = z.infer<typeof profileDefaultsSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Client = z.infer<typeof clientSchema>;
export type LineItem = z.infer<typeof lineItemSchema>;
export type Payment = z.infer<typeof paymentSchema>;
export type Estimate = z.infer<typeof estimateSchema>;
export type Invoice = z.infer<typeof invoiceSchema>;
export type BillingDocument = Estimate | Invoice;
export type DocumentType = BillingDocument['type'];
export type Db = z.infer<typeof dbSchema>;

const DEFAULT_BILL_TO_FIELDS = ['Company name', 'Contact person', 'Address', 'Phone', 'Email'];
const DEFAULT_PROJECT_FIELDS = ['Job name', 'Job address', 'Project #'];

const toDefinitions = (labels: string[]): FieldDefinition[] =>
	labels.map((label) => ({ id: crypto.randomUUID(), label }));

/** What a brand-new user starts with. Every field can be renamed, reordered or deleted in Context. */
export const createDefaultContext = (): Context => ({
	business: [],
	billTo: toDefinitions(DEFAULT_BILL_TO_FIELDS),
	project: toDefinitions(DEFAULT_PROJECT_FIELDS),
	options: { showUnit: false, showTax: false, showDeposit: false },
});

export const createEmptyDb = (): Db => ({
	version: DB_VERSION,
	profile: null,
	clients: {},
	documents: {},
	context: createDefaultContext(),
	counters: {},
});

/**
 * Upgrades raw stored data to the current shape before validation.
 * Add one `if (version === n)` step per bump; keep old steps so any old save can be upgraded.
 */
export const migrate = (raw: unknown): unknown => {
	// Pre-release saves stored `context` as a flat list of business fields — keep them as business fields.
	if (typeof raw === 'object' && raw !== null && Array.isArray((raw as { context?: unknown }).context)) {
		const data = raw as { context: unknown[] };
		return { ...data, context: { ...createDefaultContext(), business: data.context } };
	}

	// v1 is the first version — no upgrades yet. Future steps look like:
	// if (isRecord(raw) && raw.version === 1) raw = upgradeV1ToV2(raw);
	return raw;
};
