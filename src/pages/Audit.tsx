import { useApp } from '../context/AppContext';
import { active, date } from '../lib/utils';
import { DataTable, PageHeader, StatusBadge, type TableColumn } from '../components/ui';
import type { AuditEntry } from '../types';

export default function Audit(){const {data}=useApp();const columns:TableColumn<AuditEntry>[]=[{key:'createdAt',label:'Fecha',render:row=>date(row.createdAt)},{key:'user',label:'Usuario',render:row=><strong>{row.user}</strong>},{key:'action',label:'Acción',render:row=><StatusBadge tone={row.action==='deactivate'?'red':row.action==='create'?'green':'blue'}>{({create:'Creación',update:'Edición',deactivate:'Baja',login:'Acceso',import:'Importación'})[row.action]}</StatusBadge>},{key:'entity',label:'Módulo'},{key:'entityId',label:'Registro',render:row=>row.entityId?`#${row.entityId}`:'—'},{key:'details',label:'Detalle'}];return <><PageHeader eyebrow="TRAZABILIDAD" title="Auditoría" description="Acciones registradas con usuario, fecha, módulo y registro afectado."/><DataTable title="Bitácora de auditoría" rows={active(data.audit).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))} columns={columns}/></>}
