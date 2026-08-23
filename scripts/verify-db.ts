/**
 * Dev smoke test: connects to MongoDB, applies schema (collections +
 * validators + indexes) idempotently, and prints the result.
 *
 * Run with: npx tsx scripts/verify-db.ts
 */
import { MongoClient } from 'mongodb';
import { COLLECTIONS, ensureDatabase } from '../src/lib/server/collections';

const uri = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/TimeManagementDB';
const dbName = 'TimeManagementDB';

const client = new MongoClient(uri);

try {
	await client.connect();
	const ping = await client.db().admin().command({ ping: 1 });
	console.log('ping:', JSON.stringify(ping));

	const db = client.db(dbName);
	await ensureDatabase(db);
	console.log(`schema applied to "${dbName}"`);

	for (const name of Object.values(COLLECTIONS)) {
		const idx = await db.collection(name).indexes();
		console.log(`  ${name}: ${idx.length} indexes`);
	}
	console.log('OK');
} finally {
	await client.close();
}
