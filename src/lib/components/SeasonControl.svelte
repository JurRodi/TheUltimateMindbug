<script lang="ts">
	let {
		options,
		selected,
		hrefFor
	}: {
		options: { value: string; label: string }[];
		selected: string;
		hrefFor: (value: string) => string;
	} = $props();
</script>

<div class="segset" data-sveltekit-noscroll data-sveltekit-replacestate>
	{#each options as o (o.value)}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- hrefFor resolves the path -->
		<a class:on={selected === o.value} href={hrefFor(o.value)}>{o.label}</a>
	{/each}
</div>

<style>
	a {
		font-family: var(--display);
		font-size: 0.72rem;
		font-weight: 800;
		padding: 0.34rem 0.72rem;
		border-radius: 999px;
		color: var(--onmat-muted);
		text-decoration: none;
		transition:
			background 0.15s ease,
			color 0.15s ease;
	}
	a:not(.on):hover {
		background: rgba(255, 255, 255, 0.1);
		color: var(--onmat);
	}
	a.on {
		background: var(--gold-grad);
		color: #2a2014;
	}
</style>
