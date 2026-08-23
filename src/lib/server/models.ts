import type { ObjectId } from 'mongodb';

export const TASK_STATUSES = ['todo', 'in_progress', 'in_review', 'done', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const PROJECT_STATUSES = ['active', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const TIMER_STATUSES = ['running', 'paused', 'stopped'] as const;
export type TimerStatus = (typeof TIMER_STATUSES)[number];

export const NOTIFICATION_TYPES = [
	'task_due_soon',
	'task_overdue',
	'task_completed',
	'timer_reminder',
	'daily_goal_reached'
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface UserSettings {
	theme?: 'light' | 'dark' | 'system';
	notificationsEnabled?: boolean;
	weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

export interface User {
	email: string;
	username: string;
	passwordHash: string;
	displayName?: string;
	avatarUrl?: string;
	timezone: string;
	defaultDailyGoalMs?: number;
	settings: UserSettings;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

export interface AuthSession {
	userId: ObjectId;
	tokenHash: string;
	userAgent?: string;
	ipAddress?: string;
	expiresAt: Date;
	createdAt: Date;
	lastUsedAt: Date;
}

export interface ProjectTaskCounts {
	total: number;
	completed: number;
}

export interface Project {
	userId: ObjectId;
	name: string;
	description?: string;
	color?: string;
	status: ProjectStatus;
	dueDate?: Date;
	totalTrackedMs: number;
	taskCounts: ProjectTaskCounts;
	createdAt: Date;
	updatedAt: Date;
}

export interface TaskStatusChange {
	from: TaskStatus | null;
	to: TaskStatus;
	at: Date;
}

export interface Task {
	userId: ObjectId;
	projectId: ObjectId | null;
	title: string;
	description?: string;
	status: TaskStatus;
	priority: TaskPriority;
	dueDate?: Date;
	estimateMs?: number;
	timeSpentMs: number;
	activeSessionId: ObjectId | null;
	completedAt?: Date;
	statusHistory: TaskStatusChange[];
	tags?: string[];
	order: number;
	createdAt: Date;
	updatedAt: Date;
}

/** A continuous work interval. Exactly one open segment (`endedAt: null`) is
 *  allowed per session, and it must be the last element. */
export interface TimeSegment {
	startedAt: Date;
	endedAt: Date | null;
	durationMs: number;
}

export interface TimeSession {
	userId: ObjectId;
	taskId: ObjectId;
	projectId: ObjectId | null;
	status: TimerStatus;
	startedAt: Date;
	endedAt?: Date;
	segments: TimeSegment[];
	elapsedMs: number;
	note?: string;
	source: 'manual' | 'timer';
	createdAt: Date;
	updatedAt: Date;
}

export interface NotificationMeta {
	taskId?: ObjectId;
	projectId?: ObjectId;
}

export interface Notification {
	userId: ObjectId;
	type: NotificationType;
	title: string;
	body?: string;
	read: boolean;
	readAt?: Date;
	meta: NotificationMeta;
	createdAt: Date;
}
