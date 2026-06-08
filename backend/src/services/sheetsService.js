import { google } from 'googleapis';

// Precios de fallback cuando Sheets no está configurado
const FALLBACK_PRICES = [
  { id_item: 'MAT-001', descripcion: 'Caño 2 pulgadas galvanizado',   unidad: 'metro',  costo_unitario: 850,  margen_pct: 35, precio_venta: 1147.50, stock_disponible: '120', categoria: 'Materiales' },
  { id_item: 'MAT-002', descripcion: 'Codo galvanizado 2 pulgadas',    unidad: 'unidad', costo_unitario: 320,  margen_pct: 35, precio_venta: 432.00,  stock_disponible: '85',  categoria: 'Materiales' },
  { id_item: 'MAT-003', descripcion: 'Caño 3 pulgadas galvanizado',    unidad: 'metro',  costo_unitario: 1100, margen_pct: 35, precio_venta: 1485.00, stock_disponible: '60',  categoria: 'Materiales' },
  { id_item: 'MAT-004', descripcion: 'Codo galvanizado 3 pulgadas',    unidad: 'unidad', costo_unitario: 480,  margen_pct: 35, precio_venta: 648.00,  stock_disponible: '50',  categoria: 'Materiales' },
  { id_item: 'MAT-005', descripcion: 'Válvula esfera 1 pulgada',       unidad: 'unidad', costo_unitario: 1200, margen_pct: 40, precio_venta: 1680.00, stock_disponible: '30',  categoria: 'Válvulas' },
  { id_item: 'MAT-006', descripcion: 'Válvula esfera 2 pulgadas',      unidad: 'unidad', costo_unitario: 2100, margen_pct: 40, precio_venta: 2940.00, stock_disponible: '20',  categoria: 'Válvulas' },
  { id_item: 'MAT-007', descripcion: 'Válvula compuerta 2 pulgadas',   unidad: 'unidad', costo_unitario: 1800, margen_pct: 40, precio_venta: 2520.00, stock_disponible: '25',  categoria: 'Válvulas' },
  { id_item: 'MAT-008', descripcion: 'Válvula mariposa 3 pulgadas',    unidad: 'unidad', costo_unitario: 3200, margen_pct: 40, precio_venta: 4480.00, stock_disponible: '15',  categoria: 'Válvulas' },
  { id_item: 'MAT-009', descripcion: 'Niple galvanizado 2 pulgadas',   unidad: 'unidad', costo_unitario: 180,  margen_pct: 35, precio_venta: 243.00,  stock_disponible: '200', categoria: 'Materiales' },
  { id_item: 'MAT-010', descripcion: 'Reducción galvanizada 3x2',      unidad: 'unidad', costo_unitario: 420,  margen_pct: 35, precio_venta: 567.00,  stock_disponible: '40',  categoria: 'Materiales' },
  { id_item: 'MAT-011', descripcion: 'Caño PVC 4 pulgadas presión',    unidad: 'metro',  costo_unitario: 650,  margen_pct: 30, precio_venta: 845.00,  stock_disponible: '80',  categoria: 'PVC' },
  { id_item: 'MAT-012', descripcion: 'Unión PVC 4 pulgadas',           unidad: 'unidad', costo_unitario: 290,  margen_pct: 30, precio_venta: 377.00,  stock_disponible: '60',  categoria: 'PVC' },
  { id_item: 'MAT-013', descripcion: 'Teflon rollo',                   unidad: 'rollo',  costo_unitario: 45,   margen_pct: 50, precio_venta: 67.50,   stock_disponible: '500', categoria: 'Insumos' },
  { id_item: 'MAT-014', descripcion: 'Pasta selladora',                unidad: 'unidad', costo_unitario: 95,   margen_pct: 50, precio_venta: 142.50,  stock_disponible: '150', categoria: 'Insumos' },
  { id_item: 'MO-001',  descripcion: 'Mano de obra estándar',          unidad: 'hora',   costo_unitario: 2500, margen_pct: 20, precio_venta: 3000.00, stock_disponible: '—',   categoria: 'Servicios' },
  { id_item: 'MO-002',  descripcion: 'Mano de obra especializada',     unidad: 'hora',   costo_unitario: 3500, margen_pct: 20, precio_venta: 4200.00, stock_disponible: '—',   categoria: 'Servicios' },
  { id_item: 'MO-003',  descripcion: 'Visita técnica',                 unidad: 'visita', costo_unitario: 5000, margen_pct: 20, precio_venta: 6000.00, stock_disponible: '—',   categoria: 'Servicios' },
];

function hasSheetConfig() {
  return !!(process.env.GOOGLE_SHEETS_ID && process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
}

function getAuth() {
  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  return new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
}

function getSheets() {
  return google.sheets({ version: 'v4', auth: getAuth() });
}

export async function getPrices() {
  if (!hasSheetConfig()) return FALLBACK_PRICES;

  try {
    const sheets = getSheets();
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: process.env.GOOGLE_SHEETS_ID,
      range: 'precios_maestros!A2:I1000',
    });

    const rows = res.data.values || [];
    if (rows.length === 0) return FALLBACK_PRICES;

    return rows.map(r => ({
      id_item:          r[0] || '',
      descripcion:      r[1] || '',
      unidad:           r[2] || '',
      costo_unitario:   parseFloat(r[3]) || 0,
      margen_pct:       parseFloat(r[4]) || 0,
      precio_venta:     parseFloat(r[5]) || 0,
      stock_disponible: r[6] || '—',
      categoria:        r[7] || '',
      activo:           r[8] !== 'false',
    }));
  } catch (err) {
    console.warn('[Sheets] Error leyendo precios, usando fallback:', err.message);
    return FALLBACK_PRICES;
  }
}

export async function lookupPrice(descripcion) {
  const prices = await getPrices();
  const needle = descripcion.toLowerCase();

  let best = null;
  let bestScore = 0;

  for (const p of prices) {
    const haystack = p.descripcion.toLowerCase();
    const words = needle.split(' ').filter(w => w.length > 2);
    const matches = words.filter(w => haystack.includes(w)).length;
    const score = words.length > 0 ? matches / words.length : 0;

    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }

  return bestScore > 0.4 ? { ...best, match_score: bestScore } : null;
}

export async function logAudit(entry) {
  if (!hasSheetConfig()) {
    console.log('[Audit]', entry);
    return;
  }

  try {
    const sheets = getSheets();
    await sheets.spreadsheets.values.append({
      spreadsheetId: process.env.GOOGLE_SHEETS_ID,
      range: 'auditoria_calculos!A:K',
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[
          new Date().toISOString(),
          entry.usuario,
          entry.cliente,
          entry.item_id,
          entry.cantidad,
          entry.precio_unitario,
          entry.subtotal,
          entry.margen_aplicado,
          entry.presupuesto_id,
          entry.accion,
          entry.notas || '',
        ]],
      },
    });
  } catch (err) {
    console.warn('[Sheets] Error en logAudit:', err.message);
  }
}

export async function getClients() {
  if (!hasSheetConfig()) return [];

  try {
    const sheets = getSheets();
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: process.env.GOOGLE_SHEETS_ID,
      range: 'clientes!A2:F1000',
    });

    const rows = res.data.values || [];
    return rows.map(r => ({
      id_cliente:         r[0] || '',
      nombre:             r[1] || '',
      email:              r[2] || '',
      formato_preferido:  r[3] || 'PDF A4',
      descuento_acordado: parseFloat(r[4]) || 0,
      historial_ids:      r[5] ? r[5].split(',') : [],
    }));
  } catch (err) {
    console.warn('[Sheets] Error leyendo clientes:', err.message);
    return [];
  }
}

// ── Persistencia de presupuestos ────────────────────────────────────────────

const QUOTES_HEADERS = [
  'id', 'cliente', 'estado', 'subtotal', 'iva', 'total',
  'created_at', 'approved_at', 'approved_by', 'notas', 'items_json', 'texto_original',
];

export async function saveQuote(quote) {
  if (!hasSheetConfig()) return;
  try {
    const sheets = getSheets();
    // Actualiza si ya existe, sino agrega
    const existing = await loadQuotes();
    const idx = existing.findIndex(q => q.id === quote.id);
    const row = [
      quote.id, quote.cliente, quote.estado,
      quote.subtotal, quote.iva, quote.total,
      quote.created_at, quote.approved_at || '', quote.approved_by || '',
      quote.notas || '', JSON.stringify(quote.items), quote.texto_original || '',
    ];

    if (idx === -1) {
      await sheets.spreadsheets.values.append({
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: 'presupuestos!A:L',
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [row] },
      });
    } else {
      const rowNum = idx + 2;
      await sheets.spreadsheets.values.update({
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: `presupuestos!A${rowNum}:L${rowNum}`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [row] },
      });
    }
  } catch (err) {
    console.warn('[Sheets] Error guardando presupuesto:', err.message);
  }
}

export async function loadQuotes() {
  if (!hasSheetConfig()) return [];
  try {
    const sheets = getSheets();
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: process.env.GOOGLE_SHEETS_ID,
      range: 'presupuestos!A2:L1000',
    });
    const rows = res.data.values || [];
    return rows.map(r => ({
      id:             r[0]  || '',
      cliente:        r[1]  || '',
      estado:         r[2]  || 'borrador',
      subtotal:       parseFloat(r[3]) || 0,
      iva:            parseFloat(r[4]) || 0,
      total:          parseFloat(r[5]) || 0,
      created_at:     r[6]  || '',
      approved_at:    r[7]  || null,
      approved_by:    r[8]  || null,
      notas:          r[9]  || '',
      items:          r[10] ? JSON.parse(r[10]) : [],
      texto_original: r[11] || '',
    }));
  } catch (err) {
    console.warn('[Sheets] Error cargando presupuestos:', err.message);
    return [];
  }
}

export async function ensurePresupuestosSheet() {
  if (!hasSheetConfig()) return;
  try {
    const sheets = getSheets();
    const meta = await sheets.spreadsheets.get({ spreadsheetId: process.env.GOOGLE_SHEETS_ID });
    const exists = meta.data.sheets.some(s => s.properties.title === 'presupuestos');
    if (!exists) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        requestBody: { requests: [{ addSheet: { properties: { title: 'presupuestos' } } }] },
      });
      await sheets.spreadsheets.values.update({
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: 'presupuestos!A1:L1',
        valueInputOption: 'RAW',
        requestBody: { values: [QUOTES_HEADERS] },
      });
      console.log('[Sheets] Hoja "presupuestos" creada.');
    }
  } catch (err) {
    console.warn('[Sheets] No se pudo verificar hoja presupuestos:', err.message);
  }
}

export async function updateClientHistory(clienteNombre, presupuestoId) {
  if (!hasSheetConfig()) return;

  try {
    const clients = await getClients();
    const sheets = getSheets();

    const idx = clients.findIndex(c =>
      c.nombre.toLowerCase().includes(clienteNombre.toLowerCase())
    );
    if (idx === -1) return;

    const rowNum = idx + 2;
    const current = clients[idx].historial_ids;
    current.push(presupuestoId);

    await sheets.spreadsheets.values.update({
      spreadsheetId: process.env.GOOGLE_SHEETS_ID,
      range: `clientes!F${rowNum}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [[current.join(',')]] },
    });
  } catch (err) {
    console.warn('[Sheets] Error actualizando historial:', err.message);
  }
}
