import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import quotesRouter from './routes/quotes.js';
import approveRouter from './routes/approve.js';
import pricesRouter from './routes/prices.js';
import clientsRouter from './routes/clients.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());

app.use('/api/quotes', quotesRouter);
app.use('/api/approve', approveRouter);
app.use('/api/prices', pricesRouter);
app.use('/api/clients', clientsRouter);

app.get('/api/health', (_, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

app.listen(PORT, () => console.log(`AutoQuote backend corriendo en http://localhost:${PORT}`));

export default app;
