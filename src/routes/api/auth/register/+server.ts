import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { register } from '$lib/server/auth';
import { fail, readJson } from '$lib/server/api-utils';

export const POST: RequestHandler = async (event) => {
	try {
		const body = await readJson(event.request);
		const user = await register(event.cookies, body, {
			userAgent: event.request.headers.get('user-agent'),
			ip: event.getClientAddress()
		});
		return json({ user }, { status: 201 });
	} catch (error) {
		return fail(error);
	}
};
