import { google } from 'googleapis';

// Scope mínimo: solo crear drafts, nunca enviar
const SCOPES = ['https://www.googleapis.com/auth/gmail.compose'];

function getGmailClient() {
  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);

  // Para Gmail necesitamos OAuth2 con una cuenta real (service account no funciona directamente)
  // En producción: usar OAuth2 con refresh_token de la cuenta corporativa
  const auth = new google.auth.OAuth2(
    process.env.GMAIL_CLIENT_ID,
    process.env.GMAIL_CLIENT_SECRET,
    process.env.GMAIL_REDIRECT_URI
  );

  auth.setCredentials({
    refresh_token: process.env.GMAIL_REFRESH_TOKEN,
  });

  return google.gmail({ version: 'v1', auth });
}

// Construye un email en formato RFC 2822 codificado en base64url
function buildEmailRaw({ to, subject, body, pdfBuffer, quoteId }) {
  const boundary = `boundary_${Date.now()}`;

  const pdfBase64 = pdfBuffer.toString('base64');

  const rawEmail = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    '',
    body,
    '',
    `--${boundary}`,
    `Content-Type: application/pdf; name="presupuesto-${quoteId}.pdf"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="presupuesto-${quoteId}.pdf"`,
    '',
    pdfBase64,
    '',
    `--${boundary}--`,
  ].join('\r\n');

  return Buffer.from(rawEmail).toString('base64url');
}

// Crea un borrador (NUNCA envía automáticamente)
export async function createDraft({ quote, pdfBuffer, clientEmail }) {
  const gmail = getGmailClient();

  const subject = `Presupuesto ${quote.id} — ${quote.cliente}`;

  const body = `Estimado/a ${quote.cliente},

Adjuntamos el presupuesto ${quote.id} solicitado por un importe total de $${quote.total?.toLocaleString('es-AR')}.

El presupuesto tiene validez de 15 días corridos.

Ante cualquier consulta, no dude en contactarnos.

Saludos,
${process.env.COMPANY_NAME || 'Empresa S.A.'}
${process.env.COMPANY_EMAIL || 'ventas@empresa.com'}`;

  const raw = buildEmailRaw({
    to: clientEmail || process.env.GMAIL_DEFAULT_TO,
    subject,
    body,
    pdfBuffer,
    quoteId: quote.id,
  });

  const res = await gmail.users.drafts.create({
    userId: 'me',
    requestBody: { message: { raw } },
  });

  return {
    draftId: res.data.id,
    messageId: res.data.message?.id,
    subject,
  };
}
