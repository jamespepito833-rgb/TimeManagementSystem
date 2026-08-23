import { json } from '@sveltejs/kit';
import { ObjectId } from 'mongodb';
import { ApiError, ConflictError, NotFoundError, ValidationError } from '$lib/server/errors';

/** Maps data-layer errors to HTTP responses; unexpected errors become 500. */
export function fail(error: unknown) {
	if (error instanceof ValidationError) return json({ error: error.message }, { status: 400 });
	if (error instanceof NotFoundError) return json({ error: error.message }, { status: 404 });
	if (error instanceof ConflictError) return json({ error: error.message }, { status: 409 });
	if (error instanceof ApiError) return json({ error: error.message }, { status: error.status });

	console.error('[api] unhandled error:', error);
	return json({ error: 'Internal server error' }, { status: 500 });
}

export function requireUserId(locals: App.Locals): ObjectId {
	if (!locals.user) throw new ApiError(401, 'Authentication required');
	return locals.user.id;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
	try {
		const body = await request.json();
		if (body === null || typeof body !== 'object' || Array.isArray(body)) {
			throw new ValidationError('Request body must be a JSON object');
		}
		return body as Record<string, unknown>;
	} catch (error) {
		if (error instanceof ValidationError) throw error;
		throw new ValidationError('Request body must be valid JSON');
	}
}
