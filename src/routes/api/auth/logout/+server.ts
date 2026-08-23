import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { logout } from '$lib/server/auth';
import { fail } from '$lib/server/api-utils';

export const POST: RequestHandler = async (event) => {
	try {
		await logout(event.cookies);
		return json({ ok: true });
	} catch (error) {
		return fail(error);
	}
};
