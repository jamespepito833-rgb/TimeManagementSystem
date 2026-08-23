import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	deleteTask,
	findTask,
	moveTaskToProject,
	updateTask,
	updateTaskStatus
} from '$lib/server/repositories/tasks';
import { fail, readJson, requireUserId } from '$lib/server/api-utils';
import { TASK_PRIORITIES, type TaskPriority } from '$lib/server/models';
import {
	optionalDate,
	optionalEnum,
	optionalObjectId,
	optionalString,
	requireObjectId
} from '$lib/server/validation';

function id(url: URL) {
	return requireObjectId(url.pathname.split('/').filter(Boolean).at(-1), 'taskId');
}

export const GET: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);
		const task = await findTask(userId, id(url));
		return json({ task });
	} catch (error) {
		return fail(error);
	}
};

export const PATCH: RequestHandler = async (event) => {
	try {
		const userId = requireUserId(event.locals);
		const taskId = id(event.url);
		const body = await readJson(event.request);

		const projectTarget = optionalObjectId(body.projectId, 'projectId');
		if (projectTarget !== undefined) {
			await moveTaskToProject(userId, taskId, projectTarget);
		}
		if (typeof body.status === 'string') {
			await updateTaskStatus(userId, taskId, body.status as never);
		}

		const hasFieldPatch =
			body.title !== undefined ||
			body.description !== undefined ||
			body.priority !== undefined ||
			body.dueDate !== undefined ||
			body.estimateMs !== undefined ||
			body.tags !== undefined ||
			body.order !== undefined;
		if (hasFieldPatch) {
			await updateTask(userId, taskId, {
				title: optionalString(body.title, 'title', 200),
				description: optionalString(body.description, 'description', 10_000),
				priority: optionalEnum(body.priority, TASK_PRIORITIES, 'priority') as TaskPriority | undefined,
				dueDate: optionalDate(body.dueDate, 'dueDate'),
				estimateMs: typeof body.estimateMs === 'number' ? body.estimateMs : (body.estimateMs === null ? null : undefined),
				tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
				order: typeof body.order === 'number' ? body.order : undefined
			});
		}

		const task = await findTask(userId, taskId);
		return json({ task });
	} catch (error) {
		return fail(error);
	}
};

export const DELETE: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);
		const taskId = id(url);
		await deleteTask(userId, taskId);
		return json({ ok: true });
	} catch (error) {
		return fail(error);
	}
};
