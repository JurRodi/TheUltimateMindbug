import { describe, it, expect } from 'vitest';
import { amsterdamDate, amsterdamParts, amsterdamToUtc, resolveLogPlayedAt } from './time';

describe('amsterdamToUtc', () => {
	it('converts wall-clock time across DST', () => {
		expect(amsterdamToUtc('2026-07-15', '13:00')).toBe('2026-07-15T11:00:00.000Z');
		expect(amsterdamToUtc('2026-12-01', '13:00')).toBe('2026-12-01T12:00:00.000Z');
		expect(amsterdamToUtc('2026-12-01', '17:00')).toBe('2026-12-01T16:00:00.000Z');
	});

	it('rejects malformed input', () => {
		expect(amsterdamToUtc('2026-13-01', '13:00')).toBeNull();
		expect(amsterdamToUtc('2026-02-30', '13:00')).toBeNull();
		expect(amsterdamToUtc('2026-12-01', '25:00')).toBeNull();
		expect(amsterdamToUtc('garbage', '13:00')).toBeNull();
		expect(amsterdamToUtc('2026-12-01', '')).toBeNull();
	});
});

describe('amsterdamDate / amsterdamParts', () => {
	it('uses the Amsterdam calendar day', () => {
		expect(amsterdamDate(new Date('2026-12-01T23:30:00Z'))).toBe('2026-12-02');
	});

	it('splits into Amsterdam date and HH:MM', () => {
		expect(amsterdamParts('2026-07-15T11:00:00.000Z')).toEqual({
			date: '2026-07-15',
			time: '13:00'
		});
	});
});

describe('resolveLogPlayedAt', () => {
	const now = new Date('2026-12-01T23:30:00Z');

	it('uses now for the Amsterdam today', () => {
		expect(resolveLogPlayedAt('2026-12-02', null, now)).toBe(now.toISOString());
	});

	it('uses the slot time for an earlier day', () => {
		expect(resolveLogPlayedAt('2026-11-30', 'afternoon', now)).toBe('2026-11-30T16:00:00.000Z');
		expect(resolveLogPlayedAt('2026-11-30', 'noon', now)).toBe('2026-11-30T12:00:00.000Z');
	});

	it('rejects a missing/unknown slot, future date or bad date', () => {
		expect(resolveLogPlayedAt('2026-11-30', null, now)).toBeNull();
		expect(resolveLogPlayedAt('2026-11-30', 'evening', now)).toBeNull();
		expect(resolveLogPlayedAt('2026-12-05', 'noon', now)).toBeNull();
		expect(resolveLogPlayedAt('nope', 'noon', now)).toBeNull();
	});
});
