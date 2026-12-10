import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { getPlayers, getAllGames, getMvpCounts } from '$lib/server/db/queries';
import { teamStats, teamGameLog, teamNetSeries, teamStreak } from '$lib/stats/teams';
import { getSeasons } from '$lib/server/db/seasons';
import { gamesInWindow, parseSeasonParam, seasonOptions, windowFor } from '$lib/season/windows';
import { creatureFor } from '$lib/creatures';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals, url }) => {
	const ids = params.id.split('-').map((s) => Number(s));
	if (ids.length < 2 || ids.some((n) => !Number.isInteger(n))) throw error(404, 'Team not found');
	const key = [...ids].sort((a, b) => a - b).join('-');

	const now = new Date();
	const defs = await getSeasons(db);
	const season = parseSeasonParam(url.searchParams.get('season'), defs, now);
	const w = windowFor(defs, season);
	// Only add the MVP count query to the batch when the feature is on; the
	// destructure default covers the disabled case (query absent from the batch).
	const mvpCalls = locals.flags.mvp ? [getMvpCounts(db, w?.from, w?.to ?? undefined)] : [];
	const [players, allGames, mvpCounts = new Map<number, number>()] = await Promise.all([
		getPlayers(db),
		getAllGames(db),
		...mvpCalls
	]);
	const memberIds = [...ids].sort((a, b) => a - b);
	const inKey = (t: { playerIds: number[] }) => t.playerIds.join('-') === key;
	if (!teamStats(allGames, { track: 'total' }).some(inKey)) throw error(404, 'Team not found');
	const games = gamesInWindow(allGames, w);
	const teams = teamStats(games, { track: 'total' });
	const rankIndex = teams.findIndex(inKey);
	const team = rankIndex >= 0 ? teams[rankIndex] : null;

	const nameById = new Map(players.map((p) => [p.id, p.name]));
	const avatarById = new Map(players.map((p) => [p.id, p.avatar]));
	const resolve = (pid: number) => ({
		id: pid,
		name: nameById.get(pid) ?? `#${pid}`,
		emoji: creatureFor(pid, avatarById.get(pid))
	});

	const history = teamGameLog(games, memberIds).map((e) => ({
		gameId: e.gameId,
		playedAt: e.playedAt,
		format: e.format,
		won: e.won,
		netAfter: e.netAfter,
		opponents: e.opponentIds.map(resolve)
	}));

	const mvps = memberIds.reduce((sum, id) => sum + (mvpCounts.get(id) ?? 0), 0);

	return {
		key,
		members: memberIds.map(resolve),
		format: memberIds.length === 2 ? '2v2' : '3v3',
		rank: team ? rankIndex + 1 : null,
		rankTotal: teams.length,
		record: team
			? { wins: team.wins, losses: team.losses, games: team.games, winRate: team.winRate }
			: { wins: 0, losses: 0, games: 0, winRate: 0 },
		netRecord: team ? team.wins - team.losses : 0,
		streak: team ? teamStreak(games, memberIds) : 0,
		series: team ? teamNetSeries(games, memberIds) : [],
		history,
		mvps,
		season,
		seasonOptions: seasonOptions(defs, now)
	};
};
