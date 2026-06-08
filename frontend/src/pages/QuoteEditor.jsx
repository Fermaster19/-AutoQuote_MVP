import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import './QuoteEditor.css';

export default function QuoteEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState('');
  const [notas, setNotas] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const pdfFrame = useRef(null);

  useEffect(() => {
    api.get(`/quotes/${id}`)
      .then(r => { setQuote(r.data); setNotas(r.data.notas || ''); })
      .catch(() => navigate('/'))
      .finally(() => setLoading(false));
  }, [id]);

  const hasRedItems = quote?.items.some(i => i.needs_review);

  function updateItem(idx, field, value) {
    const items = [...quote.items];
    items[idx] = { ...items[idx], [field]: value };

    if (field === 'cantidad' || field === 'precio_venta') {
      const q = parseFloat(field === 'cantidad' ? value : items[idx].cantidad) || 0;
      const p = parseFloat(field === 'precio_venta' ? value : items[idx].precio_venta) || 0;
      items[idx].subtotal = q * p;
    }

    if (field === 'descripcion_manual') {
      items[idx].needs_review = false;
      items[idx].descripcion = value;
    }

    const ivaRate = 0.21;
    const subtotal = items.filter(i => i.subtotal).reduce((a, i) => a + i.subtotal, 0);
    const iva = subtotal * ivaRate;
    setQuote({ ...quote, items, subtotal, iva, total: subtotal + iva });
  }

  async function saveAndRequestApproval() {
    setError('');
    try {
      await api.put(`/quotes/${id}`, { items: quote.items, notas, cliente: quote.cliente });
      const r = await api.post(`/quotes/${id}/request-approval`, {}, {
        headers: { 'x-user-id': 'admin' }
      });
      return r.data.approval_token;
    } catch (err) {
      setError(err.response?.data?.error || 'Error al generar token de aprobación');
      return null;
    }
  }

  async function handleApprove() {
    setApproving(true);
    setError('');
    const token = await saveAndRequestApproval();
    if (!token) { setApproving(false); return; }

    try {
      const res = await api.post('/approve', {
        approval_token: token,
        client_email: clientEmail || undefined,
      });

      setApproved(true);
      setQuote(prev => ({ ...prev, estado: 'aprobado' }));

      // Descarga el PDF
      if (res.data.pdf_base64) {
        const byteArray = Uint8Array.from(atob(res.data.pdf_base64), c => c.charCodeAt(0));
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `presupuesto-${id}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Error al aprobar el presupuesto');
    } finally {
      setApproving(false);
    }
  }

  if (loading) return <div className="loading-screen">Cargando presupuesto...</div>;
  if (!quote) return null;

  const fmt = n => n != null ? `$${parseFloat(n).toLocaleString('es-AR', { minimumFractionDigits: 2 })}` : '—';

  return (
    <div className="editor-layout">
      <div className="editor-header">
        <button className="btn-secondary" onClick={() => navigate('/')}>← Volver</button>
        <div>
          <span className="quote-id">{quote.id}</span>
          <span className={`badge ${quote.estado === 'aprobado' ? 'badge-approved' : 'badge-draft'}`}>
            {quote.estado === 'aprobado' ? 'Aprobado' : 'Borrador'}
          </span>
        </div>
      </div>

      <div className="editor-body">
        {/* Columna izquierda: ítems */}
        <div className="editor-left">
          <div className="card">
            <div className="editor-meta">
              <div className="form-group">
                <label>Cliente</label>
                <input value={quote.cliente} onChange={e => setQuote({ ...quote, cliente: e.target.value })} />
              </div>
            </div>

            <h3 className="items-title">Ítems detectados</h3>

            {quote.items.map((item, idx) => (
              <div key={idx} className={`item-row ${item.needs_review ? 'item-review' : 'item-ok'}`}>
                <div className="item-header">
                  {item.needs_review
                    ? <span className="item-status review">⚠ Revisar</span>
                    : <span className="item-status ok">✓ OK</span>
                  }
                  <span className="confidence-bar">
                    Confianza: <strong>{Math.round((item.confidence || 0) * 100)}%</strong>
                  </span>
                </div>

                <div className="item-fields">
                  <div className="form-group" style={{ flex: 2 }}>
                    <label>Descripción</label>
                    <input
                      value={item.descripcion}
                      onChange={e => updateItem(idx, 'descripcion_manual', e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Cantidad</label>
                    <input
                      type="number"
                      min="0"
                      value={item.cantidad}
                      onChange={e => updateItem(idx, 'cantidad', e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Precio unit.</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.precio_venta || ''}
                      placeholder="Sin precio"
                      onChange={e => updateItem(idx, 'precio_venta', e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label>Subtotal</label>
                    <input value={fmt(item.subtotal)} readOnly style={{ background: 'var(--gray-100)' }} />
                  </div>
                </div>

                {item.needs_review && (
                  <div className="review-hint">
                    Ítem ambiguo o sin precio. Completá el precio manualmente y hacé clic en el nombre para corregirlo.
                  </div>
                )}
              </div>
            ))}

            <div className="notes-section">
              <label>Notas para el cliente</label>
              <textarea rows={3} value={notas} onChange={e => setNotas(e.target.value)}
                placeholder="Observaciones, condiciones de pago, plazos de entrega..." />
            </div>
          </div>
        </div>

        {/* Columna derecha: resumen + aprobación */}
        <div className="editor-right">
          <div className="card summary-card">
            <h3 className="items-title">Resumen</h3>
            <div className="summary-rows">
              <div className="summary-row">
                <span>Subtotal</span>
                <span>{fmt(quote.subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>IVA (21%)</span>
                <span>{fmt(quote.iva)}</span>
              </div>
              <div className="summary-row total-row">
                <span>TOTAL</span>
                <span>{fmt(quote.total)}</span>
              </div>
            </div>

            <div className="approval-section">
              <div className="form-group">
                <label>Email del cliente (para el draft)</label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={e => setClientEmail(e.target.value)}
                  placeholder="cliente@empresa.com"
                />
              </div>

              {error && <div className="alert alert-error" style={{ marginTop: 12 }}>{error}</div>}

              {approved ? (
                <div className="alert" style={{ background: 'var(--green-light)', color: 'var(--green)', border: '1px solid #bbf7d0', marginTop: 12 }}>
                  ✅ Presupuesto aprobado. PDF descargado y borrador de Gmail creado.
                </div>
              ) : (
                <>
                  {hasRedItems && (
                    <div className="review-warning">
                      ⚠ Hay {quote.items.filter(i => i.needs_review).length} ítem(s) pendiente(s) de revisión.
                      Completá todos los campos antes de aprobar.
                    </div>
                  )}

                  <button
                    className="btn-success approve-btn"
                    disabled={hasRedItems || approving || quote.estado === 'aprobado'}
                    onClick={handleApprove}
                  >
                    {approving
                      ? <><span className="spinner" /> Procesando...</>
                      : '✅ Aprobar y Crear Borrador en Gmail'
                    }
                  </button>

                  <p className="approve-note">
                    El sistema generará el PDF y creará un borrador en Gmail.
                    <strong> Nada se envía automáticamente.</strong>
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="card audit-card">
            <h3 className="items-title">Texto original</h3>
            <p className="original-text">{quote.texto_original}</p>
            <div className="audit-meta">
              <span>Creado: {new Date(quote.created_at).toLocaleString('es-AR')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
