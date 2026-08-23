import { ObjectId, type WithId } from 'mongodb';
import { getDb } from '$lib/server/db';
import { COLLECTIONS } from '$lib/server/collections';
import type { AuthSession } from '$lib/server/models';

type AuthSessionDoc = WithId<AuthSession>;

function sessions() {
	return getDb().then((db) => db.collection<AuthSession>(COLLECTIONS.authSessions));
}

export interface CreateAuthSessionInput {
	userId: ObjectId;
	tokenHash: string;
	expiresAt: Date;
	userAgent?: string;
	ipAddress?: string;
}

export async function createAuthSession(input: CreateAuthSessionInput): Promise<ObjectId> {
	const now = new Date();
	const result = await sessions().then((c) =>
		c.insertOne({
			userId: input.userId,
			tokenHash: input.tokenHash,
			expiresAt: input.expiresAt,
			userAgent: input.userAgent,
			ipAddress: input.ipAddress,
			createdAt: now,
			lastUsedAt: now
		})
	);
	return result.insertedId;
}

export async function findAuthSessionByToken(tokenHash: string): Promise<AuthSessionDoc | null> {
	return sessions().then((c) =>
		c.findOne({ tokenHash, expiresAt: { $gt: new Date() } })
	);
}

export async function touchAuthSession(id: ObjectId): Promise<void> {
	await sessions().then((c) =>
		c.updateOne({ _id: id }, { $set: { lastUsedAt: new Date() } })
	);
}

export async function revokeAuthSession(id: ObjectId): Promise<void> {
	await sessions().then((c) => c.deleteOne({ _id: id }));
}

export async function revokeAllSessionsForUser(userId: ObjectId): Promise<number> {
	const result = await sessions().then((c) => c.deleteMany({ userId }));
	return result.deletedCount;
}
