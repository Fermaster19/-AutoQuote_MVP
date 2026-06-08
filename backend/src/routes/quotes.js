import { Router } from 'express';
import { extractEntities } from '../services/geminiService.js';
import { lookupPrice, saveQuote, loadQuotes, ensurePresupuestosSheet } from '../services/sheetsService.js';
import { generateToken } from '../services/approvalService.js';

const router = Router();

// Map en memoria — se sincroniza con Sheets al arrancar y en cada escritura
const quotes = new Map();
let quoteCounter = 1;

// Carga presupuestos existentes desde Sheets al iniciar
async function initFromSheets() {
  await ensurePresupuestosSheet();
  const stored = await loadQuotes();
  for (const q of stored) {
    quotes.set(q.id, q);
    // Sincroniza el contador para no reutilizar IDs
    const num = parseInt(q.id.replace('QUOT-', ''));
    if (num >= quoteCounter) quoteCounter = num + 1;
  }
  if (stored.length > 0) {
    console.log(`[Sheets] ${stored.length} presupuesto(s) cargado(s) desde Google Sheets.`);
  }
}

initFromSheets().catch(err =>
  console.warn('[Sheets] No se pudieron cargar presupuestos previos:', err.message)
);

function generateQuoteId() {
  return `QUOT-${String(quoteCounter++).padStart(4, '0')}`;
}

// POST /api/quotes/analyze
router.post('/analyze', async (req, res) => {
  const { text, cliente_override } = req.body;
  if (!text?.trim()) return res.status(400).json({ error: 'El campo text es requerido' });

  try {
    const extracted = await extractEntities(text);
    const cliente = cliente_override || extracted.cliente || 'Cliente sin especificar';

    const enrichedItems = await Promise.all(
      extracted.items.map(async item => {
        const priceData = await lookupPrice(item.descripcion);
        return {
          ...item,
          id_item:      priceData?.id_item    || null,
          precio_venta: priceData?.precio_venta || null,
          subtotal:     priceData ? priceData.precio_venta * item.cantidad : null,
          margen_pct:   priceData?.margen_pct  || null,
          found:        !!priceData,
          match_score:  priceData?.match_score || 0,
          needs_review: !priceData || (item.confidence < 0.6 && (priceData?.match_score || 0) < 0.6),
          suggestions:  [],
        };
      })
    );

    const ivaRate = parseFloat(process.env.IVA_RATE || 21) / 100;
    const subtotal = enrichedItems.filter(i => i.subtotal !== null).reduce((a, i) => a + i.subtotal, 0);
    const iva = subtotal * ivaRate;
    const total = subtotal + iva;

    const id = generateQuoteId();
    const quote = {
      id, cliente, items: enrichedItems,
      subtotal, iva, total,
      texto_original: text,
      estado: 'borrador',
      created_at: new Date().toISOString(),
      requiere_revision: enrichedItems.some(i => i.needs_review),
    };

    quotes.set(id, quote);
    saveQuote(quote); // async, no bloquea la respuesta

    res.json({ success: true, quote });
  } catch (err) {
    console.error('Error en analyze:', err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/quotes/:id
router.put('/:id', (req, res) => {
  const quote = quotes.get(req.params.id);
  if (!quote) return res.status(404).json({ error: 'Presupuesto no encontrado' });

  const { items, notas, cliente } = req.body;

  if (items) {
    const ivaRate = parseFloat(process.env.IVA_RATE || 21) / 100;
    const subtotal = items.reduce((acc, i) => acc + (i.subtotal || 0), 0);
    const iva = subtotal * ivaRate;
    Object.assign(quote, { items, subtotal, iva, total: subtotal + iva });
  }

  if (notas !== undefined) quote.notas = notas;
  if (cliente) quote.cliente = cliente;
  quote.requiere_revision = (items || quote.items).some(i => i.needs_review);

  quotes.set(quote.id, quote);
  saveQuote(quote); // async, no bloquea

  res.json({ success: true, quote });
});

// GET /api/quotes
router.get('/', (_, res) => {
  const list = Array.from(quotes.values()).sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );
  res.json(list);
});

// GET /api/quotes/:id
router.get('/:id', (req, res) => {
  const quote = quotes.get(req.params.id);
  if (!quote) return res.status(404).json({ error: 'No encontrado' });
  res.json(quote);
});

// POST /api/quotes/:id/request-approval
router.post('/:id/request-approval', (req, res) => {
  const quote = quotes.get(req.params.id);
  if (!quote) return res.status(404).json({ error: 'No encontrado' });
  if (quote.requiere_revision) {
    return res.status(400).json({ error: 'Resolvé todos los ítems marcados en rojo antes de aprobar' });
  }

  const userId = req.headers['x-user-id'] || 'admin';
  const token = generateToken(quote.id, userId);

  res.json({ success: true, approval_token: token, expires_in_minutes: 10 });
});

export { quotes };
export default router;
