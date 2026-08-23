import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	deleteProject,
	findProject,
	updateProject
} from '$lib/server/repositories/projects';
import { ApiError } from '$lib/server/errors';
import { fail, readJson, requireUserId } from '$lib/server/api-utils';
import { requireObjectId } from '$lib/server/validation';

function id(url: URL): ReturnType<typeof requireObjectId> {
	return requireObjectId(url.pathname.split('/').filter(Boolean).at(-1), 'projectId');
}

export const GET: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);
		const project = await findProject(userId, id(url));
		return json({ project });
	} catch (error) {
		return fail(error);
	}
};

export const PATCH: RequestHandler = async (event) => {
	try {
		const userId = requireUserId(event.locals);
		const projectId = id(event.url);
		const body = await readJson(event.request);

		await updateProject(userId, projectId, {
			name: typeof body.name === 'string' ? requireName(body.name) : undefined,
			description: body.description as string | undefined,
			color: body.color as string | undefined,
			status: body.status === 'active' || body.status === 'archived' ? body.status : undefined,
			dueDate:
				body.dueDate === null
					? null
					: typeof body.dueDate === 'string'
						? new Date(body.dueDate)
						: undefined
		});
		const project = await findProject(userId, projectId);
		return json({ project });
	} catch (error) {
		return fail(error);
	}
};

function requireName(name: string): string {
	if (!name.trim()) throw new ApiError(400, 'name must not be empty');
	return name.trim();
}

export const DELETE: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);
		const projectId = id(url);
		const project = await findProject(userId, projectId);

		// Production-safe default: refuse to orphan tasks/time history.
		if (project.taskCounts.total > 0) {
			throw new ApiError(
				409,
				'Project still has tasks. Delete or move them first.'
			);
		}
		await deleteProject(userId, projectId);
		return json({ ok: true });
	} catch (error) {
		return fail(error);
	}
};
