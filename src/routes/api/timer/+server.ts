import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getActiveTimer, liveElapsedMs } from '$lib/server/repositories/time-sessions';
import { fail, requireUserId } from '$lib/server/api-utils';

/** Returns the caller's active timer (running/paused), if any. */
export const GET: RequestHandler = async ({ locals }) => {
	try {
		const userId = requireUserId(locals);
		const session = await getActiveTimer(userId);
		return json({
			session,
			liveElapsedMs: session ? liveElapsedMs(session) : null
		});
	} catch (error) {
		return fail(error);
	}
};
