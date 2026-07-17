import { ChevronLeft, ChevronRight, Download, FileDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { exportPdf, exportXlsx, type ExportColumn } from '../lib/export';
import { useApp } from '../context/AppContext';
import { toSearchText } from '../lib/utils';

export function Button({ children, variant = 'primary', icon, className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: ReactNode }) {
  return <button className={`button button--${variant} ${className}`} {...props}>{icon}{children}</button>;
}

export function IconButton({ label, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button className="icon-button" aria-label={label} title={label} {...props}>{children}</button>;
}

export function Modal({ open, title, subtitle, onClose, children, wide = false }: { open: boolean; title: string; subtitle?: string; onClose(): void; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return <div className="modal-backdrop" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section className={`modal ${wide ? 'modal--wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <header className="modal__header"><div><h2 id="modal-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div><IconButton label="Cerrar" onClick={onClose}><X size={20} /></IconButton></header>
      <div className="modal__body">{children}</div>
    </section>
  </div>;
}

export function Field({ label, error, hint, required, children, className = '' }: { label: string; error?: string; hint?: string; required?: boolean; children: ReactNode; className?: string }) {
  return <label className={`field ${className}`}><span>{label}{required && <b aria-hidden="true"> *</b>}</span>{children}{error ? <small className="field__error">{error}</small> : hint ? <small>{hint}</small> : null}</label>;
}

export function StatusBadge({ tone, children }: { tone: 'green' | 'yellow' | 'red' | 'blue' | 'gray'; children: ReactNode }) {
  return <span className={`status-badge status-badge--${tone}`}><i />{children}</span>;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return <header className="page-header"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="page-header__actions">{actions}</div>}</header>;
}

export type TableColumn<T> = {
  key: keyof T | string;
  label: string;
  render?: (row: T) => ReactNode;
  export?: (row: T) => string | number;
  sortable?: boolean;
  className?: string;
};

export function DataTable<T extends { id: number }>({ title, rows, columns, searchPlaceholder = 'Buscar…', onRowClick, actions, empty = 'No hay registros para mostrar.', pageSize = 8, filter, selectedFilter = '', onFilterChange }: {
  title: string;
  rows: T[];
  columns: TableColumn<T>[];
  searchPlaceholder?: string;
  onRowClick?: (row: T) => void;
  actions?: (row: T) => ReactNode;
  empty?: string;
  pageSize?: number;
  filter?: Array<{ value: string; label: string }>;
  selectedFilter?: string;
  onFilterChange?: (value: string) => void;
}) {
  const {hasPermission}=useApp();
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => {
    const list = query.trim() ? rows.filter(row => toSearchText(row).includes(query.toLocaleLowerCase('es-MX'))) : [...rows];
    if (sortKey) list.sort((a, b) => String((a as Record<string, unknown>)[sortKey] ?? '').localeCompare(String((b as Record<string, unknown>)[sortKey] ?? ''), 'es-MX', { numeric: true }) * (sortDirection === 'asc' ? 1 : -1));
    return list;
  }, [rows, query, sortKey, sortDirection]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const exportColumns: ExportColumn<T>[] = columns.map(column => ({ key: column.key, label: column.label, format: column.export || (column.render ? row => String((row as Record<string, unknown>)[String(column.key)] ?? '') : undefined) }));
  const sort = (column: TableColumn<T>) => {
    if (column.sortable === false) return;
    if (sortKey === column.key) setSortDirection(current => current === 'asc' ? 'desc' : 'asc'); else { setSortKey(String(column.key)); setSortDirection('asc'); }
  };
  return <section className="data-card">
    <div className="table-toolbar">
      <div className="table-search"><Search size={17} /><input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder={searchPlaceholder} aria-label={searchPlaceholder} /></div>
      <div className="table-toolbar__right">
        {filter && <div className="select-with-icon"><SlidersHorizontal size={16} /><select value={selectedFilter} onChange={event => onFilterChange?.(event.target.value)} aria-label="Filtrar tabla">{filter.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>}
        {hasPermission('reports.export')&&<div className="export-buttons"><IconButton label="Exportar Excel" onClick={() => exportXlsx(title, filtered, exportColumns)}><Download size={17} /></IconButton><IconButton label="Exportar PDF" onClick={() => exportPdf(title, filtered, exportColumns)}><FileDown size={17} /></IconButton></div>}
      </div>
    </div>
    <div className="table-scroll"><table><thead><tr>{columns.map(column => <th key={String(column.key)} className={column.className} onClick={() => sort(column)}>{column.label}{sortKey === column.key && <span className="sort-mark">{sortDirection === 'asc' ? '↑' : '↓'}</span>}</th>)}{actions && <th className="actions-cell">Acciones</th>}</tr></thead>
      <tbody>{visible.length ? visible.map(row => <tr key={row.id} className={onRowClick ? 'clickable' : ''} onClick={() => onRowClick?.(row)}>{columns.map(column => <td key={String(column.key)} className={column.className}>{column.render ? column.render(row) : String((row as Record<string, unknown>)[String(column.key)] ?? '—')}</td>)}{actions && <td className="actions-cell" onClick={event => event.stopPropagation()}>{actions(row)}</td>}</tr>) : <tr><td colSpan={columns.length + (actions ? 1 : 0)}><EmptyState message={empty} compact /></td></tr>}</tbody></table></div>
    <footer className="table-footer"><span>{filtered.length ? `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} de ${filtered.length}` : '0 registros'}</span><div><IconButton label="Página anterior" disabled={safePage === 1} onClick={() => setPage(current => Math.max(1, current - 1))}><ChevronLeft size={17} /></IconButton><span>Página {safePage} de {totalPages}</span><IconButton label="Página siguiente" disabled={safePage === totalPages} onClick={() => setPage(current => Math.min(totalPages, current + 1))}><ChevronRight size={17} /></IconButton></div></footer>
  </section>;
}

export function EmptyState({ message, compact = false }: { message: string; compact?: boolean }) {
  return <div className={`empty-state ${compact ? 'empty-state--compact' : ''}`}><div className="empty-state__icon">MK</div><strong>Sin resultados</strong><p>{message}</p></div>;
}

export function Confirm({ open, title = 'Confirmar baja', message, onCancel, onConfirm }: { open: boolean; title?: string; message: string; onCancel(): void; onConfirm(): void }) {
  return <Modal open={open} title={title} onClose={onCancel}><p className="confirm-message">{message}</p><div className="form-actions"><Button variant="secondary" onClick={onCancel}>Cancelar</Button><Button variant="danger" onClick={onConfirm}>Dar de baja</Button></div></Modal>;
}

export function SectionTitle({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="section-title"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>;
}

export function Toast({ message, tone = 'success', onClose }: { message: string; tone?: 'success' | 'error'; onClose(): void }) {
  return <div className={`toast toast--${tone}`} role="status"><span>{message}</span><button onClick={onClose}><X size={16} /></button></div>;
}
