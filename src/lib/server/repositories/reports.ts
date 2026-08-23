import { ObjectId } from 'mongodb';
import { getDb } from '$lib/server/db';
import { COLLECTIONS } from '$lib/server/collections';

/**
 * Productivity reports. All aggregations run against `time_sessions`, which is
 * indexed on {userId, startedAt} and carries denormalized projectId — so every
 * query below is a single-collection scan with no $lookup.
 *
 * Bucketing uses $dateToString (MongoDB >= 3.7) rather than $dateTruncate
 * (>= 5.0) so it works on older local installs.
 */

export type BucketUnit = 'day' | 'week' | 'month';

const BUCKET_FORMATS: Record<BucketUnit, string> = {
	day: '%Y-%m-%d',
	week: '%G-W%V', // ISO year-week, sorts correctly as a string
	month: '%Y-%m'
};

export interface TimelinePoint {
	/** e.g. "2026-08-23", "2026-W34", "2026-08" */
	periodStart: string;
	totalMs: number;
	sessions: number;
}

export interface ProjectBreakdownEntry {
	projectId: ObjectId | null;
	totalMs: number;
	sessions: number;
}

export interface Totals {
	totalMs: number;
	sessions: number;
}

interface RangeFilter {
	from: Date;
	to: Date; // exclusive upper bound
}

function matchStopped(userId: ObjectId, range: RangeFilter) {
	return {
		userId,
		status: 'stopped' as const,
		startedAt: { $gte: range.from, $lt: range.to }
	};
}

/** Daily/weekly/monthly tracked-time timeline, bucketed in the user's timezone. */
export async function productivityTimeline(
	userId: ObjectId,
	range: RangeFilter,
	unit: BucketUnit,
	timezone: string
): Promise<TimelinePoint[]> {
	const db = await getDb();
	return db
		.collection(COLLECTIONS.timeSessions)
		.aggregate<TimelinePoint>([
			{ $match: matchStopped(userId, range) },
			{
				$group: {
					_id: {
						$dateToString: {
							date: '$startedAt',
							format: BUCKET_FORMATS[unit],
							timezone
						}
					},
					totalMs: { $sum: '$elapsedMs' },
					sessions: { $sum: 1 }
				}
			},
			{ $project: { _id: 0, periodStart: '$_id', totalMs: 1, sessions: 1 } },
			{ $sort: { periodStart: 1 as const } }
		])
		.toArray();
}

/** Tracked time grouped by project (null = standalone tasks). */
export async function breakdownByProject(
	userId: ObjectId,
	range: RangeFilter
): Promise<ProjectBreakdownEntry[]> {
	const db = await getDb();
	return db
		.collection(COLLECTIONS.timeSessions)
		.aggregate<ProjectBreakdownEntry>([
			{ $match: matchStopped(userId, range) },
			{
				$group: {
					_id: '$projectId',
					totalMs: { $sum: '$elapsedMs' },
					sessions: { $sum: 1 }
				}
			},
			{
				$project: {
					_id: 0,
					projectId: '$_id',
					totalMs: 1,
					sessions: 1
				}
			},
			{ $sort: { totalMs: -1 as const } }
		])
		.toArray();
}

/** Overall totals for a period — used for daily-goal progress etc. */
export async function totalsInRange(userId: ObjectId, range: RangeFilter): Promise<Totals> {
	const db = await getDb();
	const [result] = await db
		.collection(COLLECTIONS.timeSessions)
		.aggregate<{ totalMs: number; sessions: number }>([
			{ $match: matchStopped(userId, range) },
			{
				$group: {
					_id: null,
					totalMs: { $sum: '$elapsedMs' },
					sessions: { $sum: 1 }
				}
			}
		])
		.toArray();
	return result ?? { totalMs: 0, sessions: 0 };
}
