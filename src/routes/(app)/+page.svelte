<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, Card, Spinner } from 'flowbite-svelte';
	import { api, formatMs } from '$lib/client-api';
	import type { ApiTimeSession } from '$lib/types/api';

	let { data } = $props();

	interface Totals {
		totalMs: number;
		sessions: number;
	}

	let today = $state<Totals | null>(null);
	let week = $state<Totals | null>(null);
	let month = $state<Totals | null>(null);
	let activeSession = $state<ApiTimeSession | null>(null);
	let loading = $state(true);
	let error = $state('');

	function isoDay(offsetDays: number): string {
		const d = new Date();
		d.setHours(0, 0, 0, 0);
		d.setDate(d.getDate() + offsetDays);
		return d.toISOString();
	}

	onMount(async () => {
		try {
			const todayQs = `from=${encodeURIComponent(isoDay(0))}&to=${encodeURIComponent(isoDay(1))}`;
			const weekQs = `from=${encodeURIComponent(isoDay(-6))}&to=${encodeURIComponent(isoDay(1))}`;
			const monthStart = new Date();
			const monthQs = `from=${encodeURIComponent(new Date(monthStart.getFullYear(), monthStart.getMonth(), 1).toISOString())}&to=${encodeURIComponent(isoDay(1))}`;
			const [t, w, m, timer] = await Promise.all([
				api.get<{ totals: Totals }>(`/api/reports/summary?${todayQs}`),
				api.get<{ totals: Totals }>(`/api/reports/summary?${weekQs}`),
				api.get<{ totals: Totals }>(`/api/reports/summary?${monthQs}`),
				api.get<{ session: ApiTimeSession | null }>('/api/timer')
			]);
			today = t.totals;
			week = w.totals;
			month = m.totals;
			activeSession = timer.session;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load stats';
		} finally {
			loading = false;
		}
	});
</script>

<svelte:head><title>Dashboard — Time Management</title></svelte:head>

<section>
	<h1 class="text-2xl font-bold text-gray-900 dark:text-white">Welcome back, {data.user.username}</h1>
	<p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Signed in as {data.user.email} · timezone {data.user.timezone}</p>

	{#if error}<p class="mt-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">{error}</p>{/if}

	{#if loading}
		<div class="flex justify-center py-16"><Spinner size="8" /></div>
	{:else}
		{#if activeSession}
			<span class="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-300">
				<span class="relative flex h-2 w-2"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75"></span><span class="relative inline-flex h-2 w-2 rounded-full bg-green-600"></span></span>
				Timer {activeSession.status === 'running' ? 'running' : 'paused'} — {formatMs(activeSession.elapsedMs)} this session
			</span>
		{/if}

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
			<Card class="dark:bg-gray-800">
				<p class="text-sm font-medium text-gray-500 dark:text-gray-400">Tracked today</p>
				<p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{formatMs(today?.totalMs ?? 0)}</p>
				<p class="mt-0.5 text-xs text-gray-400">{today?.sessions ?? 0} sessions</p>
			</Card>
			<Card class="dark:bg-gray-800">
				<p class="text-sm font-medium text-gray-500 dark:text-gray-400">Last 7 days</p>
				<p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{formatMs(week?.totalMs ?? 0)}</p>
				<p class="mt-0.5 text-xs text-gray-400">{week?.sessions ?? 0} sessions</p>
			</Card>
			<Card class="dark:bg-gray-800">
				<p class="text-sm font-medium text-gray-500 dark:text-gray-400">This month</p>
				<p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{formatMs(month?.totalMs ?? 0)}</p>
				<p class="mt-0.5 text-xs text-gray-400">{month?.sessions ?? 0} sessions</p>
			</Card>
		</div>

		<div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
			<Card class="dark:bg-gray-800">
				<h2 class="mb-2 text-lg font-semibold text-gray-900 dark:text-white">Projects &amp; Tasks</h2>
				<p class="text-sm text-gray-500 dark:text-gray-400">Organize work, track progress and run timers.</p>
				<div class="mt-3 flex gap-2">
					<Button href="/projects" size="sm">Projects</Button>
					<Button href="/tasks" size="sm" color="light">Tasks</Button>
				</div>
			</Card>
			<Card class="dark:bg-gray-800">
				<h2 class="mb-2 text-lg font-semibold text-gray-900 dark:text-white">Reports</h2>
				<p class="text-sm text-gray-500 dark:text-gray-400">Daily, weekly and monthly productivity insights.</p>
				<div class="mt-3">
					<Button href="/reports" size="sm" outline>View reports</Button>
				</div>
			</Card>
		</div>
	{/if}
</section>

