/** JSON-serialized shapes returned by the REST API (ids are strings, dates ISO). */

export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'done' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ProjectStatus = 'active' | 'archived';
export type TimerStatus = 'running' | 'paused' | 'stopped';

export interface ApiProject {
	_id: string;
	userId: string;
	name: string;
	description?: string | null;
	color?: string | null;
	status: ProjectStatus;
	dueDate?: string | null;
	totalTrackedMs: number;
	taskCounts: { total: number; completed: number };
	createdAt: string;
	updatedAt: string;
}

export interface ApiTask {
	_id: string;
	userId: string;
	projectId: string | null;
	title: string;
	description?: string | null;
	status: TaskStatus;
	priority: TaskPriority;
	dueDate?: string | null;
	estimateMs?: number | null;
	timeSpentMs: number;
	activeSessionId: string | null;
	completedAt?: string | null;
	statusHistory: Array<{ from: TaskStatus | null; to: TaskStatus; at: string }>;
	tags?: string[] | null;
	order: number;
	createdAt: string;
	updatedAt: string;
}

export interface ApiTimeSegment {
	startedAt: string;
	endedAt: string | null;
	durationMs: number;
}

export interface ApiTimeSession {
	_id: string;
	userId: string;
	taskId: string;
	projectId: string | null;
	status: TimerStatus;
	startedAt: string;
	endedAt?: string | null;
	segments: ApiTimeSegment[];
	elapsedMs: number;
	note?: string | null;
	source: 'manual' | 'timer';
	createdAt: string;
	updatedAt: string;
}

export const TASK_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'done', 'cancelled'];
export const TASK_PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

type BadgeColor = 'gray' | 'blue' | 'purple' | 'green' | 'red' | 'yellow' | 'orange';

export const STATUS_COLORS: Record<TaskStatus, BadgeColor> = {
	todo: 'gray',
	in_progress: 'blue',
	in_review: 'purple',
	done: 'green',
	cancelled: 'red'
};

export const PRIORITY_COLORS: Record<TaskPriority, BadgeColor> = {
	low: 'gray',
	medium: 'yellow',
	high: 'orange',
	urgent: 'red'
};
