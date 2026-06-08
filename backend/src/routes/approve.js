import { Router } from 'express';
import { validateToken, consumeToken } from '../services/approvalService.js';
import { generateQuotePDF } from '../services/pdfService.js';
import { createDraft } from '../services/gmailService.js';
import { logAudit, updateClientHistory } from '../services/sheetsService.js';
import { quotes } from './quotes.js';

const router = Router();

// POST /api/approve — human-in-the-loop: genera PDF + draft de Gmail
router.post('/', async (req, res) => {
  const { approval_token, client_email } = req.body;

  const validation = validateToken(approval_token);
  if (!validation.valid) {
    return res.status(403).json({ error: `Aprobación rechazada: ${validation.reason}` });
  }

  const quote = quotes.get(validation.quoteId);
  if (!quote) return res.status(404).json({ error: 'Presupuesto no encontrado' });
  if (quote.requiere_revision) {
    return res.status(400).json({ error: 'El presupuesto tiene ítems pendientes de revisión' });
  }

  try {
    // 1. Genera el PDF (siempre, independiente de Gmail)
    const pdfBuffer = await generateQuotePDF(quote);

    // 2. Invalida el token y actualiza estado (antes de cualquier llamada externa)
    consumeToken(approval_token);
    quote.estado = 'aprobado';
    quote.approved_at = new Date().toISOString();
    quote.approved_by = validation.userId;
    quotes.set(quote.id, quote);

    // 3. Intenta crear borrador en Gmail (solo si está configurado con credenciales reales)
    let draftInfo = null;
    let gmailError = null;
    const gmailConfigured =
      process.env.GMAIL_REFRESH_TOKEN &&
      !process.env.GMAIL_REFRESH_TOKEN.startsWith('1//') &&
      process.env.GMAIL_CLIENT_ID &&
      !process.env.GMAIL_CLIENT_ID.startsWith('...') &&
      process.env.GMAIL_CLIENT_SECRET &&
      !process.env.GMAIL_CLIENT_SECRET.startsWith('GOCSPX-...');

    if (gmailConfigured) {
      try {
        draftInfo = await createDraft({ quote, pdfBuffer, clientEmail: client_email });
        quote.draft_id = draftInfo?.draftId;
        quotes.set(quote.id, quote);
      } catch (err) {
        gmailError = err.message;
        console.warn('[Gmail] No se pudo crear el borrador:', err.message);
      }
    }

    // 4. Registra en auditoría (no bloquea la respuesta si falla)
    logAuditAsync(quote, validation.userId);

    res.json({
      success: true,
      quote_id: quote.id,
      draft_created: !!draftInfo,
      draft_id: draftInfo?.draftId,
      gmail_configured: gmailConfigured,
      gmail_error: gmailError,
      pdf_size_kb: Math.round(pdfBuffer.length / 1024),
      pdf_base64: pdfBuffer.toString('base64'),
    });

  } catch (err) {
    console.error('Error en approve:', err);
    res.status(500).json({ error: err.message });
  }
});

async function logAuditAsync(quote, userId) {
  try {
    for (const item of quote.items) {
      await logAudit({
        usuario: userId,
        cliente: quote.cliente,
        item_id: item.id_item || item.descripcion,
        cantidad: item.cantidad,
        precio_unitario: item.precio_venta || 0,
        subtotal: item.subtotal || 0,
        margen_aplicado: item.margen_pct || 0,
        presupuesto_id: quote.id,
        accion: 'APROBADO',
        notas: quote.notas || '',
      });
    }
    await updateClientHistory(quote.cliente, quote.id);
  } catch (err) {
    console.warn('[Audit] Error registrando auditoría:', err.message);
  }
}

export default router;
