import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Player management moved to the admin hub; /players/[id] stays public.
export const load: PageServerLoad = () => {
	throw redirect(308, '/admin/players');
};
