import { describe, it, expect } from 'vitest';
import { bannerView, seasonBanner } from './banner';
import type { SeasonDef } from './windows';

const S1: SeasonDef = { id: 1, number: 1, startsAt: '2026-07-31T22:00:00.000Z' };
const S2: SeasonDef = { id: 2, number: 2, startsAt: '2026-12-31T23:00:00.000Z' };
const at = (iso: string) => new Date(iso);

describe('seasonBanner', () => {
	it('counts days to the upcoming season', () => {
		expect(seasonBanner([S1, S2], at('2026-12-10T12:00:00Z'))).toEqual({
			kind: 'upcoming',
			season: 2,
			startsAt: S2.startsAt,
			daysLeft: 22
		});
		expect(seasonBanner([S1, S2], at('2026-12-31T12:00:00Z'))).toMatchObject({ daysLeft: 1 });
	});
	it('is live for the first 7 Amsterdam days', () => {
		expect(seasonBanner([S1, S2], at('2027-01-01T00:30:00+01:00'))).toEqual({
			kind: 'live',
			season: 2
		});
		expect(seasonBanner([S1, S2], at('2027-01-07T22:00:00Z'))).toEqual({ kind: 'live', season: 2 });
	});
	it('ends after day 7', () => {
		expect(seasonBanner([S1, S2], at('2027-01-07T23:30:00Z'))).toBeNull();
	});
	it('is null mid-season with nothing upcoming, with no predecessor, or with no seasons', () => {
		expect(seasonBanner([S1], at('2026-10-01T12:00:00Z'))).toBeNull();
		expect(seasonBanner([S1], at('2026-08-02T12:00:00Z'))).toBeNull();
		expect(seasonBanner([], at('2026-10-01T12:00:00Z'))).toBeNull();
	});
});

describe('bannerView', () => {
	const who = { name: 'Ann', emoji: '🐺' };
	it('formats start label and countdown', () => {
		const state = seasonBanner([S1, S2], at('2026-12-10T12:00:00Z'));
		expect(bannerView(state, who)).toEqual({
			kind: 'upcoming',
			season: 2,
			startsLabel: '1 January',
			countdown: '22 days',
			leader: who
		});
	});
	it('says tomorrow on the last day', () => {
		const state = seasonBanner([S1, S2], at('2026-12-31T12:00:00Z'));
		expect(bannerView(state, null)).toMatchObject({ countdown: 'tomorrow', leader: null });
	});
	it('maps live and null', () => {
		const state = seasonBanner([S1, S2], at('2027-01-02T12:00:00Z'));
		expect(bannerView(state, who)).toEqual({ kind: 'live', season: 2, champion: who });
		expect(bannerView(null, who)).toBeNull();
	});
});
