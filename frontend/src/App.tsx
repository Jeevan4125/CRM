import { fetchDashboard, fetchProfile, fetchUnreadNotificationCount, logout as logoutSession, restoreSession } from './lib/crmApi';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  BriefcaseBusiness,
  Waypoints,
  CheckSquare,
  CalendarDays,
  Phone,
  Boxes,
  FileText,
  ReceiptText,
  Landmark,
  Ticket,
  Megaphone,
  BarChart3,
  Settings,
  CircleUserRound,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Menu,
  X,
  Search,
  FolderOpen,
  PanelLeft,
} from 'lucide-react';
import { ModulePage } from './components/ModulePage';
import { AuthPage } from './components/AuthPage';
import { LeadFormPage } from './components/LeadFormPage';
import { SettingsPage } from './components/SettingsPage';
import { ModuleFormPage } from './components/ModuleFormPage';
import { ContactFormPage } from './components/ContactFormPage';
import { ModuleEditPage } from './components/ModuleEditPage';
import { ReportsPage } from './components/ReportsPage';
import { LeadDetailPage } from './components/LeadDetailPage';
import { ContactDetailPage } from './components/ContactDetailPage.tsx';
import { CompanyDetailPage } from './components/CompanyDetailPage.tsx';
import { DealFormPage } from './components/DealFormPage.tsx';
import { DealDetailPage } from './components/DealDetailPage.tsx';
import { PipelinePage } from './components/PipelinePage.tsx';
import { ActivitiesPage } from './components/ActivitiesPage.tsx';
import { TasksPage } from './components/TasksPage.tsx';
import { GenericRecordDetailPage } from './components/GenericRecordDetailPage';
import { SuccessToast } from './components/SuccessToast';
import { GlobalSearch } from './components/GlobalSearch';
import { NotificationCenter } from './components/NotificationCenter';
import { ImportCenterPage } from './components/ImportCenterPage';
import { DocumentsPage } from './components/DocumentsPage';
import { crmRoutes } from './crmRoutes';

const sidebarItems = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Leads', to: '/crm/leads', icon: Waypoints },
  { label: 'Contacts', to: '/crm/contacts', icon: Users },
  { label: 'Companies', to: '/crm/companies', icon: Building2 },
  { label: 'Deals', to: '/crm/deals', icon: BriefcaseBusiness },
  { label: 'Pipeline', to: '/crm/pipeline', icon: CheckSquare },
  { label: 'Tasks', to: '/activities/tasks', icon: CheckSquare },
  { label: 'Calendar', to: '/activities/calendar', icon: CalendarDays },
  { label: 'Calls', to: '/activities/calls', icon: Phone },
  { label: 'Products', to: '/sales/products', icon: Boxes },
  { label: 'Documents', to: '/documents', icon: FolderOpen },
  { label: 'Quotes', to: '/sales/quotes', icon: FileText },
  { label: 'Invoices', to: '/sales/invoices', icon: ReceiptText },
  { label: 'Payments', to: '/sales/payments', icon: Landmark },
  { label: 'Tickets', to: '/support/tickets', icon: Ticket },
  { label: 'Campaigns', to: '/marketing/campaigns', icon: Megaphone },
  { label: 'Import Center', to: '/import-center', icon: ArrowUpRight },
  { label: 'Reports', to: '/reports', icon: BarChart3 },
  { label: 'Settings', to: '/settings/profile', icon: Settings },
];

function RevenueChart({ type, data }: { type: 'bar' | 'line' | 'area'; data: Array<{ month: string; revenue: number }> }) {
  const maximum = Math.max(...data.map((item) => Number(item.revenue)), 1);
  if (type === 'bar') {
    return <div className="live-bar-chart" aria-label="Live revenue bar chart">{data.map((item) => <div className="live-bar-item" key={item.month}><div className="live-bar-track"><i style={{ height: `${Math.max(8, Math.min(100, Number(item.revenue) / maximum * 100))}%` }} /></div><span>{item.month}</span><b>₹{Number(item.revenue).toLocaleString('en-IN')}</b></div>)}</div>;
  }

    const chartX = (index: number) => data.length === 1 ? 350 : 24 + (index / (data.length - 1)) * 652;
    const points = data.map((item, index) => `${chartX(index)},${205 - (Number(item.revenue) / maximum) * 175}`).join(' ');
    const areaPoints = `24,205 ${points} 676,205`;
    return <div className="live-line-chart" aria-label={`Live revenue ${type} chart`}><svg viewBox="0 0 700 230" preserveAspectRatio="none"><line x1="24" y1="205" x2="676" y2="205" stroke="#dfe8e4" />{type === 'area' && <polygon points={areaPoints} fill="#dceee9" />}<polyline points={points} fill="none" stroke="#2f7c70" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />{data.map((item, index) => { const x = chartX(index); const y = 205 - (Number(item.revenue) / maximum) * 175; return <g key={item.month}><circle cx={x} cy={y} r="5" fill="#2f7c70" /><text x={x} y="224" textAnchor="middle" fill="#7a8984" fontSize="11">{item.month}</text></g>; })}</svg></div>;
}

function DashboardOverview() {
  const navigate = useNavigate();
  const currentDate = new Date();
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [revenueChart, setRevenueChart] = useState<'bar' | 'line' | 'area'>('bar');
  const [analyticsExpanded, setAnalyticsExpanded] = useState(false);
  const { data: stats, isLoading: loading } = useQuery({
    queryKey: ['dashboard', selectedYear, selectedMonth],
    queryFn: () => fetchDashboard(selectedYear, selectedMonth),
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
  });

  const cards = useMemo(
    () => [
      ['Total Revenue', stats ? `₹${Number(stats.totalRevenue).toLocaleString('en-IN')}` : '—', 'Live'],
      ['New Leads', stats?.newLeads ?? '—', 'Live'],
      ['Qualified Leads', stats?.qualifiedLeads ?? '—', 'Live'],
      ['Open Opportunities', stats?.openOpportunities ?? '—', 'Live'],
    ],
    [stats],
  );
  const revenueTrend = stats?.revenueTrend ?? [];
  const dealRevenueTrend = stats?.dealRevenueTrend ?? [];
  const displayedRevenueTrend = revenueTrend.length ? revenueTrend : dealRevenueTrend;
  const pipeline = stats?.pipeline ?? [];
  const recentActivity = stats?.recentActivity ?? [];
  const focusItems = stats?.focusItems ?? [];
  const activityPath = (item: { id?: string; module?: string }) => {
    if (!item.id) return '/crm/activities';
    if (item.module === 'tasks' || item.module === 'calls' || item.module === 'meetings') return `/modules/${item.module}/${item.id}/edit`;
    if (item.module === 'leads' || item.module === 'contacts' || item.module === 'companies' || item.module === 'deals') return `/crm/${item.module}/${item.id}`;
    return `/modules/${item.module}/${item.id}/edit`;
  };

  return (
    <div className="space-y-6 p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className="text-sm text-slate-500">Overview</div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
        </div>
        <div className="flex gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1">
            <select value={selectedMonth} onChange={(event) => setSelectedMonth(Number(event.target.value))} className="border-0 bg-transparent px-2 py-1 text-sm font-medium text-slate-700 outline-none">
              <option value={0}>All months</option>
              {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Date(2000, index, 1).toLocaleString('en-IN', { month: 'long' })}</option>)}
            </select>
            <select value={selectedYear} onChange={(event) => setSelectedYear(Number(event.target.value))} className="border-0 bg-transparent px-2 py-1 text-sm font-medium text-slate-700 outline-none">
              {Array.from({ length: 5 }, (_, index) => currentDate.getFullYear() - 2 + index).map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </div>
              <button type="button" onClick={() => navigate('/crm/leads/new')} className="rounded-xl bg-brand-700 px-3 py-2 text-sm font-medium text-white shadow-sm">
            Create Lead
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500 shadow-soft">
          Loading dashboard metrics...
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {cards.map(([label, value, delta]) => (
              <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
                <div className="text-sm text-slate-500">{label}</div>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <div className="text-2xl font-semibold text-slate-900">{String(value)}</div>
                  <div className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                    {String(delta)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button type="button" className="button-secondary" onClick={() => setAnalyticsExpanded((expanded) => !expanded)}>
              {analyticsExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              {analyticsExpanded ? 'Hide analytics' : 'Show analytics'}
            </button>
          </div>

          {analyticsExpanded && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              ['Total leads', stats?.totalLeads ?? 0],
              ['Converted leads', stats?.convertedLeads ?? 0],
              ['Active pipeline', `₹${Number(stats?.activePipelineValue ?? 0).toLocaleString('en-IN')}`],
              ['Won deal value', `₹${Number(stats?.wonDealValue ?? 0).toLocaleString('en-IN')}`],
              ['Tasks completed', `${stats?.completedTasks ?? 0} / ${stats?.totalTasks ?? 0}`],
              ['Calls', stats?.totalCalls ?? 0],
              ['Meetings', stats?.totalMeetings ?? 0],
              ['Outstanding invoices', `₹${Number(stats?.outstandingAmount ?? 0).toLocaleString('en-IN')}`],
            ].map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft"><div className="text-sm text-slate-500">{String(label)}</div><div className="mt-3 text-2xl font-semibold text-slate-900">{String(value)}</div></div>)}
          </div>}

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Revenue performance</h2>
                  <p className="mt-1 text-sm text-slate-500">{revenueTrend.length ? 'Monthly closed-won revenue' : 'Monthly deal revenue · no closed-won deals yet'}</p>
                </div>
                <div className="chart-type-buttons"><button type="button" className={revenueChart === 'bar' ? 'active' : ''} onClick={() => setRevenueChart('bar')}>Bar</button><button type="button" className={revenueChart === 'line' ? 'active' : ''} onClick={() => setRevenueChart('line')}>Line</button><button type="button" className={revenueChart === 'area' ? 'active' : ''} onClick={() => setRevenueChart('area')}>Area</button></div>
              </div>
              {displayedRevenueTrend.length ? <RevenueChart type={revenueChart} data={displayedRevenueTrend} /> : <p className="text-sm text-slate-500">No deal revenue recorded yet.</p>}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
              <div className="mb-4 flex items-center justify-between">
                <div><h2 className="text-lg font-semibold text-slate-900">Pipeline health</h2><p className="mt-1 text-sm text-slate-500">{stats?.openOpportunities ?? 0} opportunities</p></div>
                <button type="button" className="pipeline-open-button" onClick={() => navigate('/crm/pipeline')} title="Open pipeline" aria-label="Open pipeline"><ArrowUpRight className="text-emerald-600" size={19} /></button>
              </div>
              <div className="pipeline-summary"><div className="pipeline-legend"><div className="pipeline-stage-header"><span>Stage</span><span>Deals</span><span>Value</span></div>{pipeline.length ? pipeline.map((item, index) => <div className="pipeline-stage-row" key={item.stage}><span className={`pipeline-stage-dot pipeline-stage-dot-${index % 3}`} /><strong>{item.stage}</strong><span>{item.count}</span><b>₹{Number(item.amount).toLocaleString('en-IN')}</b></div>) : <div className="pipeline-empty">No pipeline records for this period.</div>}</div></div>
            </div>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft xl:col-span-3">
              <div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Recent activity</h2><p className="mt-1 text-sm text-slate-500">The latest movement across your workspace</p></div><button type="button" onClick={() => navigate('/crm/activities')} className="text-sm font-medium text-brand-700">View all</button></div>
              <div className="activity-list">{recentActivity.length ? recentActivity.map((item) => <button type="button" className="flex w-full items-center text-left" key={`${item.module}-${item.label}-${item.updatedAt}`} onClick={() => navigate(activityPath(item))}><span className="activity-icon bg-emerald-50 text-emerald-700"><ArrowUpRight size={16} /></span><p><b>{item.label}</b><span>{item.module} · {item.detail || 'Updated'} · {new Date(item.updatedAt).toLocaleString()}</span></p><ArrowUpRight size={17} className="ml-auto text-slate-400" /></button>) : <p className="text-sm text-slate-500">No recent activity.</p>}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft xl:col-span-2"><div className="mb-4"><h2 className="text-lg font-semibold text-slate-900">Focus for today</h2><p className="mt-1 text-sm text-slate-500">Open tasks from your workspace</p></div><div className="focus-list">{focusItems.length ? focusItems.map((item, index) => <div key={`${item.title}-${index}`}><span>{String(index + 1).padStart(2, '0')}</span><p>{item.title}<b>{item.status || item.priority || 'Open'} {item.dueDate ? `· due ${item.dueDate}` : ''}</b></p></div>) : <p className="text-sm text-slate-500">No open tasks.</p>}</div></div>
          </div>
        </>
      )}
    </div>
  );
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [authenticated, setAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const profile = useQuery({ queryKey: ['auth-profile'], queryFn: fetchProfile, enabled: authenticated });
  const notificationCount = useQuery({ queryKey: ['notifications-unread'], queryFn: fetchUnreadNotificationCount, enabled: authenticated, refetchInterval: 30000, refetchOnWindowFocus: true });
  const [globalToast, setGlobalToast] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = localStorage.getItem('nexora.theme') === 'black' ? 'black' : 'light';
  }, []);

  useEffect(() => {
    const toast = (location.state as { toast?: string } | null)?.toast;
    if (!toast) return;
    setGlobalToast(toast);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: {} });
  }, [location, navigate]);

  useEffect(() => {
    const expire = () => {
      setAuthenticated(false);
      navigate('/', { replace: true });
    };
    const handleSearchShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('nexora.auth-expired', expire);
    window.addEventListener('keydown', handleSearchShortcut);
    if (location.pathname === '/') {
      logoutSession().finally(() => {
        setAuthenticated(false);
        setAuthReady(true);
      });
    } else {
      restoreSession().then((restored) => {
        setAuthenticated(restored);
        setAuthReady(true);
      });
    }
    return () => {
      window.removeEventListener('nexora.auth-expired', expire);
      window.removeEventListener('keydown', handleSearchShortcut);
    };
  }, []);

  if (!authReady) {
    return <main className="auth-shell"><section className="auth-panel"><div className="auth-card"><p>Restoring your session...</p></div></section></main>;
  }

  if (!authenticated || location.pathname === '/') {
    return <AuthPage onAuthenticated={() => { setAuthenticated(true); navigate('/dashboard', { replace: true }); }} />;
  }

  async function logout() {
    await logoutSession();
    setAuthenticated(false);
    navigate('/', { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="app-shell flex min-h-screen">
        <aside className={`app-sidebar w-72 border-r border-slate-200 bg-white p-4 shadow-sm ${sidebarOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
          <div className="sidebar-brand mb-8 flex items-center gap-3 px-2">
            <div className="sidebar-brand-logo flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-sm font-bold text-white" title="NEXORA CRM">
              N
            </div>
            <div className="sidebar-brand-copy">
              <div className="text-lg font-semibold tracking-tight">NEXORA</div>
              <div className="text-xs text-slate-500">CRM</div>
            </div>
            <button type="button" className="sidebar-collapse-button" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              <PanelLeft size={18} />
            </button>
            <button type="button" className="drawer-close-button" onClick={() => setSidebarOpen(false)} aria-label="Close navigation">
              <X size={20} />
            </button>
          </div>

          <nav className="sidebar-nav space-y-1">
            {sidebarItems.map(({ label, to, icon: Icon }) => (
                <NavLink
                key={label}
                to={to}
                aria-label={label}
                data-tooltip={sidebarCollapsed ? label : undefined}
                className={({ isActive }) =>
                  `flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
                  onClick={() => setSidebarOpen(false)}
                >
                <Icon className="h-4 w-4" />
                <span className="sidebar-label">{label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>
        {sidebarOpen && <button type="button" className="mobile-sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-label="Close navigation" />}

        <main className={`app-main flex-1 ${sidebarCollapsed ? 'sidebar-main-collapsed' : ''}`}>
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
            <div className="flex items-center gap-3">
              <button type="button" className="mobile-menu-button" onClick={() => setSidebarOpen((open) => !open)} aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}>
                {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
              </button>
              <button type="button" onClick={() => setSearchOpen(true)} className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm text-slate-600 md:flex">
                <Search className="h-4 w-4 text-slate-500" />
                <span>Search CRM</span>
              </button>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setNotificationOpen((value) => !value)} className="relative rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:border-brand-300 hover:bg-brand-50">
                <span className="sr-only">Notifications</span>
                <span className="text-base">🔔</span>
                {Number(notificationCount.data ?? 0) > 0 && <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-semibold text-white">{Number(notificationCount.data ?? 0)}</span>}
              </button>
              <button
                type="button"
                onClick={() => navigate('/settings/profile')}
                className="group relative flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                  <CircleUserRound className="h-5 w-5" />
                </div>
                <span className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-200 bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition group-hover:opacity-100">
                  {profile.data?.email ?? 'Your workspace'}
                </span>
              </button>
            </div>
          </header>

          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardOverview />} />
            <Route path="/crm/leads" element={<ModulePage {...crmRoutes.leads} />} />
            <Route path="/crm/leads/new" element={<LeadFormPage />} />
            <Route path="/crm/leads/:id" element={<LeadDetailPage />} />
            <Route path="/modules/contacts/new" element={<ModuleFormPage {...crmRoutes.contacts} />} />
            <Route path="/modules/:module/:id/edit" element={<ModuleEditPage />} />
            <Route path="/crm/:module/:id/edit" element={<ModuleEditPage />} />
            <Route path="/modules/companies/new" element={<ModuleFormPage {...crmRoutes.companies} />} />
            <Route path="/modules/deals/new" element={<ModuleFormPage {...crmRoutes.deals} />} />
            <Route path="/modules/tasks/new" element={<ModuleFormPage {...crmRoutes.tasks} />} />
            <Route path="/modules/meetings/new" element={<ModuleFormPage {...crmRoutes.meetings} />} />
            <Route path="/modules/calls/new" element={<ModuleFormPage {...crmRoutes.calls} />} />
            <Route path="/modules/products/new" element={<ModuleFormPage {...crmRoutes.products} />} />
            <Route path="/modules/quotes/new" element={<ModuleFormPage {...crmRoutes.quotes} />} />
            <Route path="/modules/invoices/new" element={<ModuleFormPage {...crmRoutes.invoices} />} />
            <Route path="/modules/payments/new" element={<ModuleFormPage {...crmRoutes.payments} />} />
            <Route path="/modules/tickets/new" element={<ModuleFormPage {...crmRoutes.tickets} />} />
            <Route path="/modules/campaigns/new" element={<ModuleFormPage {...crmRoutes.campaigns} />} />
            <Route path="/modules/reports/new" element={<ModuleFormPage {...crmRoutes.reports} />} />
            <Route path="/crm/contacts" element={<ModulePage {...crmRoutes.contacts} />} />
            <Route path="/crm/contacts/new" element={<ContactFormPage />} />
            <Route path="/crm/contacts/:id" element={<ContactDetailPage />} />
            <Route path="/crm/companies" element={<ModulePage {...crmRoutes.companies} />} />
            <Route path="/crm/companies/new" element={<ModuleFormPage {...crmRoutes.companies} />} />
            <Route path="/crm/companies/:id" element={<CompanyDetailPage />} />
            <Route path="/crm/deals" element={<ModulePage {...crmRoutes.deals} />} />
            <Route path="/crm/deals/new" element={<DealFormPage />} />
            <Route path="/crm/deals/:id" element={<DealDetailPage />} />
            <Route path="/crm/pipeline" element={<PipelinePage />} />
            <Route path="/activities/tasks" element={<TasksPage />} />
            <Route path="/crm/tasks" element={<TasksPage />} />
            <Route path="/crm/tasks/new" element={<ModuleFormPage {...crmRoutes.tasks} />} />
            <Route path="/activities/calendar" element={<ActivitiesPage />} />
            <Route path="/crm/calendar" element={<ActivitiesPage />} />
            <Route path="/crm/activities" element={<ActivitiesPage />} />
            <Route path="/crm/meetings" element={<ModulePage {...crmRoutes.meetings} />} />
            <Route path="/crm/meetings/new" element={<ModuleFormPage {...crmRoutes.meetings} />} />
            <Route path="/activities/calls" element={<ModulePage {...crmRoutes.calls} />} />
            <Route path="/crm/calls" element={<ModulePage {...crmRoutes.calls} />} />
            <Route path="/crm/calls/new" element={<ModuleFormPage {...crmRoutes.calls} />} />
            <Route path="/sales/products" element={<ModulePage {...crmRoutes.products} />} />
            <Route path="/crm/products" element={<ModulePage {...crmRoutes.products} />} />
            <Route path="/crm/products/new" element={<ModuleFormPage {...crmRoutes.products} />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/sales/quotes" element={<ModulePage {...crmRoutes.quotes} />} />
            <Route path="/crm/quotes" element={<ModulePage {...crmRoutes.quotes} />} />
            <Route path="/crm/quotes/new" element={<ModuleFormPage {...crmRoutes.quotes} />} />
            <Route path="/sales/invoices" element={<ModulePage {...crmRoutes.invoices} />} />
            <Route path="/crm/invoices" element={<ModulePage {...crmRoutes.invoices} />} />
            <Route path="/crm/invoices/new" element={<ModuleFormPage {...crmRoutes.invoices} />} />
            <Route path="/sales/payments" element={<ModulePage {...crmRoutes.payments} />} />
            <Route path="/crm/payments" element={<ModulePage {...crmRoutes.payments} />} />
            <Route path="/crm/payments/new" element={<ModuleFormPage {...crmRoutes.payments} />} />
            <Route path="/support/tickets" element={<ModulePage {...crmRoutes.tickets} />} />
            <Route path="/crm/tickets" element={<ModulePage {...crmRoutes.tickets} />} />
            <Route path="/crm/tickets/new" element={<ModuleFormPage {...crmRoutes.tickets} />} />
            <Route path="/marketing/campaigns" element={<ModulePage {...crmRoutes.campaigns} />} />
            <Route path="/crm/campaigns" element={<ModulePage {...crmRoutes.campaigns} />} />
            <Route path="/crm/campaigns/new" element={<ModuleFormPage {...crmRoutes.campaigns} />} />
            <Route path="/import-center" element={<ImportCenterPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings/profile" element={<SettingsPage onLogout={logout} />} />
            <Route path="/crm/:module/:id" element={<GenericRecordDetailPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </div>
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} onSelect={(module, id) => { setSearchOpen(false); navigate(`/crm/${module}/${id}`); }} />
      <NotificationCenter open={notificationOpen} onClose={() => setNotificationOpen(false)} />
      {globalToast && <SuccessToast message={globalToast} onClose={() => setGlobalToast('')} />}
    </div>
  );
}

function NotFoundPage() {
  const navigate = useNavigate();
  return <div className="space-y-4 p-6"><p className="form-eyebrow">NEXORA CRM</p><h1 className="text-3xl font-semibold">Page not found</h1><p className="text-sm text-slate-500">The page you requested does not exist.</p><div className="flex gap-2"><button type="button" className="button-secondary" onClick={() => navigate(-1)}><ArrowUpRight size={16} /> Back</button><button type="button" className="button-primary" onClick={() => navigate('/dashboard')}><LayoutDashboard size={16} /> Dashboard</button></div></div>;
}

export default App;
