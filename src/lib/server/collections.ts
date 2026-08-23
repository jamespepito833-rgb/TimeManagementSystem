import type { CreateIndexesOptions, Db, Document } from 'mongodb';

export const COLLECTIONS = {
	users: 'users',
	authSessions: 'sessions',
	projects: 'projects',
	tasks: 'tasks',
	timeSessions: 'time_sessions',
	notifications: 'notifications'
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

const DURATION = { bsonType: ['int', 'long', 'double'], minimum: 0 };
const NULLABLE_OBJECT_ID = { bsonType: ['objectId', 'null'] };

const validators: Record<CollectionName, Document> = {
	[COLLECTIONS.users]: {
		$jsonSchema: {
			bsonType: 'object',
			required: ['email', 'username', 'passwordHash', 'timezone', 'isActive', 'createdAt', 'updatedAt'],
			properties: {
				_id: { bsonType: 'objectId' },
				email: { bsonType: 'string', pattern: '^.+@.+$' },
				username: { bsonType: 'string', minLength: 1 },
				passwordHash: { bsonType: 'string' },
				displayName: { bsonType: ['string', 'null'] },
				avatarUrl: { bsonType: ['string', 'null'] },
				timezone: { bsonType: 'string' },
				defaultDailyGoalMs: { ...DURATION, bsonType: [...DURATION.bsonType, 'null'] },
				settings: { bsonType: 'object' },
				isActive: { bsonType: 'bool' },
				createdAt: { bsonType: 'date' },
				updatedAt: { bsonType: 'date' }
			}
		}
	},
	[COLLECTIONS.authSessions]: {
		$jsonSchema: {
			bsonType: 'object',
			required: ['userId', 'tokenHash', 'expiresAt', 'createdAt', 'lastUsedAt'],
			properties: {
				_id: { bsonType: 'objectId' },
				userId: { bsonType: 'objectId' },
				tokenHash: { bsonType: 'string' },
				userAgent: { bsonType: ['string', 'null'] },
				ipAddress: { bsonType: ['string', 'null'] },
				expiresAt: { bsonType: 'date' },
				createdAt: { bsonType: 'date' },
				lastUsedAt: { bsonType: 'date' }
			}
		}
	},
	[COLLECTIONS.projects]: {
		$jsonSchema: {
			bsonType: 'object',
			required: ['userId', 'name', 'status', 'totalTrackedMs', 'taskCounts', 'createdAt', 'updatedAt'],
			properties: {
				_id: { bsonType: 'objectId' },
				userId: { bsonType: 'objectId' },
				name: { bsonType: 'string', minLength: 1 },
				description: { bsonType: ['string', 'null'] },
				color: { bsonType: ['string', 'null'] },
				status: { enum: ['active', 'archived'] },
				dueDate: { bsonType: ['date', 'null'] },
				totalTrackedMs: DURATION,
				taskCounts: {
					bsonType: 'object',
					required: ['total', 'completed'],
					properties: { total: DURATION, completed: DURATION }
				},
				createdAt: { bsonType: 'date' },
				updatedAt: { bsonType: 'date' }
			}
		}
	},
	[COLLECTIONS.tasks]: {
		$jsonSchema: {
			bsonType: 'object',
			required: [
				'userId',
				'projectId',
				'title',
				'status',
				'priority',
				'timeSpentMs',
				'activeSessionId',
				'statusHistory',
				'order',
				'createdAt',
				'updatedAt'
			],
			properties: {
				_id: { bsonType: 'objectId' },
				userId: { bsonType: 'objectId' },
				projectId: NULLABLE_OBJECT_ID,
				title: { bsonType: 'string', minLength: 1 },
				description: { bsonType: ['string', 'null'] },
				status: { enum: [...['todo', 'in_progress', 'in_review', 'done', 'cancelled']] },
				priority: { enum: ['low', 'medium', 'high', 'urgent'] },
				dueDate: { bsonType: ['date', 'null'] },
				estimateMs: { ...DURATION, bsonType: [...DURATION.bsonType, 'null'] },
				timeSpentMs: DURATION,
				activeSessionId: NULLABLE_OBJECT_ID,
				completedAt: { bsonType: ['date', 'null'] },
				statusHistory: {
					bsonType: 'array',
					items: {
						bsonType: 'object',
						required: ['from', 'to', 'at'],
						properties: {
							from: { enum: [null, 'todo', 'in_progress', 'in_review', 'done', 'cancelled'] },
							to: { enum: ['todo', 'in_progress', 'in_review', 'done', 'cancelled'] },
							at: { bsonType: 'date' }
						}
					}
				},
				tags: { bsonType: ['array', 'null'], items: { bsonType: 'string' } },
				order: { bsonType: ['int', 'long', 'double'] },
				createdAt: { bsonType: 'date' },
				updatedAt: { bsonType: 'date' }
			}
		}
	},
	[COLLECTIONS.timeSessions]: {
		$jsonSchema: {
			bsonType: 'object',
			required: ['userId', 'taskId', 'projectId', 'status', 'startedAt', 'segments', 'elapsedMs', 'source', 'createdAt', 'updatedAt'],
			properties: {
				_id: { bsonType: 'objectId' },
				userId: { bsonType: 'objectId' },
				taskId: { bsonType: 'objectId' },
				projectId: NULLABLE_OBJECT_ID,
				status: { enum: ['running', 'paused', 'stopped'] },
				startedAt: { bsonType: 'date' },
				endedAt: { bsonType: ['date', 'null'] },
				segments: {
					bsonType: 'array',
					minItems: 1,
					items: {
						bsonType: 'object',
						required: ['startedAt', 'endedAt', 'durationMs'],
						properties: {
							startedAt: { bsonType: 'date' },
							endedAt: { bsonType: ['date', 'null'] },
							durationMs: DURATION
						}
					}
				},
				elapsedMs: DURATION,
				note: { bsonType: ['string', 'null'] },
				source: { enum: ['manual', 'timer'] },
				createdAt: { bsonType: 'date' },
				updatedAt: { bsonType: 'date' }
			}
		}
	},
	[COLLECTIONS.notifications]: {
		$jsonSchema: {
			bsonType: 'object',
			required: ['userId', 'type', 'title', 'read', 'meta', 'createdAt'],
			properties: {
				_id: { bsonType: 'objectId' },
				userId: { bsonType: 'objectId' },
				type: { enum: ['task_due_soon', 'task_overdue', 'task_completed', 'timer_reminder', 'daily_goal_reached'] },
				title: { bsonType: 'string', minLength: 1 },
				body: { bsonType: ['string', 'null'] },
				read: { bsonType: 'bool' },
				readAt: { bsonType: ['date', 'null'] },
				meta: { bsonType: 'object' },
				createdAt: { bsonType: 'date' }
			}
		}
	}
};

interface IndexDef {
	spec: Document;
	options?: CreateIndexesOptions;
}

const indexes: Record<CollectionName, IndexDef[]> = {
	[COLLECTIONS.users]: [
		{ spec: { email: 1 }, options: { unique: true } },
		{ spec: { username: 1 }, options: { unique: true } }
	],
	[COLLECTIONS.authSessions]: [
		{ spec: { tokenHash: 1 }, options: { unique: true } },
		{ spec: { expiresAt: 1 }, options: { expireAfterSeconds: 0 } },
		{ spec: { userId: 1 } }
	],
	[COLLECTIONS.projects]: [
		{ spec: { userId: 1, name: 1 }, options: { unique: true } },
		{ spec: { userId: 1, status: 1 } },
		{ spec: { userId: 1, dueDate: 1 } }
	],
	[COLLECTIONS.tasks]: [
		{ spec: { userId: 1, projectId: 1, order: 1 } },
		{ spec: { userId: 1, status: 1, priority: -1 } },
		{
			spec: { userId: 1, dueDate: 1 },
			options: { partialFilterExpression: { dueDate: { $type: 'date' } } }
		},
		{
			spec: { activeSessionId: 1 },
			options: { partialFilterExpression: { activeSessionId: { $type: 'objectId' } } }
		}
	],
	[COLLECTIONS.timeSessions]: [
		{
			// At most ONE active (running/paused) timer per user, enforced by storage.
			spec: { userId: 1 },
			options: {
				unique: true,
				partialFilterExpression: { status: { $in: ['running', 'paused'] } }
			}
		},
		{
			spec: { taskId: 1 },
			options: {
				unique: true,
				partialFilterExpression: { status: { $in: ['running', 'paused'] } }
			}
		},
		{ spec: { taskId: 1, startedAt: -1 } },
		{ spec: { userId: 1, startedAt: -1 } },
		{
			spec: { projectId: 1, startedAt: -1 },
			options: { partialFilterExpression: { projectId: { $type: 'objectId' } } }
		}
	],
	[COLLECTIONS.notifications]: [
		{ spec: { userId: 1, read: 1, createdAt: -1 } },
		{ spec: { userId: 1, type: 1 } }
	]
};

/** Idempotently creates collections with validators plus all indexes.
 *  Safe to call on every server start. */
export async function ensureDatabase(db: Db): Promise<void> {
	const existing = new Set(
		(await db.listCollections().toArray()).map((info) => info.name)
	);

	for (const name of Object.values(COLLECTIONS)) {
		if (!existing.has(name)) {
			await db.createCollection(name, { validator: validators[name] });
		} else {
			await db.command({
				collMod: name,
				validator: validators[name],
				validationLevel: 'strict'
			});
		}

		const collection = db.collection(name);
		const existingIndexes = await collection.indexes();
		const existingKeys = new Set(existingIndexes.map((i) => JSON.stringify(i.key)));

		for (const { spec, options } of indexes[name]) {
			if (existingKeys.has(JSON.stringify(spec))) continue;
			await collection.createIndex(spec, options);
		}
	}
}
