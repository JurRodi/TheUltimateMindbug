import { fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { getPlayers, getAllGames, updatePlayerProfile, setFlag } from '$lib/server/db/queries';
import { requireAdmin } from '$lib/server/authz';
import { isFlagKey } from '$lib/flags';
import { computeRatings } from '$lib/rating/engine';
import { playerStats } from '$lib/stats/aggregate';
import { createSeason, deleteSeason, getSeasons, updateSeasonStart } from '$lib/server/db/seasons';
import {
	canEditSeason,
	gamesInWindow,
	parseSeasonParam,
	seasonOptions,
	windowFor
} from '$lib/season/windows';
import { amsterdamDate } from '$lib/time';
import { creatureFor, isValidAvatar } from '$lib/creatures';
import { normalizeName, MAX_NAME_LEN } from '$lib/validation';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	// The account page shows the *own* player's profile, so we need the player
	// object itself (not just the isAdmin flag) — inline the requireAuth gate so
	// TypeScript narrows `me` to non-null for the rest of the load.
	const me = locals.auth.player;
	if (!me) throw redirect(303, '/login');

	const now = new Date();
	const [players, allGames, defs] = await Promise.all([
		getPlayers(db),
		getAllGames(db),
		getSeasons(db)
	]);
	const season = parseSeasonParam(url.searchParams.get('season'), defs, now);
	const games = gamesInWindow(allGames, windowFor(defs, season));
	const ratings = computeRatings(games);
	const stats = playerStats(games, me.id, { track: 'total' });

	// Overall board position, among active players who have a total-track rating.
	const total = ratings.total.current;
	const rating = total[me.id] !== undefined ? Math.round(total[me.id]) : null;
	const ranked = players
		.filter((p) => p.isActive && total[p.id] !== undefined)
		.sort((a, b) => total[b.id] - total[a.id]);
	const rankIndex = ranked.findIndex((p) => p.id === me.id);

	return {
		// id/name/avatar mirror the public player page; email is the one private
		// field — safe here because this is the player's own page.
		player: { id: me.id, name: me.name, avatar: me.avatar },
		email: me.email,
		avatar: creatureFor(me.id, me.avatar),
		rating,
		rank: rankIndex >= 0 ? rankIndex + 1 : null,
		rankTotal: ranked.length,
		stats,
		season,
		seasonOptions: seasonOptions(defs, now),
		seasonAdmin: locals.auth.isAdmin
			? [...defs]
					.sort((a, b) => b.number - a.number)
					.map((d) => ({
						id: d.id,
						number: d.number,
						date: amsterdamDate(new Date(d.startsAt)),
						editable: canEditSeason(defs, d.id, now)
					}))
			: null
	};
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		// Always edit the *session's own* player id — never a form-supplied id —
		// so a player can only ever change their own name/avatar.
		const me = locals.auth.player;
		if (!me) throw redirect(303, '/login');

		const form = await request.formData();
		const name = normalizeName(String(form.get('name') ?? ''));
		const avatar = String(form.get('avatar') ?? '').trim() || null;
		if (!name) return fail(400, { error: `Enter a name (max ${MAX_NAME_LEN} characters)` });
		if (!isValidAvatar(avatar)) return fail(400, { error: 'Invalid avatar' });

		try {
			await updatePlayerProfile(db, me.id, { name, avatar });
		} catch {
			return fail(400, { error: 'That name is already taken' });
		}
		return { ok: true };
	},

	setFlag: async ({ request, locals }) => {
		// Admin-only feature flags. requireAdmin redirects a non-admin to /login.
		requireAdmin(locals.auth);
		const form = await request.formData();
		const key = String(form.get('key'));
		if (!isFlagKey(key)) return fail(400, { error: 'Unknown feature flag' });
		const enabled = String(form.get('enabled')) === 'true';
		await setFlag(db, key, enabled);
		return { flagOk: true };
	},

	createSeason: async ({ request, locals }) => {
		requireAdmin(locals.auth);
		const form = await request.formData();
		const res = await createSeason(db, String(form.get('date') ?? ''), new Date());
		return 'error' in res ? fail(400, { seasonError: res.error }) : { seasonOk: true };
	},

	updateSeason: async ({ request, locals }) => {
		requireAdmin(locals.auth);
		const form = await request.formData();
		const res = await updateSeasonStart(
			db,
			Number(form.get('id')),
			String(form.get('date') ?? ''),
			new Date()
		);
		return 'error' in res ? fail(400, { seasonError: res.error }) : { seasonOk: true };
	},

	deleteSeason: async ({ request, locals }) => {
		requireAdmin(locals.auth);
		const form = await request.formData();
		const res = await deleteSeason(db, Number(form.get('id')), new Date());
		return 'error' in res ? fail(400, { seasonError: res.error }) : { seasonOk: true };
	}
};
