import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { exportLegacyMigrationCsv, parseLegacyMigrationCsv, parseLegacyVehiclePark } from './legacyImport';

const fixture = new URL('../../examples/Copia_de_BASE_PARQUE_VEHICULARcopia_de_Project_Manager_Oct_14_175033.xlsx', import.meta.url);

describe('importador legado del parque vehicular', () => {
  it('reconoce todas las unidades, la hoja oculta y las fórmulas inseguras', () => {
    const source=readFileSync(fixture);const buffer=source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength) as ArrayBuffer;
    const result=parseLegacyVehiclePark(buffer,'base.xlsx','2026-07-15');
    expect(result.summary.vehicles).toBe(160);
    expect(result.candidates.filter(row=>row.kind==='branding'&&row.sourceSheet.trim()==='ROTULADOS AGOSTO')).toHaveLength(26);
    expect(result.summary.formulaWarnings).toBe(70);
    expect(result.summary.hyperlinks).toBeGreaterThan(500);
    expect(result.candidates.filter(row=>row.kind==='vehicle'&&row.issues.some(issue=>issue.code==='shifted_vin'))).toHaveLength(8);
    expect(new Set(result.candidates.map(row=>row.key)).size).toBe(result.candidates.length);
    expect(result.candidates.filter(row=>row.kind==='document').every(row=>Boolean(row.data.ownerKey)&&Boolean(row.data.externalUrl))).toBe(true);
    expect(result.candidates.filter(row=>row.issues.some(issue=>issue.code==='vehicle_not_found'))).toHaveLength(0);
    expect(result.candidates.filter(row=>['person','vehicle','crew','assignment'].includes(row.kind)).every(row=>Boolean(row.data.project))).toBe(true);
    expect(result.candidates.filter(row=>row.kind==='maintenance').every(row=>Number(row.data.mileage)>=0&&Number(row.data.nextMileage)>=0)).toBe(true);
    expect(result.candidates.filter(row=>row.kind==='maintenance'&&row.issues.some(issue=>issue.code==='negative_mileage_ignored'))).toHaveLength(7);
  });

  it('acepta un libro XLSB real con la misma estructura', () => {
    const workbook=XLSX.readFile(fixture.pathname,{cellDates:true});const xlsb=XLSX.write(workbook,{type:'array',bookType:'xlsb'}) as ArrayBuffer;
    const result=parseLegacyVehiclePark(xlsb,'base.xlsb','2026-07-15');
    expect(result.summary.vehicles).toBe(160);
    expect(result.candidates.some(row=>row.kind==='person')).toBe(true);
  });

  it('descarta filas residuales cuyo único supuesto modelo es cero', () => {
    const header=Array(12).fill('');header[11]='PLACAS';const residual=Array(15).fill('');residual[14]=0;
    const workbook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet([['BASE'],[],[],header,residual]),'RESUMEN');
    const buffer=XLSX.write(workbook,{type:'array',bookType:'xlsx'}) as ArrayBuffer;const result=parseLegacyVehiclePark(buffer,'residual.xlsx','2026-07-16');
    expect(result.summary.vehicles).toBe(0);
    expect(result.summary.discardedRows).toBe(1);
  });

  it('no crea documentos de licencia sin una persona propietaria', () => {
    const header=Array(12).fill('');header[11]='PLACAS';const vehicle=Array(18).fill('');vehicle[0]='YOOK';vehicle[1]='Toluca';vehicle[2]='Proyecto TI';vehicle[6]='https://example.com/licencia.pdf';vehicle[11]='ABC-123';vehicle[13]='Marca';vehicle[14]='Modelo';vehicle[15]=2026;vehicle[16]='3VWZZZ1JZXW000001';
    const workbook=XLSX.utils.book_new();const sheet=XLSX.utils.aoa_to_sheet([['BASE'],[],[],header,vehicle]);XLSX.utils.book_append_sheet(workbook,sheet,'RESUMEN');
    const buffer=XLSX.write(workbook,{type:'array',bookType:'xlsx'}) as ArrayBuffer;const result=parseLegacyVehiclePark(buffer,'licencia-huerfana.xlsx','2026-07-16');
    expect(result.candidates.filter(row=>row.kind==='document')).toHaveLength(0);
    expect(result.candidates.find(row=>row.kind==='vehicle')?.issues.some(issue=>issue.code==='orphan_license_link')).toBe(true);
  });

  it('genera un CSV consolidado y lo recupera sin perder entidades ni relaciones', () => {
    const source=readFileSync(fixture);const buffer=source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength) as ArrayBuffer;
    const original=parseLegacyVehiclePark(buffer,'base.xlsx','2026-07-15');const csv=exportLegacyMigrationCsv(original);const encoded=new TextEncoder().encode(csv);const csvBuffer=encoded.buffer.slice(encoded.byteOffset,encoded.byteOffset+encoded.byteLength) as ArrayBuffer;
    const restored=parseLegacyMigrationCsv(csvBuffer,'MasterKPIs_importacion_completa.csv');
    expect(restored.summary).toEqual(original.summary);
    expect(restored.candidates).toEqual(original.candidates);
    expect(restored.candidates).toHaveLength(2550);
    expect(csv).toContain('"candidateKey"');
    expect(csv).toContain('"data.plates"');
  });
});
