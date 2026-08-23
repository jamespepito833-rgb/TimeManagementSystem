<script lang="ts">
	import { Badge, Button, Table, TableBody, TableBodyCell, TableHead, TableHeadCell } from 'flowbite-svelte';
	import {
		PlaySolid,
		PauseSolid,
		StopSolid,
		PenSolid,
		TrashBinSolid
	} from 'flowbite-svelte-icons';
	import {
		PRIORITY_COLORS,
		STATUS_COLORS,
		type ApiTask,
		type ApiTimeSession
	} from '$lib/types/api';
	import { formatDate, formatMs } from '$lib/client-api';

	interface Props {
		tasks: ApiTask[];
		activeSession: ApiTimeSession | null;
		showProject?: boolean;
		projectName?: (projectId: string | null) => string;
		busy?: boolean;
		onstart: (task: ApiTask) => void | Promise<void>;
		onpause: () => void | Promise<void>;
		onresume: () => void | Promise<void>;
		onstop: () => void | Promise<void>;
		onedit: (task: ApiTask) => void;
		ondelete: (task: ApiTask) => void | Promise<void>;
	}

	let {
		tasks,
		activeSession,
		showProject = false,
		projectName = () => '',
		busy = false,
		onstart,
		onpause,
		onresume,
		onstop,
		onedit,
		ondelete
	}: Props = $props();

	let now = $state(Date.now());
	$effect(() => {
		if (!activeSession || activeSession.status !== 'running') return;
		const interval = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(interval);
	});

	function liveElapsed(session: ApiTimeSession): number {
		if (session.status !== 'running') return session.elapsedMs;
		const last = session.segments[session.segments.length - 1];
		return session.elapsedMs + Math.max(0, now - new Date(last.startedAt).getTime());
	}

	function timerStateFor(task: ApiTask): 'idle' | 'mine-running' | 'mine-paused' {
		if (!activeSession || activeSession.taskId !== task._id) return 'idle';
		return activeSession.status === 'running' ? 'mine-running' : 'mine-paused';
	}
</script>

<div class="overflow-x-auto">
<Table hoverable>
	<TableHead>
		<TableHeadCell>Task</TableHeadCell>
		<TableHeadCell>Status</TableHeadCell>
		<TableHeadCell>Priority</TableHeadCell>
		{#if showProject}<TableHeadCell>Project</TableHeadCell>{/if}
		<TableHeadCell>Due</TableHeadCell>
		<TableHeadCell>Time spent</TableHeadCell>
		<TableHeadCell><span class="sr-only">Actions</span></TableHeadCell>
	</TableHead>
	<TableBody class="divide-y">
		{#each tasks as task (task._id)}
			{@const timerState = timerStateFor(task)}
			<tr class="border-b border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700">
				<TableBodyCell class="max-w-xs">
					<span class="font-medium text-gray-900 dark:text-white">{task.title}</span>
				</TableBodyCell>
				<TableBodyCell><Badge color={STATUS_COLORS[task.status]}>{task.status.replace('_', ' ')}</Badge></TableBodyCell>
				<TableBodyCell><Badge color={PRIORITY_COLORS[task.priority]}>{task.priority}</Badge></TableBodyCell>
				{#if showProject}
					<TableBodyCell class="whitespace-nowrap text-gray-500">{projectName(task.projectId)}</TableBodyCell>
				{/if}
				<TableBodyCell class="whitespace-nowrap text-gray-500">{formatDate(task.dueDate)}</TableBodyCell>
				<TableBodyCell class="whitespace-nowrap">
					{#if timerState === 'mine-running'}
						<span class="font-mono text-green-600 dark:text-green-400">{formatMs(liveElapsed(activeSession!))}</span>
					{:else}
						<span class="text-gray-700 dark:text-gray-300">{formatMs(task.timeSpentMs)}</span>
					{/if}
				</TableBodyCell>
				<TableBodyCell>
					<div class="flex items-center justify-end gap-1">
						{#if timerState === 'idle'}
							<Button color="green" size="xs" pill disabled={busy || !!activeSession} title={activeSession ? 'Another timer is active' : 'Start timer'} onclick={() => onstart(task)}>
								<PlaySolid class="h-3.5 w-3.5" />
							</Button>
						{:else if timerState === 'mine-running'}
							<Button color="yellow" size="xs" pill disabled={busy} title="Pause" onclick={onpause}>
								<PauseSolid class="h-3.5 w-3.5" />
							</Button>
							<Button color="red" size="xs" pill disabled={busy} title="Stop" onclick={onstop}>
								<StopSolid class="h-3.5 w-3.5" />
							</Button>
						{:else}
							<Button color="blue" size="xs" pill disabled={busy} title="Resume" onclick={onresume}>
								<PlaySolid class="h-3.5 w-3.5" />
							</Button>
							<Button color="red" size="xs" pill disabled={busy} title="Stop" onclick={onstop}>
								<StopSolid class="h-3.5 w-3.5" />
							</Button>
						{/if}
						<Button color="light" size="xs" pill title="Edit" onclick={() => onedit(task)}>
							<PenSolid class="h-3.5 w-3.5" />
						</Button>
						<Button color="light" size="xs" pill title="Delete" onclick={() => ondelete(task)}>
							<TrashBinSolid class="h-3.5 w-3.5 text-red-600" />
						</Button>
					</div>
				</TableBodyCell>
			</tr>
		{:else}
			<tr>
				<td colspan={showProject ? 7 : 6} class="py-8 text-center text-gray-400">No tasks yet.</td>
			</tr>
		{/each}
	</TableBody>
</Table>
</div>
