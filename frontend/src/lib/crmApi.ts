export type ModuleRecord = Record<string, string | number | boolean | null>;

type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
  totalCount?: number;
  totalPages?: number;
  pageNumber?: number;
  pageSize?: number;
};

export type PaginatedResult<T> = {
  data: T;
  totalCount: number;
  totalPages: number;
  pageNumber: number;
  pageSize: number;
};

type AuthPayload = {
  accessToken: string;
  tokenType: string;
  email: string;
  role: string;
};

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8080/api';
let accessToken: string | null = null;

export function clearAuth() {
  accessToken = null;
  localStorage.removeItem('nexora.email');
  localStorage.removeItem('nexora.role');
  window.dispatchEvent(new Event('nexora.auth-expired'));
}

export async function logout(): Promise<void> {
  try {
    await request<void>('/auth/logout', { method: 'POST' }, false);
  } finally {
    clearAuth();
  }
}

export async function restoreSession(): Promise<boolean> {
  try {
    const response = await request<AuthPayload>('/auth/refresh', { method: 'POST' }, false);
    storeAuth(response);
    return true;
  } catch {
    clearAuth();
    return false;
  }
}

async function request<T>(path: string, options?: RequestInit, retry = true, unwrap = true): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      headers: {
        ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(options?.headers ?? {}),
      },
      ...options,
    });
  } catch {
    throw new Error('CRM backend is unavailable. Start PostgreSQL and the Spring Boot backend on port 8080.');
  }

  if (!response.ok) {
    if (response.status === 401 && retry && !path.startsWith('/auth/')) {
      try {
        const refreshed = await request<AuthPayload>('/auth/refresh', { method: 'POST' }, false);
        accessToken = refreshed.accessToken;
        return request<T>(path, options, false, unwrap);
      } catch {
        clearAuth();
      }
      throw new Error('Your session has expired. Sign in again.');
    }
    if (response.status === 403) {
      throw new Error('You do not have permission to import data. Please ask a workspace admin to grant Import access.');
    }
    let message = `CRM backend request failed: ${response.status}`;
    try {
      const errorBody = (await response.json()) as { message?: string; details?: Record<string, string> };
      if (errorBody.message) {
        message = errorBody.details
          ? `${errorBody.message}: ${Object.values(errorBody.details).join(' ')}`
          : errorBody.message;
      }
    } catch {
      // Keep the status fallback when the backend does not return JSON.
    }
    throw new Error(message);
  }

  const json = (await response.json()) as ApiEnvelope<T>;
  return (unwrap ? json.data : json) as T;
}

export type DocumentRecord = {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  extension: string;
  fileSize: number;
  folderId: string | null;
  folderName: string | null;
  author: string;
  favorite: boolean;
  deleted: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DocumentFolder = { id: string; name: string; parentId: string | null; createdAt: string; updatedAt: string };

export async function fetchDocuments(params: { page: number; size: number; folderId?: string | null; search?: string; type?: string; favorite?: boolean; deleted?: boolean; sort?: string; direction?: string }): Promise<PaginatedResult<DocumentRecord[]>> {
  const query = new URLSearchParams({ page: String(params.page), size: String(params.size), type: params.type ?? 'all', favorite: String(params.favorite ?? false), deleted: String(params.deleted ?? false), sort: params.sort ?? 'createdAt', direction: params.direction ?? 'desc' });
  if (params.folderId) query.set('folderId', params.folderId);
  if (params.search?.trim()) query.set('search', params.search.trim());
  const envelope = await request<ApiEnvelope<DocumentRecord[]>>(`/documents?${query.toString()}`, undefined, true, false);
  return { data: envelope.data, totalCount: envelope.totalCount ?? envelope.data.length, totalPages: envelope.totalPages ?? 1, pageNumber: envelope.pageNumber ?? params.page, pageSize: envelope.pageSize ?? params.size };
}

export async function fetchDocumentFolders(parentId?: string | null): Promise<DocumentFolder[]> { return request<DocumentFolder[]>(`/documents/folders${parentId ? `?parentId=${encodeURIComponent(parentId)}` : ''}`); }
export async function createDocumentFolder(name: string, parentId?: string | null): Promise<DocumentFolder> { return request<DocumentFolder>('/documents/folders', { method: 'POST', body: JSON.stringify({ name, parentId }) }); }
export async function uploadDocuments(files: File[], folderId?: string | null): Promise<DocumentRecord[]> { const body = new FormData(); files.forEach((file) => body.append('files', file)); const query = folderId ? `?folderId=${encodeURIComponent(folderId)}` : ''; return request<DocumentRecord[]>(`/documents/upload${query}`, { method: 'POST', body }); }
export async function updateDocument(id: string, name: string): Promise<DocumentRecord> { return request<DocumentRecord>(`/documents/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }); }
export async function moveDocument(id: string, folderId: string | null): Promise<DocumentRecord> { return request<DocumentRecord>(`/documents/${id}/folder`, { method: 'PATCH', body: JSON.stringify({ folderId }) }); }
export async function setDocumentFavorite(id: string, favorite: boolean): Promise<DocumentRecord> { return request<DocumentRecord>(`/documents/${id}/favorite`, { method: 'PATCH', body: JSON.stringify({ favorite }) }); }
export async function trashDocument(id: string): Promise<DocumentRecord> { return request<DocumentRecord>(`/documents/${id}`, { method: 'DELETE' }); }
export async function restoreDocument(id: string): Promise<DocumentRecord> { return request<DocumentRecord>(`/documents/${id}/restore`, { method: 'POST' }); }
export async function permanentlyDeleteDocument(id: string): Promise<boolean> { await request<void>(`/documents/${id}/permanent`, { method: 'DELETE' }); return true; }
export async function shareDocument(id: string, email: string, permission: 'VIEWER' | 'EDITOR'): Promise<Record<string, unknown>> { return request<Record<string, unknown>>(`/documents/${id}/share`, { method: 'POST', body: JSON.stringify({ email, permission }) }); }
export async function searchDocumentUsers(query: string): Promise<Array<{ id: string; email: string; name: string }>> { return request<Array<{ id: string; email: string; name: string }>>(`/documents/users?q=${encodeURIComponent(query)}`); }
export async function downloadDocument(id: string, inline = false): Promise<Blob> {
  const response = await fetch(`${API_BASE}/documents/${id}/download${inline ? '?inline=true' : ''}`, { credentials: 'include', headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} });
  if (!response.ok) throw new Error(response.status === 403 ? 'You do not have access to this document.' : `Unable to download document (${response.status}).`);
  return response.blob();
}

export async function fetchModuleRecords(module: string, query?: string): Promise<ModuleRecord[]> {
  return fetchModulePage(module, 0, 50, query).then((result) => result.data);
}

export async function fetchModulePage(module: string, page: number, size: number, query?: string): Promise<PaginatedResult<ModuleRecord[]>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (query?.trim()) params.set('q', query.trim());
  const envelope = await request<ApiEnvelope<ModuleRecord[]>>(`/modules/${module}?${params.toString()}`, undefined, true, false);
  return {
    data: envelope.data,
    totalCount: envelope.totalCount ?? envelope.data.length,
    totalPages: envelope.totalPages ?? 1,
    pageNumber: envelope.pageNumber ?? page,
    pageSize: envelope.pageSize ?? size,
  };
}

export async function fetchTaskPage(page: number, size: number, filters: { query?: string; status?: string; priority?: string; overdue?: boolean }): Promise<PaginatedResult<ModuleRecord[]>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (filters.query?.trim()) params.set('q', filters.query.trim());
  if (filters.status) params.set('status', filters.status);
  if (filters.priority) params.set('priority', filters.priority);
  if (filters.overdue) params.set('overdue', 'true');
  const envelope = await request<ApiEnvelope<ModuleRecord[]>>(`/modules/tasks?${params.toString()}`, undefined, true, false);
  return { data: envelope.data, totalCount: envelope.totalCount ?? envelope.data.length, totalPages: envelope.totalPages ?? 1, pageNumber: envelope.pageNumber ?? page, pageSize: envelope.pageSize ?? size };
}

export async function createModuleRecord(module: string, payload: Record<string, unknown>): Promise<ModuleRecord> {
  return request<ModuleRecord>(`/modules/${module}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchModuleRecord(module: string, id: string): Promise<ModuleRecord> {
  return request<ModuleRecord>(`/modules/${module}/${id}`);
}

export async function updateModuleRecord(
  module: string,
  id: string,
  payload: Record<string, unknown>,
): Promise<ModuleRecord> {
  return request<ModuleRecord>(`/modules/${module}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteModuleRecord(module: string, id: string): Promise<boolean> {
  await request<void>(`/modules/${module}/${id}`, {
    method: 'DELETE',
  });
  return true;
}

export async function updateLeadStatus(id: string, status: string): Promise<ModuleRecord> {
  return request<ModuleRecord>(`/modules/leads/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function convertLead(id: string): Promise<{ lead: ModuleRecord; contact: ModuleRecord; company: ModuleRecord | null }> {
  return request<{ lead: ModuleRecord; contact: ModuleRecord; company: ModuleRecord | null }>(`/modules/leads/${id}/convert`, { method: 'POST' });
}

export async function fetchCompanyContacts(id: string): Promise<ModuleRecord[]> {
  return request<ModuleRecord[]>(`/companies/${id}/contacts`);
}

export async function assignContactCompany(id: string, companyId: string | null): Promise<ModuleRecord> {
  return request<ModuleRecord>(`/contacts/${id}/company`, {
    method: 'PATCH',
    body: JSON.stringify({ companyId }),
  });
}

export async function updateDealStage(id: string, stage: string): Promise<ModuleRecord> {
  return request<ModuleRecord>(`/deals/${id}/stage`, { method: 'PATCH', body: JSON.stringify({ stage }) });
}

export async function fetchPipeline(): Promise<{ stages: Array<{ stage: string; count: number; amount: number }>; activeValue: number }> {
  return request<{ stages: Array<{ stage: string; count: number; amount: number }>; activeValue: number }>('/pipeline');
}

export async function fetchDealRelated(id: string): Promise<{ deal: ModuleRecord; activities: ModuleRecord[]; notes: ModuleRecord[] }> {
  return request<{ deal: ModuleRecord; activities: ModuleRecord[]; notes: ModuleRecord[] }>(`/deals/${id}/related`);
}

export async function addDealNote(id: string, note: string): Promise<ModuleRecord> {
  return request<ModuleRecord>(`/deals/${id}/notes`, { method: 'POST', body: JSON.stringify({ note }) });
}

export async function fetchRelatedDeals(type: 'companies' | 'contacts', id: string): Promise<ModuleRecord[]> {
  return request<ModuleRecord[]>(`/${type}/${id}/deals`);
}

export async function updateTaskStatus(id: string, status: string): Promise<ModuleRecord> {
  return request<ModuleRecord>(`/tasks/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
}

export async function fetchActivities(start?: string, end?: string): Promise<ModuleRecord[]> {
  const params = new URLSearchParams();
  if (start) params.set('start', start);
  if (end) params.set('end', end);
  return request<ModuleRecord[]>(`/activities${params.toString() ? `?${params.toString()}` : ''}`);
}

export type DashboardData = {
  totalRevenue: number;
  invoiceTotal: number;
  newLeads: number;
  qualifiedLeads: number;
  openOpportunities: number;
  wonDeals: number;
  conversionRate: number;
  customerCount: number;
  moduleCounts: Record<string, number>;
  statusBreakdown: Record<string, Record<string, number>>;
  trend: Record<string, number>;
  revenueTrend: Array<{ month: string; revenue: number }>;
  dealRevenueTrend: Array<{ month: string; revenue: number }>;
  pipeline: Array<{ stage: string; count: number; amount: number }>;
  recentActivity: Array<{ id: string; module: string; label: string; detail: string; updatedAt: string }>;
  focusItems: Array<{ title: string; dueDate: string; priority: string; status: string }>;
  totalLeads: number;
  convertedLeads: number;
  lostLeads: number;
  totalCompanies: number;
  totalDeals: number;
  lostDeals: number;
  activePipelineValue: number;
  wonDealValue: number;
  totalTasks: number;
  completedTasks: number;
  totalCalls: number;
  totalMeetings: number;
  totalQuotes: number;
  totalInvoices: number;
  totalPayments: number;
  totalPaid: number;
  outstandingAmount: number;
  overdueAmount: number;
};

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  entityType: string;
  entityId: string;
  read: boolean;
  createdAt: string;
};

export type ActivityItem = {
  id: string;
  type: string;
  title: string;
  description: string;
  entityType: string;
  entityId: string;
  userEmail: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export async function fetchDashboard(year?: number, month?: number): Promise<DashboardData> {
  const params = new URLSearchParams();
  if (year) params.set('year', String(year));
  if (month) params.set('month', String(month));
  return request<DashboardData>(`/dashboard${params.toString() ? `?${params.toString()}` : ''}`);
}

export async function fetchNotifications(): Promise<NotificationItem[]> {
  return request<NotificationItem[]>('/notifications');
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  return request<{ count: number }>('/notifications/unread-count').then((value) => Number(value.count ?? 0));
}

export async function markNotificationRead(id: string): Promise<NotificationItem> {
  return request<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH' });
}

export async function markAllNotificationsRead(): Promise<void> {
  await request<{ updated: number }>('/notifications/read-all', { method: 'PATCH' });
}

export async function deleteNotification(id: string): Promise<void> {
  await request<void>(`/notifications/${id}`, { method: 'DELETE' });
}

export async function searchCRM(query: string): Promise<Record<string, Array<{ id: string; module: string; label: string; data: Record<string, unknown> }>>> {
  const q = query.trim();
  if (!q) return {};
  const payload = await request<{ results: Record<string, Array<{ id: string; module: string; label: string; data: Record<string, unknown> }>> }>('/search?q=' + encodeURIComponent(q));
  return payload.results ?? {};
}

export async function fetchTimeline(entityType?: string, entityId?: string): Promise<ActivityItem[]> {
  const params = new URLSearchParams();
  if (entityType) params.set('entityType', entityType);
  if (entityId) params.set('entityId', entityId);
  return request<ActivityItem[]>(`/timeline${params.toString() ? `?${params.toString()}` : ''}`);
}

export async function createActivity(payload: Record<string, unknown>): Promise<ActivityItem> {
  return request<ActivityItem>('/activities', { method: 'POST', body: JSON.stringify(payload) });
}

export async function sendEmail(payload: Record<string, unknown>): Promise<{ id: string; status: string }> {
  return request<{ id: string; status: string }>('/emails/send', { method: 'POST', body: JSON.stringify(payload) });
}

export async function fetchEmailTemplates(): Promise<Array<{ id: string; name: string; subject: string; body: string }>> {
  return request<Array<{ id: string; name: string; subject: string; body: string }>>('/email-templates');
}

export type UserProfile = {
  firstName: string;
  lastName: string;
  email: string;
  organizationName: string | null;
  role: string | null;
  createdAt: string | null;
};

export async function fetchProfile(): Promise<UserProfile> {
  return request<UserProfile>('/auth/profile');
}

export async function updateProfile(payload: { firstName: string; lastName: string; organizationName: string }): Promise<UserProfile> {
  return request<UserProfile>('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) });
}

export async function login(payload: { email: string; password: string }) {
  const response = await request<AuthPayload>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  storeAuth(response);
  return response;
}

export async function register(payload: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  organizationName: string;
  role: string;
}) {
  const response = await request<AuthPayload>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  storeAuth(response);
  return response;
}

export type ImportJob = {
  id: string;
  module: string;
  fileName: string;
  status: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  createdAt: string;
  completedAt?: string | null;
  errorSummary?: string | null;
  summary?: Record<string, unknown>;
  config?: Record<string, unknown>;
};

export async function fetchImportModules(): Promise<Array<{ value: string; label: string; description: string; requiredFields: string[] }>> {
  return request<Array<{ value: string; label: string; description: string; requiredFields: string[] }>>('/imports/modules');
}

export async function fetchImportJobs(): Promise<ImportJob[]> {
  return request<ImportJob[]>('/imports/jobs');
}

export async function fetchImportJob(id: string): Promise<ImportJob> {
  return request<ImportJob>(`/imports/jobs/${id}`);
}

export async function createImportJob(payload: Record<string, unknown>): Promise<{ id: string }> {
  return request<{ id: string }>('/imports/jobs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteImportJob(id: string): Promise<boolean> {
  await request<void>(`/imports/jobs/${id}`, { method: 'DELETE' });
  return true;
}

export async function downloadImportTemplate(module: string): Promise<Blob> {
  const response = await fetch(`${API_BASE}/imports/templates/${module}`, {
    credentials: 'include',
    headers: {
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });
  if (!response.ok) {
    throw new Error('Unable to download the import template.');
  }
  return response.blob();
}

function storeAuth(response: AuthPayload) {
  accessToken = response.accessToken;
  localStorage.setItem('nexora.email', response.email);
  localStorage.setItem('nexora.role', response.role);
}
