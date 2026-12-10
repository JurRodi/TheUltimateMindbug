<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	let { children } = $props();

	const tabs = [
		{ href: '/admin/players', label: 'Players', icon: '👾' },
		{ href: '/admin/seasons', label: 'Seasons', icon: '📅' },
		{ href: '/admin/settings', label: 'Settings', icon: '🚩' }
	] as const;
</script>

<h1>⚙️ Admin</h1>

<nav class="tabs" aria-label="Admin sections">
	{#each tabs as t (t.href)}
		<a
			href={resolve(t.href)}
			class:on={page.url.pathname === t.href}
			aria-current={page.url.pathname === t.href ? 'page' : undefined}>{t.icon} {t.label}</a
		>
	{/each}
</nav>

{@render children()}

<style>
	.tabs {
		display: flex;
		gap: 1.4rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.12);
		margin: 0.4rem 0 1.1rem;
	}
	a {
		font-family: var(--display);
		font-weight: 800;
		font-size: 0.9rem;
		padding: 0.5rem 0.1rem;
		color: var(--onmat-muted);
		text-decoration: none;
		white-space: nowrap;
		border-bottom: 3px solid transparent;
		margin-bottom: -1px;
	}
	a:hover {
		color: var(--onmat);
	}
	a.on {
		color: var(--gold-2);
		border-color: var(--gold);
	}
</style>
