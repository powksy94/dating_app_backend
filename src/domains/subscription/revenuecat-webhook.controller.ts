import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { User } from '../../shared/models/user.model.js';
import { logger } from '../../infrastructure/config/logger.js';
import { fetchCurrentPlan, periodFromProductId } from '../../infrastructure/config/revenuecat.js';

// Events that confirm an active paid access (purchase, renewal,
// cancellation reversal, tier change, account transfer).
const ACTIVE_EVENTS = new Set([
    'INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'TRANSFER',
]);

// Only EXPIRATION means access is truly over. CANCELLATION just means
// auto-renewal was turned off, access continues until the expiration date,
// which will trigger EXPIRATION later.
const EXPIRATION_EVENTS = new Set(['EXPIRATION']);

export async function revenueCatWebhook(req: Request, res: Response): Promise<void> {
    const expected = `Bearer ${process.env.REVENUECAT_WEBHOOK_SECRET}`;
    if (!process.env.REVENUECAT_WEBHOOK_SECRET || req.headers.authorization !== expected) {
        res.status(401).json({ message: 'Not authorized' });
        return;
    }

    const event = req.body?.event as {
        type?: string; app_user_id?: string;
    } | undefined;

    if (!event?.app_user_id || !mongoose.Types.ObjectId.isValid(event.app_user_id)) {
        // Test events or anonymous users (never identified on the app side): nothing to sync.
        res.status(200).json({ received: true });
        return;
    }

    const type = event.type ?? '';
    if (EXPIRATION_EVENTS.has(type) || ACTIVE_EVENTS.has(type)) {
        // An event only tells about one entitlement: an EXPIRATION of a
        // founding-member promo must not downgrade a user who also pays for
        // abyssal, and a nocturne RENEWAL must not override an active abyssal.
        // So the plan is always re-read from RevenueCat as a whole.
        const current = await fetchCurrentPlan(event.app_user_id);
        if (!current.ok) {
            // Non-2xx makes RevenueCat retry the webhook later.
            res.status(503).json({ message: 'Could not read RevenueCat state' });
            return;
        }
        await User.findByIdAndUpdate(event.app_user_id, current.plan
            ? { subscriptionPlan: current.plan, subscriptionPeriod: periodFromProductId(current.productId) }
            : { subscriptionPlan: 'ombre',      subscriptionPeriod: 'month' });
    } else {
        logger.info(`RevenueCat webhook: événement ${event.type} ignoré (pas d'action nécessaire)`);
    }

    res.status(200).json({ received: true });
}
