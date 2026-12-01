<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Matchup from '$lib/components/Matchup.svelte';
	import GameTags from '$lib/components/GameTags.svelte';
	import Segmented from '$lib/components/Segmented.svelte';
	import ConfirmAction from '$lib/components/ConfirmAction.svelte';
	import { enhance } from '$app/forms';
	import { fullDate, dateTime } from '$lib/format';
	import { track } from '$lib/enhance';
	import { TZ } from '$lib/time';
	let { data, form } = $props();

	let editing = $state<number | null>(null);
	let saving = $state(false);

	const presets = [
		{ v: 'all', l: 'All' },
		{ v: 'today', l: 'Today' },
		{ v: 'week', l: 'Week' },
		{ v: 'month', l: 'Month' }
	];
	// Local editable copies of the date inputs, seeded from the URL-derived data
	// and re-synced whenever navigation changes it (the component persists across
	// same-route navigations, so a plain initializer would go stale).
	let customFrom = $state(untrack(() => data.from));
	let customTo = $state(untrack(() => data.to));
	$effect(() => {
		customFrom = data.from;
		customTo = data.to;
	});
	const filtered = $derived(data.range !== 'all');

	function nav(qs: string) {
		goto(resolve(qs ? `/games?${qs}` : '/games'), { keepFocus: true, noScroll: true });
	}
	function selectPreset(r: string) {
		nav(r === 'all' ? '' : `range=${r}`);
	}
	function applyCustom() {
		const parts: string[] = [];
		if (customFrom) parts.push(`from=${customFrom}`);
		if (customTo) parts.push(`to=${customTo}`);
		nav(parts.join('&'));
	}
	function clearFilter() {
		nav('');
	}
	function pageHref(n: number) {
		const parts: string[] = [];
		if (data.range !== 'all' && data.range !== 'custom') parts.push(`range=${data.range}`);
		if (data.from) parts.push(`from=${data.from}`);
		if (data.to) parts.push(`to=${data.to}`);
		parts.push(`page=${n}`);
		return resolve(`/games?${parts.join('&')}`);
	}
</script>

<h1>Games 🎲</h1>
{#if data.isAdmin}
	<p class="sub">
		Delete a mistaken game or fix when it was played. Ratings recompute automatically.
	</p>
{:else}
	<p class="sub">Every game logged, newest first.</p>
{/if}

<div class="filters">
	<Segmented options={presets} value={data.range} tone="mat" onselect={selectPreset} />
	<div class="range">
		<label>From <input type="date" bind:value={customFrom} onchange={applyCustom} /></label>
		<label>To <input type="date" bind:value={customTo} onchange={applyCustom} /></label>
		{#if data.range === 'custom'}
			<button class="clear" onclick={clearFilter}>Clear</button>
		{/if}
	</div>
</div>

{#if data.games.length === 0}
	<p class="card">{filtered ? 'No games match this filter.' : 'No games logged yet.'}</p>
{:else}
	<div class="log">
		{#each data.games as g (g.id)}
			<div class="card row">
				<div class="mid">
					<div class="line1">
						<GameTags
							format={g.format}
							date={data.isAdmin
								? `${fullDate(g.playedAt, TZ)} · ${g.local.time}`
								: fullDate(g.playedAt)}
							ranked={g.ranked}
							tournament={g.tournament}
						/>
						{#if data.isAdmin}
							<span class="audit">
								Entered by {g.enteredBy ?? 'unknown'}{#if g.createdAt}
									· {dateTime(g.createdAt)}{/if}
							</span>
						{/if}
					</div>
					<div class="mu">
						<Matchup teamA={g.sideA} teamB={g.sideB} winner={g.winnerSide} />
					</div>
					{#if editing === g.id}
						<form
							method="POST"
							action="?/setPlayedAt"
							class="edit"
							use:enhance={track({
								pending: (on) => (saving = on),
								success: 'Time updated ✓',
								onSuccess: () => (editing = null)
							})}
						>
							<input type="hidden" name="id" value={g.id} />
							<input type="date" name="date" value={g.local.date} required />
							<input type="time" name="time" value={g.local.time} required />
							<button class="btn" type="submit" disabled={saving}>
								{#if saving}<span class="spin" aria-hidden="true"></span>{:else}Save{/if}
							</button>
							<button class="btn secondary" type="button" onclick={() => (editing = null)}
								>Cancel</button
							>
							{#if form && 'editId' in form && form.editId === g.id}
								<span class="err">{form.error}</span>
							{/if}
						</form>
					{/if}
				</div>
				{#if data.isAdmin && !g.tournament}
					<div class="actions">
						{#if editing !== g.id}
							<button class="btn secondary" type="button" onclick={() => (editing = g.id)}
								>✏️ Edit</button
							>
						{/if}
						<ConfirmAction
							action="?/delete"
							label="🗑 Delete"
							question="Delete?"
							success="Game deleted ✓"
						>
							<input type="hidden" name="id" value={g.id} />
						</ConfirmAction>
					</div>
				{/if}
			</div>
		{/each}
	</div>

	<div class="pager">
		{#if data.page > 1}
			<a class="pbtn" href={pageHref(data.page - 1)}>‹ Prev</a>
		{:else}
			<span class="pbtn disabled">‹ Prev</span>
		{/if}
		<span class="pmeta">Page {data.page} of {data.pageCount} · {data.total} games</span>
		{#if data.page < data.pageCount}
			<a class="pbtn" href={pageHref(data.page + 1)}>Next ›</a>
		{:else}
			<span class="pbtn disabled">Next ›</span>
		{/if}
	</div>
{/if}

<style>
	.sub {
		color: var(--onmat-muted);
		font-size: 0.9rem;
		margin: 0.2rem 0 1rem;
	}
	.log {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		padding: 0.6rem 0.8rem;
	}
	.mid {
		flex: 1;
		min-width: 0;
	}
	.line1 {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		flex-wrap: wrap;
	}
	.mu {
		margin-top: 0.3rem;
	}
	.actions {
		display: flex;
		gap: 0.4rem;
	}
	.edit {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.5rem;
	}
	.edit input {
		padding: 0.3rem 0.4rem;
		border-radius: 8px;
		border: 1.5px solid var(--surface-2);
		background: var(--bg);
		color: var(--ink);
		font-size: 0.8rem;
	}
	.err {
		color: var(--danger);
		font-size: 0.78rem;
		font-weight: 700;
	}
	.audit {
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--muted);
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 0.9rem;
		margin-bottom: 1rem;
	}
	.range {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.range label {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		font-size: 0.72rem;
		font-weight: 800;
		color: var(--onmat-muted);
	}
	.range input {
		padding: 0.3rem 0.4rem;
		border-radius: 8px;
		border: 1.5px solid var(--surface-2);
		background: var(--bg);
		color: var(--ink);
		font-size: 0.8rem;
	}
	.clear {
		border: none;
		background: rgba(0, 0, 0, 0.24);
		color: var(--onmat-muted);
		font-family: var(--display);
		font-weight: 800;
		font-size: 0.72rem;
		border-radius: 999px;
		padding: 0.3rem 0.7rem;
		cursor: pointer;
	}
	.pager {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
		margin-top: 1rem;
	}
	.pbtn {
		font-family: var(--display);
		font-weight: 800;
		font-size: 0.8rem;
		color: var(--onmat);
		text-decoration: none;
		background: rgba(0, 0, 0, 0.24);
		border-radius: 999px;
		padding: 0.4rem 0.85rem;
	}
	.pbtn.disabled {
		opacity: 0.4;
	}
	.pmeta {
		font-size: 0.78rem;
		color: var(--onmat-muted);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
</style>
