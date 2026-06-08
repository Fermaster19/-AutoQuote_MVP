import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import './Dashboard.css';

const STATUS_LABELS = {
  borrador: { label: 'Borrador', cls: 'badge-draft' },
  aprobado: { label: 'Aprobado', cls: 'badge-approved' },
  enviado:  { label: 'Enviado',  cls: 'badge-sent' },
  rechazado:{ label: 'Rechazado',cls: 'badge-rejected' },
};

export default function Dashboard() {
  const [text, setText] = useState('');
  const [clienteOverride, setClienteOverride] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [quotes, setQuotes] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/quotes').then(r => setQuotes(r.data)).catch(() => {});
  }, []);

  async function handleAnalyze(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/quotes/analyze', {
        text,
        cliente_override: clienteOverride || undefined,
      });
      navigate(`/presupuesto/${res.data.quote.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al analizar el texto. Verificá tu conexión.');
    } finally {
      setLoading(false);
    }
  }

  const examples = [
    'Para Pérez necesitamos 3 caños de 2 pulgadas, 5 codos galvanizados y 4 horas de mano de obra',
    'El cliente García pide 10 metros de caño de 3 pulgadas y 2 válvulas de corte',
    'Rodríguez e Hijos necesita presupuesto urgente: 8 unidades válvula esfera 1 pulgada',
  ];

  return (
    <div className="dashboard">
      <div className="dashboard-left">
        <div className="card">
          <h2 className="section-title">Nuevo Requerimiento</h2>
          <p className="section-desc">
            Pegá el email o escribí el pedido del operario en lenguaje natural.
            La IA extrae los ítems automáticamente.
          </p>

          <form onSubmit={handleAnalyze} className="analyze-form">
            <div className="form-group">
              <label>Requerimiento del operario</label>
              <textarea
                rows={6}
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder={'Ej: "Para García necesitamos 5 caños de 3 pulgadas y 2 válvulas de corte para la semana que viene"'}
              />
            </div>

            <div className="form-group">
              <label>Cliente (opcional — la IA lo detecta del texto)</label>
              <input
                type="text"
                value={clienteOverride}
                onChange={e => setClienteOverride(e.target.value)}
                placeholder="Nombre del cliente..."
              />
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <button type="submit" className="btn-primary" disabled={loading || !text.trim()}>
              {loading ? <><span className="spinner" /> Analizando con IA...</> : 'Analizar con IA →'}
            </button>
          </form>

          <div className="examples-section">
            <p className="examples-label">Ejemplos rápidos:</p>
            {examples.map((ex, i) => (
              <button
                key={i}
                type="button"
                className="example-chip"
                onClick={() => setText(ex)}
              >
                "{ex.substring(0, 60)}..."
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="dashboard-right">
        <div className="card">
          <h2 className="section-title">Presupuestos Recientes</h2>
          {quotes.length === 0 ? (
            <div className="empty-state">
              <p>No hay presupuestos aún.</p>
              <p>Usá el formulario para crear el primero.</p>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Cliente</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {quotes.map(q => {
                  const s = STATUS_LABELS[q.estado] || STATUS_LABELS.borrador;
                  return (
                    <tr key={q.id}>
                      <td><code style={{ fontSize: 12 }}>{q.id}</code></td>
                      <td>{q.cliente}</td>
                      <td><strong>${q.total?.toLocaleString('es-AR')}</strong></td>
                      <td><span className={`badge ${s.cls}`}>{s.label}</span></td>
                      <td>
                        <button
                          className="btn-secondary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() => navigate(`/presupuesto/${q.id}`)}
                        >
                          Ver
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
