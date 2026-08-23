import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { markNotificationRead } from '$lib/server/repositories/notifications';
import { fail, requireUserId } from '$lib/server/api-utils';
import { requireObjectId } from '$lib/server/validation';

export const POST: RequestHandler = async ({ locals, params }) => {
	try {
		const userId = requireUserId(locals);
		const id = requireObjectId(params.notificationId, 'notificationId');
		await markNotificationRead(userId, id);
		return json({ ok: true });
	} catch (error) {
		return fail(error);
	}
};
