import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createProject, listProjects } from '$lib/server/repositories/projects';
import { fail, readJson, requireUserId } from '$lib/server/api-utils';
import { PROJECT_STATUSES, type ProjectStatus } from '$lib/server/models';
import { optionalEnum, optionalString, requireString } from '$lib/server/validation';

export const GET: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);
		const status = optionalEnum(url.searchParams.get('status'), PROJECT_STATUSES, 'status');
		const projects = await listProjects(userId, { status: status as ProjectStatus | undefined });
		return json({ projects });
	} catch (error) {
		return fail(error);
	}
};

export const POST: RequestHandler = async (event) => {
	try {
		const userId = requireUserId(event.locals);
		const body = await readJson(event.request);
		const project = await createProject({
			userId,
			name: requireString(body.name, 'name', 1, 100),
			description: optionalString(body.description, 'description', 5000),
			color: optionalString(body.color, 'color', 20),
			dueDate: undefined
		});
		return json({ project }, { status: 201 });
	} catch (error) {
		return fail(error);
	}
};
