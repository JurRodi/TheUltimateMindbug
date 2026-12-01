import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { makeTestDb } from './test-db';
import { games, tournaments } from './schema';

// makeTestDb applies migrations to an empty DB, so re-run the backfill SQL after seeding rows.
const BACKFILL = readFileSync('drizzle/0007_backfill_played_at.sql', 'utf8');

describe('0007 backfill played_at', () => {
	it('gives same-day games their entry time and backdated games 23:59 Amsterdam', async () => {
		const db = await makeTestDb();
		const [t] = await db
			.insert(tournaments)
			.values({ name: 'Cup', style: 'knockout', format: '2v2', ranked: true, tables: 1, seed: 1 })
			.returning();
		const row = (playedAt: string, createdAt: string, tournamentId: number | null = null) => ({
			playedAt: new Date(playedAt),
			createdAt: new Date(createdAt),
			format: '2v2' as const,
			winnerSide: 'A' as const,
			tournamentId,
			round: tournamentId ? 1 : null,
			slot: tournamentId ? 0 : null
		});
		const inserted = await db
			.insert(games)
			.values([
				row('2026-11-01T00:00:00Z', '2026-11-01T18:42:00Z'),
				row('2026-11-01T00:00:00Z', '2026-11-03T09:00:00Z'),
				row('2026-11-01T16:00:00Z', '2026-11-01T18:00:00Z'),
				row('2026-11-01T00:00:00Z', '2026-11-01T19:00:00Z', t.id),
				row('2026-07-01T00:00:00Z', '2026-07-02T09:00:00Z')
			])
			.returning({ id: games.id });

		for (const stmt of BACKFILL.split('--> statement-breakpoint')) await db.execute(sql.raw(stmt));

		const after = await db.select({ id: games.id, playedAt: games.playedAt }).from(games);
		const byId = new Map(after.map((g) => [g.id, g.playedAt?.toISOString()]));
		expect(inserted.map((g) => byId.get(g.id))).toEqual([
			'2026-11-01T18:42:00.000Z',
			'2026-11-01T22:59:00.000Z',
			'2026-11-01T16:00:00.000Z',
			'2026-11-01T00:00:00.000Z',
			'2026-07-01T21:59:00.000Z'
		]);
	});
});
