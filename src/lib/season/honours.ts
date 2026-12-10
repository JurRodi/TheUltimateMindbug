import type { GameInput } from '$lib/types';
import { computeTrack } from '$lib/rating/engine';
import { teamStats, type TeamRecord } from '$lib/stats/teams';
import { allPlayerStats } from '$lib/stats/aggregate';
import { gamesInWindow, seasonWindows, type SeasonDef } from './windows';

export const PODIUM_MIN_GAMES = 10;
export const TEAM_MIN_GAMES = 5;

export interface PodiumEntry {
	playerId: number;
	rating: number;
	wins: number;
	losses: number;
	games: number;
}
export interface Podium {
	entries: PodiumEntry[];
	provisional: boolean;
}

function allEntries(seasonGames: GameInput[]): PodiumEntry[] {
	const record = new Map<number, { wins: number; losses: number }>();
	for (const g of seasonGames) {
		for (const [ids, side] of [
			[g.sideA, 'A'],
			[g.sideB, 'B']
		] as const) {
			for (const id of ids) {
				const r = record.get(id) ?? { wins: 0, losses: 0 };
				if (g.winnerSide === side) r.wins++;
				else r.losses++;
				record.set(id, r);
			}
		}
	}
	const { current } = computeTrack(seasonGames);
	return [...record].map(([playerId, r]) => ({
		playerId,
		rating: Math.round(current[playerId]),
		wins: r.wins,
		losses: r.losses,
		games: r.wins + r.losses
	}));
}

const byRank = (a: PodiumEntry, b: PodiumEntry) =>
	b.rating - a.rating || b.games - a.games || a.playerId - b.playerId;

export function seasonPodium(seasonGames: GameInput[], opts: { running: boolean }): Podium {
	const all = allEntries(seasonGames);
	const qualified = all.filter((e) => e.games >= PODIUM_MIN_GAMES).sort(byRank);
	if (qualified.length > 0) return { entries: qualified.slice(0, 3), provisional: false };
	if (!opts.running) return { entries: [], provisional: false };
	return { entries: all.sort(byRank).slice(0, 3), provisional: true };
}

export const seasonLeader = (
	seasonGames: GameInput[],
	opts: { running: boolean }
): PodiumEntry | null => seasonPodium(seasonGames, opts).entries[0] ?? null;

export const seasonTopTeams = (seasonGames: GameInput[]): TeamRecord[] =>
	teamStats(seasonGames, { track: 'total' })
		.filter((t) => t.games >= TEAM_MIN_GAMES)
		.slice(0, 3);

export function seasonChampions(
	defs: SeasonDef[],
	games: GameInput[],
	now: Date
): Map<number, number[]> {
	const champions = new Map<number, number[]>();
	const windows = seasonWindows(defs);
	for (const w of windows) {
		if (!w.to || Date.parse(w.to) > now.getTime()) continue;
		const champ = seasonLeader(gamesInWindow(games, w), { running: false });
		if (!champ) continue;
		champions.set(champ.playerId, [...(champions.get(champ.playerId) ?? []), w.number]);
	}
	return champions;
}

export interface AllTimeRecords {
	mostTitles: { playerId: number; seasons: number[] } | null;
	longestStreak: { playerId: number; length: number } | null;
	bestWinRate: { playerId: number; winRate: number; games: number } | null;
	rivalry: { playerIds: [number, number]; wins: [number, number] } | null;
	peakElo: { playerId: number; rating: number; playedAt: string } | null;
	mostWins: { playerId: number; wins: number } | null;
	mostGames: { playerId: number; games: number } | null;
	longestLossStreak: { playerId: number; length: number } | null;
}

export function allTimeRecords(
	games: GameInput[],
	champions: Map<number, number[]>
): AllTimeRecords {
	const ids = [...new Set(games.flatMap((g) => [...g.sideA, ...g.sideB]))].sort((a, b) => a - b);
	const stats = allPlayerStats(games, ids, { track: 'total' });

	const [titled] = [...champions]
		.map(([playerId, seasons]) => ({ playerId, seasons }))
		.sort((a, b) => b.seasons.length - a.seasons.length || a.playerId - b.playerId);
	const [streaky] = stats
		.filter((s) => s.longestWinStreak > 0)
		.sort((a, b) => b.longestWinStreak - a.longestWinStreak || a.games - b.games);
	const [winner] = stats
		.filter((s) => s.games >= PODIUM_MIN_GAMES)
		.sort((a, b) => b.winRate - a.winRate || b.games - a.games);

	const [busiest] = [...stats].sort((a, b) => b.games - a.games || a.playerId - b.playerId);
	const [biggestWinner] = [...stats].sort((a, b) => b.wins - a.wins || a.games - b.games);
	const [unluckiest] = stats
		.filter((s) => s.longestLossStreak > 0)
		.sort((a, b) => b.longestLossStreak - a.longestLossStreak || b.games - a.games);
	const h2h = new Map<string, { playerIds: [number, number]; wins: [number, number] }>();
	for (const g of games) {
		for (const a of g.sideA)
			for (const b of g.sideB) {
				const [lo, hi] = a < b ? [a, b] : [b, a];
				const key = `${lo}-${hi}`;
				const r = h2h.get(key) ?? { playerIds: [lo, hi], wins: [0, 0] };
				const winner = g.winnerSide === 'A' ? a : b;
				r.wins[winner === lo ? 0 : 1]++;
				h2h.set(key, r);
			}
	}
	const total = (r: { wins: [number, number] }) => r.wins[0] + r.wins[1];
	const gap = (r: { wins: [number, number] }) => Math.abs(r.wins[0] - r.wins[1]);
	// Ties go to the closest head-to-head.
	const [rival] = [...h2h.values()].sort((a, b) => total(b) - total(a) || gap(a) - gap(b));
	const rivalry: AllTimeRecords['rivalry'] =
		rival && rival.wins[1] > rival.wins[0]
			? {
					playerIds: [rival.playerIds[1], rival.playerIds[0]],
					wins: [rival.wins[1], rival.wins[0]]
				}
			: (rival ?? null);

	// History is chronological, so a strict > keeps whoever reached the peak first.
	let peak: AllTimeRecords['peakElo'] = null;
	for (const h of computeTrack(games).history) {
		if (!peak || h.ratingAfter > peak.rating)
			peak = { playerId: h.playerId, rating: h.ratingAfter, playedAt: h.playedAt };
	}

	return {
		mostTitles: titled ?? null,
		longestStreak: streaky
			? { playerId: streaky.playerId, length: streaky.longestWinStreak }
			: null,
		bestWinRate: winner
			? { playerId: winner.playerId, winRate: winner.winRate, games: winner.games }
			: null,
		rivalry,
		peakElo: peak && { ...peak, rating: Math.round(peak.rating) },
		mostWins: biggestWinner?.wins
			? { playerId: biggestWinner.playerId, wins: biggestWinner.wins }
			: null,
		mostGames: busiest ? { playerId: busiest.playerId, games: busiest.games } : null,
		longestLossStreak: unluckiest
			? { playerId: unluckiest.playerId, length: unluckiest.longestLossStreak }
			: null
	};
}
