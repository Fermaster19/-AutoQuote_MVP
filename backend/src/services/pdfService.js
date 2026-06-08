import htmlPdf from 'html-pdf-node';

export async function generateQuotePDF(quote) {
  const {
    id, cliente, items, subtotal, iva, total,
    fecha = new Date().toLocaleDateString('es-AR'),
    notas = '',
  } = quote;

  const ivaRate = parseFloat(process.env.IVA_RATE || 21);

  const itemsHtml = items.map(item => `
    <tr>
      <td>${item.descripcion}</td>
      <td style="text-align:center">${item.cantidad} ${item.unidad || ''}</td>
      <td style="text-align:right">$${item.precio_venta?.toLocaleString('es-AR') ?? '—'}</td>
      <td style="text-align:right">$${(item.subtotal ?? 0).toLocaleString('es-AR')}</td>
    </tr>
  `).join('');

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, sans-serif; font-size: 13px; color: #333; padding: 40px; }
    .header { display: flex; justify-content: space-between; margin-bottom: 30px; }
    .company-name { font-size: 24px; font-weight: bold; color: #1e40af; }
    .quote-info { text-align: right; }
    .quote-number { font-size: 18px; font-weight: bold; }
    .client-box { background: #f3f4f6; padding: 15px; border-radius: 6px; margin-bottom: 25px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    thead { background: #1e40af; color: white; }
    thead th { padding: 10px 12px; text-align: left; }
    tbody tr:nth-child(even) { background: #f9fafb; }
    tbody td { padding: 9px 12px; border-bottom: 1px solid #e5e7eb; }
    .totals { margin-left: auto; width: 260px; }
    .totals table { margin: 0; }
    .totals td { padding: 6px 12px; }
    .totals tr.total-row { font-weight: bold; font-size: 15px; background: #1e40af; color: white; }
    .notes { margin-top: 30px; padding: 12px; border-left: 4px solid #1e40af; background: #eff6ff; }
    .footer { margin-top: 40px; text-align: center; font-size: 11px; color: #9ca3af; }
    .validity { margin-top: 20px; font-size: 11px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="company-name">${process.env.COMPANY_NAME || 'Empresa S.A.'}</div>
      <div style="color:#6b7280; margin-top:4px">${process.env.COMPANY_ADDRESS || 'Buenos Aires, Argentina'}</div>
      <div style="color:#6b7280">${process.env.COMPANY_EMAIL || 'ventas@empresa.com'}</div>
    </div>
    <div class="quote-info">
      <div class="quote-number">PRESUPUESTO Nº ${id}</div>
      <div style="color:#6b7280; margin-top:6px">Fecha: ${fecha}</div>
    </div>
  </div>

  <div class="client-box">
    <strong>Cliente:</strong> ${cliente}<br>
    <strong>Válido hasta:</strong> ${getValidityDate()}
  </div>

  <table>
    <thead>
      <tr>
        <th>Descripción</th>
        <th style="text-align:center">Cantidad</th>
        <th style="text-align:right">Precio unitario</th>
        <th style="text-align:right">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div class="totals">
    <table>
      <tr><td>Subtotal:</td><td style="text-align:right">$${subtotal?.toLocaleString('es-AR')}</td></tr>
      <tr><td>IVA (${ivaRate}%):</td><td style="text-align:right">$${iva?.toLocaleString('es-AR')}</td></tr>
      <tr class="total-row"><td>TOTAL:</td><td style="text-align:right">$${total?.toLocaleString('es-AR')}</td></tr>
    </table>
  </div>

  ${notas ? `<div class="notes"><strong>Notas:</strong> ${notas}</div>` : ''}

  <div class="validity">Este presupuesto es válido por 15 días corridos desde la fecha de emisión.</div>

  <div class="footer">
    ${process.env.COMPANY_NAME || 'Empresa S.A.'} — Documento generado por AutoQuote &amp; Sales Agent<br>
    Presupuesto ID: ${id} — ${new Date().toISOString()}
  </div>
</body>
</html>`;

  const options = { format: 'A4', margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' } };
  const file = { content: html };
  return await htmlPdf.generatePdf(file, options);
}

function getValidityDate() {
  const d = new Date();
  d.setDate(d.getDate() + 15);
  return d.toLocaleDateString('es-AR');
}
