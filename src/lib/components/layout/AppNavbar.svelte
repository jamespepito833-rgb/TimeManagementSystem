<script lang="ts">
	import { Button, Dropdown, DropdownHeader, DropdownItem, Avatar } from 'flowbite-svelte';
	import { BarsOutline } from 'flowbite-svelte-icons';

	let { drawerHidden = $bindable(false), username }: { drawerHidden?: boolean; username?: string } = $props();

	let menuOpen = $state(false);

	async function logout() {
		await fetch('/api/auth/logout', { method: 'POST' });
		window.location.href = '/login';
	}
</script>

<header class="fixed top-0 z-40 flex w-full items-center justify-between border-b border-gray-200 bg-white px-4 py-2.5 dark:border-gray-600 dark:bg-gray-800">
	<div class="flex items-center gap-3">
		<Button pill color="light" aria-label="Toggle sidebar" onclick={() => (drawerHidden = !drawerHidden)}>
			<BarsOutline class="h-5 w-5 text-gray-500" />
		</Button>
		<a href="/" class="self-center whitespace-nowrap text-xl font-semibold text-gray-900 dark:text-white">
			<span class="mr-1">⏱</span>Time Management
		</a>
	</div>

	<div class="flex items-center md:order-2">
		<button
			class="ms-3 flex cursor-pointer items-center gap-2 rounded-full text-sm font-medium text-gray-700 focus:ring-4 focus:ring-gray-300 dark:text-gray-300 dark:focus:ring-gray-600"
			onclick={() => (menuOpen = !menuOpen)}
		>
			<Avatar size="sm">{username?.charAt(0).toUpperCase() ?? 'U'}</Avatar>
			{username}
		</button>
		<Dropdown bind:isOpen={menuOpen} placement="bottom-end" simple class="w-44">
			<DropdownHeader>
				<span class="block text-sm">{username}</span>
				<span class="block truncate text-sm font-medium text-gray-500">Signed in</span>
			</DropdownHeader>
			<DropdownItem tag="button" onclick={logout}>Log out</DropdownItem>
		</Dropdown>
	</div>
</header>
