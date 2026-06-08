import { Router } from 'express';
import { getPrices } from '../services/sheetsService.js';

const router = Router();

router.get('/', async (_, res) => {
  try {
    const prices = await getPrices();
    res.json(prices);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
