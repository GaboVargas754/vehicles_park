import { useEffect, useMemo, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { AppData, EntityKey, EntityRecordMap } from '../types';
import { useApp } from '../context/AppContext';
import { active, complianceLabels, date, getVehicle, money, number, severityByDate, severityLabel, vehicleStatusLabel } from '../lib/utils';
import { Button, Confirm, DataTable, IconButton, Modal, PageHeader, StatusBadge, Toast, type TableColumn } from '../components/ui';
import { RecordForm } from '../components/RecordForm';

type SupportedEntity = Exclude<EntityKey, 'vehicles' | 'documents'>;
const pageMeta: Record<SupportedEntity, { eyebrow: string; title: string; description: string; singular: string; newLabel: string }> = {
  operators: { eyebrow: 'PERSONAL', title: 'Personal operativo', description: 'Operadores, líderes, coordinadores, licencias y proyectos.', singular: 'integrante', newLabel: 'Nuevo integrante' },
  crews: { eyebrow: 'ORGANIZACIÓN', title: 'Cuadrillas', description: 'Líderes, coordinadores, proyectos, zonas y composición operativa.', singular: 'cuadrilla', newLabel: 'Nueva cuadrilla' },
  crewMemberships: { eyebrow: 'ORGANIZACIÓN', title: 'Historial de cuadrillas', description: 'Cambios de líderes, coordinadores e integrantes sin perder trazabilidad.', singular: 'integración', newLabel: 'Nueva integración' },
  assignments: { eyebrow: 'TRAZABILIDAD', title: 'Asignación de vehículos', description: 'Historial completo de entregas y devoluciones, sin perder movimientos.', singular: 'asignación', newLabel: 'Nueva asignación' },
  branding: { eyebrow: 'IMAGEN DE FLOTILLA', title: 'Rotulación', description: 'Programaciones, faltantes, reprogramaciones y cierre por unidad.', singular: 'trabajo de rotulación', newLabel: 'Nueva rotulación' },
  equipment: { eyebrow: 'INSPECCIONES', title: 'Equipamiento', description: 'Checklist histórico de refacción, gato, llave, reflejantes, bazuca y parrilla.', singular: 'inspección', newLabel: 'Nueva inspección' },
  maintenance: { eyebrow: 'SERVICIO', title: 'Mantenimientos', description: 'Control preventivo y correctivo por fecha y kilometraje.', singular: 'mantenimiento', newLabel: 'Nuevo mantenimiento' },
  fuel: { eyebrow: 'CONSUMO', title: 'Combustible', description: 'Cargas, costos y rendimiento calculado automáticamente.', singular: 'carga', newLabel: 'Nueva carga' },
  tires: { eyebrow: 'COMPONENTES', title: 'Control de llantas', description: 'Vida útil, posiciones y próximos cambios por unidad.', singular: 'llanta', newLabel: 'Nueva llanta' },
  insurance: { eyebrow: 'PROTECCIÓN', title: 'Seguros', description: 'Pólizas y vencimientos con semáforo automático.', singular: 'póliza', newLabel: 'Nueva póliza' },
  compliance: { eyebrow: 'OBLIGACIONES', title: 'Verificaciones y documentos', description: 'Verificación, tenencia, refrendo, tarjeta y emisiones.', singular: 'trámite', newLabel: 'Nuevo trámite' },
  expenses: { eyebrow: 'CONTROL FINANCIERO', title: 'Gastos', description: 'Libro unificado por unidad, proyecto, categoría y origen.', singular: 'gasto', newLabel: 'Nuevo gasto' }
};

export default function ModulePage<K extends SupportedEntity>({ entity }: { entity: K }) {
  const { data, canWrite, canDeactivate, deactivate } = useApp();const canEdit=canWrite(entity),canRemove=canDeactivate(entity);
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<EntityRecordMap[K] | null>(null);
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<EntityRecordMap[K] | null>(null);
  const [toast, setToast] = useState('');
  useEffect(() => { if (params.get('new') === '1' && canEdit) setOpen(true); }, [params, canEdit]);
  const rows = active(data[entity] as Array<EntityRecordMap[K]>) as EntityRecordMap[K][];
  const columns = useMemo(() => getColumns(entity, data), [entity, data]) as TableColumn<EntityRecordMap[K]>[];
  const close = () => { setOpen(false); setEditing(null); if (params.has('new')) { params.delete('new'); setParams(params, { replace: true }); } };
  const edit = (row: EntityRecordMap[K]) => { setEditing(row); setOpen(true); };
  const meta = pageMeta[entity];
  return <>
    <PageHeader eyebrow={meta.eyebrow} title={meta.title} description={meta.description} actions={canEdit && <Button icon={<Plus size={17}/>} onClick={() => setOpen(true)}>{meta.newLabel}</Button>} />
    <DataTable title={meta.title} rows={rows} columns={columns} searchPlaceholder={`Buscar en ${meta.title.toLowerCase()}…`} actions={row => <div className="row-actions">{canEdit && (entity !== 'expenses' || (row as EntityRecordMap['expenses']).sourceType === 'manual') && <IconButton label="Editar" onClick={() => edit(row)}><Edit3 size={16}/></IconButton>}{canRemove && (entity !== 'expenses' || (row as EntityRecordMap['expenses']).sourceType === 'manual') && <IconButton label="Dar de baja" onClick={() => setDeleting(row)}><Trash2 size={16}/></IconButton>}</div>} />
    <Modal open={open} title={editing ? `Editar ${meta.singular}` : meta.newLabel} subtitle="Los campos marcados con * son obligatorios." onClose={close} wide={entity === 'operators' || entity === 'maintenance'}><RecordForm entity={entity} record={editing} onCancel={close} onSaved={() => { close(); setToast('Registro guardado correctamente.'); }} /></Modal>
    <Confirm open={Boolean(deleting)} message={`La baja quedará registrada en auditoría y el historial no se eliminará.`} onCancel={() => setDeleting(null)} onConfirm={async () => { if (deleting) await deactivate(entity, deleting.id); setDeleting(null); setToast('Registro dado de baja.'); }} />
    {toast && <Toast message={toast} onClose={() => setToast('')} />}
  </>;
}

function getColumns(entity: SupportedEntity, data: AppData): TableColumn<any>[] {
  const vehicle = (id: number) => { const row = getVehicle(data,id); return row ? `${row.assetCode} · ${row.brand} ${row.model}` : 'Unidad no encontrada'; };
  const operator = (id: number) => data.operators.find(row => row.id === id)?.name || 'Operador no encontrado';
  const crew = (id: number | null) => id ? data.crews.find(row=>row.id===id)?.number || 'Cuadrilla no encontrada' : 'Sin cuadrilla';
  switch (entity) {
    case 'operators': return [
      { key: 'name', label: 'Persona', render: row => <div className="primary-cell"><strong>{row.name}</strong><small>{({operator:'Operador',leader:'Líder',coordinator:'Coordinador',supervisor:'Supervisor'} as Record<string,string>)[row.role]} · {row.position}</small></div> },
      { key: 'project', label: 'Proyecto' }, { key: 'phone', label: 'Teléfono' }, { key: 'licenseNumber', label: 'Licencia' },
      { key: 'licenseExpiry', label: 'Vigencia', render: row => row.licenseValidityType==='permanent'?<StatusBadge tone="green">Permanente</StatusBadge>:row.licenseValidityType==='unknown'?<StatusBadge tone="yellow">Por validar</StatusBadge>:<div className="date-status"><span>{date(row.licenseExpiry)}</span><StatusBadge tone={severityByDate(row.licenseExpiry)}>{severityLabel[severityByDate(row.licenseExpiry)]}</StatusBadge></div> },
      { key: 'status', label: 'Estatus', render: row => <StatusBadge tone={row.status === 'active' ? 'green' : row.status === 'suspended' ? 'red' : 'gray'}>{row.status === 'active' ? 'Activo' : row.status === 'suspended' ? 'Suspendido' : 'Inactivo'}</StatusBadge> },
      { key: 'vehicle', label: 'Vehículo asignado', render: row => { const assignments = data.assignments.filter(item => item.operatorId === row.id && !item.returnDate && !item.deletedAt); return assignments.length ? assignments.map(item => getVehicle(data,item.vehicleId)?.assetCode).filter(Boolean).join(', ') : 'Sin asignar'; }, sortable: false }
    ] as never;
    case 'crews': return [
      {key:'number',label:'Cuadrilla',render:row=><div className="primary-cell"><strong>{row.number}</strong><small>{row.concept||'Sin concepto'}</small></div>},
      {key:'project',label:'Proyecto'},{key:'zone',label:'Zona'},{key:'leaderId',label:'Líder',render:row=>row.leaderId?operator(row.leaderId):'Sin asignar'},
      {key:'coordinatorId',label:'Coordinador',render:row=>row.coordinatorId?operator(row.coordinatorId):'Sin asignar'},
      {key:'status',label:'Estatus',render:row=><StatusBadge tone={row.status==='active'?'green':'gray'}>{row.status==='active'?'Activa':'Inactiva'}</StatusBadge>}
    ] as never;
    case 'crewMemberships': return [
      {key:'startDate',label:'Inicio',render:row=>date(row.startDate)},{key:'crewId',label:'Cuadrilla',render:row=><strong>{crew(row.crewId)}</strong>},
      {key:'operatorId',label:'Persona',render:row=>operator(row.operatorId)},{key:'role',label:'Función',render:row=>({leader:'Líder',coordinator:'Coordinador',member:'Integrante'} as Record<string,string>)[row.role]},
      {key:'endDate',label:'Fin',render:row=>row.endDate?date(row.endDate):<StatusBadge tone="blue">Vigente</StatusBadge>},{key:'baseline',label:'Origen',render:row=>row.baseline?'Migración':'Captura'}
    ] as never;
    case 'assignments': return [
      { key: 'deliveryDate', label: 'Entrega', render: row => date(row.deliveryDate) }, { key: 'operatorId', label: 'Operador', render: row => <strong>{operator(row.operatorId)}</strong> },
      { key: 'vehicleId', label: 'Vehículo', render: row => vehicle(row.vehicleId) }, {key:'crewId',label:'Cuadrilla',render:row=>crew(row.crewId)}, { key: 'project', label: 'Proyecto' },
      { key: 'returnDate', label: 'Devolución', render: row => row.returnDate ? date(row.returnDate) : <StatusBadge tone="blue">Asignación activa</StatusBadge> }, { key: 'observations', label: 'Observaciones' }
    ] as never;
    case 'branding': return [
      {key:'scheduledDate',label:'Programación',render:row=>row.scheduledDate?date(row.scheduledDate):'Sin fecha'},
      {key:'vehicleId',label:'Vehículo',render:row=><strong>{vehicle(row.vehicleId)}</strong>},{key:'crewId',label:'Cuadrilla',render:row=>crew(row.crewId)},
      {key:'zone',label:'Zona'},{key:'missingParts',label:'Faltante'},{key:'responsible',label:'Responsable'},
      {key:'status',label:'Estatus',render:row=>{const labels:Record<string,string>={pending:'Pendiente',scheduled:'Programada',in_progress:'En proceso',completed:'Terminada',rescheduled:'Reprogramada',cancelled:'Cancelada'};const tone=row.status==='completed'?'green':row.status==='cancelled'?'gray':row.scheduledDate&&severityByDate(row.scheduledDate)==='red'?'red':'yellow';return <StatusBadge tone={tone}>{labels[row.status]}</StatusBadge>;}}
    ] as never;
    case 'equipment': return [
      {key:'inspectionDate',label:'Inspección',render:row=>date(row.inspectionDate)},{key:'vehicleId',label:'Vehículo',render:row=><strong>{vehicle(row.vehicleId)}</strong>},
      {key:'item',label:'Elemento',render:row=>({bazooka:'Bazuca',spare_tire:'Refacción',jack:'Gato',wrench:'Llave',reflective:'Reflejantes',grill:'Parrilla',other:'Otro'} as Record<string,string>)[row.item]},
      {key:'status',label:'Estatus',render:row=>{const tones:Record<string,'green'|'red'|'yellow'|'gray'>={present:'green',missing:'red',damaged:'yellow',not_applicable:'gray'};const labels:Record<string,string>={present:'Presente',missing:'Faltante',damaged:'Dañado',not_applicable:'No aplica'};return <StatusBadge tone={tones[row.status]}>{labels[row.status]}</StatusBadge>;}},
      {key:'commitmentDate',label:'Compromiso',render:row=>row.commitmentDate?date(row.commitmentDate):'—'},{key:'responsible',label:'Responsable'},{key:'notes',label:'Notas'}
    ] as never;
    case 'maintenance': return [
      { key: 'serviceDate', label: 'Fecha', render: row => date(row.serviceDate) }, { key: 'vehicleId', label: 'Vehículo', render: row => <div className="primary-cell"><strong>{getVehicle(data,row.vehicleId)?.assetCode}</strong><small>{getVehicle(data,row.vehicleId)?.brand} {getVehicle(data,row.vehicleId)?.model}</small></div> },
      { key: 'type', label: 'Servicio' }, { key: 'mileage', label: 'Kilometraje', render: row => `${number(row.mileage)} km` }, { key: 'workshop', label: 'Taller' }, { key: 'cost', label: 'Costo', render: row => money(row.cost) },
      { key: 'nextDate', label: 'Próximo', render: row => { const unit = getVehicle(data,row.vehicleId); const rem = row.nextMileage - (unit?.odometer || 0); const tone = severityByDate(row.nextDate) === 'red' || rem <= 0 ? 'red' : severityByDate(row.nextDate) === 'yellow' || rem <= 1000 ? 'yellow' : 'green'; return <div className="date-status"><span>{date(row.nextDate)}</span><StatusBadge tone={tone}>{tone === 'red' ? 'Vencido' : tone === 'yellow' ? 'Próximo' : 'Correcto'}</StatusBadge></div>; } }
    ] as never;
    case 'fuel': return [
      { key: 'date', label: 'Fecha', render: row => date(row.date) }, { key: 'vehicleId', label: 'Vehículo', render: row => <strong>{getVehicle(data,row.vehicleId)?.assetCode}</strong> },
      { key: 'liters', label: 'Litros', render: row => `${number(row.liters,1)} L` }, { key: 'amount', label: 'Importe', render: row => money(row.amount) }, { key: 'station', label: 'Estación' },
      { key: 'distance', label: 'Km recorridos', render: row => row.distance ? `${number(row.distance)} km` : 'Primera lectura' }, { key: 'efficiency', label: 'Rendimiento', render: row => row.efficiency ? <strong className="metric-positive">{number(row.efficiency,1)} km/l</strong> : '—' }
    ] as never;
    case 'tires': return [
      { key: 'vehicleId', label: 'Vehículo', render: row => <strong>{getVehicle(data,row.vehicleId)?.assetCode}</strong> }, { key: 'brand', label: 'Marca' }, { key: 'position', label: 'Posición' },
      { key: 'installationDate', label: 'Instalación', render: row => date(row.installationDate) }, { key: 'usefulLifeKm', label: 'Vida útil', render: row => `${number(row.usefulLifeKm)} km` },
      { key: 'nextChangeDate', label: 'Próximo cambio', render: row => <div className="date-status"><span>{date(row.nextChangeDate)}</span><StatusBadge tone={severityByDate(row.nextChangeDate)}>{severityLabel[severityByDate(row.nextChangeDate)]}</StatusBadge></div> },
      { key: 'status', label: 'Estatus', render: row => <StatusBadge tone={row.status === 'installed' ? 'green' : 'gray'}>{row.status === 'installed' ? 'Instalada' : 'Reemplazada'}</StatusBadge> }
    ] as never;
    case 'insurance': return [
      { key: 'vehicleId', label: 'Vehículo', render: row => <div className="primary-cell"><strong>{getVehicle(data,row.vehicleId)?.assetCode}</strong><small>{getVehicle(data,row.vehicleId)?.plates}</small></div> }, { key: 'insurer', label: 'Aseguradora' },
      { key: 'policy', label: 'Póliza' }, { key: 'coverage', label: 'Cobertura' }, { key: 'deductible', label: 'Deducible', render: row => `${row.deductible}%` }, { key: 'premium', label: 'Prima', render: row => money(row.premium) },
      { key: 'expiryDate', label: 'Vencimiento', render: row => <div className="date-status"><span>{date(row.expiryDate)}</span><StatusBadge tone={severityByDate(row.expiryDate)}>{severityLabel[severityByDate(row.expiryDate)]}</StatusBadge></div> }
    ] as never;
    case 'compliance': return [
      { key: 'vehicleId', label: 'Vehículo', render: row => <strong>{getVehicle(data,row.vehicleId)?.assetCode}</strong> }, { key: 'type', label: 'Trámite', render: row => (complianceLabels as Record<string,string>)[row.type] }, { key: 'folio', label: 'Folio' },
      { key: 'issueDate', label: 'Emisión', render: row => date(row.issueDate) }, { key: 'expiryDate', label: 'Vencimiento', render: row => <div className="date-status"><span>{date(row.expiryDate)}</span><StatusBadge tone={severityByDate(row.expiryDate)}>{severityLabel[severityByDate(row.expiryDate)]}</StatusBadge></div> },
      { key: 'cost', label: 'Costo', render: row => money(row.cost) }, { key: 'status', label: 'Control', render: row => <StatusBadge tone={row.status === 'completed' ? 'green' : 'yellow'}>{row.status === 'completed' ? 'Completado' : 'Pendiente'}</StatusBadge> }
    ] as never;
    case 'expenses': return [
      { key: 'date', label: 'Fecha', render: row => date(row.date) }, { key: 'vehicleId', label: 'Vehículo', render: row => <strong>{getVehicle(data,row.vehicleId)?.assetCode}</strong> }, { key: 'project', label: 'Proyecto' },
      { key: 'category', label: 'Categoría', render: row => <StatusBadge tone={row.sourceType === 'manual' ? 'gray' : 'blue'}>{row.category}</StatusBadge> }, { key: 'supplier', label: 'Proveedor' }, { key: 'description', label: 'Concepto' },
      { key: 'amount', label: 'Importe', render: row => <strong>{money(row.amount)}</strong> }, { key: 'sourceType', label: 'Origen', render: row => row.sourceType === 'manual' ? 'Captura manual' : row.sourceType === 'fuel' ? 'Combustible' : 'Mantenimiento' }
    ] as never;
  }
}
