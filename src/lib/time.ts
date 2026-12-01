// The group plays in the Netherlands: wall-clock input and display use Amsterdam
// time regardless of server/browser zone; storage stays UTC.
export const TZ = 'Europe/Amsterdam';

export type Slot = 'noon' | 'afternoon';
export const SLOT_TIME: Record<Slot, string> = { noon: '13:00', afternoon: '17:00' };

const fmt = new Intl.DateTimeFormat('en-CA', {
	timeZone: TZ,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});

function partsOf(at: Date) {
	const p = Object.fromEntries(fmt.formatToParts(at).map((x) => [x.type, x.value]));
	return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export const amsterdamDate = (at: Date): string => partsOf(at).date;

export const amsterdamParts = (iso: string) => partsOf(new Date(iso));

function offsetAt(ms: number): number {
	const wall = partsOf(new Date(ms));
	const [y, m, d] = wall.date.split('-').map(Number);
	const [h, mi] = wall.time.split(':').map(Number);
	return Date.UTC(y, m - 1, d, h, mi) - (ms - (ms % 60_000));
}

export function amsterdamToUtc(date: string, time: string): string | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
	const [y, m, d] = date.split('-').map(Number);
	const [h, mi] = time.split(':').map(Number);
	const guess = Date.UTC(y, m - 1, d, h, mi);
	if (Number.isNaN(guess)) return null;
	// Second pass: near a DST switch the offset at `guess` can differ from the one at the answer.
	const first = guess - offsetAt(guess);
	const result = new Date(guess - offsetAt(first));
	// Round-trip rejects impossible dates/times (Feb 30, 25:00) that Date.UTC rolls over.
	const back = partsOf(result);
	return back.date === date && back.time === time ? result.toISOString() : null;
}

const isSlot = (s: string | null): s is Slot => s === 'noon' || s === 'afternoon';

export function resolveLogPlayedAt(date: string, slot: string | null, now: Date): string | null {
	const today = amsterdamDate(now);
	if (date === today) return now.toISOString();
	if (!isSlot(slot) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) return null;
	return amsterdamToUtc(date, SLOT_TIME[slot]);
}
