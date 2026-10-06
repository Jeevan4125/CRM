import { BellRing, CalendarDays, CheckCheck, Clock3, Mail, MessageSquareText, Phone, ReceiptText, Sparkles } from 'lucide-react';

type TimelineItem = {
  id: string;
  type: string;
  title: string;
  description?: string;
  createdAt?: string;
  userEmail?: string;
  metadata?: Record<string, unknown>;
};

const iconByType: Record<string, typeof Mail> = {
  EMAIL: Mail,
  EMAIL_SENT: Mail,
  EMAIL_RECEIVED: Mail,
  CALL: Phone,
  MEETING: CalendarDays,
  TASK_CREATED: CheckCheck,
  TASK_COMPLETED: CheckCheck,
  TASK_DUE: Clock3,
  NOTE: MessageSquareText,
  DEAL_STAGE_CHANGED: Sparkles,
  PAYMENT_RECEIVED: ReceiptText,
  INVOICE_CREATED: ReceiptText,
  INVOICE_OVERDUE: BellRing,
  STATUS_CHANGED: BellRing,
  DEFAULT: Sparkles,
};

function groupByDate(items: TimelineItem[]) {
  return items.reduce<Record<string, TimelineItem[]>>((result, item) => {
    const key = item.createdAt ? new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent';
    result[key] = result[key] ?? [];
    result[key].push(item);
    return result;
  }, {});
}

export function ActivityTimeline({ items, loading, error, emptyMessage = 'No activity recorded yet.' }: { items: TimelineItem[]; loading?: boolean; error?: string | null; emptyMessage?: string }) {
  if (loading) return <div className="p-4 text-sm text-slate-500">Loading timeline...</div>;
  if (error) return <div className="p-4 text-sm text-rose-600">{error}</div>;
  if (!items.length) return <div className="p-4 text-sm text-slate-500">{emptyMessage}</div>;
  const grouped = groupByDate(items);
  return <div className="space-y-5">
    {Object.entries(grouped).map(([day, entries]) => (
      <div key={day} className="space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">{day}</div>
        <div className="space-y-3">
          {entries.map((event) => {
            const Icon = iconByType[String(event.type ?? '').toUpperCase()] ?? iconByType.DEFAULT;
            return <div key={event.id} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Icon size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{String(event.type ?? 'EVENT').replace(/_/g, ' ')}</span>
                  {event.userEmail && <span className="text-xs text-slate-400">•</span>}
                  {event.userEmail && <span className="text-xs text-slate-500">{event.userEmail}</span>}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-800">{event.title || 'Activity'}</div>
                {event.description && <div className="mt-1 text-sm text-slate-600">{event.description}</div>}
                {event.metadata && Object.keys(event.metadata).length > 0 && <div className="mt-2 text-xs text-slate-500">{Object.entries(event.metadata).slice(0, 3).map(([key, value]) => `${key}: ${String(value)}`).join(' · ')}</div>}
                <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-500"><Clock3 size={12} /> {event.createdAt ? new Date(event.createdAt).toLocaleString() : 'Just now'}</div>
              </div>
            </div>;
          })}
        </div>
      </div>
    ))}
  </div>;
}
