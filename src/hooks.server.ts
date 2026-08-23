import type { Handle } from '@sveltejs/kit';
import { ObjectId } from 'mongodb';
import { SESSION_COOKIE, resolveSessionUser } from '$lib/server/auth';

export const handle: Handle = async ({ event, resolve }) => {
	try {
		const user = await resolveSessionUser(event.cookies.get(SESSION_COOKIE));
		if (user) {
			event.locals.user = {
				id: new ObjectId(user.id),
				email: user.email,
				username: user.username,
				timezone: user.timezone
			};
		}
	} catch {
		// DB unavailable: treat as anonymous rather than failing every request
	}

	return resolve(event);
};
