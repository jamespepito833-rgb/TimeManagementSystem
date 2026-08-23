<script lang="ts">
	import { goto } from '$app/navigation';
	import { Card, Label, Input, Button, Alert } from 'flowbite-svelte';

	let identifier = $state('');
	let password = $state('');
	let error = $state('');
	let loading = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		loading = true;
		error = '';
		try {
			const res = await fetch('/api/auth/login', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ identifier, password })
			});
			if (res.ok) {
				await goto('/', { invalidateAll: true });
			} else {
				const data = await res.json().catch(() => ({}));
				error = data.error ?? `Login failed (${res.status})`;
			}
		} catch {
			error = 'Network error — is the server running?';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>Sign in — Time Management</title></svelte:head>

<div class="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-gray-900">
	<Card class="w-full max-w-md p-6">
		<h1 class="mb-6 text-2xl font-bold text-gray-900 dark:text-white">Sign in</h1>
		<form onsubmit={submit} class="flex flex-col gap-4">
			<div>
				<Label for="identifier" class="mb-2">Email or username</Label>
				<Input id="identifier" type="text" bind:value={identifier} autocomplete="username" required placeholder="name@company.com" />
			</div>
			<div>
				<Label for="password" class="mb-2">Password</Label>
				<Input id="password" type="password" bind:value={password} autocomplete="current-password" required />
			</div>
			{#if error}<Alert color="red">{error}</Alert>{/if}
			<Button type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</Button>
			<p class="text-center text-sm text-gray-500 dark:text-gray-400">
				No account yet? <a href="/register" class="text-primary-600 hover:underline dark:text-primary-500">Create one</a>
			</p>
		</form>
	</Card>
</div>
