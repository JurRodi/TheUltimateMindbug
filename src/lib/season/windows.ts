import { amsterdamDate, amsterdamToUtc, TZ } from '$lib/time';

export interface SeasonDef {
	id: number;
	number: number;
	startsAt: string;
}
export interface SeasonWindow extends SeasonDef {
	from: string;
	to: string | null;
}
export type SeasonSel = number | 'all';

const ms = (iso: string) => Date.parse(iso);

export function seasonWindows(defs: SeasonDef[]): SeasonWindow[] {
	const sorted = [...defs].sort((a, b) => ms(a.startsAt) - ms(b.startsAt));
	return sorted.map((d, i) => ({ ...d, from: d.startsAt, to: sorted[i + 1]?.startsAt ?? null }));
}

export function startedSeasons(defs: SeasonDef[], now: Date): SeasonWindow[] {
	return seasonWindows(defs)
		.filter((w) => ms(w.from) <= now.getTime())
		.reverse();
}

export const seasonOptions = (defs: SeasonDef[], now: Date) => [
	...startedSeasons(defs, now).map((s) => ({
		value: String(s.number),
		label: `Season ${s.number}`
	})),
	{ value: 'all', label: 'All time' }
];

export const currentSeason = (defs: SeasonDef[], now: Date): SeasonWindow | null =>
	startedSeasons(defs, now)[0] ?? null;

export const upcomingSeason = (defs: SeasonDef[], now: Date): SeasonWindow | null =>
	seasonWindows(defs).find((w) => ms(w.from) > now.getTime()) ?? null;

export const windowFor = (defs: SeasonDef[], sel: SeasonSel): SeasonWindow | null =>
	sel === 'all' ? null : (seasonWindows(defs).find((w) => w.number === sel) ?? null);

export function inWindow(iso: string, w: SeasonWindow | null): boolean {
	if (!w) return true;
	const t = ms(iso);
	return t >= ms(w.from) && (w.to === null || t < ms(w.to));
}

export const gamesInWindow = <T extends { playedAt: string }>(
	games: T[],
	w: SeasonWindow | null
): T[] => (w ? games.filter((g) => inWindow(g.playedAt, w)) : games);

export function parseSeasonParam(
	raw: string | null | undefined,
	defs: SeasonDef[],
	now: Date
): SeasonSel {
	if (raw === 'all') return 'all';
	if (raw && /^\d+$/.test(raw)) {
		const hit = startedSeasons(defs, now).find((w) => w.number === Number(raw));
		if (hit) return hit.number;
	}
	return currentSeason(defs, now)?.number ?? 'all';
}

export function seasonCookieValue(sel: SeasonSel, defs: SeasonDef[], now: Date): string {
	if (sel === 'all') return 'all';
	return sel === currentSeason(defs, now)?.number ? 'current' : String(sel);
}

// en-US: en-GB abbreviates September as "Sept"
const monthFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'short' });
const yearFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, day: 'numeric' });

export function seasonSpanLabel(w: SeasonWindow): string {
	const start = new Date(w.from);
	if (!w.to) return `${dayFmt.format(start)} ${monthFmt.format(start)} ${yearFmt.format(start)} –`;
	const end = new Date(ms(w.to) - 1);
	const startYear = yearFmt.format(start);
	const endYear = yearFmt.format(end);
	const from =
		startYear === endYear ? monthFmt.format(start) : `${monthFmt.format(start)} ${startYear}`;
	return `${from} – ${monthFmt.format(end)} ${endYear}`;
}

export function validateSeasonStart(
	defs: SeasonDef[],
	date: string,
	now: Date,
	editingId?: number
): string | null {
	const start = amsterdamToUtc(date, '00:00');
	if (!start) return 'Enter a valid date.';
	if (ms(start) <= ms(amsterdamToUtc(amsterdamDate(now), '00:00')!)) {
		return 'Start date must be after today.';
	}
	const latestOther = Math.max(
		...defs.filter((d) => d.id !== editingId).map((d) => ms(d.startsAt))
	);
	if (ms(start) <= latestOther) return 'Start date must be after the previous season starts.';
	return null;
}

export function canEditSeason(defs: SeasonDef[], id: number, now: Date): boolean {
	const latest = seasonWindows(defs).at(-1);
	return latest?.id === id && ms(latest.startsAt) > now.getTime();
}
