<script lang="ts">
	import { Button, Input, Label, Modal, Select, Textarea } from 'flowbite-svelte';
	import {
		TASK_PRIORITIES,
		TASK_STATUSES,
		type ApiProject,
		type ApiTask,
		type TaskPriority,
		type TaskStatus
	} from '$lib/types/api';

	export interface TaskFormData {
		title: string;
		description?: string;
		status: TaskStatus;
		priority: TaskPriority;
		projectId: string | null;
		dueDate: string | null;
		estimateMs: number | null;
	}

	interface Props {
		open: boolean;
		projects: ApiProject[];
		task?: ApiTask | null;
		fixedProjectId?: string | null;
		onsave: (existingId: string | null, data: TaskFormData) => void;
	}

	let {
		open = $bindable(false),
		projects,
		task = null,
		fixedProjectId = null,
		onsave
	}: Props = $props();

	let title = $state('');
	let description = $state('');
	let status = $state<TaskStatus>('todo');
	let priority = $state<TaskPriority>('medium');
	let projectId = $state<string>('');
	let dueDate = $state('');
	let estimateHours = $state('');

	$effect(() => {
		if (!open) return;
		title = task?.title ?? '';
		description = task?.description ?? '';
		status = task?.status ?? 'todo';
		priority = task?.priority ?? 'medium';
		projectId = fixedProjectId || task?.projectId || '';
		dueDate = task?.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : '';
		estimateHours = task?.estimateMs ? String(task.estimateMs / 3_600_000) : '';
	});

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const data: TaskFormData = {
			title: title.trim(),
			description: description.trim() || undefined,
			status,
			priority,
			projectId: fixedProjectId !== null ? fixedProjectId : projectId || null,
			dueDate: dueDate ? new Date(dueDate + 'T12:00:00Z').toISOString() : null,
			estimateMs: estimateHours ? Math.round(Number(estimateHours) * 3_600_000) : null
		};
		open = false;
		onsave(task?._id ?? null, data);
	}
</script>

<Modal bind:open title={task ? 'Edit task' : 'New task'} size="md">
	<form onsubmit={submit} class="flex flex-col gap-4">
		<div>
			<Label for="task-title" class="mb-2">Title</Label>
			<Input id="task-title" bind:value={title} required maxlength={200} placeholder="What needs to be done?" />
		</div>
		<div>
			<Label for="task-description" class="mb-2">Description <span class="font-normal text-gray-400">(optional)</span></Label>
			<Textarea id="task-description" rows={3} bind:value={description} />
		</div>
		{#if fixedProjectId === null && projects.length > 0}
			<div>
				<Label for="task-project" class="mb-2">Project</Label>
				<Select id="task-project" bind:value={projectId}>
					<option value="">No project</option>
					{#each projects as p (p._id)}
						<option value={p._id}>{p.name}</option>
					{/each}
				</Select>
			</div>
		{/if}
		<div class="grid grid-cols-2 gap-4">
			<div>
				<Label for="task-status" class="mb-2">Status</Label>
				<Select id="task-status" bind:value={status}>
					{#each TASK_STATUSES as s}<option value={s}>{s.replace('_', ' ')}</option>{/each}
				</Select>
			</div>
			<div>
				<Label for="task-priority" class="mb-2">Priority</Label>
				<Select id="task-priority" bind:value={priority}>
					{#each TASK_PRIORITIES as p}<option value={p}>{p}</option>{/each}
				</Select>
			</div>
		</div>
		<div class="grid grid-cols-2 gap-4">
			<div>
				<Label for="task-due" class="mb-2">Due date <span class="font-normal text-gray-400">(optional)</span></Label>
				<Input id="task-due" type="date" bind:value={dueDate} />
			</div>
			<div>
				<Label for="task-estimate" class="mb-2">Estimate (hours)</Label>
				<Input id="task-estimate" type="number" min="0" step="0.25" bind:value={estimateHours} />
			</div>
		</div>
		<div class="flex justify-end gap-2">
			<Button color="light" type="button" onclick={() => (open = false)}>Cancel</Button>
			<Button type="submit">{task ? 'Save changes' : 'Create task'}</Button>
		</div>
	</form>
</Modal>
