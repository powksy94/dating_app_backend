import { logger } from '../../infrastructure/config/logger.js';

/** Google Play offer id set on every subscription base plan for the campaign.
 * The app picks the offer with this id while the campaign window is open. */
export const NEW_MOON_OFFER_ID = 'new-moon';

/** How long the campaign lasts after each new moon. */
const CAMPAIGN_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

// New moon instants in UTC, minute precision. Source: timeanddate.com UTC
// moon phase tables, cross-checked against NASA's phase tables
// (eclipse.gsfc.nasa.gov/phase/phases2001.html). Extend this list before the
// last date passes: once it runs out, the campaign simply stops.
const NEW_MOONS_UTC = [
    '2026-12-09T00:51Z',
    '2027-01-07T20:24Z',
    '2027-02-06T15:56Z',
    '2027-03-08T09:29Z',
    '2027-04-06T23:51Z',
    '2027-05-06T10:58Z',
    '2027-06-04T19:40Z',
    '2027-07-04T03:02Z',
    '2027-08-02T10:05Z',
    '2027-08-31T17:41Z',
    '2027-09-30T02:36Z',
    '2027-10-29T13:36Z',
    '2027-11-28T03:24Z',
    '2027-12-27T20:12Z',
    '2028-01-26T15:12Z',
    '2028-02-25T10:37Z',
    '2028-03-26T04:31Z',
    '2028-04-24T19:47Z',
    '2028-05-24T08:16Z',
    '2028-06-22T18:27Z',
    '2028-07-22T03:02Z',
    '2028-08-20T10:44Z',
    '2028-09-18T18:24Z',
    '2028-10-18T02:57Z',
    '2028-11-16T13:18Z',
    '2028-12-16T02:06Z',
].map((iso) => new Date(iso).getTime());

export interface NewMoonPromoState {
    active:       boolean;
    offerId:      string;
    /** Start and end of the open window, or null when no campaign is running. */
    startsAt:     string | null;
    endsAt:       string | null;
    /** Start of the next campaign, or null if the date list has run out. */
    nextStartsAt: string | null;
}

let warnedListExhausted = false;

/** Campaign state at [now]. NEW_MOON_PROMO_DISABLED=true turns the campaign
 * off everywhere at once, without a deploy of the app. */
export function newMoonPromoState(now: number = Date.now()): NewMoonPromoState {
    const disabled = process.env.NEW_MOON_PROMO_DISABLED === 'true';

    const current = NEW_MOONS_UTC.find((start) => now >= start && now < start + CAMPAIGN_DURATION_MS);
    const next    = NEW_MOONS_UTC.find((start) => start > now);

    if (next === undefined && !warnedListExhausted) {
        warnedListExhausted = true;
        logger.warn('Promo nouvelle lune : plus aucune date à venir, il faut compléter NEW_MOONS_UTC.');
    }

    const active = !disabled && current !== undefined;
    return {
        active,
        offerId:      NEW_MOON_OFFER_ID,
        startsAt:     active ? new Date(current!).toISOString() : null,
        endsAt:       active ? new Date(current! + CAMPAIGN_DURATION_MS).toISOString() : null,
        nextStartsAt: next !== undefined ? new Date(next).toISOString() : null,
    };
}
