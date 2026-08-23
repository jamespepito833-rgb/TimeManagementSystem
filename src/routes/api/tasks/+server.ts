import { ObjectId } from 'mongodb';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createTask, listTasks } from '$lib/server/repositories/tasks';
import { fail, readJson, requireUserId } from '$lib/server/api-utils';
import {
	TASK_PRIORITIES,
	TASK_STATUSES,
	type TaskPriority,
	type TaskStatus
} from '$lib/server/models';
import {
	optionalDate,
	optionalEnum,
	optionalObjectId,
	optionalString,
	requireEnum,
	requireObjectId,
	requireString
} from '$lib/server/validation';

export const GET: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);
		const projectIdParam = url.searchParams.get('projectId');

		const tasks = await listTasks(userId, {
			projectId:
				projectIdParam === null
					? undefined
					: projectIdParam === 'none'
						? null
						: requireObjectId(projectIdParam, 'projectId'),
			status: optionalEnum(url.searchParams.get('status'), TASK_STATUSES, 'status') as
				| TaskStatus
				| undefined,
			priority: optionalEnum(url.searchParams.get('priority'), TASK_PRIORITIES, 'priority'),
			dueBefore: optionalDate(url.searchParams.get('dueBefore'), 'dueBefore') ?? undefined,
			search: url.searchParams.get('q') ?? undefined,
			limit: Number(url.searchParams.get('limit')) || 100,
			skip: Number(url.searchParams.get('skip')) || 0
		});
		return json({ tasks });
	} catch (error) {
		return fail(error);
	}
};

export const POST: RequestHandler = async (event) => {
	try {
		const userId = requireUserId(event.locals);
		const body = await readJson(event.request);

		const projectId = optionalObjectId(body.projectId, 'projectId');

		const task = await createTask({
			userId,
			projectId: projectId ?? null,
			title: requireString(body.title, 'title', 1, 200),
			description: optionalString(body.description, 'description', 10_000),
			priority: requireEnum(body.priority ?? 'medium', TASK_PRIORITIES, 'priority') as TaskPriority,
			dueDate: optionalDate(body.dueDate, 'dueDate') ?? undefined,
			estimateMs: typeof body.estimateMs === 'number' ? body.estimateMs : undefined,
			tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined
		});
		return json({ task }, { status: 201 });
	} catch (error) {
		return fail(error);
	}
};
