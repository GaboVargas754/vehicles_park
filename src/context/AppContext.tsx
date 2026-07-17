import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { demoUsers, seedData } from '../data/seed';
import { defaultPermissions, hasPermission as userHasPermission, localPermissionCatalog, permissionBase } from '../lib/permissions';
import type { AppData, EntityKey, EntityRecordMap, PermissionCatalog, PermissionKey, Role, User } from '../types';

type SaveInput<K extends EntityKey> = Omit<EntityRecordMap[K], 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & Partial<Pick<EntityRecordMap[K], 'id'>>;

interface AppContextValue {
  data: AppData;
  user: User | null;
  loading: boolean;
  mode: 'local' | 'api';
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  save<K extends EntityKey>(entity: K, record: SaveInput<K>): Promise<EntityRecordMap[K]>;
  deactivate<K extends EntityKey>(entity: K, id: number): Promise<void>;
  bulkSave<K extends EntityKey>(entity: K, records: Array<SaveInput<K>>): Promise<number>;
  uploadDocument(ownerType: 'vehicle' | 'person', ownerId: number, category: string, file: File): Promise<EntityRecordMap['documents']>;
  createDocumentLink(ownerType: 'vehicle' | 'person', ownerId: number, category: string, name: string, externalUrl: string): Promise<EntityRecordMap['documents']>;
  legacyRequest(path: string, method?: 'GET' | 'POST' | 'PUT', body?: unknown): Promise<any>;
  listUsers(): Promise<User[]>;
  getPermissionCatalog(): Promise<PermissionCatalog>;
  saveUserAccess(record: {id?:number;name:string;email:string;password:string;role:Role;active:boolean;permissions:PermissionKey[]}): Promise<User>;
  resetDemo(): void;
  hasPermission(permission: PermissionKey): boolean;
  canWrite(entity: EntityKey): boolean;
  canDeactivate(entity: EntityKey): boolean;
  canEdit: boolean;
  isAdmin: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);
const STORAGE_DATA = 'masterkpis_data_v1';
const STORAGE_USER = 'masterkpis_user_v1';
const API_URL = import.meta.env.VITE_API_URL || '/api';
const MODE: 'local' | 'api' = import.meta.env.VITE_DATA_MODE === 'api' ? 'api' : 'local';

function cloneSeed(): AppData {
  return JSON.parse(JSON.stringify(seedData)) as AppData;
}

function loadLocalData(): AppData {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_DATA) || '') as Partial<AppData>;
    const fallback = cloneSeed();
    return {
      ...fallback, ...parsed,
      vehicles: (parsed.vehicles || fallback.vehicles).map(row => ({ ...row, vehicleType: row.vehicleType || 'other', plateState: row.plateState || '', sticker: row.sticker || '', maintenanceIntervalMonths: row.maintenanceIntervalMonths || 6, maintenanceIntervalKm: row.maintenanceIntervalKm || 10000, validationStatus: row.validationStatus || 'validated', assetCode: row.assetCode || `VP-${String(row.id).padStart(6,'0')}` })),
      operators: (parsed.operators || fallback.operators).map(row => ({ ...row, role: row.role || 'operator', licenseValidityType: row.licenseValidityType || (row.licenseExpiry ? 'fixed' : 'unknown') })),
      assignments: (parsed.assignments || fallback.assignments).map(row => ({ ...row, crewId: row.crewId ?? null, baseline: row.baseline ?? false })),
      documents: (parsed.documents || fallback.documents).map(row => ({ ...row, ownerType: row.ownerType || 'vehicle', ownerId: row.ownerId || row.vehicleId, sourceType: row.sourceType || 'internal', externalUrl: row.externalUrl || '', accessStatus: row.accessStatus || 'available', supersedesId: row.supersedesId ?? null })),
      crews: parsed.crews || fallback.crews, crewMemberships: parsed.crewMemberships || fallback.crewMemberships,
      branding: parsed.branding || fallback.branding, equipment: parsed.equipment || fallback.equipment,
    } as AppData;
  } catch { return cloneSeed(); }
}

function loadLocalUser(): User | null {
  try { const parsed=JSON.parse(sessionStorage.getItem(STORAGE_USER) || 'null') as User|null;return parsed?{...parsed,permissions:parsed.permissions||defaultPermissions(parsed.role)}:null; } catch { return null; }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadLocalData);
  const [user, setUser] = useState<User | null>(loadLocalUser);
  const [loading, setLoading] = useState(MODE === 'api');
  const [csrf, setCsrf] = useState('');
  const hasPermission = useCallback((permission:PermissionKey)=>userHasPermission(user,permission),[user]);
  const canWrite = useCallback((entity:EntityKey)=>hasPermission(`${permissionBase(entity)}.write`),[hasPermission]);
  const canDeactivate = useCallback((entity:EntityKey)=>hasPermission(`${permissionBase(entity)}.deactivate`),[hasPermission]);

  const api = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${API_URL}${path}`, {
      credentials: 'include',
      ...init,
      headers: { ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(csrf ? { 'X-CSRF-Token': csrf } : {}), ...init.headers }
    });
    const body = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error?.message || 'No fue posible completar la operación.');
    if (body?.csrf) setCsrf(body.csrf);
    return body;
  }, [csrf]);

  useEffect(() => {
    if (MODE === 'local') {
      localStorage.setItem(STORAGE_DATA, JSON.stringify(data));
      return;
    }
    api('/bootstrap').then(result => { setUser(result.user); setData(result.data); setCsrf(result.csrf); }).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = async (email: string, password: string) => {
    if (MODE === 'local') {
      const match = demoUsers.find(item => item.email.toLowerCase() === email.toLowerCase() && item.password === password && item.active);
      if (!match) throw new Error('Correo o contraseña incorrectos.');
      const { password: _, ...safe } = match;safe.permissions=safe.permissions||defaultPermissions(safe.role);
      setUser(safe);
      sessionStorage.setItem(STORAGE_USER, JSON.stringify(safe));
      return;
    }
    const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    setUser(result.user);
    const bootstrap = await api('/bootstrap');
    setData(bootstrap.data);
  };

  const logout = async () => {
    if (MODE === 'api') await api('/auth/logout', { method: 'POST' });
    setUser(null);
    sessionStorage.removeItem(STORAGE_USER);
  };

  const pushAudit = (current: AppData, action: 'create' | 'update' | 'deactivate' | 'import', entity: string, entityId: number | null, details: string): AppData => ({
    ...current,
    audit: [...current.audit, { id: Math.max(0, ...current.audit.map(row => row.id)) + 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null, user: user?.name || 'Sistema', action, entity, entityId, details }]
  });

  const save = async <K extends EntityKey>(entity: K, record: SaveInput<K>): Promise<EntityRecordMap[K]> => {
    if (!canWrite(entity)) throw new Error('No tienes permiso para crear o modificar este módulo.');
    if (MODE === 'api') {
      const isUpdate = Boolean(record.id);
      const result = await api(`/${entity}${isUpdate ? `/${record.id}` : ''}`, { method: isUpdate ? 'PUT' : 'POST', body: JSON.stringify(record) });
      setData(current => ({ ...current, [entity]: isUpdate ? current[entity].map(row => row.id === result.data.id ? result.data : row) : [...current[entity], result.data] } as AppData));
      return result.data;
    }
    const time = new Date().toISOString();
    let saved!: EntityRecordMap[K];
    setData(current => {
      const rows = current[entity] as Array<EntityRecordMap[K]>;
      const id = record.id || Math.max(0, ...rows.map(row => row.id)) + 1;
      const previous = rows.find(row => row.id === id);
      const generated = entity === 'vehicles' ? { assetCode: previous && 'assetCode' in previous ? previous.assetCode : `VP-${String(id).padStart(6,'0')}` } : {};
      saved = { ...record, ...generated, id, createdAt: previous?.createdAt || time, updatedAt: time, deletedAt: null } as EntityRecordMap[K];
      let next = { ...current, [entity]: previous ? rows.map(row => row.id === id ? saved : row) : [...rows, saved] } as AppData;
      next = syncDerivedExpenses(next, entity, saved);
      if (entity === 'fuel') next = recalculateFuelData(next, (saved as EntityRecordMap['fuel']).vehicleId);
      return pushAudit(next, previous ? 'update' : 'create', entity, id, previous ? 'Actualizó el registro' : 'Creó el registro');
    });
    return saved;
  };

  const deactivate = async <K extends EntityKey>(entity: K, id: number) => {
    if (!canDeactivate(entity)) throw new Error('No tienes permiso para dar de baja registros en este módulo.');
    if (MODE === 'api') {
      await api(`/${entity}/${id}`, { method: 'DELETE' });
      setData(current => ({ ...current, [entity]: current[entity].map(row => row.id === id ? { ...row, deletedAt: new Date().toISOString() } : row) } as AppData));
      return;
    }
    setData(current => {
      const time = new Date().toISOString();
      const target = current[entity].find(row => row.id === id);
      let next = { ...current, [entity]: current[entity].map(row => row.id === id ? { ...row, deletedAt: time } : row) } as AppData;
      if (entity === 'fuel' || entity === 'maintenance') next = { ...next, expenses: next.expenses.map(row => row.sourceType === entity && row.sourceId === id ? { ...row, deletedAt: time } : row) };
      if (entity === 'fuel' && target) next = recalculateFuelData(next, (target as EntityRecordMap['fuel']).vehicleId);
      return pushAudit(next, 'deactivate', entity, id, 'Dio de baja el registro');
    });
  };

  const bulkSave = async <K extends EntityKey>(entity: K, records: Array<SaveInput<K>>) => {
    if (!hasPermission('imports.regular')||!canWrite(entity)) throw new Error('No tienes permiso para importar información en este módulo.');
    if (MODE === 'api') {
      const result = await api(`/imports/${entity}`, { method: 'POST', body: JSON.stringify({ rows: records }) });
      const bootstrap = await api('/bootstrap'); setData(bootstrap.data); return result.imported;
    }
    for (const record of records) await save(entity, record);
    setData(current => pushAudit(current, 'import', entity, null, `Importó ${records.length} registros`));
    return records.length;
  };

  const uploadDocument = async (ownerType: 'vehicle'|'person', ownerId: number, category: string, file: File) => {
    if (!hasPermission('documents.write')) throw new Error('No tienes permiso para cargar archivos.');
    if (!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Sólo se permiten archivos PDF, JPG, PNG o WebP.');
    if (file.size > 10 * 1024 * 1024) throw new Error('El archivo excede el límite de 10 MB.');
    if (MODE === 'local' && file.size > 2 * 1024 * 1024) throw new Error('En la demostración local el límite es 2 MB; producción admite 10 MB.');
    if (MODE === 'api') {
      const form = new FormData(); form.append('file',file); form.append('category',category);form.append('ownerType',ownerType);form.append('ownerId',String(ownerId));
      const result = await api('/documents/upload', { method: 'POST', body: form });
      setData(current => ({...current,documents:[...current.documents,result.data]}));
      return result.data as EntityRecordMap['documents'];
    }
    const url = await new Promise<string>((resolve,reject) => { const reader = new FileReader(); reader.onload=()=>resolve(String(reader.result)); reader.onerror=()=>reject(new Error('No se pudo leer el archivo.')); reader.readAsDataURL(file); });
    return save('documents',{vehicleId:ownerType==='vehicle'?ownerId:0,ownerType,ownerId,category,name:file.name,mime:file.type,size:file.size,url,sourceType:'internal',externalUrl:'',accessStatus:'available',supersedesId:null});
  };

  const createDocumentLink = async (ownerType: 'vehicle'|'person', ownerId: number, category: string, name: string, externalUrl: string) => {
    if (!hasPermission('documents.write')) throw new Error('No tienes permiso para registrar documentos.');
    if (MODE === 'api') {
      const result = await api('/documents/links', { method:'POST', body:JSON.stringify({vehicleId:ownerType==='vehicle'?ownerId:null,ownerType,ownerId,category,name,externalUrl}) });
      setData(current=>({...current,documents:[...current.documents,result.data]})); return result.data as EntityRecordMap['documents'];
    }
    return save('documents',{vehicleId:ownerType==='vehicle'?ownerId:0,ownerType,ownerId,category,name,mime:'',size:0,url:externalUrl,sourceType:'external',externalUrl,accessStatus:'unchecked',supersedesId:null});
  };

  const legacyRequest = async (path: string, method: 'GET'|'POST'|'PUT' = 'GET', body?: unknown) => {
    if (!hasPermission('imports.legacy')) throw new Error('No tienes permiso para ejecutar la migración del parque vehicular.');
    if (MODE !== 'api') throw new Error('La confirmación de una migración legado requiere el modo API con MariaDB.');
    const result = await api(`/imports/vehicle-park${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (path.endsWith('/commit')) { const bootstrap=await api('/bootstrap');setData(bootstrap.data); }
    return result.data;
  };

  const listUsers=async():Promise<User[]>=>{if(!hasPermission('users.manage'))throw new Error('No tienes permiso para administrar usuarios.');if(MODE==='local')return demoUsers.map(({password:_,...item})=>item);const result=await api('/users');return result.data;};
  const getPermissionCatalog=async():Promise<PermissionCatalog>=>{if(!hasPermission('users.manage'))throw new Error('No tienes permiso para consultar el catálogo de accesos.');if(MODE==='local')return localPermissionCatalog;const result=await api('/permissions');return result.data;};
  const saveUserAccess=async(record:{id?:number;name:string;email:string;password:string;role:Role;active:boolean;permissions:PermissionKey[]}):Promise<User>=>{
    if(!hasPermission('users.manage'))throw new Error('No tienes permiso para administrar usuarios.');if(MODE!=='api')throw new Error('La administración de usuarios requiere el modo API con MariaDB.');
    const result=await api(`/users${record.id?`/${record.id}`:''}`,{method:record.id?'PUT':'POST',body:JSON.stringify(record)});const saved=result.data as User;
    if(saved.id===user?.id){const bootstrap=await api('/bootstrap');setUser(bootstrap.user);setData(bootstrap.data);setCsrf(bootstrap.csrf);}return saved;
  };

  const resetDemo = () => { const fresh = cloneSeed(); setData(fresh); localStorage.setItem(STORAGE_DATA, JSON.stringify(fresh)); };
  const value = useMemo(() => ({ data, user, loading, mode: MODE, login, logout, save, deactivate, bulkSave, uploadDocument, createDocumentLink, legacyRequest, listUsers, getPermissionCatalog, saveUserAccess, resetDemo, hasPermission, canWrite, canDeactivate, canEdit:Boolean(user?.permissions?.some(permission=>permission.endsWith('.write'))),isAdmin:hasPermission('users.manage') }), [data, user, loading,hasPermission,canWrite,canDeactivate]); // eslint-disable-line react-hooks/exhaustive-deps
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

function syncDerivedExpenses<K extends EntityKey>(data: AppData, entity: K, record: EntityRecordMap[K]): AppData {
  if (entity !== 'maintenance' && entity !== 'fuel') return data;
  const item = record as EntityRecordMap['maintenance'] | EntityRecordMap['fuel'];
  const vehicle = data.vehicles.find(row => row.id === item.vehicleId);
  const sourceType = entity as 'maintenance' | 'fuel';
  const existing = data.expenses.find(row => row.sourceType === sourceType && row.sourceId === item.id);
  const isMaintenance = entity === 'maintenance';
  const source = item as EntityRecordMap['maintenance'] & EntityRecordMap['fuel'];
  const expense = {
    id: existing?.id || Math.max(0, ...data.expenses.map(row => row.id)) + 1,
    createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null,
    vehicleId: item.vehicleId,
    date: isMaintenance ? source.serviceDate : source.date,
    project: vehicle?.project || '', category: isMaintenance ? 'Mantenimiento' : 'Combustible',
    supplier: isMaintenance ? source.workshop : source.station,
    description: isMaintenance ? `${source.type}` : `Carga de ${source.liters} L`,
    amount: isMaintenance ? Number(source.cost) : Number(source.amount), invoice: isMaintenance ? source.invoice : '',
    sourceType, sourceId: item.id
  };
  return { ...data, expenses: existing ? data.expenses.map(row => row.id === existing.id ? expense : row) : [...data.expenses, expense] };
}

function recalculateFuelData(data: AppData, vehicleId: number): AppData {
  const ordered = data.fuel.filter(row => row.vehicleId === vehicleId && !row.deletedAt).sort((a,b) => a.date.localeCompare(b.date) || a.odometer - b.odometer);
  let previous: number | null = null;
  const recalculated = new Map<number, EntityRecordMap['fuel']>();
  ordered.forEach(row => {
    const distance = previous === null ? 0 : Math.max(0, row.odometer - previous);
    recalculated.set(row.id, { ...row, distance, efficiency: distance > 0 && row.liters > 0 ? Number((distance / row.liters).toFixed(2)) : null });
    previous = row.odometer;
  });
  const fuelMax = ordered.reduce((max,row) => Math.max(max,row.odometer),0);
  const maintenanceMax = data.maintenance.filter(row => row.vehicleId === vehicleId && !row.deletedAt).reduce((max,row) => Math.max(max,row.mileage),0);
  return { ...data, fuel: data.fuel.map(row => recalculated.get(row.id) || row), vehicles: data.vehicles.map(row => row.id === vehicleId ? { ...row, odometer: Math.max(fuelMax,maintenanceMax,row.odometer) } : row) };
}

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp requiere AppProvider');
  return context;
};

export function roleLabel(role: Role): string {
  return ({ admin: 'Administrador', capture: 'Captura', viewer: 'Consulta' })[role];
}
