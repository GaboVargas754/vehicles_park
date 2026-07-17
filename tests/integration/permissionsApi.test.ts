import { describe, expect, it } from 'vitest';

const apiUrl=process.env.PERMISSIONS_API_URL?.replace(/\/$/,'');
const adminEmail=process.env.PERMISSIONS_API_EMAIL;
const adminPassword=process.env.PERMISSIONS_API_PASSWORD;

class ApiClient{
  cookie='';csrf='';
  async raw(path:string,init:RequestInit={}){
    const headers=new Headers(init.headers);
    if(init.body)headers.set('Content-Type','application/json');
    if(this.cookie)headers.set('Cookie',this.cookie);
    if(this.csrf)headers.set('X-CSRF-Token',this.csrf);
    const response=await fetch(`${apiUrl}${path}`,{...init,headers});
    const setCookie=response.headers.get('set-cookie');if(setCookie)this.cookie=setCookie.split(';',1)[0];
    const text=await response.text();const payload=text?JSON.parse(text):null;
    if(payload?.csrf)this.csrf=payload.csrf;
    return {response,payload};
  }
  async request<T>(path:string,init:RequestInit={}){
    const result=await this.raw(path,init);
    if(!result.response.ok)throw new Error(`${init.method||'GET'} ${path}: ${result.response.status} ${JSON.stringify(result.payload)}`);
    return result.payload as T;
  }
  async login(email:string,password:string){return this.request<{user:{id:number;permissions:string[]};csrf:string}>('/auth/login',{method:'POST',body:JSON.stringify({email,password})});}
}

describe.skipIf(!apiUrl)('permisos individuales de la API',()=>{
  it('importa un rol, guarda excepciones individuales y las hace cumplir en servidor',async()=>{
    if(!adminEmail||!adminPassword)throw new Error('Define PERMISSIONS_API_EMAIL y PERMISSIONS_API_PASSWORD.');
    const admin=new ApiClient();const adminSession=await admin.login(adminEmail,adminPassword);
    const catalog=await admin.request<{data:{roleDefaults:Record<string,string[]>}}>('/permissions');
    expect(catalog.data.roleDefaults.admin).toContain('users.manage');
    expect(catalog.data.roleDefaults.capture).toContain('vehicles.write');
    expect(catalog.data.roleDefaults.capture).not.toContain('vehicles.deactivate');

    const suffix=Date.now();const email=`permisos-${suffix}@example.test`;const password='Permisos2026!';
    const chosen=['dashboard.view','vehicles.view','vehicles.write'];
    const created=await admin.request<{data:{id:number;role:string;permissions:string[]}}>('/users',{method:'POST',body:JSON.stringify({name:'Prueba permisos',email,password,role:'capture',active:true,permissions:chosen})});
    expect(created.data.role).toBe('capture');
    expect(created.data.permissions).toEqual(chosen);

    const limited=new ApiClient();await limited.login(email,password);
    const bootstrap=await limited.request<{data:Record<string,unknown[]>;user:{permissions:string[]}}>('/bootstrap');
    expect(bootstrap.user.permissions).toEqual(chosen);
    expect(Array.isArray(bootstrap.data.vehicles)).toBe(true);
    expect(bootstrap.data.operators).toEqual([]);
    expect((await limited.raw('/operators')).response.status).toBe(403);

    const vehicle=await limited.request<{data:{id:number;assetCode:string}}>('/vehicles',{method:'POST',body:JSON.stringify({economicNumber:`PERM-${suffix}`,plates:'',vin:'',vehicleType:'pickup',plateState:'',sticker:'',brand:'Prueba',model:'Permisos',year:2026,color:'Blanco',engine:'N/A',serial:'N/A',fuelType:'Gasolina',expectedEfficiency:0,company:'Pruebas',project:'Pruebas',city:'Ciudad de México',state:'CDMX',responsible:'Prueba permisos',status:'active',odometer:0,gpsInstalled:false,gpsProvider:'',gpsDeviceId:'',gpsUrl:'',observations:'Registro de prueba de autorización',maintenanceIntervalMonths:6,maintenanceIntervalKm:10000,validationStatus:'validated'})});
    expect(vehicle.data.assetCode).toMatch(/^VP-/);
    expect((await limited.raw(`/vehicles/${vehicle.data.id}`,{method:'DELETE'})).response.status).toBe(403);

    const granted=[...chosen,'vehicles.deactivate'];
    const updated=await admin.request<{data:{permissions:string[]}}>(`/users/${created.data.id}`,{method:'PUT',body:JSON.stringify({role:'capture',active:true,permissions:granted})});
    expect(updated.data.permissions).toEqual(granted);
    expect((await limited.raw(`/vehicles/${vehicle.data.id}`,{method:'DELETE'})).response.status).toBe(204);

    const selfLockout=await admin.raw(`/users/${adminSession.user.id}`,{method:'PUT',body:JSON.stringify({role:'admin',active:true,permissions:adminSession.user.permissions.filter(permission=>permission!=='users.manage')})});
    expect(selfLockout.response.status).toBe(422);
    expect(selfLockout.payload.error.code).toBe('self_lockout');
  },30_000);
});
