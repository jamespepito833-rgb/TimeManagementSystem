<script lang="ts">
	import AppNavbar from '$lib/components/layout/AppNavbar.svelte';
	import AppSidebar from '$lib/components/layout/AppSidebar.svelte';

	let { data, children } = $props();

	let drawerHidden = $state(true);
</script>

<AppNavbar bind:drawerHidden username={data.user.username} />
<div class="overflow-hidden lg:flex">
	<AppSidebar hidden={drawerHidden} onnavigate={() => (drawerHidden = true)} />
	{#if !drawerHidden}
		<button
			class="fixed inset-0 z-30 h-full w-full cursor-default bg-black/40 lg:hidden"
			aria-label="Close sidebar"
			onclick={() => (drawerHidden = true)}
		></button>
	{/if}
	<div class="relative h-full w-full overflow-y-auto pt-[70px] lg:ml-64">
		{@render children()}
	</div>
</div>
