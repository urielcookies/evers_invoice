import { useMemo, useSyncExternalStore } from 'react';
import {
	selectClient,
	selectClients,
	selectContext,
	selectDocument,
	selectDocuments,
	selectProfile,
	type DocumentFilter,
} from './repositories';
import { createEmptyDb, type BillingDocument, type Client, type Context, type Db, type Profile } from './schema';
import { getDb, subscribe } from './store';

const serverSnapshot = createEmptyDb();
const getServerSnapshot = () => serverSnapshot;

/** The whole database. Re-renders whenever anything is created, updated or deleted. */
export const useDb = (): Db => useSyncExternalStore(subscribe, getDb, getServerSnapshot);

export const useProfile = (): Profile | null => selectProfile(useDb());

export const useClients = (): Client[] => {
	const db = useDb();
	return useMemo(() => selectClients(db), [db]);
};

export const useClient = (id: string): Client | undefined => selectClient(useDb(), id);

export const useDocuments = ({ type, status, clientId }: DocumentFilter = {}): BillingDocument[] => {
	const db = useDb();
	return useMemo(() => selectDocuments(db, { type, status, clientId }), [db, type, status, clientId]);
};

export const useDocument = (id: string): BillingDocument | undefined => selectDocument(useDb(), id);

/** Named `useContextSettings` so it doesn't clash with React's `useContext`. */
export const useContextSettings = (): Context => selectContext(useDb());
