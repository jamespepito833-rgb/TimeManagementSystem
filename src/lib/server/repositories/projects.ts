import { ObjectId, type WithId } from 'mongodb';
import { getDb } from '$lib/server/db';
import { COLLECTIONS } from '$lib/server/collections';
import { NotFoundError } from '$lib/server/errors';
import { isDuplicateKeyError } from '$lib/server/repositories/users';
import { ConflictError } from '$lib/server/errors';
import type { Project, ProjectStatus } from '$lib/server/models';

type ProjectDoc = WithId<Project>;

function projects() {
	return getDb().then((db) => db.collection<Project>(COLLECTIONS.projects));
}

export interface CreateProjectInput {
	userId: ObjectId;
	name: string;
	description?: string;
	color?: string;
	dueDate?: Date;
}

export async function createProject(input: CreateProjectInput): Promise<ProjectDoc> {
	const now = new Date();
	try {
		const result = await projects().then((c) =>
			c.insertOne({
				userId: input.userId,
				name: input.name.trim(),
				description: input.description,
				color: input.color,
				status: 'active',
				dueDate: input.dueDate,
				totalTrackedMs: 0,
				taskCounts: { total: 0, completed: 0 },
				createdAt: now,
				updatedAt: now
			})
		);
		return {
			_id: result.insertedId,
			status: 'active',
			totalTrackedMs: 0,
			taskCounts: { total: 0, completed: 0 },
			createdAt: now,
			updatedAt: now,
			...input
		};
	} catch (error) {
		if (await isDuplicateKeyError(error)) {
			throw new ConflictError('A project with this name already exists');
		}
		throw error;
	}
}

export async function listProjects(
	userId: ObjectId,
	options?: { status?: ProjectStatus }
): Promise<ProjectDoc[]> {
	return projects()
		.then((c) =>
			c
				.find({ userId, ...(options?.status ? { status: options.status } : {}) })
				.sort({ createdAt: -1 })
				.toArray()
		);
}

export async function findProject(userId: ObjectId, id: ObjectId): Promise<ProjectDoc> {
	const project = await projects().then((c) => c.findOne({ _id: id, userId }));
	if (!project) throw new NotFoundError('Project not found');
	return project;
}

export interface UpdateProjectInput {
	name?: string;
	description?: string;
	color?: string;
	dueDate?: Date | null;
	status?: ProjectStatus;
}

export async function updateProject(
	userId: ObjectId,
	id: ObjectId,
	patch: UpdateProjectInput
): Promise<void> {
	const set: Record<string, unknown> = { updatedAt: new Date() };

	const { name, description, color, dueDate, status } = patch;
	if (name !== undefined) set.name = name;
	if (description !== undefined) set.description = description;
	if (color !== undefined) set.color = color;
	if (status !== undefined) set.status = status;
	if (dueDate !== undefined && dueDate !== null) set.dueDate = dueDate;

	const result = await projects().then((c) =>
		c.updateOne(
			{ _id: id, userId },
			{
				...(Object.keys(set).length ? { $set: set } : {}),
				...(dueDate === null ? { $unset: { dueDate: '' } } : {})
			}
		)
	);
	if (result.matchedCount === 0) throw new NotFoundError('Project not found');
}

export async function deleteProject(userId: ObjectId, id: ObjectId): Promise<void> {
	const result = await projects().then((c) =>
		c.deleteOne({ _id: id, userId })
	);
	if (result.deletedCount === 0) throw new NotFoundError('Project not found');
}

export async function addTrackedMs(projectId: ObjectId, ms: number): Promise<void> {
	await projects().then((c) =>
		c.updateOne(
			{ _id: projectId },
			{ $inc: { totalTrackedMs: ms }, $set: { updatedAt: new Date() } }
		)
	);
}

/** Adjusts the denormalized task counters. */
export async function adjustTaskCounts(
	projectId: ObjectId,
	totalDelta: number,
	completedDelta: number
): Promise<void> {
	await projects().then((c) =>
		c.updateOne(
			{ _id: projectId },
			{
				$inc: {
					'taskCounts.total': totalDelta,
					'taskCounts.completed': completedDelta
				},
				$set: { updatedAt: new Date() }
			}
		)
	);
}
