import { useMemo, useState } from 'react';
import type { EntityKey, EntityRecordMap } from '../types';
import { useApp } from '../context/AppContext';
import { Button, Field } from './ui';
import { calculateFuelPerformance } from '../lib/utils';

type FieldType = 'text' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox' | 'vehicle' | 'operator' | 'crew' | 'url';
type FieldSpec = { name: string; label: string; type?: FieldType; required?: boolean; options?: Array<[string, string]>; step?: string; span?: 'full'; placeholder?: string; hint?: string };

const fieldSets: Record<Exclude<EntityKey, 'documents'>, FieldSpec[]> = {
  vehicles: [
    { name: 'economicNumber', label: 'Número económico', placeholder: 'Opcional; el código interno se genera automáticamente' },
    { name: 'plates', label: 'Placas', placeholder: 'Pendiente o no aplica' },
    { name: 'vin', label: 'VIN', placeholder: '17 caracteres; puede quedar pendiente' },
    { name: 'vehicleType', label: 'Tipo de unidad', type: 'select', required: true, options: [['car','Automóvil'],['pickup','Pickup'],['van','Van'],['motorcycle','Motocicleta'],['truck','Camión'],['other','Otro']] },
    { name: 'plateState', label: 'Estado de placas' }, { name: 'sticker', label: 'Engomado' },
    { name: 'brand', label: 'Marca', required: true }, { name: 'model', label: 'Modelo', required: true },
    { name: 'year', label: 'Año', type: 'number', required: true }, { name: 'color', label: 'Color' },
    { name: 'engine', label: 'Motor' }, { name: 'serial', label: 'Serie' },
    { name: 'fuelType', label: 'Combustible', type: 'select', required: true, options: [['Gasolina','Gasolina'],['Diésel','Diésel'],['Híbrido','Híbrido'],['Eléctrico','Eléctrico'],['Gas LP','Gas LP']] },
    { name: 'expectedEfficiency', label: 'Rendimiento esperado (km/l)', type: 'number', step: '0.1' },
    { name: 'company', label: 'Empresa', required: true }, { name: 'project', label: 'Proyecto', required: true },
    { name: 'city', label: 'Ciudad', required: true }, { name: 'state', label: 'Estado', required: true },
    { name: 'responsible', label: 'Responsable', required: true },
    { name: 'status', label: 'Estatus', type: 'select', required: true, options: [['active','Activo'],['detained','Detenido'],['workshop','En taller'],['out_of_service','Fuera de servicio'],['decommissioned','Baja']] },
    { name: 'odometer', label: 'Odómetro actual', type: 'number', required: true },
    { name: 'gpsInstalled', label: 'GPS instalado', type: 'checkbox' }, { name: 'gpsProvider', label: 'Proveedor GPS' },
    { name: 'gpsDeviceId', label: 'Identificador GPS' }, { name: 'gpsUrl', label: 'Enlace de seguimiento', type: 'url' },
    { name: 'maintenanceIntervalMonths', label: 'Intervalo de servicio (meses)', type: 'number', required: true },
    { name: 'maintenanceIntervalKm', label: 'Intervalo de servicio (km)', type: 'number', required: true },
    { name: 'validationStatus', label: 'Calidad del expediente', type: 'select', required: true, options: [['validated','Validado'],['draft','Borrador']] },
    { name: 'observations', label: 'Observaciones', type: 'textarea', span: 'full' }
  ],
  operators: [
    { name: 'name', label: 'Nombre completo', required: true, span: 'full' }, { name: 'position', label: 'Puesto', required: true },
    { name: 'role', label: 'Rol operativo', type: 'select', required: true, options: [['operator','Operador'],['leader','Líder'],['coordinator','Coordinador'],['supervisor','Supervisor']] },
    { name: 'project', label: 'Proyecto', required: true }, { name: 'phone', label: 'Teléfono' },
    { name: 'licenseNumber', label: 'Número de licencia' },
    { name: 'licenseValidityType', label: 'Tipo de vigencia', type: 'select', required: true, options: [['fixed','Con vencimiento'],['permanent','Permanente'],['unknown','Desconocida']] },
    { name: 'licenseExpiry', label: 'Vencimiento', type: 'date', hint: 'Obligatorio únicamente para vigencia con vencimiento.' },
    { name: 'status', label: 'Estatus', type: 'select', required: true, options: [['active','Activo'],['inactive','Inactivo'],['suspended','Suspendido']] }
  ],
  crews: [
    { name:'number',label:'Número de cuadrilla',required:true }, { name:'concept',label:'Concepto de cuadrilla' },
    { name:'project',label:'Proyecto',required:true }, { name:'zone',label:'Zona' },
    { name:'leaderId',label:'Líder',type:'operator' }, { name:'coordinatorId',label:'Coordinador',type:'operator' },
    { name:'status',label:'Estatus',type:'select',required:true,options:[['active','Activa'],['inactive','Inactiva']] }
  ],
  crewMemberships: [
    { name:'crewId',label:'Cuadrilla',type:'crew',required:true }, { name:'operatorId',label:'Persona',type:'operator',required:true },
    { name:'role',label:'Función',type:'select',required:true,options:[['leader','Líder'],['coordinator','Coordinador'],['member','Integrante']] },
    { name:'startDate',label:'Inicio',type:'date',required:true }, { name:'endDate',label:'Fin',type:'date' },
    { name:'baseline',label:'Línea base de migración',type:'checkbox',hint:'Registro inicial sin historial anterior.' },
    { name:'observations',label:'Observaciones',type:'textarea',span:'full' }
  ],
  assignments: [
    { name: 'vehicleId', label: 'Vehículo', type: 'vehicle', required: true }, { name: 'operatorId', label: 'Operador', type: 'operator', required: true },
    { name: 'crewId', label: 'Cuadrilla', type: 'crew' },
    { name: 'project', label: 'Proyecto', required: true }, { name: 'deliveryDate', label: 'Fecha de entrega', type: 'date', required: true },
    { name: 'returnDate', label: 'Fecha de devolución', type: 'date', hint: 'Vacío significa asignación activa.' },
    { name:'baseline',label:'Línea base de migración',type:'checkbox',hint:'Registro inicial sin fecha histórica conocida.' },
    { name: 'observations', label: 'Observaciones', type: 'textarea', span: 'full' }
  ],
  branding: [
    { name:'vehicleId',label:'Vehículo',type:'vehicle',required:true }, { name:'crewId',label:'Cuadrilla',type:'crew' },
    { name:'scheduledDate',label:'Fecha programada',type:'date' }, { name:'zone',label:'Zona' },
    { name:'missingParts',label:'Rotulación faltante',required:true }, { name:'responsible',label:'Responsable' },
    { name:'status',label:'Estatus',type:'select',required:true,options:[['pending','Pendiente'],['scheduled','Programada'],['in_progress','En proceso'],['completed','Terminada'],['rescheduled','Reprogramada'],['cancelled','Cancelada']] },
    { name:'baseline',label:'Línea base de migración',type:'checkbox',hint:'Estado encontrado en el archivo legado.' },
    { name:'notes',label:'Notas',type:'textarea',span:'full' }
  ],
  equipment: [
    { name:'vehicleId',label:'Vehículo',type:'vehicle',required:true }, { name:'inspectionDate',label:'Fecha de inspección',type:'date',required:true },
    { name:'item',label:'Elemento',type:'select',required:true,options:[['bazooka','Bazuca'],['spare_tire','Llanta de refacción'],['jack','Gato'],['wrench','Llave'],['reflective','Kit reflejante'],['grill','Parrilla'],['other','Otro']] },
    { name:'status',label:'Estatus',type:'select',required:true,options:[['present','Presente'],['missing','Faltante'],['damaged','Dañado'],['not_applicable','No aplica']] },
    { name:'commitmentDate',label:'Compromiso de reposición',type:'date' }, { name:'responsible',label:'Responsable' },
    { name:'baseline',label:'Línea base de migración',type:'checkbox',hint:'Inspección inicial tomada del archivo legado.' },
    { name:'notes',label:'Notas',type:'textarea',span:'full' }
  ],
  maintenance: [
    { name: 'vehicleId', label: 'Vehículo', type: 'vehicle', required: true },
    { name: 'type', label: 'Tipo de servicio', type: 'select', required: true, options: ['Preventivo','Correctivo','Afinación','Frenos','Llantas','Suspensión','Aceite','Batería','Servicio'].map(value => [value,value]) },
    { name: 'serviceDate', label: 'Fecha de servicio', type: 'date', required: true }, { name: 'mileage', label: 'Kilometraje', type: 'number', required: true },
    { name: 'nextDate', label: 'Próxima fecha', type: 'date', required: true }, { name: 'nextMileage', label: 'Próximo kilometraje', type: 'number', required: true },
    { name: 'workshop', label: 'Taller', required: true }, { name: 'invoice', label: 'Factura' },
    { name: 'cost', label: 'Costo', type: 'number', step: '0.01', required: true }, { name: 'responsible', label: 'Responsable', required: true },
    { name: 'notes', label: 'Notas', type: 'textarea', span: 'full' }
  ],
  fuel: [
    { name: 'vehicleId', label: 'Vehículo', type: 'vehicle', required: true }, { name: 'date', label: 'Fecha', type: 'date', required: true },
    { name: 'liters', label: 'Litros', type: 'number', step: '0.01', required: true }, { name: 'amount', label: 'Importe', type: 'number', step: '0.01', required: true },
    { name: 'station', label: 'Estación', required: true }, { name: 'odometer', label: 'Odómetro', type: 'number', required: true, hint: 'El rendimiento se calculará con la carga anterior.' }
  ],
  tires: [
    { name: 'vehicleId', label: 'Vehículo', type: 'vehicle', required: true }, { name: 'brand', label: 'Marca', required: true },
    { name: 'position', label: 'Posición', type: 'select', required: true, options: ['Delantera izquierda','Delantera derecha','Trasera izquierda','Trasera derecha','Refacción'].map(value => [value,value]) },
    { name: 'installationDate', label: 'Fecha de instalación', type: 'date', required: true }, { name: 'installationMileage', label: 'Kilometraje de instalación', type: 'number', required: true },
    { name: 'usefulLifeKm', label: 'Vida útil (km)', type: 'number', required: true }, { name: 'nextChangeDate', label: 'Próximo cambio', type: 'date', required: true },
    { name: 'status', label: 'Estatus', type: 'select', required: true, options: [['installed','Instalada'],['replaced','Reemplazada']] }
  ],
  insurance: [
    { name: 'vehicleId', label: 'Vehículo', type: 'vehicle', required: true }, { name: 'insurer', label: 'Aseguradora', required: true },
    { name: 'policy', label: 'Póliza', required: true }, { name: 'coverage', label: 'Cobertura', required: true },
    { name: 'deductible', label: 'Deducible (%)', type: 'number', step: '0.1', required: true }, { name: 'premium', label: 'Prima', type: 'number', step: '0.01', required: true },
    { name: 'startDate', label: 'Inicio', type: 'date', required: true }, { name: 'expiryDate', label: 'Vencimiento', type: 'date', required: true }
  ],
  compliance: [
    { name: 'vehicleId', label: 'Vehículo', type: 'vehicle', required: true },
    { name: 'type', label: 'Trámite', type: 'select', required: true, options: [['verification','Verificación'],['tenure','Tenencia'],['endorsement','Refrendo'],['registration_card','Tarjeta de circulación'],['emissions','Emisiones']] },
    { name: 'folio', label: 'Folio', required: true }, { name: 'issueDate', label: 'Fecha de emisión', type: 'date', required: true },
    { name: 'expiryDate', label: 'Vencimiento', type: 'date', required: true }, { name: 'cost', label: 'Costo', type: 'number', step: '0.01' },
    { name: 'status', label: 'Estatus', type: 'select', required: true, options: [['completed','Completado'],['pending','Pendiente']] }
  ],
  expenses: [
    { name: 'vehicleId', label: 'Vehículo', type: 'vehicle', required: true }, { name: 'date', label: 'Fecha', type: 'date', required: true },
    { name: 'project', label: 'Proyecto', required: true }, { name: 'category', label: 'Categoría', type: 'select', required: true, options: ['Refacciones','Reparaciones','Multas','Casetas','Lavados','Viáticos','Otros'].map(value => [value,value]) },
    { name: 'supplier', label: 'Proveedor', required: true }, { name: 'amount', label: 'Importe', type: 'number', step: '0.01', required: true },
    { name: 'invoice', label: 'Factura / comprobante' }, { name: 'description', label: 'Descripción', type: 'textarea', span: 'full', required: true }
  ]
};

export function RecordForm<K extends Exclude<EntityKey, 'documents'>>({ entity, record, onSaved, onCancel }: { entity: K; record?: EntityRecordMap[K] | null; onSaved(record: EntityRecordMap[K]): void; onCancel(): void }) {
  const { data, save } = useApp();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const fields = fieldSets[entity];
  const initial = useMemo(() => record || {} as EntityRecordMap[K], [record]);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values: Record<string, unknown> = {};
    const nextErrors: Record<string, string> = {};
    fields.forEach(field => {
      const element = form.elements.namedItem(field.name) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
      if (!element) return;
      let value: unknown = field.type === 'checkbox' ? (element as HTMLInputElement).checked : element.value.trim();
      if (field.type === 'number') value = element.value === '' ? 0 : Number(element.value);
      if (field.type === 'vehicle' || field.type === 'operator' || field.type === 'crew') value = element.value === '' ? null : Number(element.value);
      if (field.required && (value === '' || value === 0 || value === null)) nextErrors[field.name] = 'Este campo es obligatorio.';
      values[field.name] = value;
    });
    if (entity === 'vehicles') {
      const duplicate = data.vehicles.find(row => row.id !== record?.id && !row.deletedAt && ((values.vin && row.vin.toLowerCase() === String(values.vin).toLowerCase()) || (values.economicNumber && row.economicNumber.toLowerCase() === String(values.economicNumber).toLowerCase()) || (values.plates && row.plates.toLowerCase() === String(values.plates).toLowerCase())));
      if (duplicate) nextErrors.vin = 'Ya existe una unidad con el mismo VIN, placas o número económico.';
    }
    if (entity === 'operators') {
      const duplicate = values.licenseNumber && data.operators.find(row => row.id !== record?.id && !row.deletedAt && row.licenseNumber.toLowerCase() === String(values.licenseNumber).toLowerCase());
      if (duplicate) nextErrors.licenseNumber = 'Ya existe un operador con esta licencia.';
      if (values.licenseValidityType === 'fixed' && !values.licenseExpiry) nextErrors.licenseExpiry = 'Captura el vencimiento.';
      if (values.licenseValidityType !== 'fixed') values.licenseExpiry = '';
    }
    if (entity === 'insurance') {
      const duplicate = data.insurance.find(row => row.id !== record?.id && !row.deletedAt && row.vehicleId === values.vehicleId && row.policy.toLowerCase() === String(values.policy).toLowerCase());
      if (duplicate) nextErrors.policy = 'Esta póliza ya está registrada para la unidad.';
    }
    if (entity === 'fuel') {
      const previous = data.fuel.filter(row => row.vehicleId === values.vehicleId && row.id !== record?.id && !row.deletedAt && row.date <= String(values.date)).sort((a,b) => b.date.localeCompare(a.date) || b.odometer - a.odometer)[0];
      if (previous && Number(values.odometer) <= previous.odometer) nextErrors.odometer = `Debe ser mayor a la lectura anterior (${previous.odometer.toLocaleString('es-MX')} km).`;
      if (!nextErrors.odometer) {
        const performance = calculateFuelPerformance(previous?.odometer ?? null, Number(values.odometer), Number(values.liters));
        values.distance = performance.distance;
        values.efficiency = performance.efficiency;
      }
    }
    if (entity === 'expenses') { values.sourceType = 'manual'; values.sourceId = null; }
    if (entity === 'maintenance') {
      const vehicle = data.vehicles.find(row=>row.id===values.vehicleId);
      if (vehicle && values.serviceDate && !values.nextDate) { const next=new Date(`${values.serviceDate}T12:00:00`);next.setMonth(next.getMonth()+vehicle.maintenanceIntervalMonths);values.nextDate=next.toISOString().slice(0,10);delete nextErrors.nextDate; }
      if (vehicle && Number(values.mileage)>0 && !Number(values.nextMileage)) { values.nextMileage=Number(values.mileage)+vehicle.maintenanceIntervalKm;delete nextErrors.nextMileage; }
    }
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }
    setSaving(true);
    try { const saved = await save(entity, { ...(record?.id ? { id: record.id } : {}), ...values } as never); onSaved(saved); }
    catch (error) { setErrors({ form: error instanceof Error ? error.message : 'No fue posible guardar.' }); }
    finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="record-form" noValidate>
    {errors.form && <div className="form-error">{errors.form}</div>}
    <div className="form-grid">{fields.map(field => {
      const defaultValue = String((initial as unknown as Record<string, unknown>)[field.name] ?? '');
      return <Field key={field.name} label={field.label} required={field.required} error={errors[field.name]} hint={field.hint} className={field.span === 'full' ? 'field--full' : ''}>
        {field.type === 'textarea' ? <textarea name={field.name} defaultValue={defaultValue} placeholder={field.placeholder} rows={3} /> :
          field.type === 'select' ? <select name={field.name} defaultValue={defaultValue}><option value="">Selecciona una opción</option>{field.options?.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select> :
          field.type === 'vehicle' ? <select name={field.name} defaultValue={defaultValue}><option value="">Selecciona una unidad</option>{data.vehicles.filter(row => !row.deletedAt).map(row => <option key={row.id} value={row.id}>{row.assetCode} · {row.brand||'Sin marca'} {row.model}</option>)}</select> :
          field.type === 'operator' ? <select name={field.name} defaultValue={defaultValue}><option value="">Selecciona un operador</option>{data.operators.filter(row => !row.deletedAt).map(row => <option key={row.id} value={row.id}>{row.name} · {row.licenseNumber}</option>)}</select> :
          field.type === 'crew' ? <select name={field.name} defaultValue={defaultValue}><option value="">Sin cuadrilla</option>{data.crews.filter(row => !row.deletedAt).map(row => <option key={row.id} value={row.id}>{row.number} · {row.project}</option>)}</select> :
          field.type === 'checkbox' ? <span className="checkbox-field"><input type="checkbox" name={field.name} defaultChecked={Boolean((initial as unknown as Record<string, unknown>)[field.name])} /><span>{field.hint || 'Sí'}</span></span> :
          <input name={field.name} type={field.type === 'url' ? 'url' : field.type || 'text'} defaultValue={defaultValue} step={field.step} placeholder={field.placeholder} />}
      </Field>;
    })}</div>
    <div className="form-actions"><Button variant="secondary" type="button" onClick={onCancel}>Cancelar</Button><Button type="submit" disabled={saving}>{saving ? 'Guardando…' : record ? 'Guardar cambios' : 'Crear registro'}</Button></div>
  </form>;
}
