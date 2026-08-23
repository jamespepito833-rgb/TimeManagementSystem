<script lang="ts">
	import { page } from '$app/state';
	import { Sidebar, SidebarGroup, SidebarItem, SidebarWrapper } from 'flowbite-svelte';
	import { ChartOutline, FolderSolid, ClipboardListSolid, ChartPieOutline } from 'flowbite-svelte-icons';

	interface Props {
		hidden: boolean;
		onnavigate?: () => void;
	}

	let { hidden, onnavigate }: Props = $props();

	const itemClass =
		'flex items-center p-2 text-base text-gray-900 transition duration-75 rounded-lg hover:bg-gray-100 group dark:text-gray-200 dark:hover:bg-gray-700 w-full';
	const iconClass =
		'flex-shrink-0 w-6 h-6 text-gray-500 transition duration-75 group-hover:text-gray-900 dark:text-gray-300 dark:group-hover:text-white';

	const items = [
		{ name: 'Dashboard', href: '/', Icon: ChartPieOutline },
		{ name: 'Projects', href: '/projects', Icon: FolderSolid },
		{ name: 'Tasks', href: '/tasks', Icon: ClipboardListSolid },
		{ name: 'Reports', href: '/reports', Icon: ChartOutline }
	];
</script>

<Sidebar
	{hidden}
	backdrop={false}
	class="fixed top-0 left-0 z-40 mt-[70px] h-[calc(100vh-70px)] w-64 transition-transform lg:translate-x-0 {hidden ? '-translate-x-full' : 'translate-x-0'}"
	classes={{ div: 'h-full overflow-y-auto bg-gray-50 px-3 py-3 dark:bg-gray-800' }}
	ariaLabel="Main navigation"
>
	<h4 class="sr-only">Main menu</h4>
	<SidebarWrapper>
		<SidebarGroup class="space-y-2">
			{#each items as { name, href, Icon } (href)}
				<SidebarItem
					label={name}
					{href}
					onclick={onnavigate}
					spanClass="ml-3 flex-1 whitespace-nowrap"
					class={itemClass + ((page.url.pathname === href) ? ' bg-gray-100 dark:bg-gray-700' : '')}
					aClass="w-full p-0 py-2"
				>
					{#snippet icon()}<Icon class={iconClass} />{/snippet}
				</SidebarItem>
			{/each}
		</SidebarGroup>
	</SidebarWrapper>
</Sidebar>
