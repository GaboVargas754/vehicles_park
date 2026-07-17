import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseLegacyMigrationCsv, parseLegacyVehiclePark } from '../../src/lib/legacyImport';

const apiUrl = process.env.LEGACY_API_URL?.replace(/\/$/, '');
const fixture = resolve(process.env.LEGACY_FIXTURE || 'examples/Copia_de_BASE_PARQUE_VEHICULARcopia_de_Project_Manager_Oct_14_175033.xlsx');

describe.skipIf(!apiUrl)('importación transaccional del parque vehicular', () => {
  it('crea, valida y confirma un lote generado desde el libro legado real', async () => {
    const email = process.env.LEGACY_API_EMAIL;
    const password = process.env.LEGACY_API_PASSWORD;
    if (!email || !password) throw new Error('Define LEGACY_API_EMAIL y LEGACY_API_PASSWORD.');

    let cookie = '';
    let csrf = '';
    const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
      const headers = new Headers(init.headers);
      if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
      if (cookie) headers.set('Cookie', cookie);
      if (csrf) headers.set('X-CSRF-Token', csrf);
      const response = await fetch(`${apiUrl}${path}`, { ...init, headers });
      const setCookie = response.headers.get('set-cookie');
      if (setCookie) cookie = setCookie.split(';', 1)[0];
      const text = await response.text();
      const payload = text ? JSON.parse(text) : null;
      if (!response.ok) throw new Error(`${init.method || 'GET'} ${path}: ${response.status} ${JSON.stringify(payload)}`);
      if (payload?.csrf) csrf = payload.csrf;
      return payload as T;
    };

    const login = await request<{ csrf: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    csrf = login.csrf;

    const file = readFileSync(fixture);
    const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
    const parsed = fixture.toLowerCase().endsWith('.csv')
      ? parseLegacyMigrationCsv(buffer, basename(fixture))
      : parseLegacyVehiclePark(buffer, basename(fixture), process.env.LEGACY_SNAPSHOT_DATE || '2026-07-15');
    expect(parsed.summary.vehicles).toBe(160);
    expect(parsed.summary.formulaWarnings).toBeGreaterThan(0);
    expect(parsed.summary.hyperlinks).toBeGreaterThan(0);

    const created = await request<{ data: { id: number; rows: Array<{ status: string; issues: Array<{ message: string }> }> } }>(
      '/imports/vehicle-park/batches',
      { method: 'POST', body: JSON.stringify(parsed) }
    );
    const batchId = created.data.id;
    const blocked = created.data.rows.filter(row => row.status === 'blocked');
    if (blocked.length) {
      throw new Error(`El lote contiene ${blocked.length} filas bloqueadas: ${blocked.slice(0, 5).map(row => row.issues.map(issue => issue.message).join(' · ')).join(' | ')}`);
    }

    await request(`/imports/vehicle-park/batches/${batchId}/resolve-warnings`, {
      method: 'POST',
      body: JSON.stringify({ resolutionNote: 'Criterios de normalización revisados durante la prueba integral automatizada.' })
    });
    const validated = await request<{ valid: boolean; data: { status: string } }>(`/imports/vehicle-park/batches/${batchId}/validate`, {
      method: 'POST',
      body: '{}'
    });
    expect(validated.valid).toBe(true);
    expect(validated.data.status).toBe('validated');

    const committed = await request<{ data: { status: string; counts: Record<string, number> } }>(`/imports/vehicle-park/batches/${batchId}/commit`, {
      method: 'POST',
      body: '{}'
    });
    expect(committed.data.status).toBe('committed');
    expect(committed.data.counts.committed).toBeGreaterThanOrEqual(parsed.summary.vehicles);

    const bootstrap = await request<{ data: Record<string, unknown[]> }>('/bootstrap');
    expect(bootstrap.data.vehicles).toHaveLength(parsed.summary.vehicles);
    expect(bootstrap.data.branding.length).toBeGreaterThan(0);
    expect(bootstrap.data.equipment.length).toBeGreaterThan(0);
    expect(bootstrap.data.documents.length).toBe(parsed.summary.documents);
  }, 120_000);
});
