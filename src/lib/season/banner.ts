import { amsterdamDate, TZ } from '$lib/time';
import { currentSeason, startedSeasons, upcomingSeason, type SeasonDef } from './windows';

export type BannerState =
	| { kind: 'upcoming'; season: number; startsAt: string; daysLeft: number }
	| { kind: 'live'; season: number }
	| null;

const LIVE_DAYS = 7;
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

export function seasonBanner(defs: SeasonDef[], now: Date): BannerState {
	const today = dayNumber(amsterdamDate(now));

	const next = upcomingSeason(defs, now);
	if (next) {
		const daysLeft = dayNumber(amsterdamDate(new Date(next.startsAt))) - today;
		return { kind: 'upcoming', season: next.number, startsAt: next.startsAt, daysLeft };
	}

	const current = currentSeason(defs, now);
	if (!current || startedSeasons(defs, now).length < 2) return null;
	const sinceStart = today - dayNumber(amsterdamDate(new Date(current.startsAt)));
	return sinceStart < LIVE_DAYS ? { kind: 'live', season: current.number } : null;
}

export interface BannerPerson {
	name: string;
	emoji: string;
}
export type BannerView =
	| {
			kind: 'upcoming';
			season: number;
			startsLabel: string;
			countdown: string;
			leader: BannerPerson | null;
	  }
	| { kind: 'live'; season: number; champion: BannerPerson | null }
	| null;

const startsFormat = new Intl.DateTimeFormat('en-GB', {
	timeZone: TZ,
	day: 'numeric',
	month: 'long'
});

export function bannerView(state: BannerState, person: BannerPerson | null): BannerView {
	if (!state) return null;
	if (state.kind === 'live') return { kind: 'live', season: state.season, champion: person };
	return {
		kind: 'upcoming',
		season: state.season,
		startsLabel: startsFormat.format(new Date(state.startsAt)),
		countdown: state.daysLeft === 1 ? 'tomorrow' : `${state.daysLeft} days`,
		leader: person
	};
}
