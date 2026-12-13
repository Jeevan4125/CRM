import { createWorkspace, deleteWorkspace, fetchDashboard, fetchProfile, fetchProfilePhoto, fetchSubscriptionStatus, fetchUnreadNotificationCount, fetchWorkspace, fetchWorkspaceMemberships, logout as logoutSession, renameWorkspace, restoreSession, switchWorkspace } from './lib/crmApi';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useState, type FormEvent, type MouseEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  Bell,
  Settings,
  CircleUserRound,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Menu,
  Plus,
  FolderPlus,
  PanelsTopLeft,
  Eye,
  Check,
  X,
  Search,
  MoreHorizontal,
  ExternalLink,
  Copy,
  Star,
  Pencil,
  Trash2,
  RefreshCw,
  FolderOpen,
  PanelLeft,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { ModulePage } from './components/ModulePage';
import { EnzoLogo } from './components/EnzoLogo';
import { AuthPage } from './components/AuthPage';
import { LeadFormPage } from './components/LeadFormPage';
import { SettingsPage } from './components/SettingsPage';
import { ModuleFormPage } from './components/ModuleFormPage';
import { ModuleEditPage } from './components/ModuleEditPage';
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
import { CrmAssistantWidget } from './components/CrmAssistantWidget';
import { DocumentsPage } from './components/DocumentsPage';
import { EnhancementsPage } from './components/EnhancementsPage';
import { WorkspaceOnboardingPage } from './components/WorkspaceOnboardingPage';
import { GettingStartedPage } from './components/GettingStartedPage';
import { DashboardAnnouncement } from './components/DashboardAnnouncement';
import { UpgradePlanPage } from './components/UpgradePlanPage';
import { crmRoutes } from './crmRoutes';
import { getDisplayName } from './lib/displayName';

const ContactFormPage = lazy(() =>
  import('./components/ContactFormPage').then((module) => ({ default: module.ContactFormPage })),
);
const ReportsPage = lazy(() =>
  import('./components/ReportsPage').then((module) => ({ default: module.ReportsPage })),
);
const ImportCenterPage = lazy(() =>
  import('./components/ImportCenterPage').then((module) => ({ default: module.ImportCenterPage })),
);

type SidebarModule = { label: string; to: string; icon: LucideIcon };
type SidebarGroup = { id: string; label: string; items: SidebarModule[] };

const sidebarGroups: SidebarGroup[] = [
  {
    id: 'main',
    label: 'MAIN',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Leads', to: '/crm/leads', icon: Waypoints },
      { label: 'Contacts', to: '/crm/contacts', icon: Users },
      { label: 'Companies', to: '/crm/companies', icon: Building2 },
    ],
  },
  {
    id: 'work-management',
    label: 'WORK MANAGEMENT',
    items: [
      { label: 'Tasks', to: '/activities/tasks', icon: CheckSquare },
      { label: 'Calendar', to: '/activities/calendar', icon: CalendarDays },
      { label: 'Calls', to: '/activities/calls', icon: Phone },
      { label: 'Tickets', to: '/support/tickets', icon: Ticket },
    ],
  },
  {
    id: 'sales-finance',
    label: 'SALES & FINANCE',
    items: [
      { label: 'Deals', to: '/crm/deals', icon: BriefcaseBusiness },
      { label: 'Pipeline', to: '/crm/pipeline', icon: CheckSquare },
      { label: 'Products', to: '/sales/products', icon: Boxes },
      { label: 'Quotes', to: '/sales/quotes', icon: FileText },
      { label: 'Invoices', to: '/sales/invoices', icon: ReceiptText },
      { label: 'Payments', to: '/sales/payments', icon: Landmark },
    ],
  },
  {
    id: 'tools-analytics',
    label: 'TOOLS & ANALYTICS',
    items: [
      { label: 'Documents', to: '/documents', icon: FolderOpen },
      { label: 'Campaigns', to: '/marketing/campaigns', icon: Megaphone },
      { label: 'Import Center', to: '/import-center', icon: ArrowUpRight },
      { label: 'Reports', to: '/reports', icon: BarChart3 },
      { label: 'Workspace Hub', to: '/enhancements', icon: Workflow },
      { label: 'Settings', to: '/settings/profile', icon: Settings },
    ],
  },
];

const sidebarModuleCatalog: SidebarModule[] = [
  ...sidebarGroups.flatMap(({ items }) => items),
  { label: 'Meetings', to: '/crm/meetings', icon: CalendarDays },
].filter((module, index, modules) => modules.findIndex((candidate) => candidate.to === module.to) === index);

const sidebarModulesStorageKey = 'enzo.sidebar.added-modules.v1';
const sidebarFavoritesStorageKey = 'enzo.sidebar.favorites.v1';

function workspaceInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return words.slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  return (words[0]?.slice(0, 2) || 'WS').toUpperCase();
}

type SidebarPreferences = {
  modules: Record<string, string[]>;
  shortcutLabels: Record<string, Record<string, string>>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readSavedSidebarPreferences(): SidebarPreferences {
  const stored = localStorage.getItem(sidebarModulesStorageKey);
  if (!stored) return { modules: {}, shortcutLabels: {} };

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new Error("Saved sidebar settings are invalid. Clear this browser's saved sidebar settings and try again.");
  }
  if (!isRecord(value)) {
    throw new Error("Saved sidebar settings are invalid. Clear this browser's saved sidebar settings and try again.");
  }

  const availableRoutes = new Set(sidebarModuleCatalog.map(({ to }) => to));
  const groupIds = new Set(sidebarGroups.map(({ id }) => id));
  const isVersionedFormat = 'modules' in value || 'shortcutLabels' in value;
  const rawModules = isVersionedFormat ? value.modules : value;
  const rawLabels = isVersionedFormat ? value.shortcutLabels ?? {} : {};
  if (!isRecord(rawModules) || !isRecord(rawLabels)) {
    throw new Error("Saved sidebar settings are invalid. Clear this browser's saved sidebar settings and try again.");
  }

  const modules = Object.fromEntries(
    Object.entries(rawModules)
      .filter(([groupId, routes]) => groupIds.has(groupId) && Array.isArray(routes))
      .map(([groupId, routes]) => [
        groupId,
        [...new Set((routes as unknown[]).filter((route): route is string => typeof route === 'string' && availableRoutes.has(route)))],
      ]),
  );
  const shortcutLabels: Record<string, Record<string, string>> = {};
  for (const [groupId, labels] of Object.entries(rawLabels)) {
    if (!groupIds.has(groupId) || !isRecord(labels)) continue;
    const savedLabels: Record<string, string> = {};
    for (const [route, label] of Object.entries(labels)) {
      if (availableRoutes.has(route) && modules[groupId]?.includes(route) && typeof label === 'string' && label.trim()) {
        savedLabels[route] = label.trim();
      }
    }
    if (Object.keys(savedLabels).length) shortcutLabels[groupId] = savedLabels;
  }
  return { modules, shortcutLabels };
}

function readSavedSidebarFavorites(): string[] {
  const stored = localStorage.getItem(sidebarFavoritesStorageKey);
  if (!stored) return [];

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new Error("Saved sidebar favorites are invalid. Clear this browser's saved sidebar settings and try again.");
  }
  if (!Array.isArray(value)) {
    throw new Error("Saved sidebar favorites are invalid. Clear this browser's saved sidebar settings and try again.");
  }

  const availableRoutes = new Set(sidebarModuleCatalog.map(({ to }) => to));
  return [...new Set(value.filter((route): route is string => typeof route === 'string' && availableRoutes.has(route)))];
}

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

function DashboardOverview({ userName }: { userName: string }) {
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
    <div className="min-w-0 space-y-6 p-6">
      <div className="dashboard-header mb-6 flex items-center justify-between">
        <div className="dashboard-header-copy">
          {userName && <p className="mb-1 text-xl font-bold text-brand-800">Welcome, {userName}</p>}
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
        </div>
        <div className="dashboard-header-actions flex gap-2">
          <div data-tour-target="dashboard-period" className="dashboard-period-filter flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1">
            <select value={selectedMonth} onChange={(event) => setSelectedMonth(Number(event.target.value))} className="border-0 bg-transparent px-2 py-1 text-sm font-medium text-slate-700 outline-none">
              <option value={0}>All months</option>
              {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Date(2000, index, 1).toLocaleString('en-IN', { month: 'long' })}</option>)}
            </select>
            <select value={selectedYear} onChange={(event) => setSelectedYear(Number(event.target.value))} className="border-0 bg-transparent px-2 py-1 text-sm font-medium text-slate-700 outline-none">
              {Array.from({ length: 5 }, (_, index) => currentDate.getFullYear() - 2 + index).map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </div>
              <button type="button" data-tour-target="create-lead" onClick={() => navigate('/crm/leads/new')} className="dashboard-create-button rounded-xl bg-brand-700 px-3 py-2 text-sm font-medium text-white shadow-sm">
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
              <div key={String(label)} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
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
            ].map(([label, value]) => <div key={String(label)} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
            <div className="text-sm text-slate-500">{String(label)}</div><div className="mt-3 text-2xl font-semibold text-slate-900">{String(value)}</div></div>)}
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
  const queryClient = useQueryClient();
  const [sidebarModuleStorage] = useState<{ preferences: SidebarPreferences; error: string }>(() => {
    try {
      return { preferences: readSavedSidebarPreferences(), error: '' };
    } catch (reason) {
      return {
        preferences: { modules: {}, shortcutLabels: {} },
        error: reason instanceof Error ? reason.message : 'Unable to load saved sidebar modules.',
      };
    }
  });
  const [sidebarFavoritesStorage] = useState<{ favorites: string[]; error: string }>(() => {
    try {
      return { favorites: readSavedSidebarFavorites(), error: '' };
    } catch (reason) {
      return {
        favorites: [],
        error: reason instanceof Error ? reason.message : 'Unable to load saved sidebar favorites.',
      };
    }
  });
  const [authenticated, setAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [postAuthPath, setPostAuthPath] = useState('/dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [addedSidebarModules, setAddedSidebarModules] = useState(sidebarModuleStorage.preferences.modules);
  const [sidebarShortcutLabels, setSidebarShortcutLabels] = useState(sidebarModuleStorage.preferences.shortcutLabels);
  const [sidebarFavorites, setSidebarFavorites] = useState(sidebarFavoritesStorage.favorites);
  const [globalModulePicker, setGlobalModulePicker] = useState(false);
  const [workspaceMenu, setWorkspaceMenu] = useState<{
    kind: 'picker' | 'actions';
    top: number;
    left: number;
  } | null>(null);
  const [workspaceDialog, setWorkspaceDialog] = useState<'create' | 'list' | null>(null);
  const [workspaceNameEditing, setWorkspaceNameEditing] = useState(false);
  const [workspaceNameDraft, setWorkspaceNameDraft] = useState('');
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [workspaceError, setWorkspaceError] = useState('');
  const [workspaceSaving, setWorkspaceSaving] = useState(false);
  const [sidebarActionMenu, setSidebarActionMenu] = useState<{
    route: string;
    label: string;
    groupId: string;
    isShortcut: boolean;
    top: number;
    left: number;
  } | null>(null);
  const [modulePickerGroupId, setModulePickerGroupId] = useState<string | null>(null);
  const [modulePickerSearch, setModulePickerSearch] = useState('');
  const [selectedModuleRoutes, setSelectedModuleRoutes] = useState<string[]>([]);
  const [modulePickerPosition, setModulePickerPosition] = useState<{ top: number; left: number } | null>(null);
  const [modulePickerError, setModulePickerError] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const profile = useQuery({ queryKey: ['auth-profile'], queryFn: fetchProfile, enabled: authenticated });
  const profilePhoto = useQuery({ queryKey: ['auth-profile-photo'], queryFn: fetchProfilePhoto, enabled: authenticated, retry: false });
  const subscription = useQuery({ queryKey: ['subscription-status'], queryFn: fetchSubscriptionStatus, enabled: authenticated });
  const notificationCount = useQuery({ queryKey: ['notifications-unread'], queryFn: fetchUnreadNotificationCount, enabled: authenticated, refetchInterval: 30000, refetchOnWindowFocus: true });
  const workspace = useQuery({ queryKey: ['workspace'], queryFn: fetchWorkspace, enabled: authenticated });
  const workspaceMemberships = useQuery({ queryKey: ['workspace-memberships'], queryFn: fetchWorkspaceMemberships, enabled: authenticated });
  const [globalToast, setGlobalToast] = useState([sidebarModuleStorage.error, sidebarFavoritesStorage.error].filter(Boolean).join(' '));
  const currentWorkspaceName = workspace.data?.name ?? profile.data?.organizationName ?? 'CRM Teamspace';
  const currentWorkspaceMembership = workspaceMemberships.data?.find((membership) => membership.isCurrent);
  const planCode = subscription.data?.pendingPlan ?? subscription.data?.currentPlan;
  const planLabel = planCode
    ? `${planCode.charAt(0)}${planCode.slice(1).toLowerCase()}${subscription.data?.pendingPlan ? ' requested' : ' plan'}`
    : 'Plans';
  const modulePickerGroup = sidebarGroups.find(({ id }) => id === modulePickerGroupId);
  const currentGroupRoutes = new Set([
    ...(modulePickerGroup?.items.map(({ to }) => to) ?? []),
    ...(modulePickerGroup ? addedSidebarModules[modulePickerGroup.id] ?? [] : []),
  ]);
  const filteredModules = sidebarModuleCatalog
    .filter(({ to, label }) => !currentGroupRoutes.has(to) && label.toLowerCase().includes(modulePickerSearch.trim().toLowerCase()));

  function closeModulePicker() {
    setGlobalModulePicker(false);
    setModulePickerGroupId(null);
    setModulePickerSearch('');
    setSelectedModuleRoutes([]);
    setModulePickerPosition(null);
    setModulePickerError('');
  }

  function openWorkspaceMenu(event: MouseEvent<HTMLButtonElement>, kind: 'picker' | 'actions') {
    event.stopPropagation();
    if (workspaceMenu?.kind === kind) {
      setWorkspaceMenu(null);
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const width = Math.min(kind === 'picker' ? 340 : 280, window.innerWidth - 24);
    const height = kind === 'picker' ? 360 : 260;
    const top = bounds.bottom + height + 12 <= window.innerHeight
      ? bounds.bottom + 4
      : Math.max(12, bounds.top - height - 4);
    setSidebarActionMenu(null);
    setWorkspaceMenu({
      kind,
      top,
      left: Math.max(12, Math.min(bounds.left, window.innerWidth - width - 12)),
    });
  }

  async function saveWorkspaceName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = workspaceNameDraft.trim();
    if (!name) {
      setWorkspaceError('Enter a teamspace name.');
      return;
    }

    setWorkspaceSaving(true);
    setWorkspaceError('');
    try {
      const updatedWorkspace = await renameWorkspace(name);
      queryClient.setQueryData(['workspace'], updatedWorkspace);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace-memberships'] }),
        queryClient.invalidateQueries({ queryKey: ['auth-profile'] }),
      ]);
      setWorkspaceNameEditing(false);
      setGlobalToast('Teamspace name updated.');
    } catch (reason) {
      setWorkspaceError(reason instanceof Error ? reason.message : 'Unable to rename this teamspace.');
    } finally {
      setWorkspaceSaving(false);
    }
  }

  async function deleteCurrentWorkspace() {
    const workspaceToDelete = workspace.data;
    if (!workspaceToDelete || !currentWorkspaceMembership?.isOwner) return;
    if (!window.confirm(`Permanently delete "${workspaceToDelete.name}" and all of its CRM data and documents? This cannot be undone.`)) return;

    setWorkspaceSaving(true);
    setWorkspaceError('');
    try {
      const activeWorkspace = await deleteWorkspace(workspaceToDelete.id);
      queryClient.setQueryData(['workspace'], activeWorkspace);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['workspace-memberships'] }),
        queryClient.invalidateQueries({ queryKey: ['auth-profile'] }),
      ]);
      setWorkspaceMenu(null);
      setWorkspaceDialog(null);
      setWorkspaceNameEditing(false);
      setSidebarOpen(false);
      setGlobalToast(`${workspaceToDelete.name} teamspace permanently deleted.`);
      navigate(activeWorkspace.onboardingCompleted ? '/dashboard' : '/onboarding', { replace: true });
    } catch (reason) {
      setWorkspaceError(reason instanceof Error ? reason.message : 'Unable to delete this teamspace.');
      setWorkspaceMenu(null);
      setWorkspaceDialog('list');
      setSidebarOpen(false);
    } finally {
      setWorkspaceSaving(false);
    }
  }

  async function createNewWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newWorkspaceName.trim();
    if (!name) {
      setWorkspaceError('Enter a teamspace name.');
      return;
    }

    setWorkspaceSaving(true);
    setWorkspaceError('');
    try {
      const createdWorkspace = await createWorkspace(name);
      queryClient.setQueryData(['workspace'], createdWorkspace);
      await queryClient.invalidateQueries();
      setWorkspaceDialog(null);
      setWorkspaceNameEditing(false);
      setWorkspaceMenu(null);
      setNewWorkspaceName('');
      setSidebarOpen(false);
      setGlobalToast(`${createdWorkspace.name} teamspace created.`);
      navigate(createdWorkspace.onboardingCompleted ? '/dashboard' : '/onboarding', { replace: true });
    } catch (reason) {
      setWorkspaceError(reason instanceof Error ? reason.message : 'Unable to create a teamspace.');
    } finally {
      setWorkspaceSaving(false);
    }
  }

  async function selectWorkspace(workspaceId: string) {
    setWorkspaceSaving(true);
    setWorkspaceError('');
    try {
      const selectedWorkspace = await switchWorkspace(workspaceId);
      queryClient.setQueryData(['workspace'], selectedWorkspace);
      await queryClient.invalidateQueries();
      setWorkspaceMenu(null);
      setWorkspaceDialog(null);
      setSidebarOpen(false);
      setGlobalToast(`Switched to ${selectedWorkspace.name}.`);
      navigate(selectedWorkspace.onboardingCompleted ? '/dashboard' : '/onboarding', { replace: true });
    } catch (reason) {
      setWorkspaceError(reason instanceof Error ? reason.message : 'Unable to switch teamspaces.');
    } finally {
      setWorkspaceSaving(false);
    }
  }

  function startWorkspaceCreation() {
    setWorkspaceMenu(null);
    setWorkspaceError('');
    setNewWorkspaceName('');
    setWorkspaceDialog('create');
  }

  function openWorkspaceModulePicker() {
    const group = sidebarGroups.find(({ id }) => id === 'work-management');
    if (!group || !workspaceMenu) return;
    const panelWidth = Math.min(380, window.innerWidth - 24);
    setModulePickerPosition({
      top: Math.max(12, Math.min(workspaceMenu.top, window.innerHeight - 472)),
      left: Math.max(12, Math.min(workspaceMenu.left, window.innerWidth - panelWidth - 12)),
    });
    setGlobalModulePicker(true);
    setModulePickerGroupId(group.id);
    setModulePickerSearch('');
    setSelectedModuleRoutes([]);
    setModulePickerError('');
    setWorkspaceMenu(null);
  }

  function openSidebarActions(event: MouseEvent<HTMLButtonElement>, label: string, route: string, groupId: string, isShortcut: boolean) {
    event.stopPropagation();
    if (sidebarActionMenu?.route === route && sidebarActionMenu.groupId === groupId) {
      setSidebarActionMenu(null);
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const menuWidth = Math.min(240, window.innerWidth - 24);
    const menuHeight = isShortcut ? 280 : 190;
    const top = bounds.bottom + menuHeight + 12 <= window.innerHeight
      ? bounds.bottom + 4
      : Math.max(12, bounds.top - menuHeight - 4);
    setSidebarActionMenu({
      route,
      label,
      groupId,
      isShortcut,
      top,
      left: Math.max(12, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 12)),
    });
  }

  function toggleSidebarFavorite(route: string, label: string) {
    const isFavorite = sidebarFavorites.includes(route);
    const updatedFavorites = isFavorite
      ? sidebarFavorites.filter((favorite) => favorite !== route)
      : [...sidebarFavorites, route];
    try {
      localStorage.setItem(sidebarFavoritesStorageKey, JSON.stringify(updatedFavorites));
    } catch (reason) {
      setGlobalToast(reason instanceof Error ? `Unable to save favorite: ${reason.message}` : 'Unable to save favorite.');
      return;
    }

    setSidebarFavorites(updatedFavorites);
    setSidebarActionMenu(null);
    setGlobalToast(`${label} ${isFavorite ? 'removed from' : 'added to'} favorites.`);
  }

  function renameSidebarShortcut() {
    if (!sidebarActionMenu?.isShortcut) return;
    const { route, label, groupId } = sidebarActionMenu;
    const nextLabel = window.prompt('Rename sidebar shortcut', label)?.trim();
    if (!nextLabel) {
      setSidebarActionMenu(null);
      return;
    }
    if (nextLabel === label) {
      setSidebarActionMenu(null);
      return;
    }

    const updatedLabels = {
      ...sidebarShortcutLabels,
      [groupId]: { ...(sidebarShortcutLabels[groupId] ?? {}), [route]: nextLabel },
    };
    try {
      localStorage.setItem(sidebarModulesStorageKey, JSON.stringify({
        modules: addedSidebarModules,
        shortcutLabels: updatedLabels,
      }));
    } catch (reason) {
      setGlobalToast(reason instanceof Error ? `Unable to rename shortcut: ${reason.message}` : 'Unable to rename shortcut.');
      return;
    }

    setSidebarShortcutLabels(updatedLabels);
    setSidebarActionMenu(null);
    setGlobalToast(`Shortcut renamed to ${nextLabel}.`);
  }

  function removeSidebarShortcut() {
    if (!sidebarActionMenu?.isShortcut) return;
    const { route, label, groupId } = sidebarActionMenu;
    const updatedModules = { ...addedSidebarModules };
    const remainingRoutes = (updatedModules[groupId] ?? []).filter((savedRoute) => savedRoute !== route);
    if (remainingRoutes.length) updatedModules[groupId] = remainingRoutes;
    else delete updatedModules[groupId];

    const updatedLabels = { ...sidebarShortcutLabels };
    if (updatedLabels[groupId]) {
      const groupLabels = { ...updatedLabels[groupId] };
      delete groupLabels[route];
      if (Object.keys(groupLabels).length) updatedLabels[groupId] = groupLabels;
      else delete updatedLabels[groupId];
    }

    try {
      localStorage.setItem(sidebarModulesStorageKey, JSON.stringify({
        modules: updatedModules,
        shortcutLabels: updatedLabels,
      }));
    } catch (reason) {
      setGlobalToast(reason instanceof Error ? `Unable to remove shortcut: ${reason.message}` : 'Unable to remove shortcut.');
      return;
    }

    setAddedSidebarModules(updatedModules);
    setSidebarShortcutLabels(updatedLabels);
    setSidebarActionMenu(null);
    const groupLabel = sidebarGroups.find((group) => group.id === groupId)?.label ?? 'sidebar';
    setGlobalToast(`${label} shortcut removed from ${groupLabel}.`);
  }

  async function copySidebarPageLink() {
    if (!sidebarActionMenu) return;
    try {
      await navigator.clipboard.writeText(new URL(sidebarActionMenu.route, window.location.origin).toString());
      setGlobalToast('Page link copied to clipboard.');
    } catch (reason) {
      setGlobalToast(reason instanceof Error ? `Unable to copy page link: ${reason.message}` : 'Unable to copy page link.');
    }
    setSidebarActionMenu(null);
  }

  function refreshSidebarPage() {
    window.location.reload();
  }

  function addSelectedSidebarModules() {
    if (!modulePickerGroup || selectedModuleRoutes.length === 0) return;

    const updatedModules = {
      ...addedSidebarModules,
      [modulePickerGroup.id]: [...new Set([
        ...(addedSidebarModules[modulePickerGroup.id] ?? []),
        ...selectedModuleRoutes,
      ])],
    };
    try {
      localStorage.setItem(sidebarModulesStorageKey, JSON.stringify({
        modules: updatedModules,
        shortcutLabels: sidebarShortcutLabels,
      }));
    } catch (reason) {
      setModulePickerError(reason instanceof Error ? reason.message : 'Unable to save sidebar modules.');
      return;
    }

    setAddedSidebarModules(updatedModules);
    setGlobalToast(`${selectedModuleRoutes.length} module${selectedModuleRoutes.length === 1 ? '' : 's'} added to ${modulePickerGroup.label}.`);
    closeModulePicker();
  }

  function renderSidebarLink(item: (typeof sidebarModuleCatalog)[number], groupId: string, isShortcut = false) {
    const label = isShortcut ? sidebarShortcutLabels[groupId]?.[item.to] ?? item.label : item.label;
    const Icon = item.icon;
    const isMenuOpen = sidebarActionMenu?.route === item.to && sidebarActionMenu.groupId === groupId;

    return (
      <div className="sidebar-nav-link-row group" key={`${groupId}:${item.to}`}>
        <NavLink
          to={item.to}
          aria-label={label}
          data-tooltip={sidebarCollapsed ? label : undefined}
          data-tour-target={label === 'Pipeline' ? 'sidebar-pipeline' : label === 'Tasks' ? 'sidebar-tasks' : undefined}
          className={({ isActive }) =>
            `flex w-full items-center gap-3 rounded-xl px-3 py-2 pr-10 text-left text-sm font-medium transition ${
              isActive
                ? 'bg-brand-50 text-brand-700'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
            }`
          }
          onClick={() => {
            setSidebarOpen(false);
            setSidebarActionMenu(null);
          }}
        >
          <Icon className="h-4 w-4" />
          <span className="sidebar-label">{label}</span>
        </NavLink>
        {!sidebarCollapsed && (
          <button
            type="button"
            className="sidebar-nav-more"
            aria-label={`More actions for ${label}`}
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            onClick={(event) => openSidebarActions(event, label, item.to, groupId, isShortcut)}
          >
            <MoreHorizontal size={17} aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  const favoriteItems = sidebarFavorites.flatMap((route) => {
    const item = sidebarModuleCatalog.find((module) => module.to === route);
    return item ? [item] : [];
  });

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = localStorage.getItem('nexora.theme') === 'black' ? 'black' : 'light';
  }, []);

  useEffect(() => {
    const toast = (location.state as { toast?: string } | null)?.toast;
    if (!toast) return;
    setGlobalToast(toast);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: {} });
  }, [location, navigate]);

  useEffect(() => {
    if (!sidebarActionMenu && !workspaceMenu) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarActionMenu(null);
        setWorkspaceMenu(null);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [sidebarActionMenu, workspaceMenu]);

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
    restoreSession().then((restored) => {
      setAuthenticated(restored);
      setAuthReady(true);
    });
    return () => {
      window.removeEventListener('nexora.auth-expired', expire);
      window.removeEventListener('keydown', handleSearchShortcut);
    };
  }, []);

  function handleAuthenticated(newWorkspace = false, newUser = false) {
    const destination = newWorkspace ? '/onboarding' : newUser ? '/dashboard?gettingStarted=1' : '/dashboard';
    setPostAuthPath(destination);
    setAuthenticated(true);
    if (location.pathname === '/sso-callback') {
      navigate(destination, { replace: true });
    }
  }

  if (!authReady) {
    return <main className="auth-shell"><section className="auth-panel"><div className="auth-card"><p>Restoring your session...</p></div></section></main>;
  }

  const authenticationPaths = ['/login', '/register', '/reset-password', '/verify-email', '/sso-callback'];
  if (location.pathname === '/sso-callback') {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }
  if (!authenticated && !authenticationPaths.includes(location.pathname)) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (authenticated && ['/login', '/register'].includes(location.pathname)) {
    return <Navigate to={postAuthPath} replace />;
  }

  if (!authenticated) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  if (location.pathname === '/onboarding') {
    return (
      <WorkspaceOnboardingPage
        profile={profile.data}
        profileLoading={profile.isLoading}
        profileError={profile.error instanceof Error ? profile.error.message : ''}
        onProfileRetry={() => { void profile.refetch(); }}
        onComplete={() => navigate('/dashboard?gettingStarted=1', { replace: true })}
      />
    );
  }

  async function logout() {
    await logoutSession();
    setAuthenticated(false);
    navigate('/', { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="app-shell flex min-h-screen">
        <aside
          draggable={false}
          onDragStart={(event) => event.preventDefault()}
          className={`app-sidebar w-72 border-r border-slate-200 bg-white p-4 shadow-sm ${sidebarOpen ? 'is-open' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
        >
          <div className="sidebar-brand mb-4 flex items-center gap-3 px-2">
            <EnzoLogo className="sidebar-brand-logo" />
            <button
              type="button"
              className="mobile-sidebar-close-button"
              aria-label="Close navigation"
              title="Close navigation"
              onClick={() => setSidebarOpen(false)}
            >
              <X size={19} />
            </button>
            <button type="button" className="sidebar-collapse-button" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              <PanelLeft size={18} />
            </button>
          </div>
          <div className="workspace-brand mb-5 flex items-center gap-2">
            <button
              type="button"
              className="workspace-select-button"
              onClick={(event) => openWorkspaceMenu(event, 'picker')}
              aria-haspopup="dialog"
              aria-expanded={workspaceMenu?.kind === 'picker'}
            >
              <span className="workspace-avatar" aria-hidden="true">{workspaceInitials(currentWorkspaceName)}</span>
              <span className="workspace-name" title={currentWorkspaceName}>{currentWorkspaceName}</span>
              {workspaceMenu?.kind === 'picker' ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="workspace-actions-button"
              onClick={(event) => openWorkspaceMenu(event, 'actions')}
              aria-label="Teamspace actions"
              aria-haspopup="menu"
              aria-expanded={workspaceMenu?.kind === 'actions'}
              title="Teamspace actions"
            >
              <MoreHorizontal size={19} aria-hidden="true" />
            </button>
          </div>

          <nav className="sidebar-nav">
            {favoriteItems.length > 0 && (
              <div className="sidebar-nav-group">
                {!sidebarCollapsed && (
                  <div className="sidebar-group-heading px-3 pb-1">
                    <p className="text-[10px] font-bold tracking-wider text-slate-400">FAVORITES</p>
                  </div>
                )}
                <div className="space-y-1">
                  {favoriteItems.map((item) => renderSidebarLink(item, 'favorites'))}
                </div>
              </div>
            )}
            {sidebarGroups.map((group, groupIndex) => {
              const addedItems = (addedSidebarModules[group.id] ?? []).flatMap((route) => {
                const item = sidebarModuleCatalog.find((module) => module.to === route);
                return item ? [{ item, isShortcut: true }] : [];
              });
              const groupItems = [
                ...group.items.map((item) => ({ item, isShortcut: false })),
                ...addedItems,
              ];
              return (
              <div key={group.id} className="sidebar-nav-group">
                {!sidebarCollapsed && (
                  <div className={`sidebar-group-heading px-3 pb-1 ${groupIndex > 0 ? 'pt-3' : ''}`}>
                    <p className="text-[10px] font-bold tracking-wider text-slate-400">{group.label}</p>
                    {group.id !== 'main' && (
                      <button
                        type="button"
                        className="sidebar-add-module-button"
                        aria-label={`Add modules to ${group.label.toLowerCase()}`}
                        title={`Add modules to ${group.label.toLowerCase()}`}
                        onClick={(event) => {
                          const bounds = event.currentTarget.getBoundingClientRect();
                          const panelWidth = Math.min(380, window.innerWidth - 24);
                          setModulePickerPosition({
                            top: Math.max(12, Math.min(bounds.top, window.innerHeight - 472)),
                            left: Math.max(12, Math.min(bounds.right - 8, window.innerWidth - panelWidth - 12)),
                          });
                          setGlobalModulePicker(false);
                          setModulePickerGroupId(group.id);
                          setModulePickerSearch('');
                          setSelectedModuleRoutes([]);
                          setModulePickerError('');
                        }}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
                <div className="space-y-1">
                  {groupItems.map(({ item, isShortcut }) => renderSidebarLink(item, group.id, isShortcut))}
                </div>
              </div>
              );
            })}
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
              <button type="button" data-tour-target="notifications" onClick={() => setNotificationOpen((value) => !value)} aria-label={notificationOpen ? 'Close notifications' : 'Open notifications'} className={`notification-trigger relative rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:border-brand-300 hover:bg-brand-50 ${notificationOpen ? 'is-open' : ''}`}>
                <span className="sr-only">Notifications</span>
                <Bell size={18} aria-hidden="true" />
                {Number(notificationCount.data ?? 0) > 0 && <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-semibold text-white">{Number(notificationCount.data ?? 0)}</span>}
              </button>
              <button
                type="button"
                data-tour-target="profile"
                onClick={() => navigate('/settings/profile')}
                aria-label={`Open profile and subscription details. Current plan: ${planLabel}`}
                title={`Current plan: ${subscription.data?.currentPlan ?? 'Loading'}`}
                className="group relative flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50"
              >
                <div className="profile-plan-avatar flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-brand-100 text-brand-700">
                  {profilePhoto.data
                    ? <img className="h-full w-full object-cover" src={profilePhoto.data} alt="" />
                    : <CircleUserRound className="h-5 w-5" />}
                </div>
                <span className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-200 bg-slate-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition group-hover:opacity-100">
                  {profile.data?.email ?? 'Your workspace'}
                </span>
              </button>
            </div>
          </header>

          <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading page...</div>}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<>
              <DashboardOverview userName={getDisplayName(profile.data?.firstName, profile.data?.lastName)} />
              {profile.data?.email && new URLSearchParams(location.search).get('gettingStarted') !== '1' && (
                <DashboardAnnouncement accountId={profile.data.userNumber ? String(profile.data.userNumber) : profile.data.email} />
              )}
            </>} />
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
            <Route path="/enhancements" element={<EnhancementsPage />} />
            <Route path="/pricing" element={<UpgradePlanPage />} />
            <Route path="/pricing/:planCode" element={<UpgradePlanPage />} />
            <Route path="/settings/profile" element={<SettingsPage onLogout={logout} />} />
            <Route path="/crm/:module/:id" element={<GenericRecordDetailPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          </Suspense>
        </main>
      </div>
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} onSelect={(module, id) => { setSearchOpen(false); navigate(`/crm/${module}/${id}`); }} />
      <NotificationCenter open={notificationOpen} onClose={() => setNotificationOpen(false)} />
      <CrmAssistantWidget />
      {workspaceMenu && (
        <>
          <div className="workspace-menu-backdrop" onMouseDown={() => setWorkspaceMenu(null)} />
          {workspaceMenu.kind === 'picker' ? (
            <section
              className="workspace-picker"
              style={{ top: workspaceMenu.top, left: workspaceMenu.left }}
              role="dialog"
              aria-label="Teamspace switcher"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div className="workspace-picker-heading">Your teamspaces</div>
              {workspaceNameEditing ? (
                <form className="workspace-rename-form" onSubmit={saveWorkspaceName}>
                  <label htmlFor="workspace-name-input">Teamspace name</label>
                  <input
                    id="workspace-name-input"
                    value={workspaceNameDraft}
                    maxLength={120}
                    autoFocus
                    onChange={(event) => {
                      setWorkspaceNameDraft(event.target.value);
                      setWorkspaceError('');
                    }}
                  />
                  {workspaceError && <p className="workspace-menu-error">{workspaceError}</p>}
                  <div className="workspace-rename-actions">
                    <button type="button" onClick={() => { setWorkspaceNameEditing(false); setWorkspaceError(''); }}>Cancel</button>
                    <button type="submit" disabled={!workspaceNameDraft.trim() || workspaceSaving}>
                      {workspaceSaving ? 'Saving...' : <><Check size={15} /> Save</>}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="workspace-current-row">
                  <span className="workspace-avatar" aria-hidden="true">{workspaceInitials(currentWorkspaceName)}</span>
                  <span className="workspace-current-name" title={currentWorkspaceName}>{currentWorkspaceName}</span>
                  {currentWorkspaceMembership?.isOwner && (
                    <>
                      <button
                        type="button"
                        className="workspace-edit-button"
                        aria-label="Rename teamspace"
                        title="Rename teamspace"
                        disabled={workspaceSaving}
                        onClick={() => {
                          setWorkspaceNameDraft(currentWorkspaceName);
                          setWorkspaceNameEditing(true);
                          setWorkspaceError('');
                        }}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className="workspace-delete-button"
                        aria-label="Delete teamspace permanently"
                        title="Delete teamspace permanently"
                        disabled={workspaceSaving}
                        onClick={() => void deleteCurrentWorkspace()}
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                </div>
              )}
              {workspaceMemberships.isLoading && <p className="workspace-menu-status">Loading teamspaces...</p>}
              {workspaceMemberships.error && <p className="workspace-menu-error">{workspaceMemberships.error instanceof Error ? workspaceMemberships.error.message : 'Unable to load teamspaces.'}</p>}
              {(workspaceMemberships.data ?? []).filter((membership) => !membership.isCurrent).map((membership) => (
                <button
                  type="button"
                  className="workspace-switch-row"
                  key={membership.id}
                  disabled={workspaceSaving}
                  onClick={() => void selectWorkspace(membership.id)}
                >
                  <span className="workspace-avatar" aria-hidden="true">{workspaceInitials(membership.name)}</span>
                  <span className="workspace-current-name" title={membership.name}>{membership.name}</span>
                  {workspaceSaving && <span className="workspace-menu-status">Switching...</span>}
                </button>
              ))}
              <div className="workspace-picker-footer">
                <button type="button" onClick={() => { setWorkspaceMenu(null); setWorkspaceDialog('list'); setWorkspaceError(''); }}>
                  <Eye size={16} /> View all teamspaces
                </button>
              </div>
            </section>
          ) : (
            <div
              className="workspace-actions-menu"
              style={{ top: workspaceMenu.top, left: workspaceMenu.left }}
              role="menu"
              aria-label="Teamspace actions"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <button type="button" role="menuitem" onClick={startWorkspaceCreation}>
                <Plus size={17} /> New Teamspace
              </button>
              <button type="button" role="menuitem" onClick={() => { setWorkspaceMenu(null); setSidebarOpen(false); navigate('/documents?createFolder=1'); }}>
                <FolderPlus size={17} /> Create Folder
              </button>
              <button type="button" role="menuitem" onClick={openWorkspaceModulePicker}>
                <PanelsTopLeft size={17} /> Add Modules
              </button>
              <div className="workspace-menu-divider" role="separator" />
              <button type="button" role="menuitem" onClick={() => { setWorkspaceMenu(null); setSidebarOpen(false); navigate('/enhancements?tab=workspace'); }}>
                <Settings size={17} /> Manage CRM Teamspace
              </button>
              <div className="workspace-menu-divider" role="separator" />
              <button type="button" role="menuitem" onClick={() => { setWorkspaceMenu(null); setWorkspaceDialog('list'); setWorkspaceError(''); }}>
                <Eye size={17} /> View All Teamspace
              </button>
            </div>
          )}
        </>
      )}
      {sidebarActionMenu && (
        <>
          <div className="sidebar-actions-backdrop" onMouseDown={() => setSidebarActionMenu(null)} />
          <div
            className="sidebar-actions-menu"
            style={{ top: sidebarActionMenu.top, left: sidebarActionMenu.left }}
            role="menu"
            aria-label={`${sidebarActionMenu.label} page actions`}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <a
              href={sidebarActionMenu.route}
              target="_blank"
              rel="noreferrer"
              role="menuitem"
              onClick={() => setSidebarActionMenu(null)}
            >
              <ExternalLink size={15} aria-hidden="true" />
              Open in new tab
            </a>
            <button type="button" role="menuitem" onClick={copySidebarPageLink}>
              <Copy size={15} aria-hidden="true" />
              Copy page link
            </button>
            <button type="button" role="menuitem" onClick={() => toggleSidebarFavorite(sidebarActionMenu.route, sidebarActionMenu.label)}>
              <Star size={15} fill={sidebarFavorites.includes(sidebarActionMenu.route) ? 'currentColor' : 'none'} aria-hidden="true" />
              {sidebarFavorites.includes(sidebarActionMenu.route) ? 'Remove from favorites' : 'Add to favorites'}
            </button>
            {sidebarActionMenu.isShortcut && (
              <>
                <div className="sidebar-actions-divider" role="separator" />
                <button type="button" role="menuitem" onClick={renameSidebarShortcut}>
                  <Pencil size={15} aria-hidden="true" />
                  Rename shortcut
                </button>
                <button type="button" className="sidebar-actions-danger" role="menuitem" onClick={removeSidebarShortcut}>
                  <Trash2 size={15} aria-hidden="true" />
                  Remove shortcut
                </button>
              </>
            )}
            <div className="sidebar-actions-divider" role="separator" />
            <button type="button" role="menuitem" onClick={refreshSidebarPage}>
              <RefreshCw size={15} aria-hidden="true" />
              Refresh page
            </button>
          </div>
        </>
      )}
      {workspaceDialog && (
        <div className="dialog-backdrop workspace-dialog-backdrop" onMouseDown={() => { if (!workspaceSaving) setWorkspaceDialog(null); }}>
          <section className="form-view-dialog workspace-dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className="dialog-heading">
              <div>
                <p className="form-eyebrow">{workspaceDialog === 'create' ? 'Workspace' : 'Your account'}</p>
                <h2 id="workspace-dialog-title">{workspaceDialog === 'create' ? 'New Teamspace' : 'All Teamspaces'}</h2>
              </div>
              <button type="button" className="dialog-close" onClick={() => { setWorkspaceDialog(null); setWorkspaceError(''); }} aria-label="Close dialog"><X size={18} /></button>
            </div>
            {workspaceDialog === 'create' ? (
              <form onSubmit={createNewWorkspace}>
                <label className="wide-field">Teamspace name
                  <input
                    value={newWorkspaceName}
                    onChange={(event) => { setNewWorkspaceName(event.target.value); setWorkspaceError(''); }}
                    maxLength={120}
                    autoFocus
                    required
                    placeholder="e.g. Northwind Sales"
                  />
                </label>
                <p className="workspace-dialog-hint">You’ll become the owner of this teamspace and can invite teammates after setup.</p>
                {workspaceError && <p className="workspace-menu-error">{workspaceError}</p>}
                <div className="dialog-actions">
                  <button type="button" className="button-secondary" disabled={workspaceSaving} onClick={() => { setWorkspaceDialog(null); setWorkspaceError(''); }}>Cancel</button>
                  <button type="submit" className="button-primary" disabled={!newWorkspaceName.trim() || workspaceSaving}>
                    {workspaceSaving ? 'Creating...' : 'Create teamspace'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                {workspaceMemberships.error && <p className="workspace-menu-error">{workspaceMemberships.error instanceof Error ? workspaceMemberships.error.message : 'Unable to load teamspaces.'}</p>}
                <div className="workspace-dialog-list">
                  {(workspaceMemberships.data ?? []).map((membership) => (
                    <button
                      type="button"
                      key={membership.id}
                      disabled={membership.isCurrent || workspaceSaving}
                      onClick={() => void selectWorkspace(membership.id)}
                    >
                      <span className="workspace-avatar" aria-hidden="true">{workspaceInitials(membership.name)}</span>
                      <span className="workspace-dialog-copy">
                        <strong>{membership.name}</strong>
                        <small>{membership.isCurrent ? 'Current teamspace' : `${membership.role.replaceAll('_', ' ').toLowerCase()} · ${membership.ownerEmail}`}</small>
                      </span>
                      {membership.isCurrent ? <Check size={17} /> : workspaceSaving ? <span>Switching...</span> : <ChevronDown size={16} />}
                    </button>
                  ))}
                  {!workspaceMemberships.isLoading && !workspaceMemberships.error && !workspaceMemberships.data?.length && (
                    <p className="workspace-menu-status">You don’t belong to any teamspaces yet.</p>
                  )}
                </div>
                {workspaceError && <p className="workspace-menu-error">{workspaceError}</p>}
                <div className="dialog-actions">
                  <button type="button" className="button-secondary" onClick={() => startWorkspaceCreation()}>
                    <Plus size={16} /> New Teamspace
                  </button>
                  <button type="button" className="button-secondary" onClick={() => setWorkspaceDialog(null)}>Done</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {modulePickerGroup && modulePickerPosition && (
        <div
          className="sidebar-module-picker-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModulePicker();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') closeModulePicker();
          }}
        >
          <section
            className="sidebar-module-picker"
            style={modulePickerPosition}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sidebar-module-picker-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="sidebar-module-picker-header">
              <h2 id="sidebar-module-picker-title">Add Modules</h2>
              {globalModulePicker && (
                <label className="sidebar-module-picker-group-select">
                  <span className="sr-only">Add modules to</span>
                  <select
                    value={modulePickerGroup.id}
                    onChange={(event) => {
                      setModulePickerGroupId(event.target.value);
                      setSelectedModuleRoutes([]);
                    }}
                  >
                    {sidebarGroups.filter(({ id }) => id !== 'main').map((group) => (
                      <option key={group.id} value={group.id}>{group.label}</option>
                    ))}
                  </select>
                </label>
              )}
              <button type="button" onClick={closeModulePicker} aria-label="Close module picker">
                <X size={17} />
              </button>
            </header>
            <label className="sidebar-module-picker-search">
              <Search size={17} aria-hidden="true" />
              <input
                autoFocus
                type="search"
                placeholder="Search Module"
                value={modulePickerSearch}
                onChange={(event) => setModulePickerSearch(event.target.value)}
              />
            </label>
            <div className="sidebar-module-picker-list">
              {filteredModules.length ? filteredModules.map(({ label, to, icon: Icon }) => (
                <label key={to} className="sidebar-module-picker-option">
                  <input
                    type="checkbox"
                    checked={selectedModuleRoutes.includes(to)}
                    onChange={() => setSelectedModuleRoutes((current) => (
                      current.includes(to) ? current.filter((route) => route !== to) : [...current, to]
                    ))}
                  />
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                </label>
              )) : (
                <p className="sidebar-module-picker-empty">No available modules match your search.</p>
              )}
            </div>
            {modulePickerError && <p className="sidebar-module-picker-error" role="alert">{modulePickerError}</p>}
            <footer className="sidebar-module-picker-footer">
              <button type="button" className="sidebar-module-picker-cancel" onClick={closeModulePicker}>Cancel</button>
              <button
                type="button"
                className="sidebar-module-picker-add"
                disabled={selectedModuleRoutes.length === 0}
                onClick={addSelectedSidebarModules}
              >
                Add
              </button>
            </footer>
          </section>
        </div>
      )}
      {location.pathname === '/dashboard' && new URLSearchParams(location.search).get('gettingStarted') === '1' && (
        <GettingStartedPage
          onComplete={() => {
            setSidebarOpen(false);
            navigate('/dashboard', { replace: true });
          }}
          onSidebarStepChange={setSidebarOpen}
        />
      )}
      {globalToast && <SuccessToast message={globalToast} onClose={() => setGlobalToast('')} />}
    </div>
  );
}

function NotFoundPage() {
  const navigate = useNavigate();
  return <div className="space-y-4 p-6"><p className="form-eyebrow">ENZO CRM</p><h1 className="text-3xl font-semibold">Page not found</h1><p className="text-sm text-slate-500">The page you requested does not exist.</p><div className="flex gap-2"><button type="button" className="button-secondary" onClick={() => navigate(-1)}><ArrowUpRight size={16} /> Back</button><button type="button" className="button-primary" onClick={() => navigate('/dashboard')}><LayoutDashboard size={16} /> Dashboard</button></div></div>;
}

export default App;
