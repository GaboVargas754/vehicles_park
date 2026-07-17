export type ExportColumn<T> = { key: keyof T | string; label: string; format?: (row: T) => string | number };

const valueOf = <T,>(row: T, column: ExportColumn<T>) => column.format ? column.format(row) : String((row as Record<string, unknown>)[String(column.key)] ?? '');

export async function exportXlsx<T>(title: string, rows: T[], columns: ExportColumn<T>[]): Promise<void> {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.json_to_sheet(rows.map(row => Object.fromEntries(columns.map(column => [column.label, valueOf(row, column)]))));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Reporte');
  XLSX.writeFile(workbook, `${slug(title)}.xlsx`);
}

export async function exportPdf<T>(title: string, rows: T[], columns: ExportColumn<T>[]): Promise<void> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const document = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  document.setTextColor(18, 35, 63);
  document.setFontSize(16);
  document.text(title, 14, 16);
  document.setFontSize(9);
  document.setTextColor(100);
  document.text(`Generado el ${new Date().toLocaleString('es-MX')}`, 14, 22);
  autoTable(document, { startY: 28, head: [columns.map(column => column.label)], body: rows.map(row => columns.map(column => valueOf(row, column))), styles: { fontSize: 7, cellPadding: 2 }, headStyles: { fillColor: [18, 35, 63] }, alternateRowStyles: { fillColor: [238, 245, 255] } });
  document.save(`${slug(title)}.pdf`);
}

const slug = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
