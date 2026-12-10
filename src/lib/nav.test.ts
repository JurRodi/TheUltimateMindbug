import { describe, it, expect } from 'vitest';
import { navLinks } from './nav';
import type { Flags } from './flags';

const on: Flags = { mvp: true };
const off: Flags = { mvp: false };

const labels = (opts: { isAdmin: boolean; flags: Flags }) => navLinks(opts).map((l) => l.label);

describe('navLinks', () => {
	it('shows admin-only links only to admins', () => {
		expect(labels({ isAdmin: true, flags: on })).toContain('Players');
		expect(labels({ isAdmin: false, flags: on })).not.toContain('Players');
	});

	it('shows a flagged link only when its flag is on', () => {
		expect(labels({ isAdmin: false, flags: on })).toContain('MVP');
		expect(labels({ isAdmin: false, flags: off })).not.toContain('MVP');
	});

	it('always shows unconditional links', () => {
		for (const ctx of [
			{ isAdmin: true, flags: on },
			{ isAdmin: false, flags: off }
		]) {
			expect(labels(ctx)).toEqual(expect.arrayContaining(['Board', 'Tournaments', 'Log', 'Games']));
		}
	});

	it('links the Hall of Fame for anonymous viewers', () => {
		expect(navLinks({ isAdmin: false, flags: off })).toContainEqual({
			href: '/hall-of-fame',
			label: 'Hall of Fame',
			icon: '🏛️'
		});
	});

	it('puts only Board and Log in the mobile bar', () => {
		const bar = navLinks({ isAdmin: true, flags: on }).filter((l) => l.bar);
		expect(bar.map((l) => l.label)).toEqual(['Board', 'Log']);
	});

	it('marks admin-only links for the menu admin group', () => {
		const admin = navLinks({ isAdmin: true, flags: on }).filter((l) => l.admin);
		expect(admin.map((l) => l.label)).toEqual(['Players']);
	});

	it('keeps a stable order', () => {
		expect(labels({ isAdmin: true, flags: on })).toEqual([
			'Board',
			'Hall of Fame',
			'Tournaments',
			'MVP',
			'Players',
			'Log',
			'Games'
		]);
	});
});
