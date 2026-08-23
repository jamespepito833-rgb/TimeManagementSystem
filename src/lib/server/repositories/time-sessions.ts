import { ObjectId, type WithId } from 'mongodb';
import { getDb } from '$lib/server/db';
import { COLLECTIONS } from '$lib/server/collections';
import { ConflictError, NotFoundError, ValidationError } from '$lib/server/errors';
import { addTimeSpent, findTask, setActiveSession } from '$lib/server/repositories/tasks';
import { addTrackedMs } from '$lib/server/repositories/projects';
import type { TimeSegment, TimeSession } from '$lib/server/models';

type TimeSessionDoc = WithId<TimeSession>;

function sessions() {
	return getDb().then((db) => db.collection<TimeSession>(COLLECTIONS.timeSessions));
}

const ACTIVE_STATUSES = ['running', 'paused'] as const;

/** Live elapsed for a running session: closed segments + current open segment. */
export function liveElapsedMs(session: TimeSessionDoc, now = new Date()): number {
	if (session.status !== 'running') return session.elapsedMs;
	const last = session.segments[session.segments.length - 1];
	return session.elapsedMs + Math.max(0, now.getTime() - last.startedAt.getTime());
}

async function findOwnedSession(userId: ObjectId, id: ObjectId): Promise<TimeSessionDoc> {
	const session = await sessions().then((c) => c.findOne({ _id: id, userId }));
	if (!session) throw new NotFoundError('Time session not found');
	return session;
}

function lastSegment(session: TimeSessionDoc): TimeSegment {
	const seg = session.segments[session.segments.length - 1];
	if (!seg) throw new ValidationError('Session has no segments');
	return seg;
}

// ---------------------------------------------------------------------------
// Timer state machine
//
// running ──pause──▶ paused ──resume──▶ running … ──stop──▶ stopped (final)
//
// Every transition is a guarded findOneAndUpdate keyed on the expected
// status, so two racing requests cannot both apply the same transition.
// A unique partial index on {userId} / {taskId} filtered to active statuses
// makes double-start races fail at the storage level.
//
// Note: multi-document transactions require a replica set; on standalone
// mongod we rely on guarded updates + recoverable write ordering instead.
// ---------------------------------------------------------------------------

export async function startTimer(userId: ObjectId, taskId: ObjectId): Promise<TimeSessionDoc> {
	const task = await findTask(userId, taskId);
	if (task.status === 'done' || task.status === 'cancelled') {
		throw new ConflictError('Cannot track time on a completed or cancelled task');
	}
	if (task.activeSessionId) {
		throw new ConflictError('A timer is already active on this task');
	}

	const now = new Date();
	try {
		// Insert first: the unique partial indexes reject the insert if the user
		// already has an active timer elsewhere — nothing to roll back.
		const result = await sessions().then((c) =>
			c.insertOne({
				userId,
				taskId,
				projectId: task.projectId,
				status: 'running',
				startedAt: now,
				segments: [{ startedAt: now, endedAt: null, durationMs: 0 }],
				elapsedMs: 0,
				source: 'timer',
				createdAt: now,
				updatedAt: now
			})
		);
		await setActiveSession(taskId, result.insertedId);
		return {
			_id: result.insertedId,
			userId,
			taskId,
			projectId: task.projectId,
			status: 'running',
			startedAt: now,
			segments: [{ startedAt: now, endedAt: null, durationMs: 0 }],
			elapsedMs: 0,
			source: 'timer',
			createdAt: now,
			updatedAt: now
		};
	} catch (error) {
		if ((error as { code?: number })?.code === 11000) {
			throw new ConflictError(
				'You already have an active timer. Pause or stop it before starting another.'
			);
		}
		throw error;
	}
}

export async function pauseTimer(userId: ObjectId, sessionId: ObjectId): Promise<TimeSessionDoc> {
	const session = await findOwnedSession(userId, sessionId);
	if (session.status !== 'running') {
		throw new ConflictError(`Cannot pause a ${session.status} timer`);
	}
	const open = lastSegment(session);
	if (open.endedAt !== null) throw new ConflictError('No open segment to pause');

	const now = new Date();
	const delta = now.getTime() - open.startedAt.getTime();

	const updated = await sessions().then((c) =>
		c.findOneAndUpdate(
			{ _id: sessionId, userId, status: 'running' },
			{
				$set: {
					status: 'paused',
					updatedAt: now,
					'segments.$[seg].endedAt': now,
					'segments.$[seg].durationMs': delta
				},
				$inc: { elapsedMs: delta }
			},
			{ arrayFilters: [{ 'seg.endedAt': null }], returnDocument: 'after' }
		)
	);
	if (!updated) throw new ConflictError('Timer was already stopped');
	return updated;
}

export async function resumeTimer(userId: ObjectId, sessionId: ObjectId): Promise<TimeSessionDoc> {
	const now = new Date();
	const updated = await sessions().then((c) =>
		c.findOneAndUpdate(
			{ _id: sessionId, userId, status: 'paused' },
			{
				$set: { status: 'running', updatedAt: now },
				$push: { segments: { startedAt: now, endedAt: null, durationMs: 0 } }
			},
			{ returnDocument: 'after' }
		)
	);
	if (!updated) throw new NotFoundError('No paused timer found');
	return updated;
}

export async function stopTimer(userId: ObjectId, sessionId: ObjectId): Promise<TimeSessionDoc> {
	const session = await findOwnedSession(userId, sessionId);
	if (!ACTIVE_STATUSES.includes(session.status as (typeof ACTIVE_STATUSES)[number])) {
		throw new ConflictError('Timer is already stopped');
	}

	const wasRunning = session.status === 'running';
	const now = new Date();
	let delta = 0;
	if (wasRunning) {
		const open = lastSegment(session);
		delta = now.getTime() - open.startedAt.getTime();
	}
	const total = session.elapsedMs + delta;

	const updated = await sessions().then((c) =>
		c.findOneAndUpdate(
			{ _id: sessionId, userId, status: { $in: [...ACTIVE_STATUSES] } },
			{
				$set: {
					status: 'stopped',
					endedAt: now,
					updatedAt: now,
					elapsedMs: total,
					...(wasRunning ? { 'segments.$[seg].endedAt': now, 'segments.$[seg].durationMs': delta } : {})
				}
			},
			{
				arrayFilters: [{ 'seg.endedAt': null }],
				returnDocument: 'after'
			}
		)
	);
	if (!updated) throw new ConflictError('Timer was already stopped');

	// Rollups. Ordered so the task stops advertising an active timer even if a
	// later write is interrupted; totals are additive and repairable.
	await setActiveSession(session.taskId, null);
	await addTimeSpent(session.taskId, total);
	if (session.projectId) await addTrackedMs(session.projectId, total);

	return updated;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function getActiveTimer(userId: ObjectId): Promise<TimeSessionDoc | null> {
	return sessions()
		.then((c) => c.findOne({ userId, status: { $in: [...ACTIVE_STATUSES] } }));
}

/** The caller's active timer or a NotFoundError — used by API routes. */
export async function requireActiveSession(
	userId: ObjectId,
	status?: 'running' | 'paused'
): Promise<TimeSessionDoc> {
	const query: Record<string, unknown> = status
		? { userId, status }
		: { userId, status: { $in: [...ACTIVE_STATUSES] } };
	const session = await sessions().then((c) => c.findOne(query));
	if (!session) throw new NotFoundError('No active timer');
	return session;
}

export interface ListSessionsFilter {
	limit?: number;
	skip?: number;
	from?: Date;
	to?: Date;
}

export async function listTaskSessions(
	userId: ObjectId,
	taskId: ObjectId,
	filter: ListSessionsFilter = {}
): Promise<TimeSessionDoc[]> {
	return sessions()
		.then((c) =>
			c
				.find({
					userId,
					taskId,
					...(filter.from || filter.to
						? { startedAt: { ...(filter.from ? { $gte: filter.from } : {}), ...(filter.to ? { $lt: filter.to } : {}) } }
						: {})
				})
				.sort({ startedAt: -1 })
				.skip(filter.skip ?? 0)
				.limit(filter.limit ?? 50)
				.toArray()
		);
}

// ---------------------------------------------------------------------------
// Manual entries (time added by hand, no timer involved)
// ---------------------------------------------------------------------------

export interface ManualEntryInput {
	userId: ObjectId;
	startedAt: Date;
	durationMs: number;
	note?: string;
}

export async function addManualEntry(
	userId: ObjectId,
	taskId: ObjectId,
	input: ManualEntryInput
): Promise<TimeSessionDoc> {
	if (input.durationMs <= 0) throw new ValidationError('Duration must be positive');

	const task = await findTask(userId, taskId);
	const endedAt = new Date(input.startedAt.getTime() + input.durationMs);
	const now = new Date();

	const result = await sessions().then((c) =>
		c.insertOne({
			userId,
			taskId,
			projectId: task.projectId,
			status: 'stopped',
			startedAt: input.startedAt,
			endedAt,
			segments: [{ startedAt: input.startedAt, endedAt, durationMs: input.durationMs }],
			elapsedMs: input.durationMs,
			note: input.note,
			source: 'manual',
			createdAt: now,
			updatedAt: now
		})
	);

	await addTimeSpent(taskId, input.durationMs);
	if (task.projectId) await addTrackedMs(task.projectId, input.durationMs);

	return {
		_id: result.insertedId,
		userId,
		taskId,
		projectId: task.projectId,
		status: 'stopped',
		startedAt: input.startedAt,
		endedAt,
		segments: [{ startedAt: input.startedAt, endedAt, durationMs: input.durationMs }],
		elapsedMs: input.durationMs,
		note: input.note,
		source: 'manual',
		createdAt: now,
		updatedAt: now
	};
}
