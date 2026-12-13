import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpDown, BarChart3, ChevronDown, Columns3, Filter, LayoutGrid, MoreHorizontal, Plus, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { Column } from './DataTable';
import { DataTable } from './DataTable';
import { deleteModuleRecord, fetchModulePage } from '../lib/crmApi';
import { ConfirmDialog } from './ConfirmDialog';

type ModulePageProps = {
  module: string;
  title: string;
  columns: Column<Record<string, any>>[];
};

export function ModulePage({ module, title, columns }: ModulePageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [preview, setPreview] = useState<Record<string, any> | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [viewOptionsOpen, setViewOptionsOpen] = useState(false);
  const [callFilter, setCallFilter] = useState<'all' | 'connected' | 'missed' | 'scheduled'>('all');
  const [callSort, setCallSort] = useState<'date-desc' | 'date-asc' | 'owner' | 'outcome'>('date-desc');
  const [callViewMode, setCallViewMode] = useState<'list' | 'split' | 'analytics'>('list');
  const [callLayoutMode, setCallLayoutMode] = useState<'comfortable' | 'compact'>('comfortable');
  const [productFilter, setProductFilter] = useState<'all' | 'in-stock' | 'low-stock' | 'out-of-stock'>('all');
  const [productSort, setProductSort] = useState<'name' | 'price' | 'stock'>('name');
  const [productViewMode, setProductViewMode] = useState<'list' | 'split' | 'analytics'>('list');
  const [productLayoutMode, setProductLayoutMode] = useState<'comfortable' | 'compact'>('comfortable');
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const { data: result, isLoading: loading, error } = useQuery({
    queryKey: ['module', module, page, pageSize, query],
    queryFn: () => fetchModulePage(module, page, pageSize, query),
  });
  const rows = (result?.data ?? []) as Record<string, any>[];
  const pagination = result ?? { totalCount: 0, totalPages: 0, pageNumber: page, pageSize };
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteModuleRecord(module, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['module', module] });
      if (module === 'payments' || module === 'invoices') {
        queryClient.invalidateQueries({ queryKey: ['module', 'payments'] });
        queryClient.invalidateQueries({ queryKey: ['module', 'invoices'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['reports-dashboard'] });
      }
      setDeleteId(null);
      navigate(`${location.pathname}${location.search}`, { replace: true, state: { toast: 'Record deleted successfully.' } });
    },
  });

  function editRecord(row: Record<string, any>) {
    navigate(`/modules/${module}/${row.id}/edit`, { state: { returnTo: `${location.pathname}${location.search}` } });
  }

  function deleteRecord(row: Record<string, any>) {
    if (!row.id) return;
    setDeleteId(String(row.id));
  }

  function previewRecord(row: Record<string, any>) {
    if (row.id) {
      navigate(`/crm/${module}/${row.id}`);
      return;
    }
    setPreview(row);
  }

  function updateQuery(value: string) {
    setQuery(value);
    setPage(0);
  }

  const tableColumns = useMemo(() => columns, [columns]);
  const singularTitle = title === 'Companies' ? 'Company' : title.endsWith('s') ? title.slice(0, -1) : title;
  const getNewRoute = (currentModule: string) => currentModule === 'leads'
    ? '/crm/leads/new'
    : currentModule === 'contacts'
      ? '/crm/contacts/new'
      : currentModule === 'deals'
        ? '/crm/deals/new'
        : ['products', 'quotes', 'invoices', 'payments'].includes(currentModule)
          ? `/crm/${currentModule}/new`
          : `/modules/${currentModule}/new`;

  const sortedRows = useMemo(() => {
    const safeRows = [...rows];
    if (module !== 'calls') return safeRows;
    return safeRows.sort((left, right) => {
      const leftDate = String(left.callDate ?? left.date ?? '').trim();
      const rightDate = String(right.callDate ?? right.date ?? '').trim();
      if (callSort === 'date-desc') return rightDate.localeCompare(leftDate);
      if (callSort === 'date-asc') return leftDate.localeCompare(rightDate);
      if (callSort === 'owner') return String(left.owner ?? '').localeCompare(String(right.owner ?? ''));
      return String(left.outcome ?? '').localeCompare(String(right.outcome ?? ''));
    });
  }, [callSort, module, rows]);

  const filteredRows = useMemo(() => {
    if (module !== 'calls') return sortedRows;
    return sortedRows.filter((row) => {
      if (callFilter === 'all') return true;
      const outcome = String(row.outcome ?? row.status ?? '').toLowerCase();
      if (callFilter === 'connected') return outcome.includes('connected') || outcome.includes('completed') || outcome.includes('success');
      if (callFilter === 'missed') return outcome.includes('missed') || outcome.includes('failed') || outcome.includes('no answer');
      if (callFilter === 'scheduled') return outcome.includes('scheduled') || outcome.includes('follow up') || outcome.includes('pending');
      return true;
    });
  }, [callFilter, module, sortedRows]);

  const sortedProductRows = useMemo(() => {
    const items = [...rows];
    return items.sort((left, right) => {
      if (productSort === 'price') {
        return Number(right.price ?? 0) - Number(left.price ?? 0);
      }
      if (productSort === 'stock') {
        return Number(right.stock ?? 0) - Number(left.stock ?? 0);
      }
      return String(left.name ?? left.title ?? '').localeCompare(String(right.name ?? right.title ?? ''));
    });
  }, [productSort, rows]);

  const filteredProductRows = useMemo(() => {
    return sortedProductRows.filter((row) => {
      if (productFilter === 'all') return true;
      const stock = Number(row.stock ?? row.quantity ?? 0);
      if (productFilter === 'in-stock') return stock > 0;
      if (productFilter === 'low-stock') return stock > 0 && stock <= 10;
      if (productFilter === 'out-of-stock') return stock <= 0;
      return true;
    });
  }, [productFilter, sortedProductRows]);

  const tableRows = module === 'calls' ? filteredRows : module === 'products' ? filteredProductRows : rows;

  useEffect(() => {
    if (module !== 'calls' && module !== 'products') return;
    function handlePointerDown(event: MouseEvent) {
      if (!toolbarRef.current) return;
      const target = event.target as Node;
      if (!toolbarRef.current.contains(target)) {
        setFilterOpen(false);
        setSortOpen(false);
        setViewOptionsOpen(false);
        setMoreMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [module]);

  const closeAllCallsMenus = () => {
    setFilterOpen(false);
    setSortOpen(false);
    setViewOptionsOpen(false);
    setMoreMenuOpen(false);
  };

  const productToolbar = module === 'products' ? (
    <div ref={toolbarRef} className="mobile-record-toolbar flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-soft">
      <div className="mobile-record-toolbar-views relative flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setFilterOpen((open) => !open);
            setSortOpen(false);
            setViewOptionsOpen(false);
            setMoreMenuOpen(false);
          }}
          className={`mobile-record-toolbar-filter inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${filterOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
        >
          <Filter size={15} className="text-slate-500" />
          Filter
        </button>
        {filterOpen && (
          <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
            {(['all', 'in-stock', 'low-stock', 'out-of-stock'] as const).map((option) => (
              <button key={option} type="button" onClick={() => { setProductFilter(option); setFilterOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${productFilter === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}>
                <span>{option === 'all' ? 'All products' : option === 'in-stock' ? 'In stock' : option === 'low-stock' ? 'Low stock' : 'Out of stock'}</span>
              </button>
            ))}
          </div>
        )}

        <div className="mobile-record-toolbar-sort relative">
          <button
            type="button"
            onClick={() => {
              setSortOpen((open) => !open);
              setFilterOpen(false);
              setViewOptionsOpen(false);
              setMoreMenuOpen(false);
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${sortOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
          >
            <ArrowUpDown size={15} className="text-slate-500" />
            Sort
          </button>
          {sortOpen && (
            <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-40 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              {(['name', 'price', 'stock'] as const).map((option) => (
                <button key={option} type="button" onClick={() => { setProductSort(option); setSortOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${productSort === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}>
                  <span>{option === 'name' ? 'Name' : option === 'price' ? 'Price' : 'Stock'}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setProductViewMode('list');
            setFilterOpen(false);
            setSortOpen(false);
            setViewOptionsOpen(false);
            setMoreMenuOpen(false);
          }}
          className={`mobile-record-toolbar-list inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${productViewMode === 'list' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
        >
          <SlidersHorizontal size={15} className="text-slate-500" />
          List View
        </button>
        <button
          type="button"
          onClick={() => {
            setProductViewMode('split');
            setFilterOpen(false);
            setSortOpen(false);
            setViewOptionsOpen(false);
            setMoreMenuOpen(false);
          }}
          className={`mobile-record-toolbar-split inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${productViewMode === 'split' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
        >
          <Columns3 size={15} className="text-slate-500" />
          Split/Column View
        </button>
        <button
          type="button"
          onClick={() => {
            setProductViewMode('analytics');
            setFilterOpen(false);
            setSortOpen(false);
            setViewOptionsOpen(false);
            setMoreMenuOpen(false);
          }}
          className={`mobile-record-toolbar-analytics inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${productViewMode === 'analytics' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
        >
          <BarChart3 size={15} className="text-slate-500" />
          Analytics/Chart View
        </button>

        <div className="mobile-record-toolbar-layout relative">
          <button
            type="button"
            onClick={() => {
              setViewOptionsOpen((open) => !open);
              setFilterOpen(false);
              setSortOpen(false);
              setMoreMenuOpen(false);
            }}
            className={`inline-flex items-center gap-0 overflow-hidden rounded-xl border bg-white text-sm font-medium transition ${viewOptionsOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
          >
            <span className="inline-flex items-center gap-2 px-3 py-2">
              <LayoutGrid size={15} className="text-slate-500" />
              Layout/View Options
            </span>
            <span className="border-l border-slate-200 px-2 py-2 text-slate-500"><ChevronDown size={15} /></span>
          </button>
          {viewOptionsOpen && (
            <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              {(['comfortable', 'compact'] as const).map((option) => (
                <button key={option} type="button" onClick={() => { setProductLayoutMode(option); setViewOptionsOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${productLayoutMode === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}>
                  <span>{option === 'comfortable' ? 'Comfortable' : 'Compact'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mobile-record-toolbar-actions flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => queryClient.invalidateQueries({ queryKey: ['module', 'products'] })}
          className="mobile-record-toolbar-refresh inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          <RefreshCw size={15} className="text-slate-500" />
          Refresh
        </button>
        <button
          type="button"
          onClick={() => navigate(getNewRoute(module))}
          className="mobile-record-toolbar-create inline-flex items-center gap-2 rounded-xl bg-brand-700 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-800"
        >
          <Plus size={15} />
          Create Product
        </button>
        <div className="mobile-record-toolbar-more relative">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
            onClick={() => {
              setMoreMenuOpen((open) => !open);
              setFilterOpen(false);
              setSortOpen(false);
              setViewOptionsOpen(false);
            }}
            aria-label="More product actions"
            aria-expanded={moreMenuOpen}
          >
            <MoreHorizontal size={16} />
          </button>
          {moreMenuOpen && (
            <div className="mobile-record-toolbar-more-menu absolute right-0 top-12 z-20 min-w-48 rounded-xl border border-slate-200 bg-slate-900 p-1 shadow-xl">
              <button type="button" onClick={() => { setMoreMenuOpen(false); navigate('/import-center'); }} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-800">
                <span>Import Products</span>
                <span className="text-amber-300">✨</span>
              </button>
              <button type="button" onClick={() => { setMoreMenuOpen(false); navigate('/import-center'); }} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-800">
                <span>Import Inventory</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  ) : null;

  const callToolbar = module === 'calls' ? (
    <div ref={toolbarRef} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-soft">
      <div className="relative flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setFilterOpen((open) => !open);
            setSortOpen(false);
            setViewOptionsOpen(false);
            setMoreMenuOpen(false);
          }}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${filterOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
        >
          <Filter size={15} className="text-slate-500" />
          Filter
        </button>
        {filterOpen && (
          <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
            {(['all', 'connected', 'missed', 'scheduled'] as const).map((option) => (
              <button key={option} type="button" onClick={() => { setCallFilter(option); setFilterOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${callFilter === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}>
                <span>{option === 'all' ? 'All calls' : option === 'connected' ? 'Connected' : option === 'missed' ? 'Missed' : 'Scheduled'}</span>
              </button>
            ))}
          </div>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setSortOpen((open) => !open);
              setFilterOpen(false);
              setViewOptionsOpen(false);
              setMoreMenuOpen(false);
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${sortOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
          >
            <ArrowUpDown size={15} className="text-slate-500" />
            Sort
          </button>
          {sortOpen && (
            <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-40 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              {(['date-desc', 'date-asc', 'owner', 'outcome'] as const).map((option) => (
                <button key={option} type="button" onClick={() => { setCallSort(option); setSortOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${callSort === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}>
                  <span>{option === 'date-desc' ? 'Newest first' : option === 'date-asc' ? 'Oldest first' : option === 'owner' ? 'By owner' : 'By outcome'}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setCallViewMode('list');
            closeAllCallsMenus();
          }}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${callViewMode === 'list' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
        >
          <SlidersHorizontal size={15} className="text-slate-500" />
          List View
        </button>
        <button
          type="button"
          onClick={() => {
            setCallViewMode('split');
            closeAllCallsMenus();
          }}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${callViewMode === 'split' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
        >
          <Columns3 size={15} className="text-slate-500" />
          Split/Column View
        </button>
        <button
          type="button"
          onClick={() => {
            setCallViewMode('analytics');
            closeAllCallsMenus();
          }}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${callViewMode === 'analytics' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
        >
          <BarChart3 size={15} className="text-slate-500" />
          Analytics/Chart View
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setViewOptionsOpen((open) => !open);
              setFilterOpen(false);
              setSortOpen(false);
              setMoreMenuOpen(false);
            }}
            className={`inline-flex items-center gap-0 overflow-hidden rounded-xl border bg-white text-sm font-medium transition ${viewOptionsOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}
          >
            <span className="inline-flex items-center gap-2 px-3 py-2">
              <LayoutGrid size={15} className="text-slate-500" />
              Layout/View Options
            </span>
            <span className="border-l border-slate-200 px-2 py-2 text-slate-500"><ChevronDown size={15} /></span>
          </button>
          {viewOptionsOpen && (
            <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              {(['comfortable', 'compact'] as const).map((option) => (
                <button key={option} type="button" onClick={() => { setCallLayoutMode(option); setViewOptionsOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${callLayoutMode === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}>
                  <span>{option === 'comfortable' ? 'Comfortable' : 'Compact'}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => queryClient.invalidateQueries({ queryKey: ['module', 'calls'] })}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          <RefreshCw size={15} className="text-slate-500" />
          Refresh
        </button>
        <button
          type="button"
          onClick={() => navigate(getNewRoute(module))}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-800"
        >
          <Plus size={15} />
          Create Call
        </button>
        <div className="relative">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
            onClick={() => {
              setMoreMenuOpen((open) => !open);
              setFilterOpen(false);
              setSortOpen(false);
              setViewOptionsOpen(false);
            }}
            aria-label="More call actions"
            aria-expanded={moreMenuOpen}
          >
            <MoreHorizontal size={16} />
          </button>
          {moreMenuOpen && (
            <div className="absolute right-0 top-12 z-20 min-w-48 rounded-xl border border-slate-200 bg-slate-900 p-1 shadow-xl">
              <button type="button" onClick={() => { setMoreMenuOpen(false); navigate('/import-center'); }} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-800">
                <span>Import Calls</span>
                <span className="text-amber-300">✨</span>
              </button>
              <button type="button" onClick={() => { setMoreMenuOpen(false); navigate('/import-center'); }} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-800">
                <span>Import Notes</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="space-y-5 p-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm text-slate-500">Operations</div>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate(getNewRoute(module))}
          className="rounded-xl bg-brand-700 px-3 py-2 text-sm font-medium text-white shadow-sm"
        >
          New {singularTitle}
        </button>
      </div>

      {module === 'calls' ? callToolbar : productToolbar}

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          placeholder={`Search ${title.toLowerCase()}`}
          className="min-w-64 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none ring-brand-200 focus:ring-2"
        />
        {error && <p className="text-sm text-rose-600">{error instanceof Error ? error.message : 'Unable to load records.'}</p>}
        {deleteMutation.error && <p className="text-sm text-rose-600">{deleteMutation.error instanceof Error ? deleteMutation.error.message : 'Unable to delete record.'}</p>}
        {deleteMutation.isPending && <p className="text-sm text-slate-500">Deleting record...</p>}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500 shadow-soft">
          Loading {title.toLowerCase()}...
        </div>
      ) : (
        <div className={module === 'companies' ? 'invisible-horizontal-scroll' : undefined}>
          {module === 'calls' && callViewMode === 'analytics' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
              <h3 className="mb-3 text-lg font-semibold text-slate-900">Call analytics</h3>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Total</div>
                  <div className="mt-2 text-2xl font-semibold text-slate-900">{tableRows.length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Connected</div>
                  <div className="mt-2 text-2xl font-semibold text-slate-900">{tableRows.filter((row) => String(row.outcome ?? row.status ?? '').toLowerCase().includes('connected')).length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Missed</div>
                  <div className="mt-2 text-2xl font-semibold text-slate-900">{tableRows.filter((row) => String(row.outcome ?? row.status ?? '').toLowerCase().includes('missed')).length}</div>
                </div>
              </div>
            </div>
          ) : module === 'products' && productViewMode === 'analytics' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
              <h3 className="mb-3 text-lg font-semibold text-slate-900">Product analytics</h3>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Total</div>
                  <div className="mt-2 text-2xl font-semibold text-slate-900">{tableRows.length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs uppercase tracking-wide text-slate-500">In stock</div>
                  <div className="mt-2 text-2xl font-semibold text-slate-900">{tableRows.filter((row) => Number(row.stock ?? row.quantity ?? 0) > 0).length}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs uppercase tracking-wide text-slate-500">Low stock</div>
                  <div className="mt-2 text-2xl font-semibold text-slate-900">{tableRows.filter((row) => { const stock = Number(row.stock ?? row.quantity ?? 0); return stock > 0 && stock <= 10; }).length}</div>
                </div>
              </div>
            </div>
          ) : (
            <DataTable emptyMessage={module === 'leads' ? 'No leads found. Create your first lead to get started.' : undefined} columns={tableColumns} rows={tableRows} title={title} {...pagination} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(0); }} onEdit={editRecord} onDelete={deleteRecord} onPreview={previewRecord} />
          )}
        </div>
      )}

      {preview && (
        <div className="dialog-backdrop" role="presentation" onClick={() => setPreview(null)}>
          <section className="record-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="record-preview-title" onClick={(event) => event.stopPropagation()}>
            <div className="dialog-heading">
              <div><p className="form-eyebrow">{title} / Preview</p><h2 id="record-preview-title">{String(preview.name ?? preview.title ?? preview.subject ?? `${title.slice(0, -1)} details`)}</h2><p>Read-only record details</p></div>
              <button type="button" className="dialog-close" onClick={() => setPreview(null)} aria-label="Close preview">×</button>
            </div>
            <div className="record-preview-layout">
              <div className="record-preview-fields">
                {Object.entries(preview).filter(([key]) => key !== 'id' && key !== 'module').map(([key, value]) => <div className="record-preview-field" key={key}><span>{key.replace(/([A-Z])/g, ' $1').replace(/^./, (character) => character.toUpperCase())}</span><strong>{value == null || value === '' ? '—' : String(value)}</strong></div>)}
              </div>
            </div>
            <div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => setPreview(null)}>Close</button><button type="button" className="button-primary" onClick={() => { const record = preview; setPreview(null); editRecord(record); }}>Edit record</button></div>
          </section>
        </div>
      )}
      {deleteId && <ConfirmDialog title={`Delete ${singularTitle.toLowerCase()}?`} message="This record will be permanently deleted from the CRM." confirmLabel={`Delete ${singularTitle.toLowerCase()}`} pending={deleteMutation.isPending} onCancel={() => setDeleteId(null)} onConfirm={() => deleteMutation.mutate(deleteId)} />}
    </div>
  );
}
