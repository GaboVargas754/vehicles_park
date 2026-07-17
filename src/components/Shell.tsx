import { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, Bell, Car, ChevronDown, CircleDollarSign, ClipboardCheck, ClipboardList, FileBarChart, FileText, Fuel, Gauge, History, LayoutDashboard, LogOut, Menu, Paintbrush, Search, Settings, ShieldCheck, Users, Wrench, X } from 'lucide-react';
import { getAlerts } from '../lib/utils';
import { roleLabel, useApp } from '../context/AppContext';
import { IconButton } from './ui';
import masterKpisIcon from '../img/masterkpis-icon.png';

const navigation = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard,permission:'dashboard.view' },
  { to: '/vehiculos', label: 'Vehículos', icon: Car,permission:'vehicles.view' },
  { to: '/operadores', label: 'Personal', icon: Users,permission:'operators.view' },
  { to: '/cuadrillas', label: 'Cuadrillas', icon: Users,permission:'crews.view' },
  { to: '/cuadrillas/historial', label: 'Historial cuadrillas', icon: History,permission:'crews.view' },
  { to: '/asignaciones', label: 'Asignaciones', icon: History,permission:'assignments.view' },
  { to: '/mantenimientos', label: 'Mantenimientos', icon: Wrench,permission:'maintenance.view' },
  { to: '/combustible', label: 'Combustible', icon: Fuel,permission:'fuel.view' },
  { to: '/llantas', label: 'Llantas', icon: Gauge,permission:'tires.view' },
  { to: '/rotulacion', label: 'Rotulación', icon: Paintbrush,permission:'branding.view' },
  { to: '/equipamiento', label: 'Equipamiento', icon: ClipboardList,permission:'equipment.view' },
  { to: '/seguros', label: 'Seguros', icon: ShieldCheck,permission:'insurance.view' },
  { to: '/verificaciones', label: 'Verificaciones', icon: ClipboardCheck,permission:'compliance.view' },
  { to: '/gastos', label: 'Gastos', icon: CircleDollarSign,permission:'expenses.view' },
  { to: '/documentos', label: 'Expediente digital', icon: FileText,permission:'documents.view' },
  { to: '/reportes', label: 'Reportes', icon: FileBarChart,permission:'reports.view' },
];

export default function Shell() {
  const { data, user, logout, hasPermission, mode } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const alerts = useMemo(() => getAlerts(data), [data]);
  const activeAlerts = alerts.filter(alert => alert.severity !== 'green').length;
  const submitSearch = (event: React.FormEvent) => { event.preventDefault(); if (query.trim()) { navigate(`/buscar?q=${encodeURIComponent(query.trim())}`); setMenuOpen(false); } };
  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar--open' : ''}`}>
      <div className="sidebar__brand"><span className="brand-symbol"><img src={masterKpisIcon} alt="" /></span><div><strong>MasterKPIs</strong><small>Vehicle Park</small></div><IconButton label="Cerrar menú" className="sidebar-close" onClick={() => setMenuOpen(false)}><X size={19} /></IconButton></div>
      <nav className="sidebar__nav" aria-label="Navegación principal">{navigation.filter(item=>hasPermission(item.permission)).map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'||item.to==='/cuadrillas'} onClick={() => setMenuOpen(false)}><item.icon size={19} strokeWidth={1.9} /><span>{item.label}</span>{item.to === '/seguros' && activeAlerts > 0 && <em>{activeAlerts}</em>}</NavLink>)}</nav>
      {(hasPermission('users.manage')||hasPermission('imports.regular')||hasPermission('imports.legacy')||hasPermission('audit.view'))&&<div className="sidebar__admin"><span>ADMINISTRACIÓN</span>{(hasPermission('users.manage')||hasPermission('imports.regular')||hasPermission('imports.legacy'))&&<NavLink to="/administracion"><Settings size={18} /><span>Configuración</span></NavLink>}{hasPermission('audit.view')&&<NavLink to="/auditoria"><Activity size={18} /><span>Auditoría</span></NavLink>}</div>}
      <div className="sidebar__footer"><div className={`connection-dot ${mode === 'local' ? 'connection-dot--demo' : ''}`} /><div><strong>{mode === 'local' ? 'Modo demostración' : 'Base SQL conectada'}</strong><small>{mode === 'local' ? 'Datos en este navegador' : 'Sincronización activa'}</small></div></div>
    </aside>
    {menuOpen && <button className="sidebar-overlay" onClick={() => setMenuOpen(false)} aria-label="Cerrar menú" />}
    <div className="workspace">
      <header className="topbar"><IconButton label="Abrir menú" className="mobile-menu" onClick={() => setMenuOpen(true)}><Menu size={22} /></IconButton>
        {(hasPermission('vehicles.view')||hasPermission('operators.view'))&&<form className="global-search" onSubmit={submitSearch}><Search size={18} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar código, placa, VIN, cuadrilla o persona…" aria-label="Búsqueda global" /><kbd>↵</kbd></form>}
        <div className="topbar__actions">{hasPermission('alerts.view')&&<IconButton label={`${activeAlerts} alertas`} onClick={() => navigate('/alertas')}><Bell size={20} />{activeAlerts > 0 && <span className="notification-count">{activeAlerts}</span>}</IconButton>}
          <div className="profile"><button className="profile__button" onClick={() => setProfileOpen(current => !current)}><span className="avatar">{user?.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span><span className="profile__copy"><strong>{user?.name}</strong><small>{user ? roleLabel(user.role) : ''}</small></span><ChevronDown size={16} /></button>{profileOpen && <div className="profile__menu"><div><strong>{user?.email}</strong><small>{roleLabel(user!.role)}</small></div><button onClick={() => logout()}><LogOut size={16} />Cerrar sesión</button></div>}</div>
        </div>
      </header>
      <main key={location.pathname} className="main-content"><Outlet /></main>
    </div>
  </div>;
}
