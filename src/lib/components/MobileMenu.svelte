<script lang="ts">
	import { resolve } from '$app/paths';
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { creatureFor } from '$lib/creatures';
	import type { NavLink } from '$lib/nav';

	let {
		links,
		me,
		isActive,
		onclose
	}: {
		links: NavLink[];
		me: { id: number; name: string; avatar: string | null } | null;
		isActive: (href: string) => boolean;
		onclose: () => void;
	} = $props();

	const pages = $derived(links.filter((l) => !l.admin));
	const admin = $derived(links.filter((l) => l.admin));
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onclose()} />

<button
	class="scrim"
	aria-label="Close menu"
	onclick={onclose}
	transition:fade|global={{ duration: 180 }}
></button>
<div
	class="sheet"
	role="dialog"
	aria-modal="true"
	aria-label="Menu"
	transition:fly|global={{ y: 420, duration: 220, easing: cubicOut }}
>
	<div class="grab"></div>
	{#if me}
		<a class="me" class:on={isActive('/account')} href={resolve('/account')}>
			<span class="av">{creatureFor(me.id, me.avatar)}</span>
			<span class="who"><b>{me.name}</b><small>Account</small></span>
			<span class="chev">›</span>
		</a>
	{:else}
		<a class="me" class:on={isActive('/login')} href={resolve('/login')}>
			<span class="av">🔑</span>
			<span class="who"><b>Sign in</b><small>Log games and vote</small></span>
			<span class="chev">›</span>
		</a>
	{/if}
	{#each pages as l (l.href)}
		<a class="li" class:on={isActive(l.href)} href={resolve(l.href)}>
			<span class="i">{l.icon}</span>{l.label}<span class="chev">›</span>
		</a>
	{/each}
	{#if admin.length}
		<div class="grp">Admin</div>
		{#each admin as l (l.href)}
			<a class="li" class:on={isActive(l.href)} href={resolve(l.href)}>
				<span class="i">{l.icon}</span>{l.label}<span class="chev">›</span>
			</a>
		{/each}
	{/if}
</div>

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 8;
		border: 0;
		padding: 0;
		background: rgba(0, 0, 0, 0.45);
	}
	/* Sits under the fixed bottom bar (z 10); the bottom padding clears it. */
	.sheet {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 9;
		background: #0a3b38;
		border-radius: 22px 22px 0 0;
		border-top: 1px solid rgba(224, 165, 42, 0.5);
		box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.4);
		padding: 0.6rem 0.9rem calc(5.2rem + env(safe-area-inset-bottom));
		max-height: 85dvh;
		overflow-y: auto;
	}
	.grab {
		width: 40px;
		height: 4px;
		border-radius: 4px;
		background: rgba(255, 255, 255, 0.25);
		margin: 0 auto 0.6rem;
	}
	a {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		text-decoration: none;
		color: var(--onmat);
	}
	.me {
		background: var(--card);
		color: var(--ink);
		border-radius: 14px;
		padding: 0.6rem 0.75rem;
		margin-bottom: 0.6rem;
	}
	.me.on {
		box-shadow: 0 0 0 2px var(--gold);
	}
	.av {
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 10px;
		background: var(--gold-art);
		border: 1.5px solid var(--edge);
		display: grid;
		place-items: center;
		font-size: 1.3rem;
	}
	.who {
		display: flex;
		flex-direction: column;
	}
	.who b {
		font-family: var(--display);
	}
	.who small {
		color: var(--muted);
	}
	.li {
		padding: 0.65rem 0.5rem;
		border-radius: 12px;
		font-family: var(--display);
		font-weight: 700;
		font-size: 0.95rem;
	}
	.li .i {
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.07);
		display: grid;
		place-items: center;
		font-size: 1.1rem;
	}
	.li.on {
		background: rgba(224, 165, 42, 0.16);
		color: var(--gold-2);
	}
	.chev {
		margin-left: auto;
		color: var(--onmat-muted);
	}
	.me .chev {
		color: var(--muted);
	}
	.grp {
		font-family: var(--display);
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--onmat-muted);
		margin: 0.5rem 0.5rem 0.1rem;
	}
	@media (min-width: 820px) {
		.scrim,
		.sheet {
			display: none;
		}
	}
</style>
