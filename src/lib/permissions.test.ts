import { describe, expect, it } from 'vitest';
import { defaultPermissions, hasPermission, localPermissionCatalog, permissionBase } from './permissions';

describe('plantillas y permisos individuales', () => {
  it('mantiene las tres plantillas predeterminadas esperadas', () => {
    expect(defaultPermissions('admin')).toHaveLength(47);
    expect(defaultPermissions('capture')).toHaveLength(30);
    expect(defaultPermissions('viewer')).toHaveLength(17);
    expect(defaultPermissions('capture')).toContain('vehicles.write');
    expect(defaultPermissions('capture')).not.toContain('vehicles.deactivate');
    expect(defaultPermissions('viewer')).toContain('vehicles.view');
    expect(defaultPermissions('viewer')).not.toContain('vehicles.write');
  });

  it('evalúa la selección efectiva guardada en cada usuario', () => {
    const user={id:9,name:'Acceso individual',email:'individual@example.test',role:'viewer' as const,active:true,permissions:['vehicles.view','fuel.write']};
    expect(hasPermission(user,'vehicles.view')).toBe(true);
    expect(hasPermission(user,'fuel.write')).toBe(true);
    expect(hasPermission(user,'operators.view')).toBe(false);
  });

  it('comparte los permisos de cuadrillas con su historial', () => {
    expect(permissionBase('crewMemberships')).toBe('crews');
    expect(localPermissionCatalog.groups.flatMap(group=>group.permissions)).toEqual(
      expect.arrayContaining([expect.objectContaining({key:'users.manage'}),expect.objectContaining({key:'documents.deactivate'})])
    );
  });
});
