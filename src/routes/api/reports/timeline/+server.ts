import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { productivityTimeline, type BucketUnit } from '$lib/server/repositories/reports';
import { fail, requireUserId } from '$lib/server/api-utils';
import { ValidationError } from '$lib/server/errors';

const BUCKETS: BucketUnit[] = ['day', 'week', 'month'];

export const GET: RequestHandler = async ({ locals, url }) => {
	try {
		const userId = requireUserId(locals);

		const from = new Date(url.searchParams.get('from') ?? '');
		const to = new Date(url.searchParams.get('to') ?? '');
		if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
			throw new ValidationError('from and to must be valid ISO dates');
		}

		const bucketParam = url.searchParams.get('bucket');
		const bucket = BUCKETS.includes(bucketParam as BucketUnit)
			? (bucketParam as BucketUnit)
			: 'day';

		const timezone =
			url.searchParams.get('timezone') ?? locals.user?.timezone ?? 'UTC';

		const timeline = await productivityTimeline(userId, { from, to }, bucket, timezone);
		return json({ bucket, timezone, timeline });
	} catch (error) {
		return fail(error);
	}
};
