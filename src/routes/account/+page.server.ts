import { fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { updatePlayerProfile } from '$lib/server/db/queries';
import { creatureFor, isValidAvatar } from '$lib/creatures';
import { normalizeName, MAX_NAME_LEN } from '$lib/validation';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	// The account page shows the *own* player's profile, so we need the player
	// object itself (not just the isAdmin flag) — inline the requireAuth gate so
	// TypeScript narrows `me` to non-null for the rest of the load.
	const me = locals.auth.player;
	if (!me) throw redirect(303, '/login');

	return {
		// id/name/avatar mirror the public player page; email is the one private
		// field — safe here because this is the player's own page.
		player: { id: me.id, name: me.name, avatar: me.avatar },
		email: me.email,
		avatar: creatureFor(me.id, me.avatar)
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
	}
};
