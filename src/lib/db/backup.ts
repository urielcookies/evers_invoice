import { dbSchema, migrate, type Db } from './schema';
import { getDb, replaceDb } from './store';
import { today } from './factories';
import { downloadBlob } from '../download';

const BACKUP_APP = 'evers_invoice';

export class BackupError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'BackupError';
	}
}

/** The whole database as a pretty-printed JSON string. */
export const createBackup = (): string =>
	JSON.stringify({ app: BACKUP_APP, exportedAt: new Date().toISOString(), db: getDb() }, null, 2);

/** Saves a backup file through the browser's normal download flow. */
export const downloadBackup = () => {
	const blob = new Blob([createBackup()], { type: 'application/json' });
	downloadBlob(blob, `evers-invoice-backup-${today()}.json`);
};

/** Checks a backup file without changing anything. Throws `BackupError` with a readable message. */
export const parseBackup = (json: string): Db => {
	let data: unknown;
	try {
		data = JSON.parse(json);
	} catch {
		throw new BackupError('This file is not a valid backup (it is not JSON).');
	}

	if (typeof data !== 'object' || data === null || (data as { app?: unknown }).app !== BACKUP_APP) {
		throw new BackupError("This file is not an Ever's Invoice backup.");
	}

	const result = dbSchema.safeParse(migrate((data as { db?: unknown }).db));
	if (!result.success) {
		throw new BackupError('This backup is damaged or from an unsupported version.');
	}
	return result.data;
};

/** Replaces all current data with the backup. Nothing changes if the backup is invalid. */
export const restoreBackup = async (json: string): Promise<Db> => replaceDb(parseBackup(json));
