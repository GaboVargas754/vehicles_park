import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowRight, Car, CircleDollarSign, ClipboardCheck, Clock3, Fuel, Gauge, Paintbrush, Plus, ShieldAlert, UserPlus, Wrench } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { active, date, fleetAvailability, getAlerts, money, number, TODAY, vehicleStatusLabel } from '../lib/utils';
import { Button, PageHeader, SectionTitle, StatusBadge } from '../components/ui';

const colors = ['#2f6fed', '#f3b9d0', '#f5b940', '#ef6351', '#738198'];

export default function Dashboard() {
  const { data, canWrite, hasPermission } = useApp();const canEdit=canWrite('vehicles');
  const navigate = useNavigate();
  const metrics = useMemo(() => {
    const allVehicles = active(data.vehicles).filter(row => row.status !== 'decommissioned');
    const vehicles = allVehicles.filter(row=>row.validationStatus==='validated');
    const expenses = active(data.expenses);
    const currentMonth = `${TODAY.getFullYear()}-${String(TODAY.getMonth() + 1).padStart(2, '0')}`;
    const currentYear = String(TODAY.getFullYear());
    const monthExpenses = expenses.filter(row => row.date.startsWith(currentMonth)).reduce((sum, row) => sum + row.amount, 0);
    const yearExpenses = expenses.filter(row => row.date.startsWith(currentYear)).reduce((sum, row) => sum + row.amount, 0);
    const validFuel = active(data.fuel).filter(row => row.efficiency !== null && row.distance > 0);
    const efficiency = validFuel.reduce((sum,row) => sum + row.distance, 0) / Math.max(1, validFuel.reduce((sum,row) => sum + row.liters, 0));
    const latestEquipment=new Map<string,typeof data.equipment[number]>();active(data.equipment).sort((a,b)=>a.inspectionDate.localeCompare(b.inspectionDate)||a.id-b.id).forEach(row=>latestEquipment.set(`${row.vehicleId}-${row.item}`,row));
    return {
      vehicles, active: vehicles.filter(row => row.status === 'active').length, workshop: vehicles.filter(row => row.status === 'workshop').length,
      stopped: vehicles.filter(row => ['detained','out_of_service'].includes(row.status)).length,
      availability: fleetAvailability(vehicles),
      monthExpenses, yearExpenses, efficiency,
      averageAge: vehicles.length ? vehicles.reduce((sum,row) => sum + (TODAY.getFullYear() - row.year), 0) / vehicles.length : 0,
      costPerVehicle: vehicles.length ? yearExpenses / vehicles.length : 0,
      validationPending: allVehicles.filter(row=>row.validationStatus==='draft').length,
      brandingPending: active(data.branding).filter(row=>!['completed','cancelled'].includes(row.status)).length,
      equipmentMissing: [...latestEquipment.values()].filter(row=>row.status==='missing').length
    };
  }, [data]);
  const alerts = useMemo(() => getAlerts(data), [data]);
  const monthChart = useMemo(() => {
    return Array.from({ length: 6 }, (_, index) => {
      const target = new Date(TODAY.getFullYear(), TODAY.getMonth() - 5 + index, 1);
      const key = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
      return { name: target.toLocaleDateString('es-MX', { month: 'short' }).replace('.', ''), value: active(data.expenses).filter(row => row.date.startsWith(key)).reduce((sum,row) => sum + row.amount, 0) };
    });
  }, [data]);
  const statusChart = Object.entries(vehicleStatusLabel).map(([key,name]) => ({ name, value: metrics.vehicles.filter(row => row.status === key).length })).filter(row => row.value);
  const fuelChart = active(data.vehicles).map(vehicle => {
    const loads = active(data.fuel).filter(row => row.vehicleId === vehicle.id && row.efficiency);
    return { name: vehicle.assetCode, value: loads.length ? loads.reduce((sum,row) => sum + (row.efficiency || 0), 0) / loads.length : 0 };
  }).filter(row => row.value).sort((a,b) => b.value-a.value).slice(0,5);
  const kpis = [
    { label: 'Vehículos activos', value: metrics.active, detail: `${number(metrics.availability, 1)}% disponibilidad`, icon: Car, tone: 'blue' },
    { label: 'En taller', value: metrics.workshop, detail: `${metrics.stopped} detenidos / fuera de servicio`, icon: Wrench, tone: 'pink' },
    { label: 'Alertas críticas', value: alerts.filter(row => row.severity === 'red').length, detail: `${alerts.filter(row => row.severity === 'yellow').length} próximas`, icon: AlertTriangle, tone: 'yellow' },
    { label: 'Gasto del mes', value: money(metrics.monthExpenses), detail: `${money(metrics.yearExpenses)} en ${TODAY.getFullYear()}`, icon: CircleDollarSign, tone: 'navy' },
    { label: 'Rendimiento', value: `${number(metrics.efficiency, 1)} km/l`, detail: 'Promedio ponderado', icon: Fuel, tone: 'green' },
    { label: 'Antigüedad promedio', value: `${number(metrics.averageAge, 1)} años`, detail: `${metrics.vehicles.length} unidades operativas`, icon: Gauge, tone: 'purple' }
    ,{ label: 'Costo por vehículo', value: money(metrics.costPerVehicle), detail: `Promedio anual ${TODAY.getFullYear()}`, icon: CircleDollarSign, tone: 'blue' }
    ,{ label: 'Control operativo', value: metrics.validationPending + metrics.brandingPending + metrics.equipmentMissing, detail: `${metrics.validationPending} calidad · ${metrics.brandingPending} rótulos · ${metrics.equipmentMissing} faltantes`, icon: ClipboardCheck, tone: 'yellow' }
  ];
  return <>
    <PageHeader eyebrow="PANEL EJECUTIVO" title="Buenos días, equipo de flotilla" description={`Visión consolidada de la operación al ${TODAY.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}.`} actions={canEdit && <Button onClick={() => navigate('/vehiculos?new=1')} icon={<Plus size={17} />}>Nuevo vehículo</Button>} />
    <section className="kpi-grid">{kpis.map(item => <article className={`kpi-card kpi-card--${item.tone}`} key={item.label}><div className="kpi-card__icon"><item.icon size={22} /></div><div><span>{item.label}</span><strong>{item.value}</strong><small>{item.detail}</small></div></article>)}</section>
    <section className="dashboard-grid dashboard-grid--main"><article className="chart-card chart-card--wide"><SectionTitle title="Gasto mensual" description="Libro unificado de gastos · últimos 6 meses" /><div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={monthChart}><defs><linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#2f6fed" stopOpacity={0.28}/><stop offset="95%" stopColor="#2f6fed" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#edf0f6" vertical={false}/><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false} tickFormatter={value => `$${Math.round(value/1000)}k`}/><Tooltip formatter={value => money(Number(value))}/><Area type="monotone" dataKey="value" stroke="#2f6fed" strokeWidth={3} fill="url(#expenseGradient)" /></AreaChart></ResponsiveContainer></div></article>
      <article className="chart-card"><SectionTitle title="Estado de flotilla" description={`${metrics.vehicles.length} unidades registradas`} /><div className="donut-wrap"><ResponsiveContainer width="100%" height={210}><PieChart><Pie data={statusChart} dataKey="value" innerRadius={63} outerRadius={86} paddingAngle={4}>{statusChart.map((_,index) => <Cell key={index} fill={colors[index % colors.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer><div className="donut-center"><strong>{number(metrics.availability)}%</strong><span>disponible</span></div></div><div className="chart-legend">{statusChart.map((item,index) => <span key={item.name}><i style={{background: colors[index]}} />{item.name}<b>{item.value}</b></span>)}</div></article>
    </section>
    <section className="dashboard-grid"><article className="chart-card"><SectionTitle title="Rendimiento por unidad" description="Kilómetros por litro" /><div className="chart-area chart-area--small"><ResponsiveContainer width="100%" height="100%"><BarChart data={fuelChart} layout="vertical"><CartesianGrid stroke="#edf0f6" horizontal={false}/><XAxis type="number" axisLine={false} tickLine={false}/><YAxis type="category" dataKey="name" axisLine={false} tickLine={false}/><Tooltip formatter={value => `${number(Number(value),1)} km/l`}/><Bar dataKey="value" fill="#2f6fed" radius={[0,6,6,0]} barSize={16}/></BarChart></ResponsiveContainer></div></article>
      {hasPermission('alerts.view')&&<article className="chart-card chart-card--alerts"><SectionTitle title="Alertas prioritarias" description="Vencimientos y servicios que requieren acción" action={<button className="text-link" onClick={() => navigate('/alertas')}>Ver todas <ArrowRight size={14}/></button>} /><div className="alert-list">{alerts.slice(0,5).map(alert => <button key={alert.id} onClick={() => navigate(alert.path)}><span className={`alert-icon alert-icon--${alert.severity}`}>{alert.module === 'Seguros' ? <ShieldAlert size={18}/> : alert.module === 'Mantenimientos' ? <Wrench size={18}/> : <Clock3 size={18}/>}</span><span><strong>{alert.title}</strong><small>{alert.description}</small></span><span className="alert-list__due">{date(alert.dueDate)}<StatusBadge tone={alert.severity}>{alert.severity === 'red' ? 'Vencido' : 'Próximo'}</StatusBadge></span></button>)}</div></article>}
    </section>
    <section className="quick-section"><SectionTitle title="Accesos rápidos" description="Registra los movimientos más frecuentes" /><div className="quick-actions">{[
      ['/vehiculos?new=1','Nueva unidad',Car,'vehicles'],['/mantenimientos?new=1','Mantenimiento',Wrench,'maintenance'],['/combustible?new=1','Carga de combustible',Fuel,'fuel'],['/seguros?new=1','Nueva póliza',ShieldAlert,'insurance'],['/verificaciones?new=1','Nueva verificación',ClipboardCheck,'compliance'],['/operadores?new=1','Nuevo integrante',UserPlus,'operators'],['/rotulacion?new=1','Nueva rotulación',Paintbrush,'branding'],['/equipamiento?new=1','Inspección',ClipboardCheck,'equipment']
    ].filter(([, , ,entity])=>canWrite(entity as Parameters<typeof canWrite>[0])).map(([path,label,Icon]) => <button key={String(path)} onClick={() => navigate(String(path))}><span><Icon size={20}/></span>{String(label)}<ArrowRight size={15}/></button>)}</div></section>
  </>;
}
