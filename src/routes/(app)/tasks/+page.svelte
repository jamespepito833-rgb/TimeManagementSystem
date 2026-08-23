<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, Card, Spinner } from 'flowbite-svelte';
	import { PlusOutline } from 'flowbite-svelte-icons';
	import { api } from '$lib/client-api';
	import type { ApiProject, ApiTask, ApiTimeSession } from '$lib/types/api';
	import TaskTable from '$lib/components/tasks/TaskTable.svelte';
	import TaskModal, { type TaskFormData } from '$lib/components/tasks/TaskModal.svelte';

	let tasks = $state<ApiTask[]>([]);
	let projects = $state<ApiProject[]>([]);
	let activeSession = $state<ApiTimeSession | null>(null);
	let loading = $state(true);
	let error = $state('');
	let busy = $state(false);

	let modalOpen = $state(false);
	let editingTask = $state<ApiTask | null>(null);

	const projectById = $derived(new Map(projects.map((p) => [p._id, p.name])));
	const projectName = (id: string | null) => (id ? (projectById.get(id) ?? 'â€”') : 'No project');

	async function load() {
		loading = true;
		error = '';
		try {
			const [taskRes, projRes, timerRes] = await Promise.all([
				api.get<{ tasks: ApiTask[] }>('/api/tasks?limit=200'),
				api.get<{ projects: ApiProject[] }>('/api/projects'),
				api.get<{ session: ApiTimeSession | null }>('/api/timer')
			]);
			tasks = taskRes.tasks;
			projects = projRes.projects;
			activeSession = timerRes.session;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load tasks';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function saveTask(existingId: string | null, data: TaskFormData) {
		busy = true;
		try {
			if (existingId) await api.patch(`/api/tasks/${existingId}`, data);
			else await api.post('/api/tasks', data);
			await load();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to save task';
		} finally {
			busy = false;
		}
	}

	async function removeTask(task: ApiTask) {
		if (!confirm(`Delete "${task.title}"?`)) return;
		busy = true;
		try {
			await api.del(`/api/tasks/${task._id}`);
			await load();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to delete task';
		} finally {
			busy = false;
		}
	}

	async function startTimer(task: ApiTask) {
		busy = true;
		error = '';
		try {
			const res = await api.post<{ session: ApiTimeSession }>('/api/timer/start', { taskId: task._id });
			activeSession = res.session;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to start timer';
			await load();
		} finally {
			busy = false;
		}
	}

	async function timerAction(action: 'pause' | 'resume' | 'stop') {
		busy = true;
		try {
			const res = await api.post<{ session: ApiTimeSession | null }>(`/api/timer/${action}`);
			if (action === 'stop') {
				activeSession = null;
				await load();
			} else {
				activeSession = res.session;
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Timer action failed';
			await load();
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Tasks â€” Time Management</title></svelte:head>

<div class="mx-auto max-w-6xl">
	<div class="mb-5 flex items-center justify-between">
		<h1 class="text-2xl font-bold text-gray-900 dark:text-white">All tasks</h1>
		<Button onclick={() => { editingTask = null; modalOpen = true; }}>
			<PlusOutline class="mr-2 h-4 w-4" /> New task
		</Button>
	</div>

	{#if error}<p class="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">{error}</p>{/if}

	{#if loading}
		<div class="flex justify-center py-16"><Spinner size="8" /></div>
	{:else}
		<Card class="dark:bg-gray-800">
			<div class="p-4">
				<TaskTable
					{tasks}
					{activeSession}
					{busy}
					showProject
					projectName={projectName}
					onstart={startTimer}
					onpause={() => timerAction('pause')}
					onresume={() => timerAction('resume')}
					onstop={() => timerAction('stop')}
					onedit={(t) => { editingTask = t; modalOpen = true; }}
					ondelete={removeTask}
				/>
			</div>
		</Card>

		<TaskModal bind:open={modalOpen} {projects} task={editingTask} fixedProjectId={null} onsave={saveTask} />
	{/if}
</div>

