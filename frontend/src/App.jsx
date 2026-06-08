import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import QuoteEditor from './pages/QuoteEditor';
import SalesTracking from './pages/SalesTracking';
import './App.css';

function Navbar() {
  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <span className="brand-icon">📋</span>
        <span className="brand-name">AutoQuote</span>
        <span className="brand-sub">Sales Agent</span>
      </div>
      <div className="navbar-links">
        <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
          Nuevo Presupuesto
        </NavLink>
        <NavLink to="/seguimiento" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
          Seguimiento
        </NavLink>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/presupuesto/:id" element={<QuoteEditor />} />
          <Route path="/seguimiento" element={<SalesTracking />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
