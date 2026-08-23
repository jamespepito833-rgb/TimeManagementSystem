import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db';

export const GET: RequestHandler = async () => {
	try {
		const db = await getDb();
		const collections = await db.listCollections().toArray();

		return json({
			status: 'ok',
			database: db.databaseName,
			collections: collections.map((c) => c.name).sort()
		});
	} catch (error) {
		console.error('[health] MongoDB connection failed:', error);
		return json(
			{
				status: 'error',
				database: 'TimeManagementDB',
				message: error instanceof Error ? error.message : 'Unknown database error'
			},
			{ status: 503 }
		);
	}
};
