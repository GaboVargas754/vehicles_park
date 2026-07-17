import type { AppData, User } from '../types';
import { defaultPermissions } from '../lib/permissions';

const now = '2026-07-15T14:00:00.000Z';
const base = { createdAt: now, updatedAt: now, deletedAt: null };

export const demoUsers: Array<User & { password: string }> = [
  { id: 1, name: 'Ana Martínez', email: 'admin@masterkpis.mx', password: 'Demo2026!', role: 'admin', active: true, permissions: defaultPermissions('admin') },
  { id: 2, name: 'Carlos Rivera', email: 'captura@masterkpis.mx', password: 'Demo2026!', role: 'capture', active: true, permissions: defaultPermissions('capture') },
  { id: 3, name: 'Mariana López', email: 'consulta@masterkpis.mx', password: 'Demo2026!', role: 'viewer', active: true, permissions: defaultPermissions('viewer') }
];

export const seedData: AppData = {
  vehicles: [
    { ...base, id: 1, assetCode: 'VP-000001', economicNumber: 'VP-001', plates: 'PEH-482-A', vin: '3N1CN7AD7PK410321', vehicleType: 'car', plateState: 'Nuevo León', sticker: 'Verde', brand: 'Nissan', model: 'Versa', year: 2023, color: 'Blanco', engine: '1.6 L', serial: 'SR-410321', fuelType: 'Gasolina', expectedEfficiency: 16.5, company: 'MasterKPIs', project: 'Operación Norte', city: 'Monterrey', state: 'Nuevo León', responsible: 'Roberto Díaz', status: 'active', odometer: 48210, gpsInstalled: true, gpsProvider: 'Samsara', gpsDeviceId: 'GPS-1001', gpsUrl: 'https://example.com/gps/1001', observations: 'Unidad ejecutiva.', maintenanceIntervalMonths: 6, maintenanceIntervalKm: 10000, validationStatus: 'validated' },
    { ...base, id: 2, assetCode: 'VP-000002', economicNumber: 'VP-002', plates: 'RTP-191-B', vin: '3GCPAEED5PG112204', vehicleType: 'pickup', plateState: 'Querétaro', sticker: 'Azul', brand: 'Chevrolet', model: 'Silverado', year: 2022, color: 'Plata', engine: '5.3 L V8', serial: 'SR-112204', fuelType: 'Gasolina', expectedEfficiency: 8.4, company: 'MasterKPIs', project: 'Infraestructura Bajío', city: 'Querétaro', state: 'Querétaro', responsible: 'Laura García', status: 'workshop', odometer: 89240, gpsInstalled: true, gpsProvider: 'Geotab', gpsDeviceId: 'GPS-1002', gpsUrl: 'https://example.com/gps/1002', observations: 'En cambio de suspensión.', maintenanceIntervalMonths: 6, maintenanceIntervalKm: 10000, validationStatus: 'validated' },
    { ...base, id: 3, assetCode: 'VP-000003', economicNumber: 'VP-003', plates: 'JSL-730-C', vin: 'MEX5G2600NT030553', vehicleType: 'pickup', plateState: 'Ciudad de México', sticker: 'Rosa', brand: 'Volkswagen', model: 'Saveiro', year: 2021, color: 'Azul', engine: '1.6 L', serial: 'SR-030553', fuelType: 'Gasolina', expectedEfficiency: 13.1, company: 'MasterKPIs', project: 'Logística Centro', city: 'Ciudad de México', state: 'Ciudad de México', responsible: 'Miguel Torres', status: 'active', odometer: 126820, gpsInstalled: true, gpsProvider: 'Samsara', gpsDeviceId: 'GPS-1003', gpsUrl: 'https://example.com/gps/1003', observations: '', maintenanceIntervalMonths: 6, maintenanceIntervalKm: 10000, validationStatus: 'validated' },
    { ...base, id: 4, assetCode: 'VP-000004', economicNumber: 'VP-004', plates: 'YUC-892-D', vin: '8AFAR23L8NJ214009', vehicleType: 'pickup', plateState: 'Yucatán', sticker: 'Verde', brand: 'Ford', model: 'Ranger', year: 2022, color: 'Gris', engine: '2.5 L', serial: 'SR-214009', fuelType: 'Gasolina', expectedEfficiency: 9.8, company: 'MasterKPIs', project: 'Península', city: 'Mérida', state: 'Yucatán', responsible: 'Sofía Herrera', status: 'detained', odometer: 74320, gpsInstalled: false, gpsProvider: '', gpsDeviceId: '', gpsUrl: '', observations: 'Pendiente de verificación.', maintenanceIntervalMonths: 6, maintenanceIntervalKm: 10000, validationStatus: 'validated' },
    { ...base, id: 5, assetCode: 'VP-000005', economicNumber: 'VP-005', plates: 'GDL-551-E', vin: '3VW1K7AJ2DM281234', vehicleType: 'van', plateState: 'Jalisco', sticker: 'Amarillo', brand: 'Toyota', model: 'Hiace', year: 2020, color: 'Blanco', engine: '2.7 L', serial: 'SR-281234', fuelType: 'Gasolina', expectedEfficiency: 8.9, company: 'Transportes MK', project: 'Distribución Occidente', city: 'Guadalajara', state: 'Jalisco', responsible: 'Diego Navarro', status: 'active', odometer: 188405, gpsInstalled: true, gpsProvider: 'Geotab', gpsDeviceId: 'GPS-1005', gpsUrl: 'https://example.com/gps/1005', observations: '', maintenanceIntervalMonths: 6, maintenanceIntervalKm: 15000, validationStatus: 'validated' },
    { ...base, id: 6, assetCode: 'VP-000006', economicNumber: 'VP-006', plates: 'PUE-248-F', vin: '9BWAB45U8LP019982', vehicleType: 'van', plateState: 'Puebla', sticker: 'Azul', brand: 'Renault', model: 'Kangoo', year: 2019, color: 'Blanco', engine: '1.6 L', serial: 'SR-019982', fuelType: 'Gasolina', expectedEfficiency: 13.8, company: 'Transportes MK', project: 'Logística Centro', city: 'Puebla', state: 'Puebla', responsible: 'Miguel Torres', status: 'out_of_service', odometer: 214780, gpsInstalled: false, gpsProvider: '', gpsDeviceId: '', gpsUrl: '', observations: 'Evaluación para baja.', maintenanceIntervalMonths: 6, maintenanceIntervalKm: 10000, validationStatus: 'validated' }
  ],
  operators: [
    { ...base, id: 1, name: 'José Ramírez', role: 'leader', position: 'Líder', project: 'Operación Norte', phone: '81 5555 1020', licenseNumber: 'NL-A-219933', licenseExpiry: '2027-03-18', licenseValidityType: 'fixed', status: 'active' },
    { ...base, id: 2, name: 'Fernando Vázquez', role: 'operator', position: 'Técnico de campo', project: 'Infraestructura Bajío', phone: '44 2555 4431', licenseNumber: 'QT-B-880122', licenseExpiry: '2026-07-28', licenseValidityType: 'fixed', status: 'active' },
    { ...base, id: 3, name: 'Lucía Mendoza', role: 'supervisor', position: 'Supervisora', project: 'Logística Centro', phone: '55 5555 3390', licenseNumber: 'CDMX-A-550901', licenseExpiry: '2026-06-30', licenseValidityType: 'fixed', status: 'active' },
    { ...base, id: 4, name: 'Andrés Pérez', role: 'operator', position: 'Operador', project: 'Península', phone: '99 9555 0288', licenseNumber: 'YU-C-184430', licenseExpiry: '2027-01-11', licenseValidityType: 'fixed', status: 'suspended' },
    { ...base, id: 5, name: 'Raúl Espinoza', role: 'coordinator', position: 'Coordinador', project: 'Distribución Occidente', phone: '33 5555 8801', licenseNumber: '', licenseExpiry: '', licenseValidityType: 'unknown', status: 'active' }
  ],
  assignments: [
    { ...base, id: 1, vehicleId: 1, operatorId: 1, crewId: 1, project: 'Operación Norte', deliveryDate: '2026-01-05', returnDate: '', observations: 'Entrega con tanque lleno.', baseline: false },
    { ...base, id: 2, vehicleId: 2, operatorId: 2, crewId: 2, project: 'Infraestructura Bajío', deliveryDate: '2026-02-12', returnDate: '', observations: '', baseline: false },
    { ...base, id: 3, vehicleId: 3, operatorId: 3, crewId: null, project: 'Logística Centro', deliveryDate: '2025-11-03', returnDate: '', observations: '', baseline: false },
    { ...base, id: 4, vehicleId: 5, operatorId: 5, crewId: 3, project: 'Distribución Occidente', deliveryDate: '2026-03-19', returnDate: '', observations: '', baseline: false },
    { ...base, id: 5, vehicleId: 4, operatorId: 4, crewId: null, project: 'Península', deliveryDate: '2025-08-10', returnDate: '2026-06-15', observations: 'Devuelta por suspensión de licencia.', baseline: false }
  ],
  maintenance: [
    { ...base, id: 1, vehicleId: 1, type: 'Aceite', serviceDate: '2026-05-03', mileage: 45100, nextDate: '2026-08-03', nextMileage: 50100, workshop: 'Servicio Norte', invoice: 'FAC-1190', cost: 2450, responsible: 'Roberto Díaz', notes: '' },
    { ...base, id: 2, vehicleId: 2, type: 'Suspensión', serviceDate: '2026-07-10', mileage: 89240, nextDate: '2027-01-10', nextMileage: 99240, workshop: 'Taller El Marqués', invoice: 'FAC-2209', cost: 18750, responsible: 'Laura García', notes: 'Unidad aún en taller.' },
    { ...base, id: 3, vehicleId: 3, type: 'Preventivo', serviceDate: '2026-01-14', mileage: 116000, nextDate: '2026-07-14', nextMileage: 126000, workshop: 'Servicio Central', invoice: 'FAC-8840', cost: 4800, responsible: 'Miguel Torres', notes: '' },
    { ...base, id: 4, vehicleId: 5, type: 'Frenos', serviceDate: '2026-04-22', mileage: 180200, nextDate: '2026-10-22', nextMileage: 195200, workshop: 'Frenos Atlas', invoice: 'FAC-7133', cost: 7950, responsible: 'Diego Navarro', notes: '' }
  ],
  fuel: [
    { ...base, id: 1, vehicleId: 1, date: '2026-06-20', liters: 38.2, amount: 930.35, station: 'Pemex Universidad', odometer: 47710, distance: 0, efficiency: null },
    { ...base, id: 2, vehicleId: 1, date: '2026-07-05', liters: 35.8, amount: 884.26, station: 'Pemex Universidad', odometer: 48210, distance: 500, efficiency: 13.97 },
    { ...base, id: 3, vehicleId: 2, date: '2026-06-25', liters: 66.3, amount: 1664.13, station: 'Mobil Bernardo Quintana', odometer: 88710, distance: 0, efficiency: null },
    { ...base, id: 4, vehicleId: 2, date: '2026-07-09', liters: 61.4, amount: 1541.14, station: 'Mobil Bernardo Quintana', odometer: 89240, distance: 530, efficiency: 8.63 },
    { ...base, id: 5, vehicleId: 3, date: '2026-07-02', liters: 42.1, amount: 1035.66, station: 'BP Viaducto', odometer: 126250, distance: 0, efficiency: null },
    { ...base, id: 6, vehicleId: 3, date: '2026-07-14', liters: 40.6, amount: 998.76, station: 'BP Viaducto', odometer: 126820, distance: 570, efficiency: 14.04 },
    { ...base, id: 7, vehicleId: 5, date: '2026-07-08', liters: 70.2, amount: 1769.04, station: 'Pemex Vallarta', odometer: 188405, distance: 615, efficiency: 8.76 }
  ],
  tires: [
    { ...base, id: 1, vehicleId: 1, brand: 'Michelin', position: 'Delantera izquierda', installationDate: '2025-11-10', installationMileage: 32100, usefulLifeKm: 45000, nextChangeDate: '2027-02-10', status: 'installed' },
    { ...base, id: 2, vehicleId: 1, brand: 'Michelin', position: 'Delantera derecha', installationDate: '2025-11-10', installationMileage: 32100, usefulLifeKm: 45000, nextChangeDate: '2027-02-10', status: 'installed' },
    { ...base, id: 3, vehicleId: 2, brand: 'Goodyear', position: 'Trasera izquierda', installationDate: '2026-03-02', installationMileage: 80100, usefulLifeKm: 50000, nextChangeDate: '2027-09-02', status: 'installed' }
  ],
  insurance: [
    { ...base, id: 1, vehicleId: 1, insurer: 'GNP', policy: 'GNP-882190', coverage: 'Amplia', deductible: 5, startDate: '2026-02-15', expiryDate: '2027-02-14', premium: 14800 },
    { ...base, id: 2, vehicleId: 2, insurer: 'AXA', policy: 'AXA-551820', coverage: 'Amplia', deductible: 5, startDate: '2025-07-30', expiryDate: '2026-07-29', premium: 21200 },
    { ...base, id: 3, vehicleId: 3, insurer: 'Quálitas', policy: 'QUA-199044', coverage: 'Limitada', deductible: 10, startDate: '2025-06-20', expiryDate: '2026-06-19', premium: 9800 },
    { ...base, id: 4, vehicleId: 5, insurer: 'GNP', policy: 'GNP-110293', coverage: 'Amplia', deductible: 5, startDate: '2026-01-12', expiryDate: '2027-01-11', premium: 18400 }
  ],
  compliance: [
    { ...base, id: 1, vehicleId: 1, type: 'verification', folio: 'VER-2026-1001', issueDate: '2026-01-22', expiryDate: '2026-08-22', cost: 738, status: 'completed' },
    { ...base, id: 2, vehicleId: 2, type: 'registration_card', folio: 'TC-88201', issueDate: '2023-08-02', expiryDate: '2026-08-02', cost: 0, status: 'completed' },
    { ...base, id: 3, vehicleId: 3, type: 'verification', folio: 'VER-2025-9330', issueDate: '2025-12-15', expiryDate: '2026-06-30', cost: 738, status: 'pending' },
    { ...base, id: 4, vehicleId: 4, type: 'tenure', folio: 'TEN-2025-7300', issueDate: '2025-03-10', expiryDate: '2026-03-31', cost: 3224, status: 'pending' },
    { ...base, id: 5, vehicleId: 5, type: 'emissions', folio: 'EMI-2026-2210', issueDate: '2026-02-10', expiryDate: '2026-08-10', cost: 610, status: 'completed' }
  ],
  expenses: [
    { ...base, id: 1, vehicleId: 1, date: '2026-05-03', project: 'Operación Norte', category: 'Mantenimiento', supplier: 'Servicio Norte', description: 'Servicio de aceite', amount: 2450, invoice: 'FAC-1190', sourceType: 'maintenance', sourceId: 1 },
    { ...base, id: 2, vehicleId: 2, date: '2026-07-10', project: 'Infraestructura Bajío', category: 'Mantenimiento', supplier: 'Taller El Marqués', description: 'Servicio de suspensión', amount: 18750, invoice: 'FAC-2209', sourceType: 'maintenance', sourceId: 2 },
    { ...base, id: 3, vehicleId: 3, date: '2026-01-14', project: 'Logística Centro', category: 'Mantenimiento', supplier: 'Servicio Central', description: 'Servicio preventivo', amount: 4800, invoice: 'FAC-8840', sourceType: 'maintenance', sourceId: 3 },
    { ...base, id: 4, vehicleId: 5, date: '2026-04-22', project: 'Distribución Occidente', category: 'Mantenimiento', supplier: 'Frenos Atlas', description: 'Servicio de frenos', amount: 7950, invoice: 'FAC-7133', sourceType: 'maintenance', sourceId: 4 },
    { ...base, id: 5, vehicleId: 1, date: '2026-07-05', project: 'Operación Norte', category: 'Combustible', supplier: 'Pemex Universidad', description: 'Carga de 35.8 L', amount: 884.26, invoice: '', sourceType: 'fuel', sourceId: 2 },
    { ...base, id: 6, vehicleId: 2, date: '2026-07-09', project: 'Infraestructura Bajío', category: 'Combustible', supplier: 'Mobil Bernardo Quintana', description: 'Carga de 61.4 L', amount: 1541.14, invoice: '', sourceType: 'fuel', sourceId: 4 },
    { ...base, id: 7, vehicleId: 3, date: '2026-07-14', project: 'Logística Centro', category: 'Combustible', supplier: 'BP Viaducto', description: 'Carga de 40.6 L', amount: 998.76, invoice: '', sourceType: 'fuel', sourceId: 6 },
    { ...base, id: 8, vehicleId: 5, date: '2026-07-08', project: 'Distribución Occidente', category: 'Combustible', supplier: 'Pemex Vallarta', description: 'Carga de 70.2 L', amount: 1769.04, invoice: '', sourceType: 'fuel', sourceId: 7 },
    { ...base, id: 9, vehicleId: 4, date: '2026-06-18', project: 'Península', category: 'Multa', supplier: 'Gobierno de Yucatán', description: 'Infracción de tránsito', amount: 1240, invoice: 'REC-8221', sourceType: 'manual', sourceId: null },
    { ...base, id: 10, vehicleId: 1, date: '2026-07-11', project: 'Operación Norte', category: 'Casetas', supplier: 'CAPUFE', description: 'Traslado Monterrey–Saltillo', amount: 620, invoice: '', sourceType: 'manual', sourceId: null }
  ],
  documents: [
    { ...base, id: 1, vehicleId: 1, ownerType: 'vehicle', ownerId: 1, category: 'Factura', name: 'Factura_VP-001.pdf', mime: 'application/pdf', size: 248320, url: '#', sourceType: 'internal', externalUrl: '', accessStatus: 'available', supersedesId: null },
    { ...base, id: 2, vehicleId: 1, ownerType: 'vehicle', ownerId: 1, category: 'Foto', name: 'Frontal_VP-001.jpg', mime: 'image/jpeg', size: 684120, url: '#', sourceType: 'internal', externalUrl: '', accessStatus: 'available', supersedesId: null },
    { ...base, id: 3, vehicleId: 2, ownerType: 'vehicle', ownerId: 2, category: 'Responsiva', name: 'Responsiva_VP-002.pdf', mime: 'application/pdf', size: 191220, url: '#', sourceType: 'internal', externalUrl: '', accessStatus: 'available', supersedesId: null },
    { ...base, id: 4, vehicleId: 3, ownerType: 'vehicle', ownerId: 3, category: 'Póliza', name: 'Póliza en Drive', mime: '', size: 0, url: 'https://drive.google.com/', sourceType: 'external', externalUrl: 'https://drive.google.com/', accessStatus: 'unchecked', supersedesId: null }
  ],
  crews: [
    { ...base, id: 1, number: 'C-101', concept: 'Planta interna', project: 'Operación Norte', zone: 'Norte', leaderId: 1, coordinatorId: null, status: 'active' },
    { ...base, id: 2, number: 'C-204', concept: 'IDC', project: 'Infraestructura Bajío', zone: 'Bajío', leaderId: 2, coordinatorId: null, status: 'active' },
    { ...base, id: 3, number: 'C-310', concept: 'Distribución', project: 'Distribución Occidente', zone: 'Occidente', leaderId: null, coordinatorId: 5, status: 'active' }
  ],
  crewMemberships: [
    { ...base, id: 1, crewId: 1, operatorId: 1, role: 'leader', startDate: '2026-01-05', endDate: '', baseline: false, observations: '' },
    { ...base, id: 2, crewId: 3, operatorId: 5, role: 'coordinator', startDate: '2026-01-01', endDate: '', baseline: false, observations: '' }
  ],
  branding: [
    { ...base, id: 1, vehicleId: 1, crewId: 1, scheduledDate: '2026-08-10', zone: 'Norte', missingParts: 'Cofre', responsible: 'José Ramírez', status: 'scheduled', baseline: false, notes: '' },
    { ...base, id: 2, vehicleId: 3, crewId: null, scheduledDate: '2026-06-20', zone: 'Centro', missingParts: 'Cajuela', responsible: 'Lucía Mendoza', status: 'pending', baseline: false, notes: 'Requiere reprogramación.' }
  ],
  equipment: [
    { ...base, id: 1, vehicleId: 1, inspectionDate: '2026-07-10', item: 'spare_tire', status: 'present', commitmentDate: '', responsible: 'José Ramírez', baseline: false, notes: '' },
    { ...base, id: 2, vehicleId: 1, inspectionDate: '2026-07-10', item: 'jack', status: 'present', commitmentDate: '', responsible: 'José Ramírez', baseline: false, notes: '' },
    { ...base, id: 3, vehicleId: 2, inspectionDate: '2026-07-12', item: 'reflective', status: 'missing', commitmentDate: '2026-07-25', responsible: 'Fernando Vázquez', baseline: false, notes: 'Compra solicitada.' },
    { ...base, id: 4, vehicleId: 3, inspectionDate: '2026-07-12', item: 'grill', status: 'damaged', commitmentDate: '2026-08-05', responsible: 'Lucía Mendoza', baseline: false, notes: '' }
  ],
  audit: [
    { ...base, id: 1, user: 'Ana Martínez', action: 'login', entity: 'session', entityId: null, details: 'Inicio de sesión de demostración' },
    { ...base, id: 2, user: 'Carlos Rivera', action: 'create', entity: 'fuel', entityId: 7, details: 'Registró carga de combustible' }
  ]
};
