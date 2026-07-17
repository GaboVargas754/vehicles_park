import { useMemo, useState } from 'react';
import { BarChart3, Building2, ClipboardCheck, FileSpreadsheet, Fuel, MapPin, ReceiptText, UserRound, Wrench } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { active, date, getVehicle, money, number, TODAY, vehicleStatusLabel } from '../lib/utils';
import { DataTable, PageHeader, type TableColumn } from '../components/ui';

type ReportRow = {id:number;[key:string]:string|number};
const reportOptions=[
  {id:'project',label:'Reporte por proyecto',description:'Inventario y disponibilidad agrupados por proyecto.',icon:Building2},
  {id:'city',label:'Reporte por ciudad',description:'Distribución y estado de unidades por ubicación.',icon:MapPin},
  {id:'supervisor',label:'Reporte por supervisor',description:'Flotilla, disponibilidad y costos por responsable.',icon:UserRound},
  {id:'coordinator',label:'Reporte por coordinador',description:'Unidades y costos relacionados con cada coordinador.',icon:UserRound},
  {id:'leader',label:'Reporte por líder',description:'Asignación actual y disponibilidad por líder.',icon:UserRound},
  {id:'crew',label:'Reporte por cuadrilla',description:'Inventario, operación y costo por cuadrilla.',icon:Building2},
  {id:'zone',label:'Reporte por zona',description:'Distribución operativa según las zonas de las cuadrillas.',icon:MapPin},
  {id:'costs',label:'Costos mensuales',description:'Libro de gastos consolidado por unidad.',icon:BarChart3},
  {id:'expenses',label:'Historial de gastos',description:'Detalle cronológico de todos los movimientos.',icon:ReceiptText},
  {id:'maintenance',label:'Historial de mantenimientos',description:'Servicios, kilometraje, taller y costo.',icon:Wrench},
  {id:'fuel',label:'Consumo de combustible',description:'Litros, importes y rendimiento por carga.',icon:Fuel},
  {id:'out',label:'Fuera de servicio',description:'Unidades detenidas, en taller o fuera de servicio.',icon:FileSpreadsheet}
  ,{id:'branding',label:'Control de rotulación',description:'Programaciones, faltantes y trabajos vencidos.',icon:FileSpreadsheet}
  ,{id:'equipment',label:'Control de equipamiento',description:'Última inspección y faltantes por unidad.',icon:ClipboardCheck}
];

export default function Reports(){
  const {data}=useApp();const [type,setType]=useState('project');const [project,setProject]=useState('');const [from,setFrom]=useState(`${TODAY.getFullYear()}-01-01`);const [to,setTo]=useState(`${TODAY.getFullYear()}-12-31`);
  const projects=[...new Set(active(data.vehicles).map(row=>row.project))].sort();
  const report=useMemo(()=>buildReport(type,data,project,from,to),[type,data,project,from,to]);
  const current=reportOptions.find(row=>row.id===type)!;
  return <><PageHeader eyebrow="ANÁLISIS Y EXPORTACIÓN" title="Reportes ejecutivos" description="Consulta los resultados en pantalla y expórtalos a Excel o PDF con un clic."/>
    <section className="report-layout"><aside className="report-picker">{reportOptions.map(item=><button key={item.id} className={type===item.id?'active':''} onClick={()=>setType(item.id)}><item.icon/><span><strong>{item.label}</strong><small>{item.description}</small></span></button>)}</aside><div className="report-content"><div className="report-filters"><label>Proyecto<select value={project} onChange={event=>setProject(event.target.value)}><option value="">Todos los proyectos</option>{projects.map(value=><option key={value}>{value}</option>)}</select></label><label>Desde<input type="date" value={from} onChange={event=>setFrom(event.target.value)}/></label><label>Hasta<input type="date" value={to} onChange={event=>setTo(event.target.value)}/></label></div><div className="report-heading"><span><current.icon/></span><div><h2>{current.label}</h2><p>{current.description}</p></div><strong>{report.rows.length} registros</strong></div><DataTable title={current.label} rows={report.rows} columns={report.columns} pageSize={10}/></div></section></>;
}

function buildReport(type:string,data:ReturnType<typeof useApp>['data'],project:string,from:string,to:string):{rows:ReportRow[];columns:TableColumn<ReportRow>[]} {
  const units=active(data.vehicles).filter(row=>row.validationStatus==='validated'&&(!project||row.project===project));
  const unitIds=new Set(units.map(row=>row.id));
  if(['project','city','supervisor','coordinator','leader','crew','zone'].includes(type)){
    const groups=new Map<string,typeof units>();units.forEach(unit=>{const assignment=active(data.assignments).filter(item=>item.vehicleId===unit.id&&!item.returnDate).sort((a,b)=>b.deliveryDate.localeCompare(a.deliveryDate))[0];const crew=assignment?.crewId?data.crews.find(item=>item.id===assignment.crewId):undefined;const coordinator=crew?.coordinatorId?data.operators.find(item=>item.id===crew.coordinatorId)?.name:'';const leader=crew?.leaderId?data.operators.find(item=>item.id===crew.leaderId)?.name:data.operators.find(item=>item.id===assignment?.operatorId)?.name;const key=type==='project'?unit.project:type==='supervisor'?unit.responsible:type==='city'?`${unit.city}, ${unit.state}`:type==='coordinator'?coordinator||'Sin coordinador':type==='leader'?leader||'Sin líder':type==='crew'?crew?.number||'Sin cuadrilla':crew?.zone||'Sin zona';groups.set(key,[...(groups.get(key)||[]),unit]);});
    const rows=[...groups.entries()].map(([group,rows],index)=>({id:index+1,group,total:rows.length,active:rows.filter(row=>row.status==='active').length,workshop:rows.filter(row=>row.status==='workshop').length,stopped:rows.filter(row=>['detained','out_of_service'].includes(row.status)).length,availability:`${number(rows.filter(row=>row.status==='active').length/rows.length*100,1)}%`,cost:active(data.expenses).filter(expense=>rows.some(row=>row.id===expense.vehicleId)&&expense.date>=from&&expense.date<=to).reduce((sum,row)=>sum+row.amount,0)}));
    const groupLabels:Record<string,string>={project:'Proyecto',city:'Ciudad',supervisor:'Supervisor / responsable',coordinator:'Coordinador',leader:'Líder',crew:'Cuadrilla',zone:'Zona'};
    return {rows,columns:[{key:'group',label:groupLabels[type]},{key:'total',label:'Unidades'},{key:'active',label:'Activas'},{key:'workshop',label:'En taller'},{key:'stopped',label:'Detenidas'},{key:'availability',label:'Disponibilidad'},{key:'cost',label:'Costo',render:row=>money(Number(row.cost)),export:row=>Number(row.cost)}]};
  }
  if(type==='costs'){
    const groups=new Map<string,ReportRow>();active(data.expenses).filter(row=>unitIds.has(row.vehicleId)&&row.date>=from&&row.date<=to).forEach(row=>{const unit=getVehicle(data,row.vehicleId);const month=row.date.slice(0,7);const key=`${month}-${row.vehicleId}`;const current=groups.get(key)||{id:groups.size+1,month,vehicle:unit?.assetCode||'',project:row.project,fuel:0,maintenance:0,other:0,total:0};const bucket=row.sourceType==='fuel'?'fuel':row.sourceType==='maintenance'?'maintenance':'other';current[bucket]=Number(current[bucket])+row.amount;current.total=Number(current.total)+row.amount;groups.set(key,current);});
    return {rows:[...groups.values()].sort((a,b)=>String(b.month).localeCompare(String(a.month))),columns:[{key:'month',label:'Mes'},{key:'vehicle',label:'Vehículo'},{key:'project',label:'Proyecto'},{key:'fuel',label:'Combustible',render:row=>money(Number(row.fuel)),export:row=>Number(row.fuel)},{key:'maintenance',label:'Mantenimiento',render:row=>money(Number(row.maintenance)),export:row=>Number(row.maintenance)},{key:'other',label:'Otros',render:row=>money(Number(row.other)),export:row=>Number(row.other)},{key:'total',label:'Total',render:row=><strong>{money(Number(row.total))}</strong>,export:row=>Number(row.total)}]};
  }
  if(type==='expenses'){
    const rows=active(data.expenses).filter(row=>unitIds.has(row.vehicleId)&&row.date>=from&&row.date<=to).map(row=>({id:row.id,date:date(row.date),vehicle:getVehicle(data,row.vehicleId)?.assetCode||'',project:row.project,category:row.category,supplier:row.supplier,description:row.description,amount:row.amount,origin:row.sourceType==='manual'?'Manual':row.sourceType==='fuel'?'Combustible':'Mantenimiento'}));
    return {rows,columns:[{key:'date',label:'Fecha'},{key:'vehicle',label:'Vehículo'},{key:'project',label:'Proyecto'},{key:'category',label:'Categoría'},{key:'supplier',label:'Proveedor'},{key:'description',label:'Concepto'},{key:'amount',label:'Importe',render:row=>money(Number(row.amount)),export:row=>Number(row.amount)},{key:'origin',label:'Origen'}]};
  }
  if(type==='maintenance'){
    const rows=active(data.maintenance).filter(row=>unitIds.has(row.vehicleId)&&row.serviceDate>=from&&row.serviceDate<=to).map(row=>({id:row.id,date:date(row.serviceDate),vehicle:getVehicle(data,row.vehicleId)?.assetCode||'',project:getVehicle(data,row.vehicleId)?.project||'',type:row.type,mileage:row.mileage,workshop:row.workshop,cost:row.cost,next:date(row.nextDate)}));
    return {rows,columns:[{key:'date',label:'Fecha'},{key:'vehicle',label:'Vehículo'},{key:'project',label:'Proyecto'},{key:'type',label:'Servicio'},{key:'mileage',label:'Km',render:row=>number(Number(row.mileage))},{key:'workshop',label:'Taller'},{key:'cost',label:'Costo',render:row=>money(Number(row.cost)),export:row=>Number(row.cost)},{key:'next',label:'Próximo'}]};
  }
  if(type==='fuel'){
    const rows=active(data.fuel).filter(row=>unitIds.has(row.vehicleId)&&row.date>=from&&row.date<=to).map(row=>({id:row.id,date:date(row.date),vehicle:getVehicle(data,row.vehicleId)?.assetCode||'',project:getVehicle(data,row.vehicleId)?.project||'',liters:row.liters,amount:row.amount,distance:row.distance,efficiency:row.efficiency||0}));
    return {rows,columns:[{key:'date',label:'Fecha'},{key:'vehicle',label:'Vehículo'},{key:'project',label:'Proyecto'},{key:'liters',label:'Litros'},{key:'amount',label:'Importe',render:row=>money(Number(row.amount)),export:row=>Number(row.amount)},{key:'distance',label:'Km recorridos'},{key:'efficiency',label:'Km/l',render:row=>number(Number(row.efficiency),1)}]};
  }
  if(type==='branding'){
    const rows=active(data.branding).filter(row=>unitIds.has(row.vehicleId)&&(!row.scheduledDate||(row.scheduledDate>=from&&row.scheduledDate<=to))).map(row=>({id:row.id,date:row.scheduledDate?date(row.scheduledDate):'Sin fecha',vehicle:getVehicle(data,row.vehicleId)?.assetCode||'',project:getVehicle(data,row.vehicleId)?.project||'',zone:row.zone,missing:row.missingParts,responsible:row.responsible,status:({pending:'Pendiente',scheduled:'Programada',in_progress:'En proceso',completed:'Terminada',rescheduled:'Reprogramada',cancelled:'Cancelada'} as Record<string,string>)[row.status]}));
    return {rows,columns:[{key:'date',label:'Programación'},{key:'vehicle',label:'Vehículo'},{key:'project',label:'Proyecto'},{key:'zone',label:'Zona'},{key:'missing',label:'Faltante'},{key:'responsible',label:'Responsable'},{key:'status',label:'Estatus'}]};
  }
  if(type==='equipment'){
    const latest=new Map<string,typeof data.equipment[number]>();active(data.equipment).filter(row=>unitIds.has(row.vehicleId)&&row.inspectionDate>=from&&row.inspectionDate<=to).sort((a,b)=>a.inspectionDate.localeCompare(b.inspectionDate)||a.id-b.id).forEach(row=>latest.set(`${row.vehicleId}-${row.item}`,row));
    const rows=[...latest.values()].map(row=>({id:row.id,date:date(row.inspectionDate),vehicle:getVehicle(data,row.vehicleId)?.assetCode||'',project:getVehicle(data,row.vehicleId)?.project||'',item:({bazooka:'Bazuca',spare_tire:'Refacción',jack:'Gato',wrench:'Llave',reflective:'Reflejantes',grill:'Parrilla',other:'Otro'} as Record<string,string>)[row.item],status:({present:'Presente',missing:'Faltante',damaged:'Dañado',not_applicable:'No aplica'} as Record<string,string>)[row.status],commitment:row.commitmentDate?date(row.commitmentDate):'—',responsible:row.responsible}));
    return {rows,columns:[{key:'date',label:'Inspección'},{key:'vehicle',label:'Vehículo'},{key:'project',label:'Proyecto'},{key:'item',label:'Elemento'},{key:'status',label:'Estatus'},{key:'commitment',label:'Compromiso'},{key:'responsible',label:'Responsable'}]};
  }
  const rows=units.filter(row=>row.status!=='active'&&row.status!=='decommissioned').map(row=>({id:row.id,vehicle:row.assetCode,plates:row.plates,brand:`${row.brand} ${row.model}`,project:row.project,city:row.city,responsible:row.responsible,status:vehicleStatusLabel[row.status],observations:row.observations}));
  return {rows,columns:[{key:'vehicle',label:'Vehículo'},{key:'plates',label:'Placas'},{key:'brand',label:'Unidad'},{key:'project',label:'Proyecto'},{key:'city',label:'Ciudad'},{key:'responsible',label:'Responsable'},{key:'status',label:'Estatus'},{key:'observations',label:'Observaciones'}]};
}
