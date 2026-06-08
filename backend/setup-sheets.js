/**
 * Script de setup: crea las hojas y carga datos de ejemplo en Google Sheets.
 * Uso: node setup-sheets.js
 * Requiere: GOOGLE_SERVICE_ACCOUNT_JSON y GOOGLE_SHEETS_ID en .env
 */
import { google } from 'googleapis';
import dotenv from 'dotenv';
dotenv.config();

const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_ID;

function getAuth() {
  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  return new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
}

async function setupSheets() {
  const sheets = google.sheets({ version: 'v4', auth: getAuth() });

  console.log('📋 Configurando hojas de Google Sheets...\n');

  // ── 1. Crea las hojas si no existen ─────────────────────────
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const existingSheets = meta.data.sheets.map(s => s.properties.title);
  const required = ['precios_maestros', 'auditoria_calculos', 'clientes'];

  const toCreate = required.filter(s => !existingSheets.includes(s));
  if (toCreate.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: {
        requests: toCreate.map(title => ({
          addSheet: { properties: { title } }
        }))
      }
    });
    console.log(`✅ Hojas creadas: ${toCreate.join(', ')}`);
  } else {
    console.log('ℹ️  Todas las hojas ya existen.');
  }

  // ── 2. Encabezados ──────────────────────────────────────────
  const headers = {
    precios_maestros: [
      ['id_item', 'descripcion', 'unidad', 'costo_unitario', 'margen_pct',
       'precio_venta', 'stock_disponible', 'categoria', 'activo']
    ],
    auditoria_calculos: [
      ['timestamp', 'usuario', 'cliente', 'item_id', 'cantidad',
       'precio_unitario', 'subtotal', 'margen_aplicado', 'presupuesto_id', 'accion', 'notas']
    ],
    clientes: [
      ['id_cliente', 'nombre', 'email', 'formato_preferido', 'descuento_acordado', 'historial_ids']
    ],
  };

  for (const [sheet, rows] of Object.entries(headers)) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `${sheet}!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: rows },
    });
  }
  console.log('✅ Encabezados escritos en todas las hojas.');

  // ── 3. Datos de ejemplo: precios ────────────────────────────
  const precios = [
    ['MAT-001', 'Caño 2 pulgadas galvanizado',   'metro',  850,   35, 1147.50, 120, 'Materiales', true],
    ['MAT-002', 'Codo galvanizado 2 pulgadas',    'unidad', 320,   35,  432.00,  85, 'Materiales', true],
    ['MAT-003', 'Caño 3 pulgadas galvanizado',    'metro',  1100,  35, 1485.00,  60, 'Materiales', true],
    ['MAT-004', 'Codo galvanizado 3 pulgadas',    'unidad', 480,   35,  648.00,  50, 'Materiales', true],
    ['MAT-005', 'Válvula esfera 1 pulgada',       'unidad', 1200,  40, 1680.00,  30, 'Válvulas',   true],
    ['MAT-006', 'Válvula esfera 2 pulgadas',      'unidad', 2100,  40, 2940.00,  20, 'Válvulas',   true],
    ['MAT-007', 'Válvula compuerta 2 pulgadas',   'unidad', 1800,  40, 2520.00,  25, 'Válvulas',   true],
    ['MAT-008', 'Válvula mariposa 3 pulgadas',    'unidad', 3200,  40, 4480.00,  15, 'Válvulas',   true],
    ['MAT-009', 'Niple galvanizado 2 pulgadas',   'unidad',  180,  35,  243.00, 200, 'Materiales', true],
    ['MAT-010', 'Reducción galvanizada 3x2"',     'unidad',  420,  35,  567.00,  40, 'Materiales', true],
    ['MAT-011', 'Caño PVC 4 pulgadas presión',    'metro',   650,  30,  845.00,  80, 'PVC',        true],
    ['MAT-012', 'Unión PVC 4 pulgadas',           'unidad',  290,  30,  377.00,  60, 'PVC',        true],
    ['MAT-013', 'Teflon rollo 3/4"',              'rollo',    45,  50,   67.50, 500, 'Insumos',    true],
    ['MAT-014', 'Pasta selladora 100gr',          'unidad',   95,  50,  142.50, 150, 'Insumos',    true],
    ['MO-001',  'Mano de obra estándar',          'hora',   2500,  20, 3000.00,   0, 'Servicios',  true],
    ['MO-002',  'Mano de obra especializada',     'hora',   3500,  20, 4200.00,   0, 'Servicios',  true],
    ['MO-003',  'Visita técnica',                 'visita', 5000,  20, 6000.00,   0, 'Servicios',  true],
  ];

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: 'precios_maestros!A2',
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: precios },
  });
  console.log(`✅ ${precios.length} precios cargados en precios_maestros.`);

  // ── 4. Datos de ejemplo: clientes ───────────────────────────
  const clientes = [
    ['CLI-001', 'Pérez Construcciones',  'presupuestos@perez.com',    'PDF A4', 5,  ''],
    ['CLI-002', 'García e Hijos SRL',    'garcia@garciaehijos.com',   'PDF A4', 0,  ''],
    ['CLI-003', 'Rodríguez Instalaciones','rodriguezi@gmail.com',     'PDF A4', 10, ''],
    ['CLI-004', 'Martínez SA',           'compras@martinezsa.com.ar', 'PDF A4', 0,  ''],
  ];

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: 'clientes!A2',
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: clientes },
  });
  console.log(`✅ ${clientes.length} clientes cargados.`);

  console.log('\n🎉 Setup completado. El sistema está listo para usar.');
  console.log(`\n🔗 Spreadsheet: https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}`);
}

setupSheets().catch(err => {
  console.error('❌ Error en setup:', err.message);
  process.exit(1);
});
