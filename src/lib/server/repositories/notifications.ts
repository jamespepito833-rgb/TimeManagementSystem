import { ObjectId, type WithId } from 'mongodb';
import { getDb } from '$lib/server/db';
import { COLLECTIONS } from '$lib/server/collections';
import type { Notification, NotificationMeta, NotificationType } from '$lib/server/models';

type NotificationDoc = WithId<Notification>;

function notifications() {
	return getDb().then((db) => db.collection<Notification>(COLLECTIONS.notifications));
}

export interface CreateNotificationInput {
	userId: ObjectId;
	type: NotificationType;
	title: string;
	body?: string;
	meta?: NotificationMeta;
}

/** Creates a notification only if no identical unread one exists yet
 *  (prevents reminder spam when a scheduler runs frequently). */
export async function createNotification(
	input: CreateNotificationInput
): Promise<ObjectId | null> {
	const duplicate = await notifications().then((c) =>
		c.findOne({ userId: input.userId, type: input.type, read: false }, { projection: { _id: 1 } })
	);
	if (duplicate) return null;

	const result = await notifications().then((c) =>
		c.insertOne({
			userId: input.userId,
			type: input.type,
			title: input.title,
			body: input.body,
			read: false,
			readAt: undefined,
			meta: input.meta ?? {},
			createdAt: new Date()
		})
	);
	return result.insertedId;
}

export interface ListNotificationsFilter {
	unreadOnly?: boolean;
	limit?: number;
	skip?: number;
}

export async function listNotifications(
	userId: ObjectId,
	filter: ListNotificationsFilter = {}
): Promise<NotificationDoc[]> {
	return notifications()
		.then((c) =>
			c
				.find({ userId, ...(filter.unreadOnly ? { read: false } : {}) })
				.sort({ createdAt: -1 })
				.skip(filter.skip ?? 0)
				.limit(filter.limit ?? 50)
				.toArray()
		);
}

export async function countUnread(userId: ObjectId): Promise<number> {
	return notifications().then((c) => c.countDocuments({ userId, read: false }));
}

export async function markNotificationRead(userId: ObjectId, id: ObjectId): Promise<void> {
	await notifications().then((c) =>
		c.updateOne({ _id: id, userId }, { $set: { read: true, readAt: new Date() } })
	);
}

export async function markAllNotificationsRead(userId: ObjectId): Promise<number> {
	const result = await notifications().then((c) =>
		c.updateMany({ userId, read: false }, { $set: { read: true, readAt: new Date() } })
	);
	return result.modifiedCount;
}

export async function deleteReadOlderThan(userId: ObjectId, cutoff: Date): Promise<number> {
	const result = await notifications().then((c) =>
		c.deleteMany({ userId, read: true, createdAt: { $lt: cutoff } })
	);
	return result.deletedCount;
}
