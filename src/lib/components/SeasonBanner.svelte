<script lang="ts">
	import { resolve } from '$app/paths';
	import type { BannerView } from '$lib/season/banner';

	let { banner }: { banner: NonNullable<BannerView> } = $props();
	const leaderClause = $derived(
		banner.kind === 'upcoming' && banner.leader
			? ` — ${banner.leader.emoji} ${banner.leader.name} leads Season ${banner.season - 1}`
			: ''
	);
</script>

<div class="seasonbanner {banner.kind}">
	{#if banner.kind === 'upcoming'}
		<span class="ic" aria-hidden="true">⏳</span>
		<span class="t">
			<b>Season {banner.season} starts {banner.startsLabel}.</b>
			Ratings reset to 1000{leaderClause}.
		</span>
		<span class="cd">{banner.countdown}</span>
	{:else}
		<span class="ic" aria-hidden="true">🏆</span>
		<span class="t">
			<b>Season {banner.season} is live!</b>
			{#if banner.champion}
				{banner.champion.emoji} {banner.champion.name} is the Season {banner.season - 1} champion.
			{:else}
				Ratings are back to 1000.
			{/if}
		</span>
	{/if}
	<a class="go" href={resolve('/hall-of-fame')}>Hall of Fame</a>
</div>

<style>
	.seasonbanner {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.6rem 0.8rem;
		padding: 0.75rem 1rem;
		border-radius: 14px;
		margin-bottom: 1rem;
		box-shadow: 0 4px 0 rgba(0, 0, 0, 0.22);
	}
	.upcoming {
		background: var(--gold-grad);
		color: #3a2b06;
	}
	.live {
		background: linear-gradient(160deg, #f07a9f, #d24f96);
		color: #fff;
	}
	.ic {
		font-size: 1.5rem;
		line-height: 1;
	}
	.t {
		flex: 1 1 14rem;
		line-height: 1.3;
	}
	.t b {
		font-family: var(--display);
		font-weight: 800;
	}
	.cd {
		font-family: var(--display);
		font-weight: 800;
		font-size: 0.85rem;
		white-space: nowrap;
		background: rgba(0, 0, 0, 0.14);
		border-radius: 9px;
		padding: 0.25rem 0.55rem;
	}
	.go {
		font-family: var(--display);
		font-weight: 800;
		font-size: 0.8rem;
		white-space: nowrap;
		text-decoration: none;
		border-radius: 10px;
		padding: 0.4rem 0.75rem;
		background: #3a2b06;
		color: #f4d271;
	}
	.live .go {
		background: #fff;
		color: #a8306f;
	}
</style>
