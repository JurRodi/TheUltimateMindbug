<script lang="ts">
	import { enhance } from '$app/forms';
	import { FLAGS, FLAG_KEYS } from '$lib/flags';
	import { track } from '$lib/enhance';
	let { data } = $props();

	// The key of the flag whose toggle is mid-request, or null when idle.
	let flagSaving = $state<string | null>(null);
</script>

<h2>Feature flags</h2>
<div class="card flags">
	{#each FLAG_KEYS as key (key)}
		{@const on = data.flags[key]}
		<div class="flag">
			<div class="flag-text">
				<span class="flag-name">{FLAGS[key].label} {on ? '⭐' : ''}</span>
				<span class="hint">{FLAGS[key].description}</span>
			</div>
			<form
				method="POST"
				action="?/setFlag"
				use:enhance={track({
					pending: (busy) => (flagSaving = busy ? key : null),
					success: () => `${FLAGS[key].label} ${data.flags[key] ? 'disabled' : 'enabled'} ✓`,
					reset: false
				})}
			>
				<input type="hidden" name="key" value={key} />
				<input type="hidden" name="enabled" value={on ? 'false' : 'true'} />
				<button class="btn" class:danger-soft={on} type="submit" disabled={flagSaving === key}>
					{#if flagSaving === key}<span class="spin" aria-hidden="true"></span>{/if}
					{on ? 'Disable' : 'Enable'}
				</button>
			</form>
		</div>
	{/each}
</div>

<style>
	h2 {
		font-size: 1.1rem;
		margin: 0 0 0.6rem;
	}
	.flags {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.flag {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		flex-wrap: wrap;
	}
	.flag-text {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		min-width: 0;
	}
	.flag-name {
		font-family: var(--display);
		font-weight: 800;
		color: var(--ink);
	}

	.hint {
		color: var(--muted);
	}
</style>
