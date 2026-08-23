import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { markAllNotificationsRead } from '$lib/server/repositories/notifications';
import { fail, requireUserId } from '$lib/server/api-utils';

export const POST: RequestHandler = async ({ locals }) => {
	try {
		const userId = requireUserId(locals);
		const modified = await markAllNotificationsRead(userId);
		return json({ modified });
	} catch (error) {
		return fail(error);
	}
};
