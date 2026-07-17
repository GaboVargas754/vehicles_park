import * as XLSX from 'xlsx';

export type LegacyCandidateKind = 'vehicle'|'person'|'crew'|'crewMembership'|'assignment'|'maintenance'|'insurance'|'compliance'|'document'|'branding'|'equipment';
export type LegacyIssue = { severity:'warning'|'error'; code:string; message:string };
export type LegacyCandidate = { key:string;kind:LegacyCandidateKind;sourceSheet:string;sourceRow:number;data:Record<string,unknown>;issues:LegacyIssue[] };
export type LegacyParseResult = { fileName:string;snapshotDate:string;summary:Record<string,number>;candidates:LegacyCandidate[] };

const LEGACY_CSV_FORMAT='masterkpis-vehicle-park-v1';
const candidateKinds=new Set<LegacyCandidateKind>(['vehicle','person','crew','crewMembership','assignment','maintenance','insurance','compliance','document','branding','equipment']);

const normalize = (value: unknown) => String(value ?? '').trim().replace(/\s+/g,' ').toLocaleUpperCase('es-MX');
const clean = (value: unknown) => String(value ?? '').trim().replace(/\s+/g,' ');
const slug = (value: unknown) => normalize(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]+/g,'-').replace(/(^-|-$)/g,'').slice(0,120);
const looksVin = (value: unknown) => /^[A-HJ-NPR-Z0-9]{17}$/i.test(clean(value));
const looksVinShaped = (value: unknown) => /^[A-Z0-9]{17}$/i.test(clean(value));
const asNumber = (value: unknown) => { const parsed=Number(String(value??'').replace(/[$,\s]/g,''));return Number.isFinite(parsed)?parsed:0; };
const addMonths = (date:string,months:number) => { if(!date)return '';const value=new Date(`${date}T12:00:00`);value.setMonth(value.getMonth()+months);return value.toISOString().slice(0,10); };

function isoDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0,10);
  if (typeof value === 'number' && value > 20000 && value < 100000) { const parsed=XLSX.SSF.parse_date_code(value);if(parsed)return `${parsed.y}-${String(parsed.m).padStart(2,'0')}-${String(parsed.d).padStart(2,'0')}`; }
  const text=clean(value);if(/^\d{4}-\d{2}-\d{2}/.test(text))return text.slice(0,10);
  const parsed=new Date(text);return text&&/^\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}$/.test(text)&&!Number.isNaN(parsed.getTime())?parsed.toISOString().slice(0,10):'';
}

function vehicleType(brand:string,model:string,verification:string): string {
  const value=normalize(`${brand} ${model} ${verification}`);
  if(/VENTO|ITALI[KC]A|MOTOCICLETA/.test(value))return 'motorcycle';
  if(/KANGOO|HIACE|VAN/.test(value))return 'van';
  if(/SAVEIRO|SAV|TORNADO|RANGER|SILVERADO/.test(value))return 'pickup';
  return 'car';
}

function canonicalBrand(value:string):string { const key=normalize(value);return ({ITALICA:'Italika',ITALIKA:'Italika',HYUNDAY:'Hyundai'} as Record<string,string>)[key]||clean(value); }
function canonicalInsurer(value:string):string { const key=normalize(value).replace(/Á/g,'A');if(key.includes('QUALITAS'))return 'Quálitas';if(key.includes('CHUBB'))return 'Chubb';if(key==='MAFRE')return 'Mapfre';return clean(value); }
function canonicalService(value:string):string { return /^(SERVCIO|SEREVICIO|SERVICIO)$/.test(normalize(value))?'Servicio':clean(value); }

function urlAt(sheet:XLSX.WorkSheet,row:number,column:number):string {
  const cell=sheet[XLSX.utils.encode_cell({r:row,c:column})];const target=cell?.l?.Target;const value=clean(cell?.v);
  return clean(target||(/^https?:\/\//i.test(value)?value:''));
}

function formulaAt(sheet:XLSX.WorkSheet,row:number,column:number):string {
  return clean(sheet[XLSX.utils.encode_cell({r:row,c:column})]?.f);
}

export function parseLegacyVehiclePark(buffer:ArrayBuffer,fileName:string,snapshotDate:string):LegacyParseResult {
  const book=XLSX.read(buffer,{cellDates:true,cellFormula:true,cellText:true});
  const summaryName=book.SheetNames.find(name=>normalize(name)==='RESUMEN');
  if(!summaryName)throw new Error('No se encontró la hoja RESUMEN.');
  const sheet=book.Sheets[summaryName];const rows=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:'',raw:true});
  if(normalize(rows[3]?.[11])!=='PLACAS')throw new Error('La hoja RESUMEN no contiene los encabezados esperados en la fila 4.');
  const candidates=new Map<string,LegacyCandidate>();const plateMap=new Map<string,string>();const vehicleCrewMap=new Map<string,string>();let discardedRows=0;let formulaWarnings=0;let hyperlinkCount=0;
  for(let row=4;row<rows.length;row++)for(const column of [32,33])if(formulaAt(sheet,row,column))formulaWarnings++;
  const put=(candidate:LegacyCandidate)=>{const existing=candidates.get(candidate.key);if(existing){existing.issues.push(...candidate.issues.filter(issue=>!existing.issues.some(current=>current.code===issue.code&&current.message===issue.message)));return existing;}candidates.set(candidate.key,candidate);return candidate;};
  const issue=(severity:'warning'|'error',code:string,message:string):LegacyIssue=>({severity,code,message});
  const person=(name:string,role:'leader'|'coordinator',project:string,row:number,licenseValue:unknown='')=>{
    if(!clean(name))return '';
    const key=`person:${role}:${slug(name)}`;const date=isoDate(licenseValue);const permanent=normalize(licenseValue)==='PERMANENTE';
    const candidate=put({key,kind:'person',sourceSheet:summaryName,sourceRow:row+1,data:{name:clean(name),role,position:role==='leader'?'Líder':'Coordinador',project:clean(project),phone:'',licenseNumber:'',licenseExpiry:date,licenseValidityType:role==='leader'?(permanent?'permanent':date?'fixed':'unknown'):'unknown',status:'active'},issues:[]});
    if(role==='leader'&&!date&&!permanent)candidate.issues.push(issue('warning','license_unknown','La vigencia de licencia no es una fecha ni indica que sea permanente.'));
    return key;
  };
  const externalDocument=(key:string,row:number,ownerType:string,ownerKey:string,vehicleKey:string,category:string,url:string,name:string)=>{
    if(!url)return;hyperlinkCount++;put({key,kind:'document',sourceSheet:summaryName,sourceRow:row+1,data:{ownerType,ownerKey,vehicleKey,category,externalUrl:url,name},issues:[]});
  };

  for(let r=4;r<rows.length;r++){
    const row=rows[r]||[];const header=normalize(row[11])==='PLACAS'||normalize(row[0])==='EMPRESA';
    if(header){discardedRows++;continue;}
    const company=clean(row[0]),city=clean(row[1]),project=clean(row[2]),coordinatorName=clean(row[3]),leaderName=clean(row[4]);
    const licenseLink=urlAt(sheet,r,6),responsivaLink=urlAt(sheet,r,9);const plateRaw=clean(row[11]),vinRaw=clean(row[16]);const brandRaw=clean(row[13]),brand=canonicalBrand(brandRaw),model=clean(row[14]);
    const placeholderModel=/^(0|-|N\/?A|SIN DATO)$/.test(normalize(model));const assetLike=Boolean(plateRaw||vinRaw||brand||(model&&!placeholderModel));if(!assetLike){if(row.some(value=>clean(value)))discardedRows++;continue;}
    const leaderKey=person(leaderName,'leader',project,r,row[5]);const coordinatorKey=person(coordinatorName,'coordinator',project,r);
    const vehicleKey=`vehicle:${r+1}`;const movedVin=looksVinShaped(plateRaw)&&!looksVin(vinRaw);const plates=movedVin?'':plateRaw;const vin=looksVin(vinRaw)?vinRaw:movedVin?plateRaw:vinRaw;
    const intervalKm=Math.max(0,asNumber(row[31]))||10000;const lastServiceMileage=asNumber(row[29]);const currentMileage=asNumber(row[30]);const odometer=Math.max(0,currentMileage,lastServiceMileage);const verification=clean(row[21]);
    const status=/PERDIDA TOTAL|PÉRDIDA TOTAL/.test(normalize(project))?'out_of_service':/SPARE|SPERE|SPEAR/.test(normalize(project))?'detained':'active';
    const vehicleIssues:LegacyIssue[]=[issue('warning','status_derived','El estatus operativo fue inferido y debe confirmarse.')];
    if(movedVin)vehicleIssues.push(issue('warning','shifted_vin','Se detectó un VIN en la columna PLACAS; se propuso moverlo a VIN.'));
    if(!plates)vehicleIssues.push(issue('warning','plates_missing','La unidad no tiene placas confirmadas.'));
    if(!vin)vehicleIssues.push(issue('warning','vin_missing','La unidad no tiene VIN confirmado.'));
    if(!company)vehicleIssues.push(issue('warning','company_missing','La empresa no está informada.'));
    if(!brand||!model||!asNumber(row[15]))vehicleIssues.push(issue('warning','vehicle_identity_incomplete','Marca, modelo o año están incompletos.'));
    if(brand!==brandRaw)vehicleIssues.push(issue('warning','brand_normalized',`Se propone normalizar la marca “${brandRaw}” como “${brand}”.`));
    const canonicalCity=/^CDMX( NORTE| SUR)?$/.test(normalize(city))?'Ciudad de México':city;if(canonicalCity!==city)vehicleIssues.push(issue('warning','city_normalized',`Se propone separar la ciudad “${city}” como Ciudad de México y conservar la zona en la cuadrilla.`));
    if(!clean(row[17])&&movedVin)vehicleIssues.push(issue('warning','shifted_row','La fila presenta indicios de columnas desplazadas y requiere revisión completa.'));
    if((formulaAt(sheet,r,32)||formulaAt(sheet,r,33))&&!isoDate(row[28]))vehicleIssues.push(issue('warning','orphan_formula','La fila contiene una fórmula de mantenimiento sin un último servicio válido; no se importará.'));
    const vehicleCandidate=put({key:vehicleKey,kind:'vehicle',sourceSheet:summaryName,sourceRow:r+1,data:{economicNumber:'',plates,vin,vehicleType:vehicleType(brand,model,verification),plateState:clean(row[12]),sticker:clean(row[23]),brand,model,year:asNumber(row[15]),color:'',engine:clean(row[17]),serial:vinRaw,fuelType:'',expectedEfficiency:0,company,project,city:canonicalCity,state:'',responsible:leaderName||coordinatorName,status,odometer,gpsInstalled:Boolean(clean(row[18])&&!/^-|SIN GPS/.test(normalize(row[18]))),gpsProvider:/HERMES/.test(normalize(row[18]))?'HERMES':'',gpsDeviceId:clean(row[18]).replace(/\s*\(.*$/,''),gpsUrl:'',observations:[clean(row[43]),clean(row[47])].filter(Boolean).join(' · '),maintenanceIntervalMonths:6,maintenanceIntervalKm:intervalKm,validationStatus:'draft'},issues:vehicleIssues});
    if(plates)plateMap.set(normalize(plates),vehicleKey);
    const crewNumber=clean(row[8]);let crewKey='';
    if(crewNumber){crewKey=`crew:${slug(crewNumber)}:${slug(project)}`;const existingCrew=candidates.get(crewKey);const crewCandidate=put({key:crewKey,kind:'crew',sourceSheet:summaryName,sourceRow:r+1,data:{number:crewNumber,concept:'',project,zone:/NORTE/.test(normalize(city))?'Norte':/SUR/.test(normalize(city))?'Sur':city,leaderKey,coordinatorKey,status:'active'},issues:[]});if(existingCrew&&leaderKey&&existingCrew.data.leaderKey!==leaderKey)crewCandidate.issues.push(issue('warning','multiple_crew_leaders','La misma cuadrilla aparece con más de un líder; revisa la vigencia de sus integrantes.'));vehicleCrewMap.set(vehicleKey,crewKey);if(leaderKey)put({key:`crewMembership:${slug(crewKey).slice(0,60)}:${slug(leaderKey).slice(0,60)}:leader`,kind:'crewMembership',sourceSheet:summaryName,sourceRow:r+1,data:{crewKey,personKey:leaderKey,role:'leader',startDate:snapshotDate,endDate:'',baseline:true,observations:'Línea base; fecha histórica no disponible.'},issues:[]});if(coordinatorKey)put({key:`crewMembership:${slug(crewKey).slice(0,60)}:${slug(coordinatorKey).slice(0,60)}:coordinator`,kind:'crewMembership',sourceSheet:summaryName,sourceRow:r+1,data:{crewKey,personKey:coordinatorKey,role:'coordinator',startDate:snapshotDate,endDate:'',baseline:true,observations:'Línea base; fecha histórica no disponible.'},issues:[]});}
    let assignmentKey='';if(leaderKey){assignmentKey=`assignment:${r+1}`;put({key:assignmentKey,kind:'assignment',sourceSheet:summaryName,sourceRow:r+1,data:{vehicleKey,personKey:leaderKey,crewKey,project,deliveryDate:snapshotDate,returnDate:'',observations:'Línea base importada; fecha histórica de entrega no disponible.',baseline:true},issues:[issue('warning','baseline_date','La fecha de corte se usará como inicio de la línea base.')]});}
    if(licenseLink){if(leaderKey)externalDocument(`document:license:${r+1}`,r,'person',leaderKey,'','Licencia',licenseLink,`Licencia · ${leaderName}`);else vehicleCandidate.issues.push(issue('warning','orphan_license_link','La fila contiene un enlace de licencia sin líder asociado; el enlace no se importará.'));}
    if(responsivaLink&&assignmentKey)externalDocument(`document:responsiva:${r+1}`,r,'assignment',assignmentKey,vehicleKey,'Responsiva',responsivaLink,`Responsiva · ${plates||vehicleKey}`);

    const lastService=isoDate(row[28]);if(lastService){const dateFormula=formulaAt(sheet,r,32),kmFormula=formulaAt(sheet,r,33);const serviceMileage=Math.max(0,lastServiceMileage);let nextDate=isoDate(row[32]);let nextMileage=Math.max(0,asNumber(row[33]));const maintenanceIssues:LegacyIssue[]=[];
      if(dateFormula){nextDate=addMonths(lastService,6);maintenanceIssues.push(issue('warning','formula_ignored',`Se ignoró la fórmula de próxima fecha (${dateFormula}) y se sugiere un intervalo de 6 meses.`));}
      if(lastServiceMileage<0){nextMileage=odometer+intervalKm;maintenanceIssues.push(issue('warning','negative_mileage_ignored','El kilometraje de último servicio era negativo; se conservará como desconocido y el próximo servicio se calculará desde el odómetro actual.'));}
      else if(kmFormula){nextMileage=serviceMileage+intervalKm;maintenanceIssues.push(issue('warning','formula_ignored_km',`Se ignoró la fórmula de kilometraje (${kmFormula}) y se aplicó el intervalo de la unidad.`));}
      if(!nextDate){nextDate=addMonths(lastService,6);maintenanceIssues.push(issue('warning','next_date_suggested','No había próxima fecha; se sugieren 6 meses y requiere confirmación.'));}
      if(!nextMileage)nextMileage=(serviceMileage||odometer)+intervalKm;
      put({key:`maintenance:${r+1}`,kind:'maintenance',sourceSheet:summaryName,sourceRow:r+1,data:{vehicleKey,type:canonicalService(clean(row[35]))||'Servicio',serviceDate:lastService,mileage:serviceMileage,nextDate,nextMileage,workshop:clean(row[46]),invoice:'',cost:Math.max(0,asNumber(row[34])),responsible:leaderName||coordinatorName,notes:[clean(row[43]),clean(row[47])].filter(Boolean).join(' · ')},issues:maintenanceIssues});
    }
    const insurerRaw=clean(row[24]),insurer=canonicalInsurer(insurerRaw),policy=clean(row[25]),insuranceExpiry=isoDate(row[26]);let insuranceKey='';if(insurer&&policy&&insuranceExpiry){const insuranceIssues=[issue('warning','insurance_details_missing','Cobertura, deducible, inicio y prima no existen en el libro.')];if(insurer!==insurerRaw)insuranceIssues.push(issue('warning','insurer_normalized',`Se propone normalizar “${insurerRaw}” como “${insurer}”.`));insuranceKey=`insurance:${r+1}`;put({key:insuranceKey,kind:'insurance',sourceSheet:summaryName,sourceRow:r+1,data:{vehicleKey,insurer,policy,coverage:'',deductible:0,startDate:'',expiryDate:insuranceExpiry,premium:0},issues:insuranceIssues});}
    externalDocument(`document:policy:${r+1}`,r,insuranceKey?'insurance':'vehicle',insuranceKey||vehicleKey,vehicleKey,'Póliza',urlAt(sheet,r,27),`Póliza · ${policy||plates}`);
    const cardExpiry=isoDate(row[20]);let cardKey='';if(cardExpiry){cardKey=`compliance:card:${r+1}`;put({key:cardKey,kind:'compliance',sourceSheet:summaryName,sourceRow:r+1,data:{vehicleKey,type:'registration_card',folio:'',issueDate:'',expiryDate:cardExpiry,cost:0,status:'completed'},issues:[]});}
    externalDocument(`document:card:${r+1}`,r,cardKey?'compliance':'vehicle',cardKey||vehicleKey,vehicleKey,'Tarjeta de circulación',urlAt(sheet,r,19),`Tarjeta · ${plates}`);
    const verificationExpiry=isoDate(row[21]);let verificationKey='';if(verificationExpiry){verificationKey=`compliance:verification:${r+1}`;put({key:verificationKey,kind:'compliance',sourceSheet:summaryName,sourceRow:r+1,data:{vehicleKey,type:'verification',folio:'',issueDate:'',expiryDate:verificationExpiry,cost:0,status:'completed'},issues:[]});}
    externalDocument(`document:verification:${r+1}`,r,verificationKey?'compliance':'vehicle',verificationKey||vehicleKey,vehicleKey,'Certificado de verificación',urlAt(sheet,r,22),`Verificación · ${plates}`);
    const brandingValue=clean(row[36]);if(brandingValue){const value=normalize(brandingValue);const brandingStatus=/ROTULADO|^OK$/.test(value)?'completed':/REPROGRAM/.test(value)?'rescheduled':/PROGRAMAD/.test(value)?'scheduled':'pending';put({key:`branding:summary:${r+1}`,kind:'branding',sourceSheet:summaryName,sourceRow:r+1,data:{vehicleKey,crewKey,scheduledDate:isoDate(row[37]),zone:/NORTE/.test(normalize(city))?'Norte':/SUR/.test(normalize(city))?'Sur':city,missingParts:brandingStatus==='completed'?'':brandingValue,responsible:leaderName,status:brandingStatus,baseline:true,notes:clean(row[37])&&!isoDate(row[37])?clean(row[37]):''},issues:[]});}
    const equipmentColumns:[number,string][]=[[38,'bazooka'],[39,'spare_tire'],[40,'jack'],[41,'wrench'],[42,'reflective'],[47,'grill']];
    for(const [column,item] of equipmentColumns){const value=clean(row[column]);if(!value)continue;const normalized=normalize(value);const status=/^OK$|^SI$/.test(normalized)?'present':/^X$|^NO$|SIN /.test(normalized)?'missing':'damaged';const equipmentIssues:LegacyIssue[]=[];if(status==='damaged'&&!isoDate(row[column]))equipmentIssues.push(issue('warning','equipment_ambiguous','El valor legado no es un estado estándar; se propuso “dañado”.'));put({key:`equipment:${item}:${r+1}`,kind:'equipment',sourceSheet:summaryName,sourceRow:r+1,data:{vehicleKey,inspectionDate:snapshotDate,item,status,commitmentDate:isoDate(row[column]),responsible:leaderName,baseline:true,notes:value},issues:equipmentIssues});}
  }

  const brandingSheetName=book.SheetNames.find(name=>normalize(name).startsWith('ROTULADOS'));
  if(brandingSheetName){const brandingSheet=book.Sheets[brandingSheetName];const brandingRows=XLSX.utils.sheet_to_json<unknown[]>(brandingSheet,{header:1,defval:'',raw:true});for(let r=1;r<brandingRows.length;r++){const row=brandingRows[r]||[];const plate=clean(row[1]);if(!plate)continue;const vehicleKey=plateMap.get(normalize(plate))||'';const issues:LegacyIssue[]=[];if(!vehicleKey)issues.push(issue('error','vehicle_not_found',`La placa ${plate} no existe en RESUMEN.`));const leaderName=clean(row[0]);const concept=clean(row[2]);const crewKey=vehicleCrewMap.get(vehicleKey)||'';put({key:`branding:hidden:${r+1}`,kind:'branding',sourceSheet:brandingSheetName,sourceRow:r+1,data:{vehicleKey,crewKey,scheduledDate:isoDate(row[3]),zone:clean(row[4]),missingParts:clean(row[6]),responsible:leaderName,status:'scheduled',baseline:true,notes:`Concepto legado: ${concept} · Marca legado: ${clean(row[5])}`},issues});}}
  const allCandidates=[...candidates.values()];
  const summary={vehicles:allCandidates.filter(row=>row.kind==='vehicle').length,people:allCandidates.filter(row=>row.kind==='person').length,crews:allCandidates.filter(row=>row.kind==='crew').length,memberships:allCandidates.filter(row=>row.kind==='crewMembership').length,branding:allCandidates.filter(row=>row.kind==='branding').length,documents:allCandidates.filter(row=>row.kind==='document').length,equipment:allCandidates.filter(row=>row.kind==='equipment').length,hyperlinks:hyperlinkCount,formulaWarnings,discardedRows,total:allCandidates.length};
  return {fileName,snapshotDate,summary,candidates:allCandidates};
}

function candidateSummary(candidates:LegacyCandidate[]):Record<string,number>{
  return {vehicles:candidates.filter(row=>row.kind==='vehicle').length,people:candidates.filter(row=>row.kind==='person').length,crews:candidates.filter(row=>row.kind==='crew').length,memberships:candidates.filter(row=>row.kind==='crewMembership').length,branding:candidates.filter(row=>row.kind==='branding').length,documents:candidates.filter(row=>row.kind==='document').length,equipment:candidates.filter(row=>row.kind==='equipment').length,hyperlinks:candidates.filter(row=>row.kind==='document'&&Boolean(row.data.externalUrl)).length,formulaWarnings:candidates.filter(row=>row.issues.some(issue=>issue.code.startsWith('formula_')||issue.code==='orphan_formula')).length,discardedRows:0,total:candidates.length};
}

function spreadsheetValue(value:unknown):string|number|boolean{
  if(typeof value==='number'||typeof value==='boolean')return value;
  const text=String(value??'');
  return /^[=+\-@]/.test(text)?`'${text}`:text;
}

export function exportLegacyMigrationCsv(result:LegacyParseResult):string{
  const dataFields=[...new Set(result.candidates.flatMap(row=>Object.keys(row.data)))].sort((a,b)=>a.localeCompare(b,'es'));
  const fixed=['format','snapshotDate','originalFile','candidateKey','kind','sourceSheet','sourceRow','issueSeverity','issueCodes','issueMessages','dataJson','issuesJson'];
  const records=result.candidates.map((candidate,index)=>{
    const row:Record<string,string|number|boolean>={format:LEGACY_CSV_FORMAT,snapshotDate:result.snapshotDate,originalFile:result.fileName,candidateKey:candidate.key,kind:candidate.kind,sourceSheet:candidate.sourceSheet,sourceRow:candidate.sourceRow,issueSeverity:candidate.issues.some(issue=>issue.severity==='error')?'error':candidate.issues.length?'warning':'',issueCodes:candidate.issues.map(issue=>issue.code).join(' | '),issueMessages:candidate.issues.map(issue=>issue.message).join(' | '),dataJson:JSON.stringify(candidate.data),issuesJson:JSON.stringify(candidate.issues)};
    if(index===0)row.summaryJson=JSON.stringify(result.summary);
    for(const field of dataFields)row[`data.${field}`]=spreadsheetValue(candidate.data[field]);
    return row;
  });
  const header=[...fixed,'summaryJson',...dataFields.map(field=>`data.${field}`)];
  const sheet=XLSX.utils.json_to_sheet(records,{header});
  return `\uFEFF${XLSX.utils.sheet_to_csv(sheet,{FS:',',RS:'\r\n',forceQuotes:true})}`;
}

export function parseLegacyMigrationCsv(buffer:ArrayBuffer,fileName:string):LegacyParseResult{
  const book=XLSX.read(buffer,{type:'array',raw:true,cellText:true});const sheet=book.Sheets[book.SheetNames[0]];
  if(!sheet)throw new Error('El CSV de migración está vacío.');
  const rows=XLSX.utils.sheet_to_json<Record<string,unknown>>(sheet,{defval:'',raw:true});
  if(!rows.length||clean(rows[0].format)!==LEGACY_CSV_FORMAT)throw new Error('El CSV no corresponde al formato consolidado de MasterKPIs Vehicle Park.');
  const snapshotDate=clean(rows[0].snapshotDate);if(!/^\d{4}-\d{2}-\d{2}$/.test(snapshotDate))throw new Error('El CSV no contiene una fecha de corte válida.');
  const candidates:LegacyCandidate[]=rows.map((row,index)=>{
    if(clean(row.format)!==LEGACY_CSV_FORMAT)throw new Error(`Fila ${index+2}: versión de formato inválida.`);
    const kind=clean(row.kind) as LegacyCandidateKind;if(!candidateKinds.has(kind))throw new Error(`Fila ${index+2}: tipo de candidato inválido.`);
    let data:Record<string,unknown>;let issues:LegacyIssue[];
    try{data=JSON.parse(String(row.dataJson??'').trim());issues=JSON.parse(String(row.issuesJson??'').trim()||'[]');}catch{throw new Error(`Fila ${index+2}: los datos estructurados no contienen JSON válido.`);}
    if(!data||Array.isArray(data)||typeof data!=='object'||!Array.isArray(issues))throw new Error(`Fila ${index+2}: estructura de datos inválida.`);
    if(!issues.every(issue=>issue&&['warning','error'].includes(issue.severity)&&typeof issue.code==='string'&&typeof issue.message==='string'))throw new Error(`Fila ${index+2}: estructura de incidencias inválida.`);
    const key=clean(row.candidateKey);if(!key)throw new Error(`Fila ${index+2}: falta la clave del candidato.`);
    return {key,kind,sourceSheet:String(row.sourceSheet??''),sourceRow:Math.max(0,Number(row.sourceRow)||0),data,issues};
  });
  if(new Set(candidates.map(row=>row.key)).size!==candidates.length)throw new Error('El CSV contiene claves de candidato duplicadas.');
  let summary=candidateSummary(candidates);const summaryCell=rows.find(row=>String(row.summaryJson??'').trim())?.summaryJson;
  if(summaryCell)try{const parsed=JSON.parse(String(summaryCell).trim());if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))summary=Object.fromEntries(Object.entries(parsed).filter(([,value])=>typeof value==='number')) as Record<string,number>;}catch{throw new Error('El resumen del CSV no contiene JSON válido.');}
  summary.total=candidates.length;
  return {fileName,snapshotDate,summary,candidates};
}
