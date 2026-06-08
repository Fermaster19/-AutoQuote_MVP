import crypto from 'crypto';

const SECRET = process.env.APPROVAL_SECRET || 'cambiar-en-produccion-usar-variable-de-entorno';
const TTL_MS = 10 * 60 * 1000; // 10 minutos

// Tokens en memoria para el MVP (en V2: persistir en Supabase/Redis)
const usedTokens = new Set();

export function generateToken(quoteId, userId) {
  const timestamp = Date.now();
  const payload = `${quoteId}:${userId}:${timestamp}`;
  const signature = crypto.createHmac('sha256', SECRET).update(payload).digest('hex');
  return `${Buffer.from(payload).toString('base64url')}.${signature}`;
}

export function validateToken(token) {
  if (!token) return { valid: false, reason: 'Token ausente' };
  if (usedTokens.has(token)) return { valid: false, reason: 'Token ya utilizado' };

  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, reason: 'Formato inválido' };

  const [encodedPayload, signature] = parts;
  const payload = Buffer.from(encodedPayload, 'base64url').toString();
  const [quoteId, userId, timestamp] = payload.split(':');

  if (!quoteId || !userId || !timestamp) return { valid: false, reason: 'Payload inválido' };

  const age = Date.now() - parseInt(timestamp);
  if (age > TTL_MS) return { valid: false, reason: 'Token expirado' };

  const expectedSig = crypto.createHmac('sha256', SECRET).update(payload).digest('hex');
  const sigMatch = crypto.timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(expectedSig, 'hex')
  );

  if (!sigMatch) return { valid: false, reason: 'Firma inválida' };

  return { valid: true, quoteId, userId };
}

export function consumeToken(token) {
  usedTokens.add(token);
  // Limpia tokens viejos para evitar memory leak
  if (usedTokens.size > 10000) usedTokens.clear();
}
