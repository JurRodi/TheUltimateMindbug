<script lang="ts">
	import { resolve } from '$app/paths';
	import { pct } from '$lib/format';
	let { data } = $props();
	type TeamRow = (typeof data.seasons)[number]['teams'][number];

	const medal = (i: number) => ['🥇', '🥈', '🥉'][i];
	// Visual order 2nd · 1st · 3rd, keeping each entry's real rank.
	const podiumOrder = <T,>(entries: T[]) =>
		[1, 0, 2].filter((i) => i < entries.length).map((i) => ({ e: entries[i], i }));
</script>

{#snippet topTeams(teams: TeamRow[], season: string)}
	{#if teams.length}
		<div class="sublabel">Top teams</div>
		<div class="teams">
			{#each teams as t, i (t.playerIds.join('-'))}
				<a
					class="tm"
					href="{resolve('/teams/[id]', { id: t.playerIds.join('-') })}?season={season}"
				>
					<span>{medal(i)}</span>
					<span class="avs"
						>{#each t.members as m (m.id)}{m.emoji}{/each}</span
					>
					<span class="tn">{t.members.map((m) => m.name).join(' · ')}</span>
					<b>{pct(t.winRate)}</b>
					<small>{t.wins}–{t.losses}</small>
				</a>
			{/each}
		</div>
	{/if}
{/snippet}

<h1>🏛️ Hall of Fame</h1>

{#if data.allTime}
	{@const at = data.allTime}
	{@const r = at.records}
	<section class="scard alltime">
		<div class="hd">
			<span class="sn">All time</span>
			<span class="span">since {at.since} · {at.games} games</span>
		</div>
		{#if at.podium.entries.length}
			<div class="pod">
				{#each podiumOrder(at.podium.entries) as { e, i } (e.playerId)}
					<a
						class="pc"
						class:p1={i === 0}
						href="{resolve('/players/[id]', { id: String(e.playerId) })}?season=all"
					>
						{#if i === 0}
							<span class="crown">Leader</span>
						{:else}
							<span class="md">{medal(i)}</span>
						{/if}
						<span class="em">{e.emoji}</span>
						<span class="nm">{e.name}</span>
						<span class="el">{e.rating}</span>
						<span class="rc"
							>{e.titles
								? `${'🏆'.repeat(e.titles)} ${e.titles === 1 ? '1 title' : `${e.titles} titles`}`
								: '—'}</span
						>
					</a>
				{/each}
			</div>
			{#if at.podium.provisional}
				<p class="foot">Players need 10 games to qualify.</p>
			{/if}
		{/if}

		<div class="sublabel">Records</div>
		<div class="tiles">
			<div class="tile">
				<span class="lb">Most titles</span>
				{#if r.mostTitles}
					<span class="v">{r.mostTitles.seasons.length} 🏆</span>
					<span class="w">{r.mostTitles.emoji} {r.mostTitles.name}</span>
				{:else}
					<span class="v">—</span><span class="w">After Season 1</span>
				{/if}
			</div>
			<div class="tile">
				<span class="lb">Best win rate</span>
				{#if r.bestWinRate}
					<span class="v">{pct(r.bestWinRate.winRate)}</span>
					<span class="w"
						>{r.bestWinRate.emoji} {r.bestWinRate.name} · {r.bestWinRate.games} GP</span
					>
				{:else}
					<span class="v">—</span><span class="w">10 games to qualify</span>
				{/if}
			</div>
			<div class="tile">
				<span class="lb">Highest Elo ever</span>
				{#if r.peakElo}
					<span class="v">{r.peakElo.rating}</span>
					<span class="w">{r.peakElo.emoji} {r.peakElo.name} · {r.peakElo.when}</span>
				{:else}
					<span class="v">—</span>
				{/if}
			</div>
			<div class="tile">
				<span class="lb">Longest win streak</span>
				{#if r.longestStreak}
					<span class="v">W{r.longestStreak.length}</span>
					<span class="w">{r.longestStreak.emoji} {r.longestStreak.name}</span>
				{:else}
					<span class="v">—</span>
				{/if}
			</div>
			<div class="tile">
				<span class="lb">Biggest rivalry</span>
				{#if r.rivalry}
					<span class="v">{r.rivalry.wins[0]}–{r.rivalry.wins[1]}</span>
					<span class="w"
						>{r.rivalry.members[0].emoji}
						{r.rivalry.members[0].name} vs {r.rivalry.members[1].emoji}
						{r.rivalry.members[1].name}</span
					>
				{:else}
					<span class="v">—</span>
				{/if}
			</div>
			<div class="tile">
				<span class="lb">Most wins</span>
				{#if r.mostWins}
					<span class="v">{r.mostWins.wins}</span>
					<span class="w">{r.mostWins.emoji} {r.mostWins.name}</span>
				{:else}
					<span class="v">—</span>
				{/if}
			</div>
			<div class="tile">
				<span class="lb">Most games</span>
				{#if r.mostGames}
					<span class="v">{r.mostGames.games}</span>
					<span class="w">{r.mostGames.emoji} {r.mostGames.name}</span>
				{:else}
					<span class="v">—</span>
				{/if}
			</div>
			<div class="tile">
				<span class="lb">Longest losing streak</span>
				{#if r.longestLossStreak}
					<span class="v">L{r.longestLossStreak.length}</span>
					<span class="w">{r.longestLossStreak.emoji} {r.longestLossStreak.name}</span>
				{:else}
					<span class="v">—</span>
				{/if}
			</div>
		</div>
		{@render topTeams(at.teams, 'all')}
	</section>
	{#if data.seasons.length}<h2 class="sec">Seasons</h2>{/if}
{/if}

{#each data.seasons as s (s.number)}
	<section class="scard">
		<div class="hd">
			<span class="sn">Season {s.number}</span>
			<span class="span">{s.span}</span>
			{#if s.status === 'running'}
				<span class="chip run">IN PROGRESS</span>
			{:else}
				<span class="chip fin">FINISHED</span>
			{/if}
		</div>

		{#if s.podium.entries.length}
			<div class="pod">
				{#each podiumOrder(s.podium.entries) as { e, i } (e.playerId)}
					<a
						class="pc"
						class:p1={i === 0}
						href="{resolve('/players/[id]', { id: String(e.playerId) })}?season={s.number}"
					>
						{#if i === 0}
							<span class="crown">{s.status === 'running' ? 'Leader' : '🏆 Champion'}</span>
						{:else}
							<span class="md">{medal(i)}</span>
						{/if}
						<span class="em">{e.emoji}</span>
						<span class="nm">{e.name}</span>
						<span class="el">{e.rating}</span>
						<span class="rc">{e.wins}–{e.losses}</span>
					</a>
				{/each}
			</div>
			{#if s.podium.provisional}
				<p class="foot">Players need 10 games to qualify.</p>
			{/if}
		{:else if s.status === 'finished'}
			<p class="foot">No champion — nobody reached 10 games.</p>
		{:else}
			<p class="foot">No games yet this season.</p>
		{/if}

		{@render topTeams(s.teams, String(s.number))}
	</section>
{:else}
	<p class="empty">No seasons yet.</p>
{/each}

<style>
	h1 {
		color: var(--onmat);
		margin-bottom: 1rem;
	}
	.scard {
		background: var(--card);
		color: var(--ink);
		border-radius: var(--radius);
		padding: 0.9rem;
		box-shadow: 0 5px 0 rgba(0, 0, 0, 0.28);
		margin-bottom: 14px;
	}
	.alltime {
		border: 2px solid var(--gold);
		box-shadow:
			0 5px 0 rgba(0, 0, 0, 0.28),
			0 0 0 4px rgba(224, 165, 42, 0.18);
	}
	.hd {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		margin-bottom: 0.6rem;
	}
	.sn {
		font-family: var(--display);
		font-weight: 800;
		font-size: 1.05rem;
	}
	.span {
		color: var(--muted);
		font-size: 0.85rem;
	}
	.chip {
		margin-left: auto;
		align-self: center;
		font-family: var(--display);
		font-size: 0.68rem;
		font-weight: 800;
		border-radius: 999px;
		padding: 0.15rem 0.5rem;
	}
	.run {
		background: var(--teal);
		color: #032b28;
	}
	.fin {
		background: transparent;
		border: 1px solid var(--gold);
		color: #8a5e0c;
	}
	.pod {
		display: grid;
		grid-template-columns: 1fr 1.15fr 1fr;
		gap: 0.45rem;
		align-items: end;
	}
	.pc {
		display: flex;
		flex-direction: column;
		align-items: center;
		background: var(--card-hi);
		border: 1px solid var(--line-card);
		border-radius: 12px;
		padding: 0.5rem 0.3rem;
		text-align: center;
		color: inherit;
		text-decoration: none;
	}
	.pc.p1 {
		background: var(--gold-grad);
		border: 0;
		padding: 1rem 0.3rem;
		min-height: 100%;
		color: #3a2b06;
	}
	.crown {
		font-family: var(--display);
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.em {
		font-size: 1.7rem;
	}
	.nm {
		font-weight: 800;
		font-size: 0.85rem;
	}
	.el {
		font-family: var(--display);
		font-weight: 800;
		font-size: 0.95rem;
	}
	.rc {
		font-size: 0.68rem;
		color: var(--muted);
	}
	.p1 .rc {
		color: #5a430c;
	}
	.foot {
		font-size: 0.72rem;
		color: var(--muted);
		text-align: center;
		margin: 0.5rem 0 0;
	}
	.sublabel {
		font-family: var(--display);
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--muted);
		margin: 0.75rem 0 0.35rem;
	}
	.teams {
		display: grid;
		gap: 0.3rem;
	}
	.tm {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		background: var(--card-hi);
		border-radius: 10px;
		padding: 0.35rem 0.6rem;
		font-size: 0.82rem;
		color: inherit;
		text-decoration: none;
	}
	.avs {
		font-size: 1.05rem;
	}
	.tn {
		flex: 1;
		font-weight: 700;
	}
	.tm b {
		font-family: var(--display);
	}
	.tm small {
		color: var(--muted);
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.45rem;
	}
	@media (max-width: 600px) {
		.tiles {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	.tile {
		display: flex;
		flex-direction: column;
		background: var(--card-hi);
		border: 1px solid var(--line-card);
		border-radius: 12px;
		padding: 0.55rem 0.6rem;
		min-width: 0;
	}
	.lb {
		font-family: var(--display);
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.v {
		font-family: var(--display);
		font-weight: 800;
		font-size: 1.05rem;
		margin-top: 0.15rem;
	}
	.w {
		font-size: 0.78rem;
		font-weight: 700;
	}
	.sec {
		font-family: var(--display);
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--onmat-muted);
		margin: 1.2rem 0 0.5rem;
	}
	.empty {
		color: var(--onmat-muted);
	}
</style>
