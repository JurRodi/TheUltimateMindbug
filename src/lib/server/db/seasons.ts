import { asc, desc, eq } from 'drizzle-orm';
import type { DB } from './queries';
import { seasons } from './schema';
import { amsterdamToUtc } from '$lib/time';
import { canEditSeason, validateSeasonStart, type SeasonDef } from '$lib/season/windows';

type Result = { error: string } | { ok: true };

export async function getSeasons(db: DB): Promise<SeasonDef[]> {
	const rows = await db.select().from(seasons).orderBy(asc(seasons.startsAt));
	return rows.map((r) => ({ id: r.id, number: r.number, startsAt: r.startsAt.toISOString() }));
}

export async function createSeason(db: DB, date: string, now: Date): Promise<Result> {
	const defs = await getSeasons(db);
	const error = validateSeasonStart(defs, date, now);
	if (error) return { error };
	const [top] = await db
		.select({ n: seasons.number })
		.from(seasons)
		.orderBy(desc(seasons.number))
		.limit(1);
	await db.insert(seasons).values({
		number: (top?.n ?? 0) + 1,
		startsAt: new Date(amsterdamToUtc(date, '00:00')!)
	});
	return { ok: true };
}

export async function updateSeasonStart(
	db: DB,
	id: number,
	date: string,
	now: Date
): Promise<Result> {
	const defs = await getSeasons(db);
	if (!canEditSeason(defs, id, now))
		return { error: 'Only the upcoming latest season can be edited.' };
	const error = validateSeasonStart(defs, date, now, id);
	if (error) return { error };
	await db
		.update(seasons)
		.set({ startsAt: new Date(amsterdamToUtc(date, '00:00')!) })
		.where(eq(seasons.id, id));
	return { ok: true };
}

export async function deleteSeason(db: DB, id: number, now: Date): Promise<Result> {
	const defs = await getSeasons(db);
	if (!canEditSeason(defs, id, now))
		return { error: 'Only the upcoming latest season can be deleted.' };
	await db.delete(seasons).where(eq(seasons.id, id));
	return { ok: true };
}
