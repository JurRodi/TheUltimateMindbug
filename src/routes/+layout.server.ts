import { db } from '$lib/server/db';
import { getAllGames, getPlayers } from '$lib/server/db/queries';
import { getSeasons } from '$lib/server/db/seasons';
import { creatureFor } from '$lib/creatures';
import { bannerView, seasonBanner } from '$lib/season/banner';
import { seasonLeader } from '$lib/season/honours';
import { currentSeason, gamesInWindow, windowFor } from '$lib/season/windows';
import type { LayoutServerLoad } from './$types';

async function loadBanner(now: Date) {
	const defs = await getSeasons(db);
	const state = seasonBanner(defs, now);
	if (!state) return null;

	const [games, players] = await Promise.all([getAllGames(db), getPlayers(db)]);
	const subject =
		state.kind === 'upcoming'
			? { window: currentSeason(defs, now), running: true }
			: { window: windowFor(defs, state.season - 1), running: false };
	const lead = subject.window
		? seasonLeader(gamesInWindow(games, subject.window), { running: subject.running })
		: null;
	const player = lead ? players.find((p) => p.id === lead.playerId) : undefined;
	return bannerView(
		state,
		player ? { name: player.name, emoji: creatureFor(player.id, player.avatar) } : null
	);
}

export const load: LayoutServerLoad = async ({ locals }) => ({
	isAdmin: locals.auth.isAdmin,
	flags: locals.flags,
	banner: await loadBanner(new Date()),
	// Public-safe: id/name/avatar only — never the email.
	me: locals.auth.player
		? {
				id: locals.auth.player.id,
				name: locals.auth.player.name,
				avatar: locals.auth.player.avatar
			}
		: null
});
