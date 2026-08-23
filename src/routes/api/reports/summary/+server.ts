import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	breakdownByProject,
	totalsInRange
} from '$lib/server/repositories/reports';
import { fail, requireUserId } from '$lib/server/api-utils';
import { ValidationError } from '$lib/server/errors';

export const GET: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);

		const from = new Date(url.searchParams.get('from') ?? '');
		const to = new Date(url.searchParams.get('to') ?? '');
		if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
			throw new ValidationError('from and to must be valid ISO dates');
		}

		const [totals, byProject] = await Promise.all([
			totalsInRange(userId, { from, to }),
			breakdownByProject(userId, { from, to })
		]);
		return json({ totals, byProject });
	} catch (error) {
		return fail(error);
	}
};
