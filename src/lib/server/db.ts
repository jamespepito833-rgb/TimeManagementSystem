import { MongoClient, type Db } from 'mongodb';
import { env } from '$env/dynamic/private';

export const DB_NAME = 'TimeManagementDB';

const uri = env.MONGODB_URI;

if (!uri) {
	throw new Error('MONGODB_URI is not set. Add it to your .env file.');
}

const client = new MongoClient(uri);

let connectPromise: Promise<MongoClient> | undefined;

export function getMongoClient(): Promise<MongoClient> {
	connectPromise ??= client.connect();
	return connectPromise;
}

export async function getDb(): Promise<Db> {
	const c = await getMongoClient();
	return c.db(DB_NAME);
}

export async function closeMongoConnection(): Promise<void> {
	if (connectPromise) {
		await getMongoClient();
		await client.close();
		connectPromise = undefined;
	}
}
