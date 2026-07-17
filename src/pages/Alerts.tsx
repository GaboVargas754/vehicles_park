import { Bell, CalendarClock, ShieldAlert, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { date, getAlerts } from '../lib/utils';
import { EmptyState, PageHeader, StatusBadge } from '../components/ui';

export default function Alerts() {
  const {data}=useApp(); const navigate=useNavigate(); const [filter,setFilter]=useState('all');
  const alerts=useMemo(()=>getAlerts(data),[data]);
  const visible=alerts.filter(row=>filter==='all'||row.severity===filter);
  return <><PageHeader eyebrow="CENTRO DE ALERTAS" title="Pendientes y vencimientos" description="Semáforos calculados al abrir la vista y después de cada modificación."/>
    <div className="alert-summary"><button className={filter==='all'?'active':''} onClick={()=>setFilter('all')}><Bell/><span><strong>{alerts.length}</strong>Total</span></button><button className={filter==='red'?'active':''} onClick={()=>setFilter('red')}><ShieldAlert/><span><strong>{alerts.filter(row=>row.severity==='red').length}</strong>Vencidas</span></button><button className={filter==='yellow'?'active':''} onClick={()=>setFilter('yellow')}><CalendarClock/><span><strong>{alerts.filter(row=>row.severity==='yellow').length}</strong>Próximas</span></button></div>
    {visible.length?<section className="alerts-page-list">{visible.map(alert=><button key={alert.id} onClick={()=>navigate(alert.path)}><span className={`alert-icon alert-icon--${alert.severity}`}>{alert.module==='Mantenimientos'?<Wrench/>:<CalendarClock/>}</span><span className="alerts-page-list__copy"><small>{alert.module}</small><strong>{alert.title}</strong><p>{alert.description}</p></span><span><time>{date(alert.dueDate)}</time><StatusBadge tone={alert.severity}>{alert.severity==='red'?'Vencido':'Próximo'}</StatusBadge></span></button>)}</section>:<EmptyState message="No hay alertas para el filtro seleccionado."/>}</>;
}
