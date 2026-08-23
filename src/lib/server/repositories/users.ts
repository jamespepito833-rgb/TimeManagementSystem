import { ObjectId, type WithId } from 'mongodb';
import { getDb } from '$lib/server/db';
import { COLLECTIONS } from '$lib/server/collections';
import { ConflictError, NotFoundError } from '$lib/server/errors';
import type { User, UserSettings } from '$lib/server/models';

type UserDoc = WithId<User>;

function users() {
	return getDb().then((db) => db.collection<User>(COLLECTIONS.users));
}

export async function isDuplicateKeyError(error: unknown): Promise<boolean> {
	return (error as { code?: number })?.code === 11000;
}

export interface CreateUserInput {
	email: string;
	username: string;
	passwordHash: string;
	displayName?: string;
	timezone: string;
	defaultDailyGoalMs?: number;
}

export async function createUser(input: CreateUserInput): Promise<UserDoc> {
	const now = new Date();
	try {
		const result = await users().then((c) =>
			c.insertOne({
				email: input.email.trim().toLowerCase(),
				username: input.username.trim(),
				passwordHash: input.passwordHash,
				displayName: input.displayName,
				timezone: input.timezone,
				defaultDailyGoalMs: input.defaultDailyGoalMs,
				settings: {},
				isActive: true,
				createdAt: now,
				updatedAt: now
			})
		);
		return { _id: result.insertedId, settings: {}, isActive: true, createdAt: now, updatedAt: now, ...input };
	} catch (error) {
		if (await isDuplicateKeyError(error)) {
			throw new ConflictError('Email or username already in use');
		}
		throw error;
	}
}

export async function findUserByEmail(email: string): Promise<UserDoc | null> {
	return users().then((c) => c.findOne({ email: email.trim().toLowerCase() }));
}

export async function findUserByUsername(username: string): Promise<UserDoc | null> {
	return users().then((c) => c.findOne({ username: username.trim() }));
}

export async function findUserById(id: ObjectId): Promise<UserDoc | null> {
	return users().then((c) => c.findOne({ _id: id }));
}

/** Returns the user only if the account exists and is active. */
export async function findActiveUser(id: ObjectId): Promise<UserDoc> {
	const user = await findUserById(id);
	if (!user || !user.isActive) throw new NotFoundError('User not found');
	return user;
}

export async function updateUserSettings(
	id: ObjectId,
	patch: Partial<UserSettings>
): Promise<void> {
	await users().then((c) =>
		c.updateOne({ _id: id }, [
			{
				$set: {
					settings: { $mergeObjects: ['$settings', patch] },
					updatedAt: new Date()
				}
			}
		])
	);
}

export async function updateUserTimezone(id: ObjectId, timezone: string): Promise<void> {
	await users().then((c) =>
		c.updateOne({ _id: id }, { $set: { timezone, updatedAt: new Date() } })
	);
}
