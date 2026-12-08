import { Router } from 'express';
import { authMiddleware } from '../../shared/middleware/auth.middleware.js';
import { newMoonPromoState } from './new-moon-promo.js';

const router = Router();
router.use(authMiddleware);

// Tells the app whether the new moon campaign is running, so it can show the
// banner, the discounted prices and buy the matching Google Play offer.
router.get('/new-moon', (_req, res) => {
    res.json(newMoonPromoState());
});

export default router;
