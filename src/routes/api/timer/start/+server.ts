import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { startTimer } from '$lib/server/repositories/time-sessions';
import { fail, readJson, requireUserId } from '$lib/server/api-utils';
import { findTask } from '$lib/server/repositories/tasks';
import { requireObjectId } from '$lib/server/validation';

export const POST: RequestHandler = async (event) => {
	try {
		const userId = requireUserId(event.locals);
		const body = await readJson(event.request);
		const taskId = requireObjectId(body.taskId, 'taskId');
		await findTask(userId, taskId); // 404 if not owned
		const session = await startTimer(userId, taskId);
		return json({ session }, { status: 201 });
	} catch (error) {
		return fail(error);
	}
};
