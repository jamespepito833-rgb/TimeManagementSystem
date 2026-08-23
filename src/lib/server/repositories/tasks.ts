import { ObjectId, type WithId } from 'mongodb';
import { getDb } from '$lib/server/db';
import { COLLECTIONS } from '$lib/server/collections';
import { NotFoundError, ValidationError } from '$lib/server/errors';
import { adjustTaskCounts } from '$lib/server/repositories/projects';
import {
	TASK_PRIORITIES,
	TASK_STATUSES,
	type Task,
	type TaskPriority,
	type TaskStatus
} from '$lib/server/models';

type TaskDoc = WithId<Task>;

function tasks() {
	return getDb().then((db) => db.collection<Task>(COLLECTIONS.tasks));
}

export interface CreateTaskInput {
	userId: ObjectId;
	projectId: ObjectId | null;
	title: string;
	description?: string;
	priority?: TaskPriority;
	dueDate?: Date;
	estimateMs?: number;
	tags?: string[];
	order?: number;
}

export async function createTask(input: CreateTaskInput): Promise<TaskDoc> {
	if (input.projectId) {
		await adjustTaskCounts(input.projectId, 1, 0);
	}
	const now = new Date();
	const result = await tasks().then((c) =>
		c.insertOne({
			userId: input.userId,
			projectId: input.projectId,
			title: input.title.trim(),
			description: input.description,
			status: 'todo',
			priority: input.priority ?? 'medium',
			dueDate: input.dueDate,
			estimateMs: input.estimateMs,
			timeSpentMs: 0,
			activeSessionId: null,
			statusHistory: [{ from: null, to: 'todo', at: now }],
			tags: input.tags,
			order: input.order ?? 0,
			createdAt: now,
			updatedAt: now
		})
	);
	return {
		_id: result.insertedId,
		status: 'todo',
		priority: input.priority ?? 'medium',
		timeSpentMs: 0,
		activeSessionId: null,
		statusHistory: [{ from: null, to: 'todo', at: now }],
		order: input.order ?? 0,
		createdAt: now,
		updatedAt: now,
		...input
	};
}

export async function findTask(userId: ObjectId, id: ObjectId): Promise<TaskDoc> {
	const task = await tasks().then((c) => c.findOne({ _id: id, userId }));
	if (!task) throw new NotFoundError('Task not found');
	return task;
}

export interface ListTasksFilter {
	projectId?: ObjectId | null;
	status?: TaskStatus;
	priority?: TaskPriority;
	dueBefore?: Date;
	search?: string;
	limit?: number;
	skip?: number;
}

export async function listTasks(
	userId: ObjectId,
	filter: ListTasksFilter = {}
): Promise<TaskDoc[]> {
	const query = {
		userId,
		...(filter.projectId !== undefined ? { projectId: filter.projectId } : {}),
		...(filter.status ? { status: filter.status } : {}),
		...(filter.priority ? { priority: filter.priority } : {}),
		...(filter.dueBefore ? { dueDate: { $lte: filter.dueBefore } } : {}),
		...(filter.search ? { $text: { $search: filter.search } } : {})
	};

	return tasks()
		.then((c) =>
			c
				.find(query)
				.sort(filter.search ? { score: { $meta: 'textScore' } } : { order: 1, createdAt: -1 })
				.skip(filter.skip ?? 0)
				.limit(filter.limit ?? 100)
				.toArray()
		);
}

export interface UpdateTaskInput {
	title?: string;
	description?: string;
	priority?: TaskPriority;
	dueDate?: Date | null;
	estimateMs?: number | null;
	tags?: string[];
	order?: number;
}

export async function updateTask(
	userId: ObjectId,
	id: ObjectId,
	patch: UpdateTaskInput
): Promise<void> {
	const set: Record<string, unknown> = { updatedAt: new Date() };

	const { title, description, priority, dueDate, estimateMs, tags, order } = patch;
	if (title !== undefined) set.title = title;
	if (description !== undefined) set.description = description;
	if (priority !== undefined) set.priority = priority;
	if (tags !== undefined) set.tags = tags;
	if (order !== undefined) set.order = order;
	if (dueDate !== undefined && dueDate !== null) set.dueDate = dueDate;
	if (estimateMs !== undefined && estimateMs !== null) set.estimateMs = estimateMs;

	const result = await tasks().then((c) =>
		c.updateOne(
			{ _id: id, userId },
			{
				...(Object.keys(set).length ? { $set: set } : {}),
				...(dueDate === null || estimateMs === null
					? {
							$unset: {
								...(dueDate === null ? { dueDate: '' } : {}),
								...(estimateMs === null ? { estimateMs: '' } : {})
							}
						}
					: {})
			}
		)
	);
	if (result.matchedCount === 0) throw new NotFoundError('Task not found');
}

/** Moves a task between statuses, appending to the audit trail and keeping the
 *  project's completed-counter consistent. */
export async function updateTaskStatus(
	userId: ObjectId,
	id: ObjectId,
	to: TaskStatus
): Promise<void> {
	if (!TASK_STATUSES.includes(to)) throw new ValidationError(`Invalid status: ${to}`);

	const task = await findTask(userId, id);
	if (task.status === to) return;

	const now = new Date();
	const completedDelta =
		(to === 'done' ? 1 : 0) - (task.status === 'done' ? 1 : 0);

	await tasks().then((c) =>
		c.updateOne(
			{ _id: id },
			{
				$set: { status: to, updatedAt: now },
				$push: { statusHistory: { from: task.status, to, at: now } },
				...(to === 'done' ? { $set: { completedAt: now } } : {}),
				...(task.completedAt && to !== 'done' ? { $unset: { completedAt: '' } } : {})
			}
		)
	);

	if (completedDelta !== 0 && task.projectId) {
		await adjustTaskCounts(task.projectId, 0, completedDelta);
	}
}

/** Used by the timer module to mark/unmark the currently tracked session. */
export async function setActiveSession(
	taskId: ObjectId,
	sessionId: ObjectId | null
): Promise<void> {
	await tasks().then((c) =>
		c.updateOne(
			{ _id: taskId },
			{ $set: { activeSessionId: sessionId, updatedAt: new Date() } }
		)
	);
}

export async function addTimeSpent(taskId: ObjectId, ms: number): Promise<void> {
	await tasks().then((c) =>
		c.updateOne(
			{ _id: taskId },
			{ $inc: { timeSpentMs: ms }, $set: { updatedAt: new Date() } }
		)
	);
}

/** Reparents a task (e.g. moved into/out of a project). */
export async function moveTaskToProject(
	userId: ObjectId,
	id: ObjectId,
	newProjectId: ObjectId | null
): Promise<void> {
	const task = await findTask(userId, id);
	const current = task.projectId;

	if (current === null && newProjectId === null) return;
	if (current !== null && newProjectId !== null && current.equals(newProjectId)) return;

	if (current) await adjustTaskCounts(current, -1, 0);
	if (newProjectId) await adjustTaskCounts(newProjectId, 1, 0);

	await tasks().then((c) =>
		c.updateOne({ _id: id }, { $set: { projectId: newProjectId, updatedAt: new Date() } })
	);
}

export async function deleteTask(userId: ObjectId, id: ObjectId): Promise<void> {
	const task = await findTask(userId, id);
	await tasks().then((c) => c.deleteOne({ _id: id }));
	if (task.projectId) {
		await adjustTaskCounts(
			task.projectId,
			-1,
			task.status === 'done' ? -1 : 0
		);
	}
}
