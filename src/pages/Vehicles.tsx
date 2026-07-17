import { useEffect, useState } from 'react';
import { Car, Edit3, Eye, Plus, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Vehicle } from '../types';
import { useApp } from '../context/AppContext';
import { active, money, number, TODAY, vehicleStatusLabel } from '../lib/utils';
import { Button, Confirm, DataTable, IconButton, Modal, PageHeader, StatusBadge, Toast, type TableColumn } from '../components/ui';
import { RecordForm } from '../components/RecordForm';

const statusTone = (status: Vehicle['status']) => status === 'active' ? 'green' : status === 'workshop' || status === 'detained' ? 'yellow' : status === 'decommissioned' ? 'gray' : 'red';

export default function Vehicles() {
  const { data, canWrite, canDeactivate, deactivate } = useApp();const canEdit=canWrite('vehicles'),canRemove=canDeactivate('vehicles');
  const navigate = useNavigate();
  const [params,setParams] = useSearchParams();
  const [open,setOpen] = useState(false);
  const [editing,setEditing] = useState<Vehicle | null>(null);
  const [deleting,setDeleting] = useState<Vehicle | null>(null);
  const [toast,setToast] = useState('');
  useEffect(() => { if (params.get('new') === '1' && canEdit) setOpen(true); }, [params, canEdit]);
  const close = () => { setOpen(false); setEditing(null); if (params.has('new')) { params.delete('new'); setParams(params,{replace:true}); } };
  const columns: TableColumn<Vehicle>[] = [
    { key: 'assetCode', label: 'Unidad', render: row => <div className="vehicle-cell"><span><Car size={18}/></span><div><strong>{row.assetCode}</strong><small>{row.economicNumber||'Sin número económico'} · {row.brand||'Sin marca'} {row.model}</small></div></div> },
    { key: 'plates', label: 'Placas', render: row => row.plates?<span className="plate">{row.plates}</span>:'Pendiente' }, { key: 'vin', label: 'VIN', render: row => row.vin?<span className="mono">{row.vin}</span>:'Pendiente' },
    { key: 'project', label: 'Proyecto', render: row => <div className="primary-cell"><strong>{row.project}</strong><small>{row.city}, {row.state}</small></div> },
    { key: 'responsible', label: 'Responsable' }, { key: 'odometer', label: 'Kilometraje', render: row => `${number(row.odometer)} km` },
    { key: 'status', label: 'Estatus', render: row => <div className="date-status"><StatusBadge tone={statusTone(row.status)}>{vehicleStatusLabel[row.status]}</StatusBadge>{row.validationStatus==='draft'&&<StatusBadge tone="yellow">Por validar</StatusBadge>}</div> },
    { key: 'cost', label: `Costo ${TODAY.getFullYear()}`, sortable: false, render: row => money(data.expenses.filter(expense => expense.vehicleId === row.id && expense.date.startsWith(String(TODAY.getFullYear())) && !expense.deletedAt).reduce((sum,expense) => sum + expense.amount,0)) }
  ];
  return <>
    <PageHeader eyebrow="CATÁLOGO MAESTRO" title="Parque vehicular" description="Expediente único de cada unidad, su operación y costos asociados." actions={canEdit && <Button icon={<Plus size={17}/>} onClick={() => setOpen(true)}>Nuevo vehículo</Button>} />
    <DataTable title="Catálogo maestro de vehículos" rows={active(data.vehicles)} columns={columns} searchPlaceholder="Buscar por código, placa, VIN, número económico, marca o proyecto…" onRowClick={row => navigate(`/vehiculos/${row.id}`)} actions={row => <div className="row-actions"><IconButton label="Ver expediente" onClick={() => navigate(`/vehiculos/${row.id}`)}><Eye size={16}/></IconButton>{canEdit && <IconButton label="Editar" onClick={() => {setEditing(row);setOpen(true);}}><Edit3 size={16}/></IconButton>}{canRemove && <IconButton label="Dar de baja" onClick={() => setDeleting(row)}><Trash2 size={16}/></IconButton>}</div>} />
    <Modal open={open} title={editing ? `Editar ${editing.assetCode}` : 'Nuevo vehículo'} subtitle="El código interno se genera automáticamente y nunca cambia." onClose={close} wide><RecordForm entity="vehicles" record={editing} onCancel={close} onSaved={saved => { close(); setToast(`La unidad ${saved.assetCode} se guardó correctamente.`); }} /></Modal>
    <Confirm open={Boolean(deleting)} message={`La unidad ${deleting?.assetCode || ''} quedará como baja lógica y conservará todo su historial.`} onCancel={() => setDeleting(null)} onConfirm={async () => { if (deleting) await deactivate('vehicles',deleting.id); setDeleting(null); setToast('Unidad dada de baja.'); }} />
    {toast && <Toast message={toast} onClose={() => setToast('')} />}
  </>;
}
