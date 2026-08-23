import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	countUnread,
	listNotifications
} from '$lib/server/repositories/notifications';
import { fail, requireUserId } from '$lib/server/api-utils';

export const GET: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);
		const unreadOnly = url.searchParams.get('unread') === 'true';

		const [notifications, unread] = await Promise.all([
			listNotifications(userId, {
				unreadOnly,
				limit: Number(url.searchParams.get('limit')) || 50,
				skip: Number(url.searchParams.get('skip')) || 0
			}),
			countUnread(userId)
		]);
		return json({ notifications, unread });
	} catch (error) {
		return fail(error);
	}
};
