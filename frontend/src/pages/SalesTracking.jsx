import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import './SalesTracking.css';

const STATUS_LABELS = {
  borrador:  { label: 'Borrador',  cls: 'badge-draft' },
  aprobado:  { label: 'Aprobado',  cls: 'badge-approved' },
  enviado:   { label: 'Enviado',   cls: 'badge-sent' },
  rechazado: { label: 'Rechazado', cls: 'badge-rejected' },
};

function KpiCard({ value, label, sub, color }) {
  return (
    <div className="kpi-card" style={{ borderTop: `3px solid ${color}` }}>
      <div className="kpi-value" style={{ color }}>{value}</div>
      <div className="kpi-label">{label}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

export default function SalesTracking() {
  const [quotes, setQuotes] = useState([]);
  const [filter, setFilter] = useState('todos');
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/quotes').then(r => setQuotes(r.data)).catch(() => {});
    const interval = setInterval(() => {
      api.get('/quotes').then(r => setQuotes(r.data)).catch(() => {});
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const total    = quotes.length;
  const aprobados = quotes.filter(q => q.estado === 'aprobado').length;
  const borradores = quotes.filter(q => q.estado === 'borrador').length;
  const totalMes = quotes
    .filter(q => q.estado === 'aprobado')
    .reduce((a, q) => a + (q.total || 0), 0);

  const filtered = filter === 'todos' ? quotes : quotes.filter(q => q.estado === filter);

  const auditLog = [...quotes]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 8)
    .map(q => ({
      time: new Date(q.created_at).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
      date: new Date(q.created_at).toLocaleDateString('es-AR'),
      msg: q.estado === 'aprobado'
        ? `Presupuesto ${q.id} aprobado por admin`
        : `Presupuesto ${q.id} creado para ${q.cliente}`,
      type: q.estado === 'aprobado' ? 'success' : 'info',
    }));

  return (
    <div className="tracking-layout">
      <h2 className="page-title">Seguimiento Comercial</h2>

      <div className="kpi-row">
        <KpiCard value={total}     label="Total presupuestos" color="var(--blue)" />
        <KpiCard value={aprobados} label="Aprobados"          color="var(--green)"
          sub={total > 0 ? `${Math.round(aprobados/total*100)}% de conversión` : ''} />
        <KpiCard value={borradores} label="Borradores activos" color="var(--yellow)" />
        <KpiCard
          value={`$${Math.round(totalMes).toLocaleString('es-AR')}`}
          label="Facturación aprobada"
          color="var(--blue)"
        />
      </div>

      <div className="tracking-body">
        <div className="tracking-main">
          <div className="card">
            <div className="table-header">
              <h3 className="items-title" style={{ margin: 0 }}>Presupuestos</h3>
              <div className="filter-tabs">
                {['todos', 'borrador', 'aprobado', 'enviado'].map(f => (
                  <button
                    key={f}
                    className={`filter-tab ${filter === f ? 'active' : ''}`}
                    onClick={() => setFilter(f)}
                  >
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="empty-state">No hay presupuestos en este estado.</div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Cliente</th>
                    <th>Total</th>
                    <th>Creado</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(q => {
                    const s = STATUS_LABELS[q.estado] || STATUS_LABELS.borrador;
                    return (
                      <tr key={q.id}>
                        <td><code style={{ fontSize: 12 }}>{q.id}</code></td>
                        <td>{q.cliente}</td>
                        <td><strong>${q.total?.toLocaleString('es-AR', { minimumFractionDigits: 0 })}</strong></td>
                        <td style={{ color: 'var(--gray-400)', fontSize: 12 }}>
                          {new Date(q.created_at).toLocaleDateString('es-AR')}
                        </td>
                        <td><span className={`badge ${s.cls}`}>{s.label}</span></td>
                        <td>
                          <button
                            className="btn-secondary"
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={() => navigate(`/presupuesto/${q.id}`)}
                          >
                            {q.estado === 'borrador' ? 'Editar' : 'Ver'}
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

        <div className="tracking-sidebar">
          <div className="card">
            <h3 className="items-title">Log de Auditoría</h3>
            {auditLog.length === 0 ? (
              <div className="empty-state" style={{ padding: '20px 0' }}>Sin actividad aún.</div>
            ) : (
              <ul className="audit-list">
                {auditLog.map((entry, i) => (
                  <li key={i} className={`audit-entry audit-${entry.type}`}>
                    <span className="audit-dot" />
                    <div>
                      <div className="audit-msg">{entry.msg}</div>
                      <div className="audit-time">{entry.date} {entry.time}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="refresh-note">Actualiza cada 15 segundos</p>
          </div>
        </div>
      </div>
    </div>
  );
}
