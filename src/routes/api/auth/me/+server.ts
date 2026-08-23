import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { fail, requireUserId } from '$lib/server/api-utils';

export const GET: RequestHandler = async ({ locals }) => {
	try {
		requireUserId(locals);
		return json({ user: locals.user });
	} catch (error) {
		return fail(error);
	}
};
