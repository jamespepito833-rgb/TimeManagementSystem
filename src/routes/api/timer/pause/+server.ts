import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { pauseTimer, requireActiveSession } from '$lib/server/repositories/time-sessions';
import { fail, requireUserId } from '$lib/server/api-utils';

export const POST: RequestHandler = async ({ locals }) => {
	try {
		const userId = requireUserId(locals);
		const active = await requireActiveSession(userId, 'running');
		const session = await pauseTimer(userId, active._id);
		return json({ session });
	} catch (error) {
		return fail(error);
	}
};
