<script lang="ts">
	import { goto } from '$app/navigation';
	import { Card, Label, Input, Button, Alert } from 'flowbite-svelte';

	let email = $state('');
	let username = $state('');
	let password = $state('');
	let timezone = $state(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
	let error = $state('');
	let loading = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		loading = true;
		error = '';
		try {
			const res = await fetch('/api/auth/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ email, username, password, timezone })
			});
			if (res.ok) {
				await goto('/', { invalidateAll: true });
			} else {
				const data = await res.json().catch(() => ({}));
				error = data.error ?? `Registration failed (${res.status})`;
			}
		} catch {
			error = 'Network error — is the server running?';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>Create account — Time Management</title></svelte:head>

<div class="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-gray-900">
	<Card class="w-full max-w-md p-6">
		<h1 class="mb-6 text-2xl font-bold text-gray-900 dark:text-white">Create account</h1>
		<form onsubmit={submit} class="flex flex-col gap-4">
			<div>
				<Label for="email" class="mb-2">Email</Label>
				<Input id="email" type="email" bind:value={email} autocomplete="email" required placeholder="name@company.com" />
			</div>
			<div>
				<Label for="username" class="mb-2">Username</Label>
				<Input id="username" type="text" bind:value={username} minlength={3} maxlength={32} pattern="[a-zA-Z0-9_-]+" autocomplete="username" required />
			</div>
			<div>
				<Label for="password" class="mb-2">Password <span class="font-normal text-gray-400">(min. 8 characters)</span></Label>
				<Input id="password" type="password" bind:value={password} minlength={8} autocomplete="new-password" required />
			</div>
			<input type="hidden" bind:value={timezone} />
			{#if error}<Alert color="red">{error}</Alert>{/if}
			<Button type="submit" disabled={loading}>{loading ? 'Creating…' : 'Create account'}</Button>
			<p class="text-center text-sm text-gray-500 dark:text-gray-400">
				Already registered? <a href="/login" class="text-primary-600 hover:underline dark:text-primary-500">Sign in</a>
			</p>
		</form>
	</Card>
</div>
