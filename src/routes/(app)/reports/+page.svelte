<script lang="ts">
	import { onMount } from 'svelte';
	import { Button, Card, Spinner, Table, TableBody, TableBodyCell, TableHead, TableHeadCell } from 'flowbite-svelte';
	import { Chart } from '@flowbite-svelte-plugins/chart';
	import type { ApexOptions } from 'apexcharts';
	import { api, formatMs } from '$lib/client-api';
	import type { ApiProject } from '$lib/types/api';

	interface TimelinePoint {
		periodStart: string;
		totalMs: number;
		sessions: number;
	}
	interface SummaryResponse {
		totals: { totalMs: number; sessions: number };
		byProject: Array<{ projectId: string | null; totalMs: number; sessions: number }>;
	}

	type Preset = 'today' | '7d' | '30d' | 'month' | 'custom';

	let loading = $state(true);
	let error = $state('');

	let preset = $state<Preset>('7d');
	let bucket = $state<'day' | 'week' | 'month'>('day');
	let customFrom = $state('');
	let customTo = $state('');

	let range = $derived.by(() => {
		const now = new Date();
		const to = new Date(now);
		to.setHours(0, 0, 0, 0);
		to.setDate(to.getDate() + 1); // exclusive upper bound = tomorrow midnight
		let from: Date;
		switch (preset) {
			case 'today':
				from = new Date(to);
				from.setDate(from.getDate() - 1);
				break;
			case '7d':
				from = new Date(to);
				from.setDate(from.getDate() - 7);
				break;
			case '30d':
				from = new Date(to);
				from.setDate(from.getDate() - 30);
				break;
			case 'month': {
				from = new Date(now.getFullYear(), now.getMonth(), 1);
				break;
			}
			default:
				from = new Date(customFrom || to);
				if (customTo) {
					const end = new Date(customTo + 'T00:00:00');
					end.setDate(end.getDate() + 1);
					to.setTime(end.getTime());
				}
		}
		return { from, to };
	});

	let timeline = $state<TimelinePoint[]>([]);
	let totals = $state({ totalMs: 0, sessions: 0 });
	let byProject = $state<SummaryResponse['byProject']>([]);
	let projects = $state<ApiProject[]>([]);

	const projectNameById = $derived(new Map(projects.map((p) => [p._id, p.name])));
	const activeDays = $derived(timeline.filter((t) => t.totalMs > 0).length);

	async function load() {
		loading = true;
		error = '';
		try {
			const qs = `from=${encodeURIComponent(range.from.toISOString())}&to=${encodeURIComponent(range.to.toISOString())}`;
			const [timelineRes, summaryRes] = await Promise.all([
				api.get<{ timeline: TimelinePoint[] }>(`/api/reports/timeline?${qs}&bucket=${bucket}`),
				api.get<SummaryResponse>(`/api/reports/summary?${qs}`)
			]);
			timeline = timelineRes.timeline;
			totals = summaryRes.totals;
			byProject = summaryRes.byProject;
			if (projects.length === 0) {
				const projRes = await api.get<{ projects: ApiProject[] }>('/api/projects');
				projects = projRes.projects;
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load reports';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	function applyPreset(p: Preset) {
		preset = p;
		if (p !== 'custom') bucket = p === '30d' || p === 'month' ? (p === 'month' ? 'day' : 'week') : 'day';
		load();
	}

	function applyCustom(event: Event) {
		event.preventDefault();
		preset = 'custom';
		bucket = 'day';
		load();
	}

	const BUCKETS = ['day', 'week', 'month'] as const;

	// chart series: hours per period (series lives inside options for this Chart API)
	const chartOptions = $derived.by((): ApexOptions => ({
		chart: { id: 'reports-bar', type: 'bar', height: 320, fontFamily: 'Inter, sans-serif', toolbar: { show: false }, animations: { enabled: false } },
		colors: ['#1A56DB'],
		series: [
			{
				name: 'Tracked time (h)',
				data: timeline.map((t) => +(t.totalMs / 3_600_000).toFixed(2))
			}
		],
		dataLabels: { enabled: false },
		xaxis: {
			categories: timeline.map((t) => t.periodStart),
			labels: { style: { fontSize: '11px' } }
		},
		yaxis: {
			title: { text: 'hours' },
			labels: { formatter: (v) => Number(v).toFixed(1) }
		},
		grid: { show: true, borderColor: '#E5E7EB' },
		tooltip: {
			y: {
				formatter: (val) => `${Number(val).toFixed(2)} h`
			}
		},
		noData: { text: 'No tracked time in this range' }
	}));

	const projectRows = $derived(
		byProject.map((row) => ({
			...row,
			name: row.projectId ? (projectNameById.get(row.projectId) ?? 'Unknown project') : 'No project',
			share: totals.totalMs > 0 ? Math.round((row.totalMs / totals.totalMs) * 100) : 0
		}))
	);
</script>

<svelte:head><title>Reports â€” Time Management</title></svelte:head>

<div class="mx-auto max-w-6xl">
	<h1 class="mb-5 text-2xl font-bold text-gray-900 dark:text-white">Reports</h1>

	{#if error}<p class="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">{error}</p>{/if}

	<div class="mb-6 flex flex-wrap items-center gap-2">
		<Button size="sm" color={preset === 'today' ? 'blue' : 'light'} onclick={() => applyPreset('today')}>Today</Button>
		<Button size="sm" color={preset === '7d' ? 'blue' : 'light'} onclick={() => applyPreset('7d')}>Last 7 days</Button>
		<Button size="sm" color={preset === '30d' ? 'blue' : 'light'} onclick={() => applyPreset('30d')}>Last 30 days</Button>
		<Button size="sm" color={preset === 'month' ? 'blue' : 'light'} onclick={() => applyPreset('month')}>This month</Button>
		<span class="mx-1 hidden text-gray-300 sm:inline">|</span>
		<form onsubmit={applyCustom} class="flex flex-wrap items-center gap-2">
			<input type="date" bind:value={customFrom} class="rounded-lg border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" required />
			<span class="text-sm text-gray-400">â†’</span>
			<input type="date" bind:value={customTo} class="rounded-lg border border-gray-300 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
			<Button size="sm" color={preset === 'custom' ? 'blue' : 'light'} type="submit">Apply</Button>
		</form>
	</div>

	{#if loading}
		<div class="flex justify-center py-16"><Spinner size="8" /></div>
	{:else}
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
			<Card class="dark:bg-gray-800">
				<p class="text-sm font-medium text-gray-500 dark:text-gray-400">Total tracked</p>
				<p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{formatMs(totals.totalMs)}</p>
			</Card>
			<Card class="dark:bg-gray-800">
				<p class="text-sm font-medium text-gray-500 dark:text-gray-400">Sessions</p>
				<p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{totals.sessions}</p>
			</Card>
			<Card class="dark:bg-gray-800">
				<p class="text-sm font-medium text-gray-500 dark:text-gray-400">Avg / active day</p>
				<p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
					{formatMs(activeDays > 0 ? Math.round(totals.totalMs / activeDays) : 0)}
				</p>
			</Card>
		</div>

		<Card class="mt-4 dark:bg-gray-800">
			<div class="mb-3 flex items-center justify-between">
				<h2 class="text-lg font-semibold text-gray-900 dark:text-white">Timeline</h2>
				<div class="flex gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-700">
					{#each BUCKETS as b}
						<button
							class="rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors
							{bucket === b ? 'bg-white text-blue-600 shadow dark:bg-gray-800' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'}"
							onclick={() => { bucket = b; load(); }}
						>
							{b}ly
						</button>
					{/each}
				</div>
			</div>
			<div class="w-full overflow-x-auto">
				<Chart options={chartOptions} class="w-full" />
			</div>
		</Card>

		<Card class="mt-4 dark:bg-gray-800">
			<h2 class="mb-3 text-lg font-semibold text-gray-900 dark:text-white">Time by project</h2>
			<Table hoverable>
				<TableHead>
					<TableHeadCell>Project</TableHeadCell>
					<TableHeadCell>Sessions</TableHeadCell>
					<TableHeadCell>Tracked</TableHeadCell>
					<TableHeadCell>Share</TableHeadCell>
				</TableHead>
				<TableBody class="divide-y">
					{#each projectRows as row (row.projectId ?? 'none')}
						<tr class="border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
							<TableBodyCell><span class="font-medium text-gray-900 dark:text-white">{row.name}</span></TableBodyCell>
							<TableBodyCell>{row.sessions}</TableBodyCell>
							<TableBodyCell>{formatMs(row.totalMs)}</TableBodyCell>
							<TableBodyCell>
								<div class="flex items-center gap-2">
									<div class="h-2 w-24 rounded-full bg-gray-200 dark:bg-gray-700">
										<div class="h-2 rounded-full bg-blue-600" style={`width:${row.share}%`}></div>
									</div>
									<span class="text-sm text-gray-500">{row.share}%</span>
								</div>
							</TableBodyCell>
						</tr>
					{:else}
						<tr><td colspan="4" class="py-8 text-center text-gray-400">No data in this range.</td></tr>
					{/each}
				</TableBody>
			</Table>
		</Card>
	{/if}
</div>

