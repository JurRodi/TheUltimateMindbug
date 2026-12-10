<script lang="ts">
	import { enhance } from '$app/forms';
	import { track } from '$lib/enhance';
	import ConfirmAction from '$lib/components/ConfirmAction.svelte';
	let { data, form } = $props();

	const chip = { upcoming: 'UPCOMING', running: 'RUNNING', finished: 'FINISHED' } as const;
</script>

<div class="card seasons">
	{#each data.seasons as d (d.id)}
		<div class="srow">
			<span class="name">Season {d.number}</span>
			<span class="chip {d.status}">{chip[d.status]}</span>
			{#if d.editable}
				<form
					method="POST"
					action="?/update"
					class="sform"
					use:enhance={track({ success: 'Season updated ✓', reset: false })}
				>
					<input type="hidden" name="id" value={d.id} />
					<input type="date" name="date" value={d.date} aria-label="Season {d.number} start date" />
					<button class="btn secondary" type="submit">Save</button>
				</form>
				<ConfirmAction
					action="?/delete"
					label="Delete"
					question="Delete Season {d.number}?"
					success="Season deleted"
				>
					<input type="hidden" name="id" value={d.id} />
				</ConfirmAction>
			{:else}
				<span class="hint">started {d.date}</span>
			{/if}
		</div>
	{:else}
		<p class="hint">No seasons yet.</p>
	{/each}
</div>

<h2>Start a new season</h2>
<div class="card">
	<form
		method="POST"
		action="?/create"
		class="sform"
		use:enhance={track({ success: 'Season created ✓' })}
	>
		<input type="date" name="date" required aria-label="New season start date" />
		<button class="btn" type="submit">Start new season</button>
	</form>
	<p class="hint">Only the latest season can be changed, and only before it starts.</p>
	{#if form?.error}<p class="err">{form.error}</p>{/if}
</div>

<style>
	h2 {
		font-size: 1.1rem;
		margin: 1.4rem 0 0.6rem;
	}
	.seasons {
		display: flex;
		flex-direction: column;
	}
	.srow {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-wrap: wrap;
		padding: 0.55rem 0;
		border-bottom: 1px solid var(--line-card);
	}
	.srow:last-child {
		border-bottom: 0;
	}
	.sform {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex-wrap: wrap;
	}
	.name {
		font-family: var(--display);
		font-weight: 800;
		color: var(--ink);
		min-width: 5.5rem;
	}
	.chip {
		font-family: var(--display);
		font-size: 0.65rem;
		font-weight: 800;
		border-radius: 999px;
		padding: 0.15rem 0.55rem;
	}
	.running {
		background: var(--teal);
		color: #032b28;
	}
	.upcoming {
		border: 1px solid var(--gold);
		color: #8a5e0c;
	}
	.finished {
		background: rgba(0, 0, 0, 0.08);
		color: var(--muted);
	}
	.hint {
		margin: 0.5rem 0 0;
	}
	.srow .hint {
		margin: 0;
	}
	.err {
		color: var(--danger);
		font-weight: 700;
		margin: 0.6rem 0 0;
	}
</style>
