import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, BarChart3, Check, ChevronDown, ChevronLeft, ChevronRight, Columns3, Filter, LayoutGrid, MoreHorizontal, Plus, RefreshCw, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { deleteModuleRecord, fetchTaskPage, updateTaskStatus } from '../lib/crmApi';
import { ConfirmDialog } from './ConfirmDialog';

export function TasksPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState<'updated' | 'dueDate' | 'priority'>('updated');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [viewOptionsOpen, setViewOptionsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [taskViewMode, setTaskViewMode] = useState<'list' | 'split' | 'analytics'>('list');
  const [taskLayoutMode, setTaskLayoutMode] = useState<'comfortable' | 'compact'>('comfortable');

  useEffect(() => {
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
  }, []);

  const closeAllTaskMenus = () => {
    setFilterOpen(false);
    setSortOpen(false);
    setViewOptionsOpen(false);
    setMoreMenuOpen(false);
  };

  const filters = { query, status: filter === 'pending' ? 'TODO' : filter === 'completed' ? 'COMPLETED' : undefined, priority: ['high', 'medium', 'low'].includes(filter) ? filter.toUpperCase() : undefined, overdue: filter === 'overdue' };
  const tasks = useQuery({ queryKey: ['module', 'tasks', page, pageSize, filters], queryFn: () => fetchTaskPage(page, pageSize, filters) });
  const statusMutation = useMutation({ mutationFn: ({ id, status }: { id: string; status: string }) => updateTaskStatus(id, status), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['module', 'tasks'] }); queryClient.invalidateQueries({ queryKey: ['activities'] }); } });
  const deleteMutation = useMutation({ mutationFn: (id: string) => deleteModuleRecord('tasks', id), onSuccess: () => { setDeleteId(null); queryClient.invalidateQueries({ queryKey: ['module', 'tasks'] }); } });
  const rows = [...(tasks.data?.data ?? [])].sort((left, right) => sort === 'priority' ? String(left.priority ?? '').localeCompare(String(right.priority ?? '')) : sort === 'dueDate' ? String(left.dueDate ?? '').localeCompare(String(right.dueDate ?? '')) : String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')));
  const resetPage = () => setPage(0);
  const totalPages = Math.max(tasks.data?.totalPages ?? 1, 1);

  return <div className="space-y-5 p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="form-eyebrow">Activities / Tasks</p><h1 className="text-3xl font-semibold">Tasks</h1><p className="text-sm text-slate-500">Search, filter, and manage your team tasks.</p></div><button type="button" className="button-primary" onClick={() => navigate('/modules/tasks/new')}><Plus size={16} /> New task</button></div>

    <div ref={toolbarRef} className="mobile-record-toolbar flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-soft">
      <div className="mobile-record-toolbar-views relative flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setFilterOpen((open) => !open); setSortOpen(false); setViewOptionsOpen(false); setMoreMenuOpen(false); }} className={`mobile-record-toolbar-filter inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${filterOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}><Filter size={15} className="text-slate-500" />Filter</button>
        {filterOpen && <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">{(['all', 'pending', 'completed', 'overdue', 'high', 'medium', 'low'] as const).map((option) => <button key={option} type="button" onClick={() => { setFilter(option); setFilterOpen(false); resetPage(); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${filter === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}><span>{option === 'all' ? 'All tasks' : option === 'pending' ? 'Pending' : option === 'completed' ? 'Completed' : option === 'overdue' ? 'Overdue' : option === 'high' ? 'High priority' : option === 'medium' ? 'Medium priority' : 'Low priority'}</span></button>)}</div>}

        <div className="mobile-record-toolbar-sort relative">
          <button type="button" onClick={() => { setSortOpen((open) => !open); setFilterOpen(false); setViewOptionsOpen(false); setMoreMenuOpen(false); }} className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${sortOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}><ArrowUpDown size={15} className="text-slate-500" />Sort</button>
          {sortOpen && <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-40 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">{(['updated', 'dueDate', 'priority'] as const).map((option) => <button key={option} type="button" onClick={() => { setSort(option); setSortOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${sort === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}><span>{option === 'updated' ? 'Recently updated' : option === 'dueDate' ? 'Due date' : 'Priority'}</span></button>)}</div>}
        </div>

        <button type="button" onClick={() => { setTaskViewMode('list'); closeAllTaskMenus(); }} className={`mobile-record-toolbar-list inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${taskViewMode === 'list' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}><SlidersHorizontal size={15} className="text-slate-500" />List View</button>
        <button type="button" onClick={() => { setTaskViewMode('split'); closeAllTaskMenus(); }} className={`mobile-record-toolbar-split inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${taskViewMode === 'split' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}><Columns3 size={15} className="text-slate-500" />Split/Column View</button>
        <button type="button" onClick={() => { setTaskViewMode('analytics'); closeAllTaskMenus(); }} className={`mobile-record-toolbar-analytics inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${taskViewMode === 'analytics' ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}><BarChart3 size={15} className="text-slate-500" />Analytics/Chart View</button>

        <div className="mobile-record-toolbar-layout relative">
          <button type="button" onClick={() => { setViewOptionsOpen((open) => !open); setFilterOpen(false); setSortOpen(false); setMoreMenuOpen(false); }} className={`inline-flex items-center gap-0 overflow-hidden rounded-xl border bg-white text-sm font-medium transition ${viewOptionsOpen ? 'border-brand-300 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}><span className="inline-flex items-center gap-2 px-3 py-2"><LayoutGrid size={15} className="text-slate-500" />Layout/View Options</span><span className="border-l border-slate-200 px-2 py-2 text-slate-500"><ChevronDown size={15} /></span></button>
          {viewOptionsOpen && <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-44 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">{(['comfortable', 'compact'] as const).map((option) => <button key={option} type="button" onClick={() => { setTaskLayoutMode(option); setViewOptionsOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${taskLayoutMode === option ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}><span>{option === 'comfortable' ? 'Comfortable' : 'Compact'}</span></button>)}</div>}
        </div>
      </div>

      <div className="mobile-record-toolbar-actions flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => queryClient.invalidateQueries({ queryKey: ['module', 'tasks'] })} className="mobile-record-toolbar-refresh inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"><RefreshCw size={15} className="text-slate-500" />Refresh</button>
        <button type="button" className="mobile-record-toolbar-create inline-flex items-center gap-2 rounded-xl bg-brand-700 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-800" onClick={() => navigate('/modules/tasks/new')}><Plus size={15} />Create Task</button>
        <div className="mobile-record-toolbar-more relative">
          <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50" onClick={() => { setMoreMenuOpen((open) => !open); setFilterOpen(false); setSortOpen(false); setViewOptionsOpen(false); }} aria-label="More task actions" aria-expanded={moreMenuOpen}><MoreHorizontal size={16} /></button>
          {moreMenuOpen && <div className="mobile-record-toolbar-more-menu absolute right-0 top-12 z-20 min-w-48 rounded-xl border border-slate-200 bg-slate-900 p-1 shadow-xl"><button type="button" onClick={() => { setMoreMenuOpen(false); navigate('/import-center'); }} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-800"><span>Import Tasks</span><span className="text-amber-300">✨</span></button><button type="button" onClick={() => { setMoreMenuOpen(false); navigate('/import-center'); }} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-800"><span>Import Notes</span></button></div>}
        </div>
      </div>
    </div>

    <div className="flex flex-wrap gap-3"><input value={query} onChange={(event) => { setQuery(event.target.value); resetPage(); }} placeholder="Search tasks" className="min-w-64 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm" /></div>
    {taskViewMode === 'analytics' ? <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"><h3 className="mb-3 text-lg font-semibold text-slate-900">Task analytics</h3><div className="grid gap-4 md:grid-cols-3"><div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs uppercase tracking-wide text-slate-500">Total</div><div className="mt-2 text-2xl font-semibold text-slate-900">{rows.length}</div></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs uppercase tracking-wide text-slate-500">Pending</div><div className="mt-2 text-2xl font-semibold text-slate-900">{rows.filter((task) => String(task.status ?? '').toUpperCase() !== 'COMPLETED').length}</div></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="text-xs uppercase tracking-wide text-slate-500">Due soon</div><div className="mt-2 text-2xl font-semibold text-slate-900">{rows.filter((task) => Boolean(task.dueDate)).length}</div></div></div></div> : null}
    {tasks.isLoading ? <p className="text-sm text-slate-500">Loading tasks...</p> : tasks.error ? <p className="form-error">{tasks.error instanceof Error ? tasks.error.message : 'Unable to load tasks.'}</p> : rows.length ? <div className="form-card divide-y divide-slate-100">{rows.map((task) => { const completed = String(task.status).toUpperCase() === 'COMPLETED'; const overdue = !completed && Boolean(task.dueDate) && String(task.dueDate) < new Date().toISOString().slice(0, 10); return <div key={String(task.id)} className="flex flex-wrap items-center justify-between gap-3 p-4"><button type="button" className="text-left" onClick={() => navigate(`/modules/tasks/${task.id}/edit`)}><strong className="block">{String(task.title ?? 'Task')}</strong><span className={`text-sm ${overdue ? 'text-rose-600' : 'text-slate-500'}`}>{String(task.status ?? 'TODO')} · {String(task.priority ?? 'MEDIUM')} · {task.dueDate ? `due ${task.dueDate}` : 'No due date'}{overdue ? ' · Overdue' : ''}</span></button><div className="flex gap-2"><button type="button" className="button-secondary" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: String(task.id), status: completed ? 'TODO' : 'COMPLETED' })}>{completed ? <RotateCcw size={16} /> : <Check size={16} />}{completed ? 'Reopen' : 'Complete'}</button><button type="button" className="button-secondary" disabled={deleteMutation.isPending} onClick={() => setDeleteId(String(task.id))}><Trash2 size={16} /> Delete</button></div></div>; })}</div> : <div className="form-card p-6 text-sm text-slate-500">No tasks found.</div>}
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600"><span>{tasks.data?.totalCount ?? 0} tasks</span><div className="flex items-center gap-3"><label>Rows <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); resetPage(); }}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><span>Page {(tasks.data?.pageNumber ?? page) + 1} of {totalPages}</span><button type="button" className="button-secondary" disabled={page === 0} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={16} /></button><button type="button" className="button-secondary" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => current + 1)}><ChevronRight size={16} /></button></div></div>
    {(statusMutation.error || deleteMutation.error) && <p className="form-error">Unable to save the task change.</p>}
    {deleteId && <ConfirmDialog title="Delete task?" message="This task will be permanently deleted from the CRM." confirmLabel="Delete task" pending={deleteMutation.isPending} onCancel={() => setDeleteId(null)} onConfirm={() => deleteMutation.mutate(deleteId)} />}
  </div>;
}
