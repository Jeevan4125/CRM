import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Command, Search, X } from 'lucide-react';
import { searchCRM } from '../lib/crmApi';

export function GlobalSearch({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (module: string, id: string) => void }) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const searchQuery = useQuery({
    queryKey: ['global-search', query],
    queryFn: () => searchCRM(query),
    enabled: open && query.trim().length > 0,
    staleTime: 2000,
  });
  const normalized = useMemo(() => Object.entries(searchQuery.data ?? {}).flatMap(([module, items]) => items.map((item) => ({ ...item, module }))), [searchQuery.data]);
  useEffect(() => { if (open) setSelectedIndex(0); }, [open, query]);
  useEffect(() => {
    if (!open) return;
    const handle = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); onClose(); }
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowDown' && normalized.length) { event.preventDefault(); setSelectedIndex((value) => (value + 1) % normalized.length); }
      if (event.key === 'ArrowUp' && normalized.length) { event.preventDefault(); setSelectedIndex((value) => (value - 1 + normalized.length) % normalized.length); }
      if (event.key === 'Enter' && normalized[selectedIndex]) { event.preventDefault(); onSelect(normalized[selectedIndex].module, String(normalized[selectedIndex].id)); }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [normalized, onClose, onSelect, open, selectedIndex]);
  if (!open) return null;
  return <div className="fixed inset-0 z-50 bg-slate-950/40 p-4" onClick={onClose}><div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl" onClick={(event) => event.stopPropagation()}><div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3"><Search size={18} className="text-slate-500" /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search contacts, companies, deals, invoices, products..." className="w-full border-0 bg-transparent text-sm outline-none" /><button type="button" onClick={onClose} className="rounded-lg border border-slate-200 p-1"><X size={15} /></button></div>{query.trim().length === 0 ? <div className="p-4 text-sm text-slate-500">Type to search the CRM.</div> : normalized.length ? <div className="max-h-[420px] overflow-auto p-2">{normalized.map((item, index) => <button key={`${item.module}-${item.id}`} type="button" onClick={() => onSelect(item.module, String(item.id))} className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left ${index === selectedIndex ? 'bg-brand-50' : 'hover:bg-slate-50'}`}><span><span className="block text-[11px] uppercase tracking-[0.16em] text-slate-500">{item.module}</span><span className="mt-1 block text-sm font-medium text-slate-800">{String(item.label ?? item.id)}</span></span><Command size={14} className="text-slate-400" /></button>)}</div> : <div className="p-4 text-sm text-slate-500">No results found.</div>}</div></div>;
}
