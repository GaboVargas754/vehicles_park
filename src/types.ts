export type Role = 'admin' | 'capture' | 'viewer';
export type PermissionKey = string;
export type PermissionGroup = { key:string;label:string;permissions:Array<{key:PermissionKey;label:string}> };
export type PermissionCatalog = { groups:PermissionGroup[];roleDefaults:Record<Role,PermissionKey[]> };
export type Severity = 'green' | 'yellow' | 'red';
export type EntityKey =
  | 'vehicles' | 'operators' | 'assignments' | 'maintenance' | 'fuel'
  | 'tires' | 'insurance' | 'compliance' | 'expenses' | 'documents'
  | 'crews' | 'crewMemberships' | 'branding' | 'equipment';

export interface BaseRecord {
  id: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  permissions: PermissionKey[];
}

export interface Vehicle extends BaseRecord {
  assetCode: string;
  economicNumber: string;
  plates: string;
  vin: string;
  vehicleType: 'car' | 'pickup' | 'van' | 'motorcycle' | 'truck' | 'other';
  plateState: string;
  sticker: string;
  brand: string;
  model: string;
  year: number;
  color: string;
  engine: string;
  serial: string;
  fuelType: string;
  expectedEfficiency: number;
  company: string;
  project: string;
  city: string;
  state: string;
  responsible: string;
  status: 'active' | 'detained' | 'workshop' | 'out_of_service' | 'decommissioned';
  odometer: number;
  gpsInstalled: boolean;
  gpsProvider: string;
  gpsDeviceId: string;
  gpsUrl: string;
  observations: string;
  maintenanceIntervalMonths: number;
  maintenanceIntervalKm: number;
  validationStatus: 'draft' | 'validated';
}

export interface Operator extends BaseRecord {
  name: string;
  role: 'operator' | 'leader' | 'coordinator' | 'supervisor';
  position: string;
  project: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string;
  licenseValidityType: 'fixed' | 'permanent' | 'unknown';
  status: 'active' | 'inactive' | 'suspended';
}

export interface Assignment extends BaseRecord {
  vehicleId: number;
  operatorId: number;
  crewId: number | null;
  project: string;
  deliveryDate: string;
  returnDate: string;
  observations: string;
  baseline: boolean;
}

export interface Crew extends BaseRecord {
  number: string;
  concept: string;
  project: string;
  zone: string;
  leaderId: number | null;
  coordinatorId: number | null;
  status: 'active' | 'inactive';
}

export interface CrewMembership extends BaseRecord {
  crewId: number;
  operatorId: number;
  role: 'leader' | 'coordinator' | 'member';
  startDate: string;
  endDate: string;
  baseline: boolean;
  observations: string;
}

export interface BrandingJob extends BaseRecord {
  vehicleId: number;
  crewId: number | null;
  scheduledDate: string;
  zone: string;
  missingParts: string;
  responsible: string;
  status: 'pending' | 'scheduled' | 'in_progress' | 'completed' | 'rescheduled' | 'cancelled';
  baseline: boolean;
  notes: string;
}

export interface EquipmentCheck extends BaseRecord {
  vehicleId: number;
  inspectionDate: string;
  item: 'bazooka' | 'spare_tire' | 'jack' | 'wrench' | 'reflective' | 'grill' | 'other';
  status: 'present' | 'missing' | 'damaged' | 'not_applicable';
  commitmentDate: string;
  responsible: string;
  baseline: boolean;
  notes: string;
}

export interface Maintenance extends BaseRecord {
  vehicleId: number;
  type: string;
  serviceDate: string;
  mileage: number;
  nextDate: string;
  nextMileage: number;
  workshop: string;
  invoice: string;
  cost: number;
  responsible: string;
  notes: string;
}

export interface FuelLoad extends BaseRecord {
  vehicleId: number;
  date: string;
  liters: number;
  amount: number;
  station: string;
  odometer: number;
  distance: number;
  efficiency: number | null;
}

export interface Tire extends BaseRecord {
  vehicleId: number;
  brand: string;
  position: string;
  installationDate: string;
  installationMileage: number;
  usefulLifeKm: number;
  nextChangeDate: string;
  status: 'installed' | 'replaced';
}

export interface Insurance extends BaseRecord {
  vehicleId: number;
  insurer: string;
  policy: string;
  coverage: string;
  deductible: number;
  startDate: string;
  expiryDate: string;
  premium: number;
}

export interface Compliance extends BaseRecord {
  vehicleId: number;
  type: 'verification' | 'tenure' | 'endorsement' | 'registration_card' | 'emissions';
  folio: string;
  issueDate: string;
  expiryDate: string;
  cost: number;
  status: 'pending' | 'completed';
}

export interface Expense extends BaseRecord {
  vehicleId: number;
  date: string;
  project: string;
  category: string;
  supplier: string;
  description: string;
  amount: number;
  invoice: string;
  sourceType: 'manual' | 'maintenance' | 'fuel';
  sourceId: number | null;
}

export interface VehicleDocument extends BaseRecord {
  vehicleId: number;
  ownerType: 'vehicle' | 'person' | 'assignment' | 'insurance' | 'compliance' | 'maintenance';
  ownerId: number;
  category: string;
  name: string;
  mime: string;
  size: number;
  url: string;
  sourceType: 'internal' | 'external';
  externalUrl: string;
  accessStatus: 'unchecked' | 'available' | 'unavailable';
  supersedesId: number | null;
}

export interface AuditEntry extends BaseRecord {
  user: string;
  action: 'create' | 'update' | 'deactivate' | 'login' | 'import';
  entity: string;
  entityId: number | null;
  details: string;
}

export interface AppData {
  vehicles: Vehicle[];
  operators: Operator[];
  assignments: Assignment[];
  maintenance: Maintenance[];
  fuel: FuelLoad[];
  tires: Tire[];
  insurance: Insurance[];
  compliance: Compliance[];
  expenses: Expense[];
  documents: VehicleDocument[];
  crews: Crew[];
  crewMemberships: CrewMembership[];
  branding: BrandingJob[];
  equipment: EquipmentCheck[];
  audit: AuditEntry[];
}

export type EntityRecordMap = {
  vehicles: Vehicle;
  operators: Operator;
  assignments: Assignment;
  maintenance: Maintenance;
  fuel: FuelLoad;
  tires: Tire;
  insurance: Insurance;
  compliance: Compliance;
  expenses: Expense;
  documents: VehicleDocument;
  crews: Crew;
  crewMemberships: CrewMembership;
  branding: BrandingJob;
  equipment: EquipmentCheck;
};

export interface AppAlert {
  id: string;
  severity: Severity;
  title: string;
  description: string;
  dueDate: string;
  module: string;
  path: string;
}
