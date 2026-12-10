import { describe, it, expect, beforeEach } from 'vitest';
import { makeTestDb } from './test-db';
import { getSeasons, createSeason, updateSeasonStart, deleteSeason } from './seasons';

let db: Awaited<ReturnType<typeof makeTestDb>>;
const now = new Date('2026-12-10T12:00:00.000Z');

beforeEach(async () => {
	db = await makeTestDb();
});

describe('seasons', () => {
	it('seeds seasons 1 and 2 at Amsterdam midnight', async () => {
		const s = await getSeasons(db);
		expect(s.map((x) => x.number)).toEqual([1, 2]);
		expect(s.map((x) => x.startsAt)).toEqual([
			'2026-07-31T22:00:00.000Z',
			'2026-12-31T23:00:00.000Z'
		]);
	});

	it('creates the next numbered season', async () => {
		expect(await createSeason(db, '2028-01-01', now)).toEqual({ ok: true });
		const s = await getSeasons(db);
		expect(s.map((x) => x.number)).toEqual([1, 2, 3]);
	});

	it('rejects a start before the latest season', async () => {
		expect(await createSeason(db, '2026-12-20', now)).toHaveProperty('error');
		expect(await getSeasons(db)).toHaveLength(2);
	});

	it('refuses to delete a started season', async () => {
		expect(await deleteSeason(db, 1, now)).toHaveProperty('error');
	});

	it('deletes an upcoming latest season', async () => {
		const [, two] = await getSeasons(db);
		expect(await deleteSeason(db, two.id, now)).toEqual({ ok: true });
		expect((await getSeasons(db)).map((x) => x.number)).toEqual([1]);
	});

	it('updates the start of the upcoming latest season', async () => {
		const [, two] = await getSeasons(db);
		expect(await updateSeasonStart(db, two.id, '2027-01-08', now)).toEqual({ ok: true });
		expect((await getSeasons(db))[1].startsAt).toBe('2027-01-07T23:00:00.000Z');
	});

	it('refuses to update a started season or an invalid date', async () => {
		const [one, two] = await getSeasons(db);
		expect(await updateSeasonStart(db, one.id, '2027-01-08', now)).toHaveProperty('error');
		expect(await updateSeasonStart(db, two.id, '2026-12-01', now)).toHaveProperty('error');
	});
});
