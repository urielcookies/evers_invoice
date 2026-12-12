import { isMatch, orderBy, padStart, pickBy, values } from 'lodash-es';
import type { BillingDocument, Client, Context, Db, DocumentType, Estimate, Field, Invoice, Profile } from './schema';
import { getDb, updateDb } from './store';

export class NotFoundError extends Error {
	constructor(entity: string, id: string) {
		super(`${entity} ${id} was not found.`);
		this.name = 'NotFoundError';
	}
}

type RecordMeta = 'id' | 'createdAt' | 'updatedAt';

export type ProfileInput = Omit<Profile, 'updatedAt'>;
export type ClientInput = Omit<Client, RecordMeta>;
/** Leave `number` out to have one generated, e.g. `EST-2026-001`. */
export type EstimateInput = Omit<Estimate, RecordMeta | 'number'> & { number?: string };
export type InvoiceInput = Omit<Invoice, RecordMeta | 'number'> & { number?: string };
export type DocumentInput = EstimateInput | InvoiceInput;
/** A document's type can't change after it is created. */
export type DocumentPatch = Partial<Omit<EstimateInput, 'type'>> | Partial<Omit<InvoiceInput, 'type'>>;

export interface DocumentFilter {
	type?: DocumentType;
	status?: BillingDocument['status'];
	clientId?: string;
}

const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

// ---------- Selectors (sync, pure — shared by the repositories and the React hooks) ----------

export const selectProfile = (db: Db): Profile | null => db.profile;

/** A client's name for lists: the first filled-in field, usually the company name. */
export const getClientDisplayName = (fields: Field[]): string =>
	fields.find((field) => field.value.trim() !== '')?.value.trim() ?? 'Unnamed client';

export const selectClients = (db: Db): Client[] =>
	orderBy(values(db.clients), [(client) => getClientDisplayName(client.fields).toLowerCase()], ['asc']);

export const selectClient = (db: Db, id: string): Client | undefined => db.clients[id];

export const selectDocuments = (db: Db, documentFilter: DocumentFilter = {}): BillingDocument[] => {
	const criteria = pickBy(documentFilter, (value) => value !== undefined);
	const matches = values(db.documents).filter((document) => isMatch(document, criteria));
	return orderBy(matches, ['updatedAt'], ['desc']);
};

export const selectDocument = (db: Db, id: string): BillingDocument | undefined => db.documents[id];

export const selectContext = (db: Db): Context => db.context;

// ---------- Numbering ----------

const NUMBER_PREFIX: Record<DocumentType, string> = {
	estimate: 'EST',
	invoice: 'INV',
};

const counterKey = (type: DocumentType, year: string) => `${type}:${year}`;

export const formatDocumentNumber = (type: DocumentType, year: string, sequence: number): string =>
	`${NUMBER_PREFIX[type]}-${year}-${padStart(String(sequence), 3, '0')}`;

/** The number the next new document of this type would get, based on its issue date's year. */
export const peekNextNumber = (db: Db, type: DocumentType, issueDate: string): string => {
	const year = issueDate.slice(0, 4);
	return formatDocumentNumber(type, year, (db.counters[counterKey(type, year)] ?? 0) + 1);
};

const takeNextNumber = (draft: Db, type: DocumentType, issueDate: string): string => {
	const year = issueDate.slice(0, 4);
	const key = counterKey(type, year);
	const sequence = (draft.counters[key] ?? 0) + 1;
	draft.counters[key] = sequence;
	return formatDocumentNumber(type, year, sequence);
};

// ---------- Helpers ----------

const requireRecord = <T>(record: T | undefined, entity: string, id: string): T => {
	if (record === undefined) throw new NotFoundError(entity, id);
	return record;
};

// ---------- Repositories (async so they can be swapped for API calls later) ----------

export const profileRepo = {
	get: async (): Promise<Profile | null> => selectProfile(getDb()),

	save: async (input: ProfileInput): Promise<Profile> => {
		const db = updateDb((draft) => {
			draft.profile = { ...input, updatedAt: now() };
		});
		return requireRecord(db.profile ?? undefined, 'Profile', 'profile');
	},
};

export const clientsRepo = {
	list: async (): Promise<Client[]> => selectClients(getDb()),

	get: async (id: string): Promise<Client | undefined> => selectClient(getDb(), id),

	create: async (input: ClientInput): Promise<Client> => {
		const id = newId();
		const timestamp = now();
		const db = updateDb((draft) => {
			draft.clients[id] = { ...input, id, createdAt: timestamp, updatedAt: timestamp };
		});
		return requireRecord(db.clients[id], 'Client', id);
	},

	update: async (id: string, patch: Partial<ClientInput>): Promise<Client> => {
		const db = updateDb((draft) => {
			const existing = requireRecord(draft.clients[id], 'Client', id);
			draft.clients[id] = { ...existing, ...patch, id, createdAt: existing.createdAt, updatedAt: now() };
		});
		return requireRecord(db.clients[id], 'Client', id);
	},

	/** Documents keep their copy of the client's details; only the link is cleared. */
	remove: async (id: string): Promise<void> => {
		updateDb((draft) => {
			requireRecord(draft.clients[id], 'Client', id);
			delete draft.clients[id];
			values(draft.documents).forEach((document) => {
				if (document.clientId === id) document.clientId = null;
			});
		});
	},
};

export const documentsRepo = {
	list: async (documentFilter?: DocumentFilter): Promise<BillingDocument[]> => selectDocuments(getDb(), documentFilter),

	get: async (id: string): Promise<BillingDocument | undefined> => selectDocument(getDb(), id),

	create: async (input: DocumentInput): Promise<BillingDocument> => {
		const id = newId();
		const timestamp = now();
		const db = updateDb((draft) => {
			const number = input.number?.trim() || takeNextNumber(draft, input.type, input.issueDate);
			draft.documents[id] = { ...input, number, id, createdAt: timestamp, updatedAt: timestamp } as BillingDocument;
		});
		return requireRecord(db.documents[id], 'Document', id);
	},

	update: async (id: string, patch: DocumentPatch): Promise<BillingDocument> => {
		const db = updateDb((draft) => {
			const existing = requireRecord(draft.documents[id], 'Document', id);
			draft.documents[id] = {
				...existing,
				...patch,
				id,
				type: existing.type,
				createdAt: existing.createdAt,
				updatedAt: now(),
			} as BillingDocument;
		});
		return requireRecord(db.documents[id], 'Document', id);
	},

	/** Invoices converted from a deleted estimate keep their data; only the link is cleared. */
	remove: async (id: string): Promise<void> => {
		updateDb((draft) => {
			requireRecord(draft.documents[id], 'Document', id);
			delete draft.documents[id];
			values(draft.documents).forEach((document) => {
				if (document.type === 'invoice' && document.sourceEstimateId === id) document.sourceEstimateId = null;
			});
		});
	},
};

export const contextRepo = {
	get: async (): Promise<Context> => selectContext(getDb()),

	/** Replaces all Context settings in one save — used by the Context popup. */
	save: async (context: Context): Promise<Context> =>
		updateDb((draft) => {
			draft.context = context;
		}).context,

	/** Changes just some sections, e.g. `{ options: { ... } }`. */
	update: async (patch: Partial<Context>): Promise<Context> =>
		updateDb((draft) => {
			draft.context = { ...draft.context, ...patch };
		}).context,
};
