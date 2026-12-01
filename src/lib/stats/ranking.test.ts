import { describe, it, expect } from 'vitest';
import { rankPlayers } from './ranking';

const row = (id: number, o: Partial<Parameters<typeof rankPlayers>[0][number]> = {}) => ({
	id,
	rated: true,
	rating: 1000,
	games: 5,
	winRate: 0.5,
	longestWinStreak: 1,
	...o
});
const ids = (rows: { id: number }[]) => rows.map((r) => r.id);

describe('rankPlayers', () => {
	it('rating: highest first, unrated last', () => {
		const rows = [
			row(1, { rating: 990 }),
			row(2, { rated: false, rating: 1000 }),
			row(3, { rating: 1050 })
		];
		expect(ids(rankPlayers(rows, 'rating'))).toEqual([3, 1, 2]);
	});

	it('winrate: players under the games threshold sink; ties go to more games', () => {
		const rows = [
			row(1, { winRate: 1, games: 2 }),
			row(2, { winRate: 0.6, games: 5 }),
			row(3, { winRate: 0.6, games: 10 }),
			row(4, { winRate: 0.8, games: 4 })
		];
		expect(ids(rankPlayers(rows, 'winrate'))).toEqual([4, 3, 2, 1]);
	});

	it('streak: longest win streak, rating breaks ties', () => {
		const rows = [
			row(1, { longestWinStreak: 3, rating: 1000 }),
			row(2, { longestWinStreak: 5 }),
			row(3, { longestWinStreak: 3, rating: 1100 })
		];
		expect(ids(rankPlayers(rows, 'streak'))).toEqual([2, 3, 1]);
	});

	it('games: most games first', () => {
		const rows = [row(1, { games: 2 }), row(2, { games: 9 }), row(3, { games: 4 })];
		expect(ids(rankPlayers(rows, 'games'))).toEqual([2, 3, 1]);
	});

	it('does not mutate the input', () => {
		const rows = [row(1, { rating: 900 }), row(2, { rating: 1100 })];
		rankPlayers(rows, 'rating');
		expect(ids(rows)).toEqual([1, 2]);
	});
});
