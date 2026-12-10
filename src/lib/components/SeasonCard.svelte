<script lang="ts">
	import { resolve } from '$app/paths';
	let {
		card
	}: {
		card: { title: string; finished: boolean; rows: { label: string; value: string }[] };
	} = $props();
</script>

<details class="info card-collapse season" class:finished={card.finished}>
	<summary>
		<span class="cc-headline">{card.title}</span>
		{#if card.finished}<span class="fin">FINISHED</span>{/if}
	</summary>
	<div class="cc-body">
		{#each card.rows as r (r.label)}
			<div class="row"><span>{r.label}</span><span>{r.value}</span></div>
		{/each}
		<a class="hof" href={resolve('/hall-of-fame')}>Hall of Fame →</a>
	</div>
</details>

<style>
	.season {
		border-color: var(--gold);
		position: relative;
	}
	.fin {
		flex: none;
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: transparent;
		border: 1px solid var(--gold);
		color: var(--gold-2);
	}
	@media (min-width: 1080px) {
		.fin {
			position: absolute;
			top: 0.9rem;
			right: 1rem;
		}
	}
	.hof {
		display: block;
		margin-top: 0.5rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--gold-2);
		text-decoration: none;
	}
</style>
