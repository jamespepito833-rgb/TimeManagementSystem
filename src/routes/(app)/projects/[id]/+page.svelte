<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { Badge, Breadcrumb, BreadcrumbItem, Button, Card, Spinner } from 'flowbite-svelte';
	import { HomeOutline, PlusOutline } from 'flowbite-svelte-icons';
	import { api, formatDate, formatMs } from '$lib/client-api';
	import type { ApiProject, ApiTask, ApiTimeSession } from '$lib/types/api';
	import TaskTable from '$lib/components/tasks/TaskTable.svelte';
	import TaskModal, { type TaskFormData } from '$lib/components/tasks/TaskModal.svelte';

	let projectId = $derived(page.params.id!);

	let project = $state<ApiProject | null>(null);
	let tasks = $state<ApiTask[]>([]);
	let activeSession = $state<ApiTimeSession | null>(null);
	let loading = $state(true);
	let error = $state('');
	let busy = $state(false);

	let modalOpen = $state(false);
	let editingTask = $state<ApiTask | null>(null);

	async function load() {
		loading = true;
		error = '';
		try {
			const [projRes, taskRes, timerRes] = await Promise.all([
				api.get<{ project: ApiProject }>(`/api/projects/${projectId}`),
				api.get<{ tasks: ApiTask[] }>(`/api/tasks?projectId=${projectId}&limit=200`),
				api.get<{ session: ApiTimeSession | null }>('/api/timer')
			]);
			project = projRes.project;
			tasks = taskRes.tasks;
			activeSession = timerRes.session;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load project';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function openCreate() {
		editingTask = null;
		modalOpen = true;
	}
	function openEdit(task: ApiTask) {
		editingTask = task;
		modalOpen = true;
	}

	async function saveTask(existingId: string | null, data: TaskFormData) {
		busy = true;
		try {
			if (existingId) {
				await api.patch(`/api/tasks/${existingId}`, data);
			} else {
				await api.post('/api/tasks', { ...data, projectId: projectId });
			}
			await load();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to save task';
		} finally {
			busy = false;
		}
	}

	async function removeTask(task: ApiTask) {
		if (!confirm(`Delete "${task.title}"? Its tracked time history will remain.`)) return;
		busy = true;
		try {
			await api.del(`/api/tasks/${task._id}`);
			tasks = tasks.filter((t) => t._id !== task._id);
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

<svelte:head><title>{project?.name ?? 'Project'} â€” Time Management</title></svelte:head>

<div class="mx-auto max-w-6xl">
	<Breadcrumb class="mb-4">
		<BreadcrumbItem href="/">
			{#snippet icon()}<HomeOutline class="h-4 w-4" />{/snippet}
			Home
		</BreadcrumbItem>
		<BreadcrumbItem href="/projects">Projects</BreadcrumbItem>
		<BreadcrumbItem>{project?.name ?? 'â€¦'}</BreadcrumbItem>
	</Breadcrumb>

	{#if error}<p class="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">{error}</p>{/if}

	{#if loading}
		<div class="flex justify-center py-16"><Spinner size="8" /></div>
	{:else if project}
		<div class="mb-5 flex flex-wrap items-start justify-between gap-3">
			<div>
				<h1 class="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
					<span class="inline-block h-3.5 w-3.5 rounded-full" style={`background:${project.color ?? '#9ca3af'}`}></span>
					{project.name}
					{#if project.status === 'archived'}<Badge color="gray">archived</Badge>{/if}
				</h1>
				<p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
					{project.taskCounts.completed}/{project.taskCounts.total} done Â·
					{formatMs(project.totalTrackedMs)} tracked Â·
					{#if project.dueDate}due {formatDate(project.dueDate)}{:else}no due date{/if}
				</p>
				{#if activeSession}
					<p class="mt-1 inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-300">
						<span class="relative flex h-2 w-2"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75"></span><span class="relative inline-flex h-2 w-2 rounded-full bg-green-600"></span></span>
						Timer {activeSession.status === 'running' ? 'running' : 'paused'} â€” {formatMs(activeSession.elapsedMs)} logged in this session
					</p>
				{/if}
			</div>
			<Button onclick={openCreate}><PlusOutline class="mr-2 h-4 w-4" /> New task</Button>
		</div>

		<Card class="dark:bg-gray-800">
			<div class="p-4">
				<TaskTable
					{tasks}
					{activeSession}
					{busy}
					onstart={startTimer}
					onpause={() => timerAction('pause')}
					onresume={() => timerAction('resume')}
					onstop={() => timerAction('stop')}
					onedit={openEdit}
					ondelete={removeTask}
				/>
			</div>
		</Card>

		<TaskModal bind:open={modalOpen} projects={[project]} task={editingTask} fixedProjectId={projectId} onsave={saveTask} />
	{/if}
</div>

