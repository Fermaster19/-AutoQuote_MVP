import { Router } from 'express';
import { getClients } from '../services/sheetsService.js';

const router = Router();

router.get('/', async (_, res) => {
  try {
    const clients = await getClients();
    res.json(clients);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
