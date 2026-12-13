import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { deleteNotification, fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../lib/crmApi';
import './NotificationCenter.css';

function resolveNotificationTarget(item: { entityType?: string; entityId?: string; type?: string }): string | null {
  if (!item.entityType || !item.entityId) return null;
  const entityType = String(item.entityType).toLowerCase();
  const entityId = String(item.entityId);
  if (['contacts', 'companies', 'leads', 'deals', 'invoices', 'products', 'quotes', 'payments', 'tickets', 'campaigns', 'tasks', 'meetings', 'calls'].includes(entityType)) {
    return `/crm/${entityType}/${entityId}`;
  }
  if (entityType === 'tasks' || entityType === 'meetings' || entityType === 'calls') return `/modules/${entityType}/${entityId}/edit`;
  return null;
}

export function NotificationCenter({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const notifications = useQuery({ queryKey: ['notifications'], queryFn: fetchNotifications, enabled: open });
  const markRead = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['notifications'] }); queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }); },
  });
  const clearAll = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['notifications'] }); queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }); },
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteNotification(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['notifications'] }); queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }); },
  });
  if (!open) return null;
  const list = notifications.data ?? [];
  return <>
    <button type="button" aria-label="Close notifications" className="notification-center-backdrop fixed inset-0 z-30 bg-slate-950/10" onClick={onClose} />
    <div className="notification-center-panel fixed right-4 top-20 z-40 w-[420px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
      <div className="notification-center-header flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="notification-center-title flex items-center gap-2"><Bell size={16} className="text-brand-700" /><h3 className="text-sm font-semibold text-slate-900">Notifications</h3></div>
        <div className="notification-center-actions flex items-center gap-2">
          <button type="button" className="notification-center-mark-all button-secondary !px-2 !py-1 text-xs" onClick={() => clearAll.mutate()} disabled={clearAll.isPending}><CheckCheck size={14} /> Mark all read</button>
          <button type="button" aria-label="Close notifications" className="notification-center-close rounded-lg border border-slate-200 p-1" onClick={onClose}><X size={15} /></button>
        </div>
      </div>
      <div className="notification-center-list max-h-[500px] overflow-auto p-2">
        {notifications.isLoading ? <div className="notification-center-state p-4 text-sm text-slate-500">Loading notifications...</div> : list.length === 0 ? <div className="notification-center-state p-4 text-sm text-slate-500">No notifications yet.</div> : list.map((item) => {
          const target = resolveNotificationTarget(item);
          return <button type="button" key={item.id} className={`notification-center-item ${item.read ? 'is-read' : 'is-unread'} mb-2 block w-full rounded-xl border p-3 text-left ${item.read ? 'border-slate-200 bg-slate-50' : 'border-brand-200 bg-brand-50/50'}`} onClick={() => { if (target) { onClose(); navigate(target); } }}>
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="notification-center-item-title text-sm font-semibold text-slate-900">{item.title}</p><p className="notification-center-item-message mt-1 text-sm text-slate-600">{item.message}</p><p className="notification-center-item-time mt-2 text-[11px] uppercase tracking-[0.14em] text-slate-500">{new Date(item.createdAt).toLocaleString()}</p></div><button type="button" className="notification-center-delete rounded-lg border border-slate-200 p-1" onClick={(event) => { event.stopPropagation(); remove.mutate(item.id); }} title="Delete notification"><Trash2 size={14} /></button></div><div className="mt-3 flex items-center gap-2"><button type="button" className="notification-center-mark-read button-secondary !px-2 !py-1 text-xs" onClick={(event) => { event.stopPropagation(); markRead.mutate(item.id); }}>{item.read ? 'Mark unread' : 'Mark read'}</button>{target && <span className="notification-center-open-record text-[10px] uppercase tracking-[0.14em] text-brand-700">Open record</span>}</div></button>;
        })}
      </div>
    </div>
  </>;
}
