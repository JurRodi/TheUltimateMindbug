import { db } from '$lib/server/db';
import { getPlayers, getAllGames, getMvpCounts } from '$lib/server/db/queries';
import { computeRatings } from '$lib/rating/engine';
import { allPlayerStats } from '$lib/stats/aggregate';
import { getTournaments } from '$lib/server/db/tournaments';
import { titleCounts } from '$lib/tournament/summary';
import { teamStats } from '$lib/stats/teams';
import { weekSummary } from '$lib/stats/summary';
import { rankPlayers } from '$lib/stats/ranking';
import { getSeasons } from '$lib/server/db/seasons';
import {
	currentSeason,
	gamesInWindow,
	inWindow,
	parseSeasonParam,
	seasonCookieValue,
	seasonSpanLabel,
	seasonOptions,
	windowFor
} from '$lib/season/windows';
import { seasonLeader } from '$lib/season/honours';
import { creatureFor } from '$lib/creatures';
import { TZ } from '$lib/time';
import type { Track, BoardSort } from '$lib/types';
import type { PageServerLoad } from './$types';

const part = (iso: string, opts: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...opts }).format(new Date(iso));
const sinceLabel = (iso: string) =>
	`${part(iso, { month: 'short' })} ${part(iso, { year: 'numeric' })}`;
const dayLabel = (iso: string) => `${part(iso, { day: 'numeric' })} ${sinceLabel(iso)}`;

export const load: PageServerLoad = async ({ url, cookies, locals }) => {
	// The board's view/format/sort are sticky: the URL wins when present, else
	// we fall back to the last selection saved in a cookie, else the default.
	// This keeps the filter stateful when returning to the board from a detail
	// page (whose back-link points at a bare `/`) or the nav "Board" link.
	// Anything unrecognized clamps to the default so a bad/stale value never 500s.
	const [savedView, savedFormat, savedSeason, savedSort] = (cookies.get('mb_board') ?? '').split(
		'|'
	);
	const viewParam = url.searchParams.get('view') ?? savedView;
	const view: 'players' | 'teams' = viewParam === 'teams' ? 'teams' : 'players';
	const rawFormat = url.searchParams.get('format') ?? savedFormat;
	let format: Track =
		rawFormat === '1v1' || rawFormat === '2v2' || rawFormat === '3v3' ? rawFormat : 'total';
	// A 1v1 has no team; the Teams view falls back to Total.
	if (view === 'teams' && format === '1v1') format = 'total';
	const sortParam = url.searchParams.get('sort') ?? savedSort;
	const sort: BoardSort =
		sortParam === 'winrate' || sortParam === 'streak' || sortParam === 'games'
			? sortParam
			: 'rating';
	const now = new Date();
	const [allGames, defs] = await Promise.all([getAllGames(db), getSeasons(db)]);
	const season = parseSeasonParam(url.searchParams.get('season') ?? savedSeason, defs, now);
	const w = windowFor(defs, season);
	const current = currentSeason(defs, now);
	cookies.set('mb_board', `${view}|${format}|${seasonCookieValue(season, defs, now)}|${sort}`, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: 60 * 60 * 24 * 365
	});
	const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
	const weekAgoIso = current && current.from > weekAgo ? current.from : weekAgo;

	// Only add the MVP count queries to the batch when the feature is on; the
	// destructure defaults cover the disabled case (queries absent from the batch).
	const empty = new Map<number, number>();
	const mvpCalls = locals.flags.mvp
		? [
				getMvpCounts(db, w?.from, w?.to ?? undefined),
				getMvpCounts(db, weekAgoIso, current?.to ?? undefined)
			]
		: [];
	const [players, allTournaments, mvpCounts = empty, weeklyMvpCounts = empty] = await Promise.all([
		getPlayers(db),
		getTournaments(db),
		...mvpCalls
	]);
	const games = gamesInWindow(allGames, w);
	const titles = titleCounts(
		allTournaments.filter((t) => inWindow(t.tournament.finishedAt ?? t.tournament.createdAt, w))
	);
	const nameById = new Map(players.map((p) => [p.id, p.name]));
	const avatarById = new Map(players.map((p) => [p.id, p.avatar]));

	// Player ranking. Note: allPlayerStats takes the Track string (`format`), NOT the TrackResult.
	const track = computeRatings(games)[format];
	const stats = allPlayerStats(
		games,
		players.map((p) => p.id),
		{ track: format }
	);
	const statById = new Map(stats.map((s) => [s.playerId, s]));
	const unsorted = players
		.filter((p) => p.isActive)
		.map((p) => ({ p, s: statById.get(p.id)! }))
		.filter(({ s }) => season === 'all' || s.games > 0)
		.map(({ p, s }) => {
			const rated = track.current[p.id] !== undefined;
			return {
				player: p,
				rating: Math.round(track.current[p.id] ?? 1000),
				rated,
				games: s.games,
				wins: s.wins,
				winRate: s.winRate,
				streak: s.streak,
				longestWinStreak: s.longestWinStreak,
				mvps: mvpCounts.get(p.id) ?? 0,
				titles: titles.get(p.id) ?? 0
			};
		});
	const rows = rankPlayers(unsorted, sort);

	// Team records (no Elo — ranked by record inside teamStats).
	const teams = teamStats(games, { track: format }).map((t) => ({
		...t,
		names: t.playerIds.map((id) => nameById.get(id) ?? `#${id}`),
		avatars: t.playerIds.map((id) => avatarById.get(id) ?? null),
		mvps: t.playerIds.reduce((sum, id) => sum + (mvpCounts.get(id) ?? 0), 0)
	}));

	// MVP of the week: the player with the most MVP wins from games played in the
	// last 7 days (null if none awarded this week). Ties resolve to the first max.
	let weeklyMvp: { name: string; count: number } | null = null;
	for (const [id, count] of weeklyMvpCounts) {
		if (!weeklyMvp || count > weeklyMvp.count) {
			weeklyMvp = { name: nameById.get(id) ?? `#${id}`, count };
		}
	}

	// "This week" card: always the current season's games, whatever season is viewed.
	const weekGames = current ? gamesInWindow(allGames, current) : allGames;
	const weekMatchesView = current ? season === current.number : season === 'all';
	const weekTrack = weekMatchesView ? track : computeRatings(weekGames)[format];
	const summary = weekSummary(weekGames, weekTrack.history, format, now);
	const weekly = {
		games: summary.gamesThisWeek,
		delta: summary.gamesDelta,
		climb: summary.biggestClimb
			? {
					name: nameById.get(summary.biggestClimb.playerId) ?? `#${summary.biggestClimb.playerId}`,
					gain: Math.round(summary.biggestClimb.gain)
				}
			: null,
		mvp: weeklyMvp
	};

	const leaderId =
		seasonLeader(games, { running: season === 'all' || season === current?.number })?.playerId ??
		null;
	const leaderPlayer = players.find((p) => p.id === leaderId);
	const leaderText = leaderPlayer
		? `${creatureFor(leaderPlayer.id, leaderPlayer.avatar)} ${leaderPlayer.name}`
		: '—';

	const gamesRow = { label: 'games played', value: String(games.length) };
	const seasonCard =
		w === null
			? {
					title: 'All time',
					finished: false,
					rows: [
						{
							label: 'since',
							value: games.length
								? sinceLabel(
										games.reduce((m, g) => (g.playedAt < m ? g.playedAt : m), games[0].playedAt)
									)
								: '—'
						},
						gamesRow,
						{ label: 'leader', value: leaderText }
					]
				}
			: w.to !== null && Date.parse(w.to) <= now.getTime()
				? {
						title: `Season ${w.number}`,
						finished: true,
						rows: [
							{ label: 'ran', value: seasonSpanLabel(w) },
							gamesRow,
							{ label: 'champion', value: leaderPlayer ? `🏆 ${leaderText}` : '—' }
						]
					}
				: {
						title: `Season ${w.number}`,
						finished: false,
						rows: [
							{ label: 'started', value: dayLabel(w.from) },
							gamesRow,
							{ label: 'leader', value: leaderText }
						]
					};

	return {
		view,
		format,
		sort,
		rows,
		teams,
		weekly,
		season,
		seasonOptions: seasonOptions(defs, now),
		seasonCard
	};
};
