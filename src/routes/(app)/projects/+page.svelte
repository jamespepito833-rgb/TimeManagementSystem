<script lang="ts">
	import { onMount } from 'svelte';
	import { Badge, Button, Card, Input, Label, Modal, Spinner, Textarea } from 'flowbite-svelte';
	import { PlusOutline, FolderOpenSolid } from 'flowbite-svelte-icons';
	import { api, formatDate, formatMs } from '$lib/client-api';
	import type { ApiProject } from '$lib/types/api';

	let projects = $state<ApiProject[]>([]);
	let loading = $state(true);
	let error = $state('');

	let showCreate = $state(false);
	let name = $state('');
	let description = $state('');
	let color = $state('#3b82f6');
	let creating = $state(false);
	let confirmDeleteId = $state<string | null>(null);

	async function load() {
		loading = true;
		error = '';
		try {
			const data = await api.get<{ projects: ApiProject[] }>('/api/projects');
			projects = data.projects;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load projects';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function create(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim()) return;
		creating = true;
		try {
			await api.post('/api/projects', {
				name: name.trim(),
				description: description.trim() || undefined,
				color
			});
			showCreate = false;
			name = '';
			description = '';
			await load();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to create project';
		} finally {
			creating = false;
		}
	}

	async function toggleArchive(project: ApiProject) {
		try {
			await api.patch(`/api/projects/${project._id}`, {
				status: project.status === 'active' ? 'archived' : 'active'
			});
			await load();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to update project';
		}
	}

	async function remove(project: ApiProject) {
		confirmDeleteId = null;
		try {
			await api.del(`/api/projects/${project._id}`);
			await load();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to delete project';
			await load();
		}
	}
</script>

<svelte:head><title>Projects â€” Time Management</title></svelte:head>

<div class="mx-auto max-w-5xl">
	<div class="mb-6 flex items-center justify-between">
		<h1 class="text-2xl font-bold text-gray-900 dark:text-white">Projects</h1>
		<Button onclick={() => (showCreate = true)}>
			<PlusOutline class="mr-2 h-4 w-4" /> New project
		</Button>
	</div>

	{#if error}<p class="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">{error}</p>{/if}

	{#if loading}
		<div class="flex justify-center py-16"><Spinner size="8" /></div>
	{:else if projects.length === 0}
		<Card class="py-16 text-center text-gray-500 dark:bg-gray-800 dark:text-gray-400">
			<FolderOpenSolid class="mx-auto mb-3 h-10 w-10 text-gray-300" />
			<p>No projects yet. Create your first one!</p>
		</Card>
	{:else}
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
			{#each projects as project (project._id)}
				<Card class="flex h-full flex-col justify-between dark:bg-gray-800">
					<div>
						<div class="mb-2 flex items-start justify-between gap-2">
							<a href={`/projects/${project._id}`} class="text-lg font-semibold text-gray-900 hover:underline dark:text-white">
								<span class="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={`background:${project.color ?? '#9ca3af'}`}></span>
								{project.name}
							</a>
							{#if project.status === 'archived'}<Badge color="gray">archived</Badge>{/if}
						</div>
						{#if project.description}
							<p class="mb-3 line-clamp-2 text-sm text-gray-500 dark:text-gray-400">{project.description}</p>
						{/if}
						<dl class="mt-3 space-y-1 text-sm text-gray-600 dark:text-gray-300">
							<div class="flex justify-between"><dt>Tasks</dt><dd>{project.taskCounts.completed}/{project.taskCounts.total} done</dd></div>
							<div class="flex justify-between"><dt>Tracked</dt><dd>{formatMs(project.totalTrackedMs)}</dd></div>
							{#if project.dueDate}
								<div class="flex justify-between"><dt>Due</dt><dd>{formatDate(project.dueDate)}</dd></div>
							{/if}
						</dl>
					</div>
					<div class="mt-4 flex items-center gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
						<a href={`/projects/${project._id}`} class="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">Open tasks</a>
						<span class="flex-1"></span>
						<button class="text-xs text-gray-500 hover:underline" onclick={() => toggleArchive(project)}>
							{project.status === 'active' ? 'Archive' : 'Restore'}
						</button>
						<button class="text-xs text-red-500 hover:underline" onclick={() => (confirmDeleteId = project._id)}>Delete</button>
					</div>
				</Card>
			{/each}
		</div>
	{/if}
</div>

<Modal bind:open={showCreate} title="New project" size="md">
	<form onsubmit={create} class="flex flex-col gap-4">
		<div>
			<Label for="proj-name" class="mb-2">Name</Label>
			<Input id="proj-name" bind:value={name} required maxlength={100} placeholder="Website redesign" />
		</div>
		<div>
			<Label for="proj-desc" class="mb-2">Description <span class="font-normal text-gray-400">(optional)</span></Label>
			<Textarea id="proj-desc" rows={3} bind:value={description} />
		</div>
		<div>
			<Label for="proj-color" class="mb-2">Color</Label>
			<input id="proj-color" type="color" bind:value={color} class="h-9 w-16 cursor-pointer rounded border border-gray-300" />
		</div>
		<div class="flex justify-end gap-2">
			<Button color="light" type="button" onclick={() => (showCreate = false)}>Cancel</Button>
			<Button type="submit" disabled={creating}>{creating ? 'Creatingâ€¦' : 'Create project'}</Button>
		</div>
	</form>
</Modal>

{#if confirmDeleteId}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-modal="true">
		<div class="mx-4 w-full max-w-sm rounded-lg bg-white p-5 shadow-xl dark:bg-gray-800">
			<h3 class="mb-3 text-lg font-semibold text-gray-900 dark:text-white">Delete project?</h3>
			<p class="text-sm text-gray-600 dark:text-gray-300">
				Projects with tasks cannot be deleted â€” move or delete its tasks first.
			</p>
			<div class="mt-5 flex justify-end gap-2">
				<Button color="light" onclick={() => (confirmDeleteId = null)}>Cancel</Button>
				<Button color="red" onclick={() => remove(projects.find((p) => p._id === confirmDeleteId)!)}>Delete</Button>
			</div>
		</div>
	</div>
{/if}

