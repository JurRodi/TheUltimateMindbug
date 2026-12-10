import { describe, expect, it } from 'vitest';
import {
	canEditSeason,
	currentSeason,
	gamesInWindow,
	inWindow,
	parseSeasonParam,
	seasonCookieValue,
	seasonOptions,
	seasonSpanLabel,
	seasonWindows,
	startedSeasons,
	upcomingSeason,
	validateSeasonStart,
	windowFor,
	type SeasonDef
} from './windows';

const S1: SeasonDef = { id: 1, number: 1, startsAt: '2026-07-31T22:00:00.000Z' };
const S2: SeasonDef = { id: 2, number: 2, startsAt: '2026-12-31T23:00:00.000Z' };
const S3: SeasonDef = { id: 3, number: 3, startsAt: '2027-06-30T22:00:00.000Z' };
const defs = [S1, S2];
const dec10 = new Date('2026-12-10T12:00:00Z');
const jan2 = new Date('2027-01-02T12:00:00Z');

describe('seasonWindows', () => {
	it('sorts by start and chains to/from', () => {
		const w = seasonWindows([S2, S1]);
		expect(w.map((x) => x.number)).toEqual([1, 2]);
		expect(w[0].to).toBe(S2.startsAt);
		expect(w[1].to).toBeNull();
	});
});

describe('currentSeason', () => {
	it('flips exactly at the next start', () => {
		expect(currentSeason(defs, new Date('2026-12-31T22:59:00Z'))?.number).toBe(1);
		expect(currentSeason(defs, new Date('2026-12-31T23:00:00Z'))?.number).toBe(2);
	});
	it('is null before the first season', () => {
		expect(currentSeason(defs, new Date('2026-07-01T00:00:00Z'))).toBeNull();
	});
});

describe('gamesInWindow / inWindow', () => {
	const games = [{ playedAt: '2026-12-31T22:59:00Z' }, { playedAt: '2026-12-31T23:00:00Z' }];
	const [w1, w2] = seasonWindows(defs);
	it('splits at the boundary', () => {
		expect(gamesInWindow(games, w1)).toEqual([games[0]]);
		expect(gamesInWindow(games, w2)).toEqual([games[1]]);
		expect(gamesInWindow(games, null)).toEqual(games);
	});
	it('inWindow handles null', () => {
		expect(inWindow('2020-01-01T00:00:00Z', null)).toBe(true);
	});
});

describe('upcomingSeason / startedSeasons', () => {
	it('upcoming is the next unstarted season', () => {
		expect(upcomingSeason(defs, dec10)?.number).toBe(2);
		expect(upcomingSeason(defs, jan2)).toBeNull();
	});
	it('started seasons are newest first', () => {
		expect(startedSeasons(defs, dec10).map((s) => s.number)).toEqual([1]);
		expect(startedSeasons(defs, jan2).map((s) => s.number)).toEqual([2, 1]);
	});
});

describe('windowFor', () => {
	it('finds by number, null for all/unknown', () => {
		expect(windowFor(defs, 2)?.id).toBe(2);
		expect(windowFor(defs, 'all')).toBeNull();
		expect(windowFor(defs, 9)).toBeNull();
	});
});

describe('parseSeasonParam', () => {
	it('parses explicit started seasons and all', () => {
		expect(parseSeasonParam('1', defs, dec10)).toBe(1);
		expect(parseSeasonParam('all', defs, dec10)).toBe('all');
	});
	it('falls back to the current season', () => {
		for (const raw of ['current', null, 'week', 'abc', '99', '2', undefined]) {
			expect(parseSeasonParam(raw, defs, dec10)).toBe(1);
		}
	});
	it('falls back to all without a current season', () => {
		expect(parseSeasonParam(null, [], dec10)).toBe('all');
		expect(parseSeasonParam(null, defs, new Date('2026-07-01T00:00:00Z'))).toBe('all');
	});
});

describe('seasonCookieValue', () => {
	it('stores current, all or the number', () => {
		expect(seasonCookieValue(1, defs, dec10)).toBe('current');
		expect(seasonCookieValue('all', defs, dec10)).toBe('all');
		expect(seasonCookieValue(1, defs, jan2)).toBe('1');
	});
});

describe('seasonSpanLabel', () => {
	const [w1, w2] = seasonWindows(defs);
	it('drops the start year when it matches the end year', () => {
		expect(seasonSpanLabel(w1)).toBe('Aug – Dec 2026');
	});
	it('keeps both years across a year boundary', () => {
		const w = seasonWindows([S2, S3])[0];
		expect(seasonSpanLabel(w)).toBe('Jan – Jun 2027');
		expect(
			seasonSpanLabel(seasonWindows([S1, { ...S2, startsAt: '2027-02-28T23:00:00.000Z' }])[0])
		).toBe('Aug 2026 – Feb 2027');
	});
	it('shows an open-ended season with its start day', () => {
		expect(seasonSpanLabel(w2)).toBe('1 Jan 2027 –');
	});
});

describe('validateSeasonStart', () => {
	it('accepts a future date after the latest season', () => {
		expect(validateSeasonStart(defs, '2027-03-01', dec10)).toBeNull();
	});
	it('rejects the past', () => {
		expect(validateSeasonStart(defs, '2026-12-01', dec10)).toEqual(expect.any(String));
	});
	it('rejects today', () => {
		expect(validateSeasonStart([S1], '2026-12-10', dec10)).toEqual(expect.any(String));
	});
	it('allows tomorrow', () => {
		expect(validateSeasonStart([S1], '2026-12-11', dec10)).toBeNull();
	});
	it('rejects a start not after the latest season', () => {
		expect(validateSeasonStart(defs, '2026-12-20', dec10)).toEqual(expect.any(String));
	});
	it('when editing, only the other seasons count', () => {
		expect(validateSeasonStart(defs, '2026-12-20', dec10, 2)).toBeNull();
		expect(validateSeasonStart(defs, '2026-07-20', new Date('2026-07-01T00:00:00Z'), 2)).toEqual(
			expect.any(String)
		);
	});
	it('rejects invalid dates', () => {
		expect(validateSeasonStart(defs, '2027-02-30', dec10)).toEqual(expect.any(String));
	});
});

describe('canEditSeason', () => {
	it('only the latest, unstarted season', () => {
		expect(canEditSeason(defs, 2, dec10)).toBe(true);
		expect(canEditSeason(defs, 1, dec10)).toBe(false);
		expect(canEditSeason(defs, 2, jan2)).toBe(false);
		expect(canEditSeason([...defs, S3], 2, dec10)).toBe(false);
		expect(canEditSeason(defs, 99, dec10)).toBe(false);
	});
});

describe('seasonOptions', () => {
	const all = { value: 'all', label: 'All time' };
	it('lists started seasons newest first, then All time', () => {
		expect(seasonOptions([S1, S2], jan2)).toEqual([
			{ value: '2', label: 'Season 2' },
			{ value: '1', label: 'Season 1' },
			all
		]);
	});
	it('excludes seasons that have not started', () => {
		expect(seasonOptions([S1, S2, S3], jan2).map((o) => o.value)).toEqual(['2', '1', 'all']);
		expect(seasonOptions(defs, dec10)).toEqual([{ value: '1', label: 'Season 1' }, all]);
	});
	it('is only All time with no defs', () => {
		expect(seasonOptions([], dec10)).toEqual([all]);
	});
});
