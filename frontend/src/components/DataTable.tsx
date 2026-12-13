import React from 'react';
import { Eye, Pencil, Trash2 } from 'lucide-react';

export type Column<T> = {
  key: keyof T;
  label: string;
  render?: (value: T[keyof T], row: T) => React.ReactNode;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  title: string;
  emptyMessage?: string;
  pageNumber: number;
  totalPages: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  onPreview: (row: T) => void;
};

export function DataTable<T extends Record<string, any>>({ columns, rows, title, emptyMessage = 'No records found.', pageNumber, totalPages, pageSize, totalCount, onPageChange, onPageSizeChange, onEdit, onDelete, onPreview }: Props<T>) {
  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <h3 className="mb-3 text-lg font-semibold text-slate-900">{title}</h3>
        <p className="text-sm text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="responsive-data-table overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {columns.map((column) => (
                <th key={String(column.key)} className="border-b border-slate-200 px-4 py-3 font-medium">
                  {column.label}
                </th>
              ))}
              <th className="border-b border-slate-200 px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50">
                {columns.map((column) => {
                  const rawValue = row[column.key];
                  const value = column.render ? column.render(rawValue, row) : rawValue ?? '—';
                  return <td key={String(column.key)} data-label={column.label} className="px-4 py-3 align-top">{value}</td>;
                })}
                <td data-label="Actions" className="whitespace-nowrap px-4 py-3 text-right align-top">
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => onPreview(row)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700" title="Preview record" aria-label="Preview record"><Eye size={16} /></button>
                    <button type="button" onClick={() => onEdit(row)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700" title="Edit record" aria-label="Edit record"><Pencil size={16} /></button>
                    <button type="button" onClick={() => onDelete(row)} className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700" title="Delete record" aria-label="Delete record"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-sm text-slate-600">
        <span>{totalCount} records</span>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2">Rows <select value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))} className="rounded-lg border border-slate-200 bg-white px-2 py-1"><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label>
          <span>Page {pageNumber + 1} of {Math.max(totalPages, 1)}</span>
          <button type="button" disabled={pageNumber === 0} onClick={() => onPageChange(pageNumber - 1)} className="rounded-lg border border-slate-200 px-2 py-1 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
          <button type="button" disabled={pageNumber + 1 >= totalPages} onClick={() => onPageChange(pageNumber + 1)} className="rounded-lg border border-slate-200 px-2 py-1 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}
