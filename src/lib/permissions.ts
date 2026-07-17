import type { EntityKey, PermissionCatalog, PermissionKey, Role, User } from '../types';

const system=[
  ['dashboard.view','Ver dashboard',['capture','viewer']],['alerts.view','Ver alertas',['capture','viewer']],
  ['reports.view','Ver reportes',['capture','viewer']],['reports.export','Exportar Excel y PDF',['capture','viewer']],
  ['imports.regular','Importar plantillas por módulo',[]],['imports.legacy','Migrar la base vehicular completa',[]],
  ['audit.view','Consultar auditoría',[]],['users.manage','Administrar usuarios y permisos',[]]
] as const;
const modules:Record<string,string>={vehicles:'Vehículos',operators:'Personal',crews:'Cuadrillas',assignments:'Asignaciones',maintenance:'Mantenimientos',fuel:'Combustible',tires:'Llantas',insurance:'Seguros',compliance:'Verificaciones',expenses:'Gastos',documents:'Expediente digital',branding:'Rotulación',equipment:'Equipamiento'};

export const localPermissionCatalog:PermissionCatalog={groups:[
  {key:'system',label:'Sistema y análisis',permissions:system.map(([key,label])=>({key,label}))},
  ...Object.entries(modules).map(([key,label])=>({key,label,permissions:[{key:`${key}.view`,label:'Consultar'},{key:`${key}.write`,label:'Crear y modificar'},{key:`${key}.deactivate`,label:'Dar de baja'}]}))
],roleDefaults:{admin:[],capture:[],viewer:[]}};
const all=localPermissionCatalog.groups.flatMap(group=>group.permissions.map(permission=>permission.key));
localPermissionCatalog.roleDefaults.admin=[...all];
localPermissionCatalog.roleDefaults.capture=[...system.filter(([, ,roles])=>roles.includes('capture' as never)).map(([key])=>key),...Object.keys(modules).flatMap(key=>[`${key}.view`,`${key}.write`])];
localPermissionCatalog.roleDefaults.viewer=[...system.filter(([, ,roles])=>roles.includes('viewer' as never)).map(([key])=>key),...Object.keys(modules).map(key=>`${key}.view`)];

export const defaultPermissions=(role:Role):PermissionKey[]=>[...localPermissionCatalog.roleDefaults[role]];
export const hasPermission=(user:User|null|undefined,key:PermissionKey)=>Boolean(user?.permissions?.includes(key));
export const permissionBase=(entity:EntityKey)=>entity==='crewMemberships'?'crews':entity;
