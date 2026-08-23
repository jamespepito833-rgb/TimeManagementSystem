import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { login } from '$lib/server/auth';
import { fail, readJson } from '$lib/server/api-utils';

export const POST: RequestHandler = async (event) => {
	try {
		const body = await readJson(event.request);
		const user = await login(
			event.cookies,
			body.identifier,
			body.password,
			{
				userAgent: event.request.headers.get('user-agent'),
				ip: event.getClientAddress()
			}
		);
		return json({ user });
	} catch (error) {
		return fail(error);
	}
};
