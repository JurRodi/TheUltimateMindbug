import { fail } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { createSeason, deleteSeason, getSeasons, updateSeasonStart } from '$lib/server/db/seasons';
import { requireAdmin } from '$lib/server/authz';
import { canEditSeason, currentSeason } from '$lib/season/windows';
import { amsterdamDate } from '$lib/time';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const now = new Date();
	const defs = await getSeasons(db);
	const running = currentSeason(defs, now)?.number;
	return {
		seasons: [...defs]
			.sort((a, b) => b.number - a.number)
			.map((d) => ({
				id: d.id,
				number: d.number,
				date: amsterdamDate(new Date(d.startsAt)),
				status:
					d.number === running
						? ('running' as const)
						: running === undefined || d.number > running
							? ('upcoming' as const)
							: ('finished' as const),
				editable: canEditSeason(defs, d.id, now)
			}))
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		requireAdmin(locals.auth);
		const form = await request.formData();
		const res = await createSeason(db, String(form.get('date') ?? ''), new Date());
		return 'error' in res ? fail(400, { error: res.error }) : { ok: true };
	},

	update: async ({ request, locals }) => {
		requireAdmin(locals.auth);
		const form = await request.formData();
		const res = await updateSeasonStart(
			db,
			Number(form.get('id')),
			String(form.get('date') ?? ''),
			new Date()
		);
		return 'error' in res ? fail(400, { error: res.error }) : { ok: true };
	},

	delete: async ({ request, locals }) => {
		requireAdmin(locals.auth);
		const form = await request.formData();
		const res = await deleteSeason(db, Number(form.get('id')), new Date());
		return 'error' in res ? fail(400, { error: res.error }) : { ok: true };
	}
};
