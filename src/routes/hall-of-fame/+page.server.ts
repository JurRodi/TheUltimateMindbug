import { db } from '$lib/server/db';
import { getPlayers, getAllGames } from '$lib/server/db/queries';
import { getSeasons } from '$lib/server/db/seasons';
import { creatureFor } from '$lib/creatures';
import { currentSeason, gamesInWindow, seasonSpanLabel, startedSeasons } from '$lib/season/windows';
import { allTimeRecords, seasonChampions, seasonPodium, seasonTopTeams } from '$lib/season/honours';
import { TZ } from '$lib/time';

const sinceFmt = new Intl.DateTimeFormat('en-GB', {
	month: 'short',
	year: 'numeric',
	timeZone: TZ
});
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const now = new Date();
	const [players, games, defs] = await Promise.all([
		getPlayers(db),
		getAllGames(db),
		getSeasons(db)
	]);
	const byId = new Map(players.map((p) => [p.id, p]));
	const member = (id: number) => ({
		id,
		name: byId.get(id)?.name ?? `#${id}`,
		emoji: creatureFor(id, byId.get(id)?.avatar)
	});
	const runningNumber = currentSeason(defs, now)?.number;

	const seasons = startedSeasons(defs, now).map((w) => {
		const seasonGames = gamesInWindow(games, w);
		const podium = seasonPodium(seasonGames, { running: w.number === runningNumber });
		return {
			number: w.number,
			span: seasonSpanLabel(w),
			status: w.number === runningNumber ? ('running' as const) : ('finished' as const),
			podium: {
				...podium,
				entries: podium.entries.map((e) => ({ ...e, ...member(e.playerId) }))
			},
			teams: seasonTopTeams(seasonGames).map((t) => ({
				...t,
				members: t.playerIds.map(member)
			}))
		};
	});

	const champions = seasonChampions(defs, games, now);
	const titles = (id: number) => champions.get(id)?.length ?? 0;
	const allPodium = seasonPodium(games, { running: true });
	const records = allTimeRecords(games, champions);
	const first = games.reduce<string | null>(
		(min, g) => (min === null || g.playedAt < min ? g.playedAt : min),
		null
	);
	const allTime = games.length
		? {
				since: first ? sinceFmt.format(new Date(first)) : null,
				games: games.length,
				podium: {
					...allPodium,
					entries: allPodium.entries.map((e) => ({
						...e,
						...member(e.playerId),
						titles: titles(e.playerId)
					}))
				},
				teams: seasonTopTeams(games).map((t) => ({ ...t, members: t.playerIds.map(member) })),
				records: {
					mostTitles: records.mostTitles && {
						...records.mostTitles,
						...member(records.mostTitles.playerId)
					},
					longestStreak: records.longestStreak && {
						...records.longestStreak,
						...member(records.longestStreak.playerId)
					},
					bestWinRate: records.bestWinRate && {
						...records.bestWinRate,
						...member(records.bestWinRate.playerId)
					},
					rivalry: records.rivalry && {
						...records.rivalry,
						members: records.rivalry.playerIds.map(member)
					},
					peakElo: records.peakElo && {
						...records.peakElo,
						when: sinceFmt.format(new Date(records.peakElo.playedAt)),
						...member(records.peakElo.playerId)
					},
					mostWins: records.mostWins && {
						...records.mostWins,
						...member(records.mostWins.playerId)
					},
					mostGames: records.mostGames && {
						...records.mostGames,
						...member(records.mostGames.playerId)
					},
					longestLossStreak: records.longestLossStreak && {
						...records.longestLossStreak,
						...member(records.longestLossStreak.playerId)
					}
				}
			}
		: null;

	return { allTime, seasons };
};
