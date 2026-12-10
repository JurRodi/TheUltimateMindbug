import { fail } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { setFlag } from '$lib/server/db/queries';
import { requireAdmin } from '$lib/server/authz';
import { isFlagKey } from '$lib/flags';
import type { Actions } from './$types';

export const actions: Actions = {
	setFlag: async ({ request, locals }) => {
		requireAdmin(locals.auth);
		const form = await request.formData();
		const key = String(form.get('key'));
		if (!isFlagKey(key)) return fail(400, { error: 'Unknown feature flag' });
		await setFlag(db, key, String(form.get('enabled')) === 'true');
		return { ok: true };
	}
};
