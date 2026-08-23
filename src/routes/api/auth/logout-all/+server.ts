import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { SESSION_COOKIE } from '$lib/server/auth';
import { revokeAllSessionsForUser } from '$lib/server/repositories/auth-sessions';

/** Revokes every session for the current user ("log out on all devices"). */
export const POST: RequestHandler = async (event) => {
	try {
		const userId = event.locals.user?.id;
		if (userId) {
			await revokeAllSessionsForUser(userId);
		}
		event.cookies.delete(SESSION_COOKIE, { path: '/' });
		return json({ ok: true });
	} catch (error) {
		console.error('[logout-all]', error);
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};
