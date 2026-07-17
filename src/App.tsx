import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './context/AppContext';
import Shell from './components/Shell';
import { Button, EmptyState } from './components/ui';
import masterKpisIcon from './img/masterkpis-icon.png';

const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Vehicles = lazy(() => import('./pages/Vehicles'));
const VehicleDetail = lazy(() => import('./pages/VehicleDetail'));
const ModulePage = lazy(() => import('./pages/ModulePage'));
const Documents = lazy(() => import('./pages/Documents'));
const Alerts = lazy(() => import('./pages/Alerts'));
const SearchResults = lazy(() => import('./pages/SearchResults'));
const Reports = lazy(() => import('./pages/Reports'));
const Admin = lazy(() => import('./pages/Admin'));
const Audit = lazy(() => import('./pages/Audit'));

function BrandLoader({message}:{message:string}){return <div className="app-loader"><span className="brand-symbol brand-symbol--loader"><img src={masterKpisIcon} alt="MasterKPIs" /></span><span>{message}</span></div>}
function Protected(){const {user,loading}=useApp();if(loading)return <BrandLoader message="Cargando plataforma…"/>;return user?<Shell/>:<Navigate to="/login" replace/>}
function PermissionGate({children,permission,any}:{children:React.ReactNode;permission?:string;any?:string[]}){const {hasPermission}=useApp();const allowed=permission?hasPermission(permission):Boolean(any?.some(hasPermission));return allowed?children:<Navigate to="/sin-acceso" replace/>}
const gate=(permission:string,children:React.ReactNode)=><PermissionGate permission={permission}>{children}</PermissionGate>;
function NotFound(){return <div className="not-found"><EmptyState message="La página que buscas no existe o cambió de ubicación."/><Button variant="secondary" onClick={()=>history.back()}>Regresar</Button></div>}
function NoAccess(){return <div className="not-found"><EmptyState message="Tu usuario no tiene permiso para consultar este módulo."/></div>}

export default function App(){return <Suspense fallback={<BrandLoader message="Cargando módulo…"/>}><Routes><Route path="/login" element={<Login/>}/><Route element={<Protected/>}><Route index element={gate('dashboard.view',<Dashboard/>)}/><Route path="vehiculos" element={gate('vehicles.view',<Vehicles/>)}/><Route path="vehiculos/:id" element={gate('vehicles.view',<VehicleDetail/>)}/><Route path="operadores" element={gate('operators.view',<ModulePage entity="operators"/>)}/><Route path="cuadrillas" element={gate('crews.view',<ModulePage entity="crews"/>)}/><Route path="cuadrillas/historial" element={gate('crews.view',<ModulePage entity="crewMemberships"/>)}/><Route path="asignaciones" element={gate('assignments.view',<ModulePage entity="assignments"/>)}/><Route path="rotulacion" element={gate('branding.view',<ModulePage entity="branding"/>)}/><Route path="equipamiento" element={gate('equipment.view',<ModulePage entity="equipment"/>)}/><Route path="mantenimientos" element={gate('maintenance.view',<ModulePage entity="maintenance"/>)}/><Route path="combustible" element={gate('fuel.view',<ModulePage entity="fuel"/>)}/><Route path="llantas" element={gate('tires.view',<ModulePage entity="tires"/>)}/><Route path="seguros" element={gate('insurance.view',<ModulePage entity="insurance"/>)}/><Route path="verificaciones" element={gate('compliance.view',<ModulePage entity="compliance"/>)}/><Route path="gastos" element={gate('expenses.view',<ModulePage entity="expenses"/>)}/><Route path="documentos" element={gate('documents.view',<Documents/>)}/><Route path="reportes" element={gate('reports.view',<Reports/>)}/><Route path="alertas" element={gate('alerts.view',<Alerts/>)}/><Route path="buscar" element={<PermissionGate any={['vehicles.view','operators.view']}><SearchResults/></PermissionGate>}/><Route path="administracion" element={<PermissionGate any={['users.manage','imports.regular','imports.legacy']}><Admin/></PermissionGate>}/><Route path="auditoria" element={gate('audit.view',<Audit/>)}/><Route path="sin-acceso" element={<NoAccess/>}/><Route path="*" element={<NotFound/>}/></Route></Routes></Suspense>}
