import { createHash, randomBytes } from 'node:crypto';
import { ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import { dev } from '$app/environment';
import type { Cookies } from '@sveltejs/kit';
import type { WithId } from 'mongodb';
import {
	createAuthSession,
	findAuthSessionByToken,
	revokeAuthSession
} from '$lib/server/repositories/auth-sessions';
import {
	createUser,
	findActiveUser,
	findUserByEmail,
	findUserByUsername
} from '$lib/server/repositories/users';
import { ApiError, ValidationError } from '$lib/server/errors';
import {
	requireEmail,
	requirePassword,
	requireString
} from '$lib/server/validation';
import type { User } from '$lib/server/models';

export const SESSION_COOKIE = 'tms_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export interface PublicUser {
	id: string;
	email: string;
	username: string;
	displayName?: string;
	timezone: string;
}

export function toPublicUser(user: WithId<User>): PublicUser {
	return {
		id: user._id.toString(),
		email: user.email,
		username: user.username,
		displayName: user.displayName,
		timezone: user.timezone
	};
}

async function issueSession(
	cookies: Cookies,
	userId: ObjectId,
	meta?: { userAgent?: string | null; ip?: string | null }
): Promise<void> {
	const token = randomBytes(32).toString('hex');
	await createAuthSession({
		userId,
		tokenHash: hashToken(token),
		expiresAt: new Date(Date.now() + SESSION_TTL_MS),
		userAgent: meta?.userAgent ?? undefined,
		ipAddress: meta?.ip ?? undefined
	});

	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		maxAge: SESSION_TTL_MS / 1000
	});
}

const IANA_TZ_RE = /^[A-Za-z_+-]+\/[A-Za-z_+-]+$/;

export interface RegisterInput {
	email?: unknown;
	username?: unknown;
	password?: unknown;
	timezone?: unknown;
}

export async function register(
	cookies: Cookies,
	input: RegisterInput,
	meta?: { userAgent?: string | null; ip?: string | null }
): Promise<PublicUser> {
	const email = requireEmail(input.email);
	const username = requireString(input.username, 'username', 3, 32);
	if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
		throw new ValidationError('username may only contain letters, digits, - and _');
	}
	const password = requirePassword(input.password);

	let timezone = 'UTC';
	if (input.timezone !== undefined) {
		timezone = requireString(input.timezone, 'timezone', 1, 64);
		if (!IANA_TZ_RE.test(timezone)) {
			throw new ValidationError('timezone must be an IANA zone like "Europe/Berlin"');
		}
	}

	const user = await createUser({
		email,
		username,
		passwordHash: await bcrypt.hash(password, 10),
		timezone
	});
	await issueSession(cookies, user._id, meta);
	return toPublicUser(user);
}

export async function login(
	cookies: Cookies,
	identifier: unknown,
	password: unknown,
	meta?: { userAgent?: string | null; ip?: string | null }
): Promise<PublicUser> {
	const id = String(identifier ?? '').trim().toLowerCase();
	const pass = String(password ?? '');
	if (!id || !pass) throw new ApiError(400, 'identifier and password are required');

	const user = (await findUserByEmail(id)) ?? (await findUserByUsername(id));
	// Same response whether the account exists or the password is wrong.
	const ok = user ? await bcrypt.compare(pass, user.passwordHash) : false;
	if (!ok || !user || !user.isActive) throw new ApiError(401, 'Invalid credentials');

	await issueSession(cookies, user._id, meta);
	return toPublicUser(user);
}

/** Resolves the session cookie into a user, or null. Used by hooks.server.ts. */
export async function resolveSessionUser(token: string | undefined): Promise<PublicUser | null> {
	if (!token) return null;
	try {
		const session = await findAuthSessionByToken(hashToken(token));
		if (!session) return null;
		const user = await findActiveUser(session.userId);
		return toPublicUser(user);
	} catch {
		return null;
	}
}

export async function logout(cookies: Cookies): Promise<void> {
	const token = cookies.get(SESSION_COOKIE);
	if (token) {
		try {
			const session = await findAuthSessionByToken(hashToken(token));
			if (session) await revokeAuthSession(session._id);
		} catch {
			// best-effort; clear the cookie regardless
		}
	}
	cookies.delete(SESSION_COOKIE, { path: '/' });
}
