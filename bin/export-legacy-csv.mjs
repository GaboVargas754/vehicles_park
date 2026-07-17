#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createServer } from 'vite';

const args=process.argv.slice(2);if(args[0]==='--')args.shift();
const input=resolve(args[0]||'examples/Copia_de_BASE_PARQUE_VEHICULARcopia_de_Project_Manager_Oct_14_175033.xlsx');
const snapshotDate=args[2]||new Date().toISOString().slice(0,10);
if(!/^\d{4}-\d{2}-\d{2}$/.test(snapshotDate))throw new Error('La fecha de corte debe usar el formato AAAA-MM-DD.');
const output=resolve(args[1]||`examples/MasterKPIs_importacion_completa_${snapshotDate}.csv`);
const server=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try{
  const {parseLegacyVehiclePark,exportLegacyMigrationCsv}=await server.ssrLoadModule('/src/lib/legacyImport.ts');
  const source=readFileSync(input);const buffer=source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength);
  const result=parseLegacyVehiclePark(buffer,input.split('/').pop(),snapshotDate);const csv=exportLegacyMigrationCsv(result);
  mkdirSync(dirname(output),{recursive:true});writeFileSync(output,csv,'utf8');
  process.stdout.write(`CSV generado: ${output}\nCandidatos: ${result.summary.total}\nVehículos: ${result.summary.vehicles}\nDocumentos: ${result.summary.documents}\n`);
}finally{await server.close();}
