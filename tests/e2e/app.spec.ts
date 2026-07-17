import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload();
});

test('un administrador inicia sesión y consulta el dashboard', async ({ page }) => {
  await page.getByRole('button', { name: /Ingresar al sistema/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: /Buenos días/ })).toBeVisible();
  await expect(page.getByText('Vehículos activos')).toBeVisible();
  await expect(page.getByText('Gasto mensual')).toBeVisible();
});

test('la búsqueda global encuentra una unidad por placa', async ({ page }) => {
  await page.getByRole('button', { name: /Ingresar al sistema/ }).click();
  const search = page.getByLabel('Búsqueda global');
  await search.fill('PEH-482-A');
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: /Resultados para/ })).toBeVisible();
  await expect(page.getByText('VP-000001 · Nissan Versa')).toBeVisible();
});

test('el catálogo abre el expediente completo', async ({ page }) => {
  await page.getByRole('button', { name: /Ingresar al sistema/ }).click();
  await page.getByRole('link', { name: 'Vehículos' }).click();
  await page.getByText('VP-000001', { exact: true }).first().click();
  await expect(page.getByRole('heading', { name: /VP-000001 · Nissan Versa/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Combustible' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rotulación' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Equipamiento' })).toBeVisible();
  await expect(page.getByText('GPS conectado')).toBeVisible();
});

test('los nuevos controles operativos están disponibles', async ({ page }) => {
  await page.getByRole('button', { name: /Ingresar al sistema/ }).click();
  await page.getByRole('link', { name: 'Rotulación' }).click();
  await expect(page.getByRole('heading', { name: 'Rotulación' })).toBeVisible();
  await expect(page.getByText('Cofre', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Equipamiento' }).click();
  await expect(page.getByRole('heading', { name: 'Equipamiento' })).toBeVisible();
  await expect(page.getByText('Faltante', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Cuadrillas', exact: true }).click();
  await expect(page.getByText('C-101')).toBeVisible();
});

test('el administrador analiza el CSV consolidado completo', async ({ page }) => {
  await page.getByRole('button', { name: /Ingresar al sistema/ }).click();
  await page.getByRole('link', { name: 'Configuración' }).click();
  await page.getByRole('button', { name: 'Base actual' }).click();
  const modal=page.getByRole('dialog').filter({hasText:'Base Parque Vehicular'});
  await modal.locator('input[type=file]').setInputFiles('examples/MasterKPIs_importacion_completa_2026-07-15.csv');
  await expect(modal.getByText('Unidades')).toBeVisible();
  await expect(modal.getByText('160',{exact:true})).toBeVisible();
  await expect(modal.getByText('2550',{exact:true})).toBeVisible();
  await expect(modal.getByText('Fórmulas ignoradas')).toBeVisible();
  await expect(modal.getByRole('button',{name:'Descargar CSV consolidado'})).toBeVisible();
});
