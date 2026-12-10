<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { creatureFor } from '$lib/creatures';
	import { afterNavigate } from '$app/navigation';
	import { navLinks } from '$lib/nav';
	import MobileMenu from './MobileMenu.svelte';
	// (Public player detail still lives at /players/[id], linked from the board.)
	const links = $derived(navLinks({ isAdmin: page.data.isAdmin, flags: page.data.flags }));
	// Match on a path boundary, not a bare prefix: a bare `startsWith('/log')`
	// also matches `/login`, so the Log tab lit up on the sign-in page. Active =
	// the exact route or a sub-path of it (e.g. Players stays active on /players/3).
	const isActive = (href: string) =>
		href === '/'
			? page.url.pathname === '/'
			: page.url.pathname === href || page.url.pathname.startsWith(href + '/');
	const me = $derived(page.data.me);

	let menuOpen = $state(false);
	afterNavigate(() => (menuOpen = false));
	const menuLinks = $derived(links.filter((l) => !l.bar));
</script>

<nav>
	<div class="brand"><img class="bug" src="/icons/favicon-256.png" alt="" /> Mindbug</div>
	{#each links.filter((l) => !l.admin) as l (l.href)}
		<a href={resolve(l.href)} class:on={isActive(l.href)} class:more={!l.bar}>
			{#if l.href === '/log'}
				<span class="icon"
					><span class="plus" aria-hidden="true"></span><span class="emoji">{l.icon}</span></span
				>
			{:else}
				<span class="icon">{l.icon}</span>
			{/if}
			<span class="label">{l.label}</span>
		</a>
	{/each}
	{#each links.filter((l) => l.admin) as l (l.href)}
		<a class="more admin" href={resolve(l.href)} class:on={isActive(l.href)}>
			<span class="icon">{l.icon}</span><span class="label">{l.label}</span>
		</a>
	{/each}
	{#if me}
		<a class="acct more" href={resolve('/account')} class:on={isActive('/account')}>
			<span class="icon crea">{creatureFor(me.id, me.avatar)}</span><span class="label"
				>Account</span
			>
		</a>
	{:else}
		<a class="signin more" href={resolve('/login')} class:on={isActive('/login')}>
			<span class="icon">🔑</span><span class="label">Sign in</span>
		</a>
	{/if}
	<button
		class="menu-btn"
		class:on={menuOpen}
		aria-expanded={menuOpen}
		onclick={() => (menuOpen = !menuOpen)}
	>
		<span class="icon">☰</span><span class="label">Menu</span>
	</button>
</nav>
{#if menuOpen}
	<MobileMenu links={menuLinks} {me} {isActive} onclose={() => (menuOpen = false)} />
{/if}

<style>
	nav {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		z-index: 10;
		display: flex;
		justify-content: space-around;
		align-items: center;
		background: #07302e;
		border-top: 1px solid rgba(0, 0, 0, 0.3);
		padding: 0.5rem 0 calc(0.5rem + env(safe-area-inset-bottom));
	}
	.brand {
		display: none;
	}
	a,
	.menu-btn {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		font-family: var(--display);
		font-weight: 800;
		font-size: 0.66rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--onmat-muted);
		text-decoration: none;
		padding: 0.3rem 0.6rem;
		border-radius: 10px;
		transition:
			background 0.15s ease,
			color 0.15s ease;
	}
	a .icon,
	.menu-btn .icon {
		font-size: 1.05rem;
	}
	.menu-btn {
		border: 0;
		background: none;
		cursor: pointer;
		min-width: 4.5rem;
	}
	nav > a {
		min-width: 4.5rem;
	}
	.more,
	.emoji {
		display: none;
	}
	/* Log's mobile icon: a gold-outlined ＋ that stands out without a raised button.
	   Drawn with CSS bars because a text "+" sits off-centre in the circle. */
	.plus {
		position: relative;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px solid var(--gold);
	}
	.plus::before,
	.plus::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.6rem;
		height: 2px;
		border-radius: 2px;
		background: var(--gold-2);
		transform: translate(-50%, -50%);
	}
	.plus::after {
		transform: translate(-50%, -50%) rotate(90deg);
	}
	a.on .plus {
		border-color: #2a2014;
	}
	a.on .plus::before,
	a.on .plus::after {
		background: #000;
	}
	a:not(.on):hover,
	.menu-btn:not(.on):hover {
		background: rgba(255, 255, 255, 0.08);
		color: var(--onmat);
	}
	a.on,
	.menu-btn.on {
		color: #2a2014;
		background: var(--gold-grad);
	}
	/* .acct and .signin are ordinary nav anchors — the base `a` rules above
	   (layout, hover, and the gold `.on` active state) style them. */

	/* The Account item shows the player's creature in a gold avatar card, like
	   the hero/player-list avatars. The solid edge border keeps it defined both
	   on the dark mat (inactive) and on the gold active background. */
	.acct .crea {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 8px;
		font-size: 0.95rem;
		background: var(--gold-art);
		border: 1.5px solid var(--edge);
		box-shadow: inset 0 1px 3px rgba(255, 255, 255, 0.4);
	}

	@media (min-width: 820px) {
		nav {
			position: sticky;
			top: 0;
			bottom: auto;
			height: 100vh;
			flex-direction: column;
			justify-content: flex-start;
			align-items: stretch;
			gap: 0.35rem;
			width: 100%;
			padding: 1.2rem 0.9rem;
			border-top: 0;
			border-right: 1px solid rgba(0, 0, 0, 0.3);
		}
		.more {
			display: flex;
		}
		.emoji {
			display: inline;
		}
		.plus,
		.menu-btn {
			display: none;
		}
		nav > a {
			min-width: 0;
		}
		.brand {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			font-family: var(--display);
			font-weight: 800;
			font-size: 1.1rem;
			color: var(--gold-2);
			margin-bottom: 1rem;
		}
		.brand .bug {
			height: 1.7rem;
			width: auto;
			flex: none;
		}
		a {
			flex-direction: row;
			justify-content: flex-start;
			gap: 0.65rem;
			font-size: 0.95rem;
			text-transform: none;
			letter-spacing: 0;
			padding: 0.68rem 0.8rem;
		}
		a .icon {
			font-size: 1.2rem;
		}
		.acct .crea {
			width: 2rem;
			height: 2rem;
			border-radius: 9px;
			font-size: 1.1rem;
		}
		/* Pin the account affordance (Account / Sign in) to the bottom of the
		   full-height sidebar, set apart from the main nav links. */
		.admin,
		.acct,
		.signin {
			margin-top: auto;
		}
		.admin + .acct {
			margin-top: 0;
		}
	}
</style>
