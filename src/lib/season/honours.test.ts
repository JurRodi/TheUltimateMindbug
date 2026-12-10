import { describe, it, expect } from 'vitest';
import {
	seasonPodium,
	seasonLeader,
	seasonTopTeams,
	seasonChampions,
	allTimeRecords
} from './honours';
import type { SeasonDef } from './windows';
import type { GameInput } from '$lib/types';

const S1: SeasonDef = { id: 1, number: 1, startsAt: '2026-07-31T22:00:00.000Z' };
const S2: SeasonDef = { id: 2, number: 2, startsAt: '2026-12-31T23:00:00.000Z' };

let nextId = 1;
const game = (a: number[], b: number[], winnerSide: 'A' | 'B', day = 1): GameInput => ({
	id: nextId++,
	playedAt: `2026-09-${String(day).padStart(2, '0')}T10:00:00Z`,
	format: '2v2',
	winnerSide,
	sideA: a,
	sideB: b
});

function podiumFixture(): GameInput[] {
	const games: GameInput[] = [];
	for (let i = 1; i <= 10; i++) {
		games.push(i === 10 ? game([1, 5], [3, 6], 'A', i) : game([1, 2], [3, 4], 'A', i));
	}
	return games;
}

describe('seasonPodium', () => {
	it('excludes players under the minimum games when not running', () => {
		const p = seasonPodium(podiumFixture(), { running: false });
		expect(p.entries.map((e) => e.playerId)).toEqual([1, 3]);
		expect(p.provisional).toBe(false);
		expect(p.entries[0]).toMatchObject({ wins: 10, losses: 0, games: 10 });
		expect(Number.isInteger(p.entries[0].rating)).toBe(true);
	});

	it('falls back to top 3 by Elo when running and nobody qualifies', () => {
		const games = [game([1, 2], [3, 4], 'A', 1), game([1, 2], [3, 4], 'A', 2)];
		const p = seasonPodium(games, { running: true });
		expect(p.provisional).toBe(true);
		expect(p.entries).toHaveLength(3);
		expect(p.entries.map((e) => e.playerId).slice(0, 2)).toEqual([1, 2]);
	});

	it('is empty for a finished season with nobody qualifying', () => {
		const games = [game([1, 2], [3, 4], 'A')];
		expect(seasonPodium(games, { running: false })).toEqual({ entries: [], provisional: false });
	});

	it('breaks ties by games desc then player id asc', () => {
		const games: GameInput[] = [];
		for (let i = 1; i <= 10; i++) {
			games.push(game([1, 2], [3, 4], 'A', i));
		}
		const p = seasonPodium(games, { running: false });
		expect(p.entries.map((e) => e.playerId)).toEqual([1, 2, 3]);
	});

	it('seasonLeader is the first entry or null', () => {
		expect(seasonLeader(podiumFixture(), { running: false })?.playerId).toBe(1);
		expect(seasonLeader([], { running: true })).toBeNull();
	});
});

describe('seasonTopTeams', () => {
	it('requires 5 games and returns at most 3', () => {
		const games: GameInput[] = [];
		for (let i = 0; i < 5; i++) games.push(game([1, 2], [3, 4], 'A', i + 1));
		for (let i = 0; i < 4; i++) games.push(game([5, 6], [7, 8], 'A', i + 10));
		const teams = seasonTopTeams(games);
		expect(teams.map((t) => t.playerIds.join('-'))).toEqual(['1-2', '3-4']);
		expect(teams.every((t) => t.games >= 5)).toBe(true);
	});

	it('caps at 3', () => {
		const games: GameInput[] = [];
		for (let i = 0; i < 5; i++) {
			games.push(game([1, 2], [3, 4], 'A', i + 1));
			games.push(game([5, 6], [7, 8], 'A', i + 10));
		}
		expect(seasonTopTeams(games)).toHaveLength(3);
	});
});

describe('seasonChampions', () => {
	const games = podiumFixture();
	it('maps the winner of a finished season', () => {
		const m = seasonChampions([S1, S2], games, new Date('2027-01-02T12:00:00Z'));
		expect(m.get(1)).toEqual([1]);
		expect(m.size).toBe(1);
	});
	it('is empty while the season is still running', () => {
		expect(seasonChampions([S1, S2], games, new Date('2026-12-10T12:00:00Z')).size).toBe(0);
	});
});

describe('allTimeRecords', () => {
	it('returns nulls with no games', () => {
		expect(allTimeRecords([], new Map())).toEqual({
			mostTitles: null,
			longestStreak: null,
			bestWinRate: null,
			rivalry: null,
			peakElo: null,
			mostWins: null,
			mostGames: null,
			longestLossStreak: null
		});
	});

	it('picks most titles, longest streak, best qualified win rate and best team', () => {
		const games = podiumFixture();
		games.push(game([5, 6], [2, 4], 'A', 20));
		const r = allTimeRecords(
			games,
			new Map([
				[3, [1]],
				[2, [2, 3]]
			])
		);
		expect(r.mostTitles).toEqual({ playerId: 2, seasons: [2, 3] });
		expect(r.longestStreak).toEqual({ playerId: 1, length: 10 });
		// 5 and 6 have perfect records but under 10 games, so they don't qualify.
		expect(r.bestWinRate).toEqual({ playerId: 1, winRate: 1, games: 10 });
		expect(r.mostWins).toEqual({ playerId: 1, wins: 10 });
		// 1 and 3 faced each other in all 10 games; the leader of the head-to-head comes first.
		expect(r.rivalry).toEqual({ playerIds: [1, 3], wins: [10, 0] });
		expect(r.mostGames).toEqual({ playerId: 1, games: 10 });
		expect(r.longestLossStreak).toEqual({ playerId: 3, length: 10 });
		expect(r.peakElo?.playerId).toBe(1);
		expect(r.peakElo?.rating).toBeGreaterThan(1000);
		expect(r.peakElo?.playedAt).toBe('2026-09-10T10:00:00Z');
	});
});

describe('allTimeRecords rivalry', () => {
	it('puts the head-to-head leader first and breaks ties by closest score', () => {
		const games = [
			game([1], [2], 'B', 1),
			game([1], [2], 'B', 2),
			game([1], [2], 'A', 3),
			game([3], [4], 'A', 4),
			game([3], [4], 'A', 5),
			game([3], [4], 'A', 6)
		];
		expect(allTimeRecords(games, new Map()).rivalry).toEqual({ playerIds: [2, 1], wins: [2, 1] });
	});
});
