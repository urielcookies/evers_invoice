import { cloneDeep } from 'lodash-es';
import { createEmptyDb, dbSchema, migrate, type Db } from './schema';

export const DB_KEY = 'evers_invoice:db';
const CORRUPT_KEY = 'evers_invoice:db:corrupt';

export class StorageFullError extends Error {
	constructor() {
		super('Browser storage is full. Download a backup and remove old documents or the logo to free up space.');
		this.name = 'StorageFullError';
	}
}

type Listener = () => void;

const listeners = new Set<Listener>();
let cache: Db | null = null;
let isListeningToOtherTabs = false;

const hasStorage = (): boolean => {
	try {
		return typeof localStorage !== 'undefined';
	} catch {
		return false;
	}
};

const isQuotaError = (error: unknown): boolean =>
	error instanceof Error && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');

/** Keeps a copy of unreadable data so the next write doesn't destroy it. */
const preserveCorrupt = (raw: string) => {
	try {
		localStorage.setItem(CORRUPT_KEY, raw);
	} catch {
		// Nothing more we can do; the warning has already been logged
	}
};

const parseDb = (raw: string | null): Db => {
	if (raw === null) return createEmptyDb();

	try {
		const result = dbSchema.safeParse(migrate(JSON.parse(raw)));
		if (result.success) return result.data;
		console.warn('[evers_invoice] Saved data failed validation. Starting empty; the old data was kept under', CORRUPT_KEY, result.error);
	} catch (error) {
		console.warn('[evers_invoice] Saved data is not valid JSON. Starting empty; the old data was kept under', CORRUPT_KEY, error);
	}

	preserveCorrupt(raw);
	return createEmptyDb();
};

const readFromStorage = (): Db => {
	if (!hasStorage()) return createEmptyDb();

	try {
		return parseDb(localStorage.getItem(DB_KEY));
	} catch {
		return createEmptyDb();
	}
};

const notify = () => {
	listeners.forEach((listener) => listener());
};

/** Current database. Returns the same object until something changes, so React can compare by reference. */
export const getDb = (): Db => {
	cache ??= readFromStorage();
	return cache;
};

/** Validates and saves a whole database. Invalid data throws and is never written. */
export const replaceDb = (next: Db): Db => {
	const validated = dbSchema.parse(next);

	if (hasStorage()) {
		try {
			localStorage.setItem(DB_KEY, JSON.stringify(validated));
		} catch (error) {
			if (isQuotaError(error)) throw new StorageFullError();
			throw error;
		}
	}

	cache = validated;
	notify();
	return validated;
};

/** Applies changes to a copy of the database, then validates and saves it. */
export const updateDb = (mutate: (draft: Db) => void): Db => {
	const draft = cloneDeep(getDb());
	mutate(draft);
	return replaceDb(draft);
};

/** Picks up saves made in other tabs. */
const listenToOtherTabs = () => {
	if (isListeningToOtherTabs || typeof window === 'undefined') return;
	isListeningToOtherTabs = true;

	window.addEventListener('storage', (event) => {
		// `key` is null when another tab cleared all storage
		if (event.key !== DB_KEY && event.key !== null) return;
		cache = parseDb(event.newValue);
		notify();
	});
};

export const subscribe = (listener: Listener): (() => void) => {
	listeners.add(listener);
	listenToOtherTabs();
	return () => {
		listeners.delete(listener);
	};
};
