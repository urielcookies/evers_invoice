// lz-string is a CommonJS package — use its default export so every bundler resolves it
import LZString from 'lz-string';
import { z } from 'zod';
import { contextOptionsSchema, createEmptyProfile, fieldSchema, type Context, type Field, type Profile } from './db';
import type { InvoiceFormValues } from './invoiceForm';
import { hasSavedLanguage, setLanguage, type Language } from '../i18n/language';

const HASH_KEY = 'invoice=';

export type ShareMode = 'view' | 'edit';

/**
 * What goes in a share link. IDs are left out (they're long and don't compress)
 * and recreated on open. The logo is left out too — it would make links too long to text.
 */
const sharedFieldSchema = z.object({ label: z.string(), value: z.string(), showLabel: z.boolean().optional() });

const payloadSchema = z.object({
	v: z.literal(1),
	mode: z.enum(['view', 'edit']),
	/** Language for the app's controls when the receiver opens it (only if they haven't picked one). */
	lang: z.enum(['en', 'es']).optional(),
	invoice: z.object({
		number: z.string(),
		issueDate: z.string(),
		dueDate: z.string(),
		billTo: z.array(sharedFieldSchema),
		project: z.array(sharedFieldSchema),
		lineItems: z.array(
			z.object({
				description: z.string(),
				quantity: z.number().nonnegative(),
				unit: z.string(),
				unitPrice: z.int().nonnegative(),
			}),
		),
		taxRate: z.number().min(0).max(100),
		deposit: z.int().nonnegative(),
		notes: z.string(),
		terms: z.string(),
	}),
	business: z.object({
		name: z.string(),
		tagline: z.string(),
		fields: z.array(sharedFieldSchema),
		options: contextOptionsSchema,
		thankYouNote: z.string(),
	}),
});

type Payload = z.infer<typeof payloadSchema>;

/** Business details as printed on an invoice — from the Business profile, or carried by a shared link. */
export const sharedBusinessSchema = z.object({
	name: z.string(),
	tagline: z.string(),
	fields: z.array(fieldSchema),
	options: contextOptionsSchema,
	thankYouNote: z.string(),
});

export type SharedBusiness = z.infer<typeof sharedBusinessSchema>;

export const businessFromContext = (profile: Profile | null, context: Context): SharedBusiness => ({
	name: profile?.name ?? '',
	tagline: profile?.tagline ?? '',
	fields: context.business,
	options: context.options,
	thankYouNote: profile?.defaults.thankYouNote ?? '',
});

/** The `profile` the PDF expects, built from business details. Shared links carry no logo. */
export const toPdfProfile = (business: SharedBusiness, logo = '') => ({
	name: business.name,
	tagline: business.tagline,
	logo,
	defaults: { ...createEmptyProfile().defaults, thankYouNote: business.thankYouNote },
});

export interface SharedInvoice {
	mode: ShareMode;
	language: Language | null;
	values: InvoiceFormValues;
	business: SharedBusiness;
}

export type ShareLinkResult = { status: 'none' } | { status: 'invalid' } | { status: 'ok'; shared: SharedInvoice };

const stripIds = (fields: Field[]) => fields.map(({ id: _id, ...field }) => field);
const addIds = <T extends object>(items: T[]) => items.map((item) => ({ ...item, id: crypto.randomUUID() }));

/** View-only links open the read-only page; editable links open the full invoice form. */
export const createShareUrl = (mode: ShareMode, values: InvoiceFormValues, business: SharedBusiness, language: Language): string => {
	const payload: Payload = {
		v: 1,
		mode,
		lang: language,
		invoice: {
			...values,
			billTo: stripIds(values.billTo),
			project: stripIds(values.project),
			lineItems: values.lineItems.map(({ description, quantity, unit, unitPrice }) => ({ description, quantity, unit, unitPrice })),
		},
		business: { ...business, fields: stripIds(business.fields) },
	};
	const path = mode === 'view' ? '/view' : '/';
	return `${window.location.origin}${path}#${HASH_KEY}${LZString.compressToEncodedURIComponent(JSON.stringify(payload))}`;
};

/** Reads a share link from `location.hash`. Broken or edited links come back as `invalid`, never a crash. */
export const readShareHash = (hash: string): ShareLinkResult => {
	const raw = hash.replace(/^#/, '');
	if (!raw.startsWith(HASH_KEY)) return { status: 'none' };

	try {
		const json = LZString.decompressFromEncodedURIComponent(raw.slice(HASH_KEY.length));
		const result = payloadSchema.safeParse(JSON.parse(json ?? ''));
		if (!result.success) return { status: 'invalid' };

		const { mode, lang, invoice, business } = result.data;
		return {
			status: 'ok',
			shared: {
				mode,
				language: lang ?? null,
				values: {
					...invoice,
					billTo: addIds(invoice.billTo),
					project: addIds(invoice.project),
					lineItems: addIds(invoice.lineItems),
				},
				business: { ...business, fields: addIds(business.fields) },
			},
		};
	} catch {
		return { status: 'invalid' };
	}
};

/** Removes the share data from the address bar, so a refresh doesn't re-open it. */
export const clearShareHash = () => {
	history.replaceState(null, '', window.location.pathname + window.location.search);
};

/** A link's language applies only on a device where nobody has picked a language yet — then it's remembered. */
export const applySharedLanguage = (shared: SharedInvoice) => {
	if (shared.language && !hasSavedLanguage()) setLanguage(shared.language);
};
