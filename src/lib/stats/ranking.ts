import type { BoardSort } from '$lib/types';
import { MIN_RANKED_GAMES } from './teams';

export interface RankableRow {
	rated: boolean;
	rating: number;
	games: number;
	winRate: number;
	longestWinStreak: number;
}

const byRating = (a: RankableRow, b: RankableRow) =>
	a.rated === b.rated ? b.rating - a.rating : a.rated ? -1 : 1;

const byWinRate = (a: RankableRow, b: RankableRow) => {
	const aq = a.games >= MIN_RANKED_GAMES;
	const bq = b.games >= MIN_RANKED_GAMES;
	if (aq !== bq) return aq ? -1 : 1;
	return b.winRate - a.winRate || b.games - a.games || byRating(a, b);
};

const comparators: Record<BoardSort, (a: RankableRow, b: RankableRow) => number> = {
	rating: byRating,
	winrate: byWinRate,
	streak: (a, b) => b.longestWinStreak - a.longestWinStreak || byRating(a, b),
	games: (a, b) => b.games - a.games || byRating(a, b)
};

export function rankPlayers<T extends RankableRow>(rows: T[], sort: BoardSort): T[] {
	return [...rows].sort(comparators[sort]);
}
