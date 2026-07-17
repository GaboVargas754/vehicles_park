import type { AppAlert, AppData, BaseRecord, Severity, Vehicle } from '../types';

export const TODAY = new Date();

export function money(value: number): string {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(value || 0);
}

export function number(value: number, decimals = 0): string {
  return new Intl.NumberFormat('es-MX', { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(value || 0);
}

export function date(value: string): string {
  if (!value) return '—';
  const parsed = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function daysUntil(value: string): number {
  if (!value) return Number.POSITIVE_INFINITY;
  const due = new Date(`${value.slice(0, 10)}T12:00:00`);
  const today = new Date(TODAY);
  today.setHours(12, 0, 0, 0);
  return Math.round((due.getTime() - today.getTime()) / 86400000);
}

export function calculateFuelPerformance(previousOdometer: number | null, currentOdometer: number, liters: number): { distance: number; efficiency: number | null } {
  if (previousOdometer === null || previousOdometer <= 0) return { distance: 0, efficiency: null };
  if (currentOdometer <= previousOdometer) throw new Error('El odómetro debe ser mayor a la lectura anterior.');
  if (liters <= 0) throw new Error('Los litros deben ser mayores a cero.');
  const distance = currentOdometer - previousOdometer;
  return { distance, efficiency: Number((distance / liters).toFixed(2)) };
}

export function fleetAvailability(vehicles: Vehicle[]): number {
  const operating = active(vehicles).filter(row => row.status !== 'decommissioned');
  return operating.length ? operating.filter(row => row.status === 'active').length / operating.length * 100 : 0;
}

export function severityByDate(value: string): Severity {
  const days = daysUntil(value);
  if (days < 0) return 'red';
  if (days <= 30) return 'yellow';
  return 'green';
}

export const severityLabel: Record<Severity, string> = { green: 'Correcto', yellow: 'Próximo', red: 'Vencido' };
export const vehicleStatusLabel: Record<Vehicle['status'], string> = {
  active: 'Activo', detained: 'Detenido', workshop: 'En taller', out_of_service: 'Fuera de servicio', decommissioned: 'Baja'
};

export function active<T extends BaseRecord>(rows: T[]): T[] {
  return rows.filter(row => !row.deletedAt);
}

export function getVehicle(data: AppData, id: number): Vehicle | undefined {
  return data.vehicles.find(vehicle => vehicle.id === Number(id));
}

export function getAlerts(data: AppData): AppAlert[] {
  const alerts: AppAlert[] = [];
  active(data.insurance).forEach(item => {
    const severity = severityByDate(item.expiryDate);
    if (severity !== 'green') {
      const vehicle = getVehicle(data, item.vehicleId);
      alerts.push({ id: `insurance-${item.id}`, severity, title: `Seguro ${severity === 'red' ? 'vencido' : 'por vencer'}`, description: `${vehicle?.assetCode || 'Unidad'} · ${item.policy}`, dueDate: item.expiryDate, module: 'Seguros', path: '/seguros' });
    }
  });
  active(data.operators).forEach(item => {
    if (item.licenseValidityType === 'permanent') return;
    if (item.licenseValidityType === 'unknown') {
      alerts.push({ id:`license-review-${item.id}`,severity:'yellow',title:'Licencia por validar',description:`${item.name} · sin vigencia confirmada`,dueDate:TODAY.toISOString().slice(0,10),module:'Personal',path:'/operadores' });
      return;
    }
    const severity = severityByDate(item.licenseExpiry);
    if (severity !== 'green') alerts.push({ id: `license-${item.id}`, severity, title: `Licencia ${severity === 'red' ? 'vencida' : 'por vencer'}`, description: `${item.name} · ${item.licenseNumber}`, dueDate: item.licenseExpiry, module: 'Operadores', path: '/operadores' });
  });
  active(data.compliance).forEach(item => {
    const severity = severityByDate(item.expiryDate);
    if (severity !== 'green' || item.status === 'pending') {
      const vehicle = getVehicle(data, item.vehicleId);
      alerts.push({ id: `compliance-${item.id}`, severity: item.status === 'pending' && severity === 'green' ? 'yellow' : severity, title: `${complianceLabels[item.type]} ${severity === 'red' ? 'vencida' : 'pendiente'}`, description: `${vehicle?.assetCode || 'Unidad'} · ${item.folio||'sin folio'}`, dueDate: item.expiryDate, module: 'Verificaciones', path: '/verificaciones' });
    }
  });
  active(data.maintenance).forEach(item => {
    const vehicle = getVehicle(data, item.vehicleId);
    const dateSeverity = severityByDate(item.nextDate);
    const remaining = item.nextMileage - (vehicle?.odometer || 0);
    const severity: Severity = dateSeverity === 'red' || remaining <= 0 ? 'red' : dateSeverity === 'yellow' || remaining <= 1000 ? 'yellow' : 'green';
    if (severity !== 'green') alerts.push({ id: `maintenance-${item.id}`, severity, title: `Mantenimiento ${severity === 'red' ? 'vencido' : 'próximo'}`, description: `${vehicle?.assetCode || 'Unidad'} · ${item.type} · ${remaining.toLocaleString('es-MX')} km`, dueDate: item.nextDate||TODAY.toISOString().slice(0,10), module: 'Mantenimientos', path: '/mantenimientos' });
  });
  active(data.vehicles).filter(item=>item.validationStatus==='draft').forEach(item=>alerts.push({id:`quality-${item.id}`,severity:'yellow',title:'Expediente por validar',description:`${item.assetCode} · ${item.plates||'sin placas'} · ${item.vin||'sin VIN'}`,dueDate:TODAY.toISOString().slice(0,10),module:'Calidad de datos',path:`/vehiculos/${item.id}`}));
  active(data.branding).filter(item=>!['completed','cancelled'].includes(item.status)).forEach(item=>{
    const vehicle=getVehicle(data,item.vehicleId);const severity=item.scheduledDate?severityByDate(item.scheduledDate):'yellow';
    if(severity==='green')return;
    alerts.push({id:`branding-${item.id}`,severity,title:severity==='red'?'Rotulación vencida':'Rotulación pendiente',description:`${vehicle?.assetCode||'Unidad'} · ${item.missingParts||'trabajo sin detalle'}`,dueDate:item.scheduledDate||TODAY.toISOString().slice(0,10),module:'Rotulación',path:'/rotulacion'});
  });
  const latestEquipment=new Map<string,AppData['equipment'][number]>();
  active(data.equipment).sort((a,b)=>a.inspectionDate.localeCompare(b.inspectionDate)||a.id-b.id).forEach(item=>latestEquipment.set(`${item.vehicleId}-${item.item}`,item));
  latestEquipment.forEach(item=>{if(!['missing','damaged'].includes(item.status))return;const vehicle=getVehicle(data,item.vehicleId);alerts.push({id:`equipment-${item.id}`,severity:item.status==='missing'?'red':'yellow',title:item.status==='missing'?'Equipamiento faltante':'Equipamiento dañado',description:`${vehicle?.assetCode||'Unidad'} · ${equipmentLabels[item.item]}`,dueDate:item.commitmentDate||TODAY.toISOString().slice(0,10),module:'Equipamiento',path:'/equipamiento'});});
  return alerts.sort((a, b) => (a.severity === b.severity ? a.dueDate.localeCompare(b.dueDate) : a.severity === 'red' ? -1 : 1));
}

export const complianceLabels = {
  verification: 'Verificación', tenure: 'Tenencia', endorsement: 'Refrendo', registration_card: 'Tarjeta de circulación', emissions: 'Emisiones'
} as const;

export const equipmentLabels = { bazooka:'Bazuca',spare_tire:'Llanta de refacción',jack:'Gato',wrench:'Llave',reflective:'Kit reflejante',grill:'Parrilla',other:'Otro' } as const;

export function toSearchText(record: unknown): string {
  return Object.values(record as Record<string, unknown>).join(' ').toLocaleLowerCase('es-MX');
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
