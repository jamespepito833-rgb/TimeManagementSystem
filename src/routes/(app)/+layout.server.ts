import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(302, '/login');

	// ObjectId is not serializable across the server/client boundary — send primitives
	return {
		user: {
			id: locals.user.id.toString(),
			email: locals.user.email,
			username: locals.user.username,
			timezone: locals.user.timezone
		}
	};
};
