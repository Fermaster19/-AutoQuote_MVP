# AutoQuote — Sales Agent

Sistema de generación automática de presupuestos para empresas de suministros industriales. Convierte pedidos en lenguaje natural (email, WhatsApp, texto libre) en presupuestos editables, con revisión humana asistida por IA, aprobación con PDF y borrador de Gmail.

---

## Problema que resuelve

Los operarios envían pedidos como:
> *"Para García necesitamos 3 caños de 2 pulgadas, 5 codos galvanizados y 4 horas de mano de obra"*

El vendedor hoy los interpreta a mano, busca precios, arma un Excel y lo envía por correo. Es lento, propenso a errores y no deja trazabilidad.

**AutoQuote** extrae los ítems automáticamente con IA, los presenta para revisión humana, calcula el total con IVA y genera el PDF + borrador de Gmail con un clic.

---

## Arquitectura

```
Operario (texto libre)
        │
        ▼
  n8n Webhook  ──────────────────────────────────────────┐
  POST /webhook/autoquote-webhook                        │
        │                                                │
        ▼                                                ▼
  Backend Node.js :3001              Google Sheets (auditoría)
  POST /api/quotes/analyze
        │
        ├── Google Gemini AI  (extracción de ítems)
        ├── Base de datos local  (persistencia)
        │
        ▼
  React Frontend :5173
   ├── /                  Dashboard + nueva cotización
   ├── /presupuesto/:id   Editor de ítems + aprobación
   └── /seguimiento       KPIs + tabla + log de auditoría
        │
        ▼
  Gmail API  →  Borrador de email con PDF adjunto
```

---

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + Vite 8 + React Router 7 |
| HTTP client | Axios |
| Backend | Node.js (API REST en puerto 3001) |
| Orquestación | n8n (webhook + condicional + Google Sheets) |
| IA | Google Gemini (extracción de entidades) |
| Salida | Gmail API (borrador con PDF) |
| Auditoría externa | Google Sheets |

---

## Estructura del proyecto

```
trabajo practico mvp/
├── frontend/                  # App React
│   ├── src/
│   │   ├── App.jsx            # Rutas y navbar
│   │   ├── api.js             # Cliente axios (apunta a :3001/api)
│   │   └── pages/
│   │       ├── Dashboard.jsx      # Formulario de nuevo requerimiento
│   │       ├── QuoteEditor.jsx    # Editor de ítems y aprobación
│   │       └── SalesTracking.jsx  # Panel de KPIs y seguimiento
│   ├── package.json
│   └── vite.config.js
├── n8n-workflow.json          # Workflow de n8n (importar en la instancia)
└── README.md
```

---

## Instalación y uso

### Requisitos previos

- Node.js 18+
- n8n (instalado globalmente o via Docker)
- Backend Node.js corriendo en `localhost:3001` (repositorio separado)
- Credenciales de Google Gemini y Gmail API configuradas en el backend

### Frontend

```bash
cd frontend
npm install
npm run dev
```

La app queda en `http://localhost:5173`.

### Variable de entorno (opcional)

Si el backend corre en otro host, crear `frontend/.env`:

```env
VITE_API_URL=http://tu-backend:3001/api
```

Por defecto apunta a `http://localhost:3001/api`.

### Workflow n8n

1. Abrir la instancia de n8n
2. Ir a **Workflows → Import**
3. Importar el archivo `n8n-workflow.json`
4. Configurar las credenciales de Google Sheets (`GOOGLE_SHEETS_ID` en las variables de entorno de n8n)
5. Activar el workflow

El webhook queda expuesto en:
```
POST http://<n8n-host>/webhook/autoquote-webhook
Body: { "text": "...", "cliente": "..." }
```

---

## Pantallas

### Dashboard — Nueva cotización

- Textarea para pegar el pedido del operario en lenguaje natural
- Campo opcional de cliente (la IA lo detecta del texto si se omite)
- Ejemplos rápidos para orientar al usuario
- Tabla lateral con presupuestos recientes y sus estados

### Editor de presupuesto (`/presupuesto/:id`)

- Lista de ítems extraídos por Gemini con indicador de confianza
  - **✓ OK** (verde): confianza ≥ 80%, listo para aprobar
  - **⚠ Revisar** (amarillo): confianza < 80%, requiere completar precio manualmente
- Campos editables: descripción, cantidad, precio unitario
- Subtotal calculado automáticamente
- Resumen: subtotal + IVA 21% + total
- Botón **Aprobar y crear borrador en Gmail** (bloqueado hasta resolver todos los ítems pendientes)
- Al aprobar: descarga el PDF y crea el borrador en Gmail

### Seguimiento comercial (`/seguimiento`)

- 4 KPIs: total de presupuestos, aprobados (con % de conversión), borradores activos, facturación total aprobada
- Tabla filtrable por estado: Todos / Borrador / Aprobado / Enviado
- Log de auditoría con los últimos 8 eventos, actualizado cada 15 segundos

---

## Flujo n8n (workflow)

El workflow `AutoQuote & Sales Agent` tiene 5 nodos:

| Nodo | Tipo | Función |
|---|---|---|
| Webhook — Recibe requerimiento | Webhook | Punto de entrada POST |
| Llama al Backend — Analiza con Gemini | HTTP Request | POST a `/api/quotes/analyze` |
| ¿Requiere revisión humana? | IF | Branching por `quote.requiere_revision` |
| Responde: Necesita revisión | Respond to Webhook | Status `requires_review` + URL del dashboard |
| Responde: Listo para aprobar | Respond to Webhook | Status `ready` + total + URL del dashboard |
| Registra en Google Sheets — Auditoría | Google Sheets | Append a la hoja `auditoria_calculos` |

---

## API del backend (referencia)

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/api/quotes/analyze` | Analiza el texto con Gemini y crea el presupuesto |
| `GET` | `/api/quotes` | Lista todos los presupuestos |
| `GET` | `/api/quotes/:id` | Obtiene un presupuesto por ID |
| `PUT` | `/api/quotes/:id` | Actualiza ítems, cliente y notas |
| `POST` | `/api/quotes/:id/request-approval` | Genera token de aprobación |
| `POST` | `/api/approve` | Aprueba, genera PDF y crea borrador en Gmail |

---

## Estados de un presupuesto

```
borrador  →  aprobado  →  enviado
               ↓
           rechazado
```

---

## Consideraciones de diseño

- **Nada se envía automáticamente**: el botón de aprobación crea un borrador en Gmail, no envía el email. El vendedor lo revisa antes de enviarlo.
- **Confianza como control de calidad**: un ítem con confianza < 0.8 bloquea la aprobación hasta que el vendedor lo completa manualmente, evitando presupuestos con precios vacíos o descripciones incorrectas.
- **Auditoría doble**: el log de actividad vive en la base de datos local (visible en el panel de seguimiento) y en Google Sheets (via n8n) para trazabilidad externa.
