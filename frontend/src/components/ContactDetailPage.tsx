import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BriefcaseBusiness, Building2, CalendarDays, CheckSquare, Mail, MessageSquareText, Pencil, Phone, Save, Send, Unlink } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ActivityTimeline } from './ActivityTimeline';
import { assignContactCompany, createActivity, createModuleRecord, fetchModuleRecord, fetchRelatedDeals, fetchTimeline, sendEmail } from '../lib/crmApi';

type QuickAction = 'call' | 'email' | 'task' | 'meeting' | 'note' | null;

export function ContactDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id = '' } = useParams();
  const [quickAction, setQuickAction] = useState<QuickAction>(null);
  const [draft, setDraft] = useState({ title: '', notes: '', subject: '', body: '', type: 'Outbound', outcome: 'Connected', duration: '15', callDate: new Date().toISOString().slice(0, 16), status: 'TODO', dueDate: new Date().toISOString().slice(0, 10), startDateTime: new Date().toISOString().slice(0, 16), endDateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16), location: '' });
  const contact = useQuery({ queryKey: ['module-record', 'contacts', id], queryFn: () => fetchModuleRecord('contacts', id), enabled: Boolean(id) });
  const record = contact.data;
  const company = useQuery({ queryKey: ['module-record', 'companies', String(record?.companyId ?? '')], queryFn: () => fetchModuleRecord('companies', String(record?.companyId)), enabled: Boolean(record?.companyId) });
  const deals = useQuery({ queryKey: ['contact-deals', id], queryFn: () => fetchRelatedDeals('contacts', id), enabled: Boolean(id) });
  const timeline = useQuery({ queryKey: ['timeline', 'contacts', id], queryFn: () => fetchTimeline('contacts', id), enabled: Boolean(id) });
  const removeCompany = useMutation({ mutationFn: () => assignContactCompany(id, null), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['module-record', 'contacts', id] }); queryClient.invalidateQueries({ queryKey: ['company-contacts'] }); } });

  const quickActionLabel = useMemo(() => ({ call: 'Log call', email: 'Send email', task: 'Create task', meeting: 'Schedule meeting', note: 'Add note' })[quickAction ?? 'call'] ?? 'Quick action', [quickAction]);

  const refreshTimeline = () => { queryClient.invalidateQueries({ queryKey: ['timeline', 'contacts', id] }); queryClient.invalidateQueries({ queryKey: ['notifications'] }); queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }); };

  const createAction = async (type: 'call' | 'email' | 'task' | 'meeting' | 'note') => {
    if (!record) return;
    const baseMetadata = { contactId: id, companyId: record.companyId ? String(record.companyId) : null, dealId: deals.data?.[0]?.id ? String(deals.data[0].id) : null };
    if (type === 'call') {
      await createModuleRecord('calls', { contact: record.name ?? record.email ?? 'Contact', contactId: id, companyId: record.companyId ?? null, dealId: deals.data?.[0]?.id ?? null, callDate: draft.callDate, callType: draft.type, outcome: draft.outcome, duration: draft.duration, notes: draft.notes, owner: record.owner ?? 'Current user' });
      await createActivity({ type: 'CALL', title: `Call ${draft.type ?? 'logged'}`, description: draft.notes || `Call recorded with ${record.name ?? 'the contact'}.`, entityType: 'contacts', entityId: id, metadata: { ...baseMetadata, callType: draft.type, outcome: draft.outcome, duration: draft.duration } });
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'email') {
      const emailBody = draft.body || 'Hi ' + (record.name ?? 'there') + ',\n\nThank you for your time.\n\nBest,\n';
      const sent = await sendEmail({ to: String(record.email ?? ''), subject: draft.subject || 'Following up', body: emailBody, contactId: id, companyId: record.companyId ?? null, dealId: deals.data?.[0]?.id ?? null });
      await createActivity({ type: 'EMAIL_SENT', title: 'Email sent', description: draft.subject || 'Email sent', entityType: 'contacts', entityId: id, metadata: { ...baseMetadata, subject: draft.subject || 'Following up', status: sent.status } });
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'task') {
      const created = await createModuleRecord('tasks', { title: draft.title || 'Follow up task', status: draft.status, priority: 'MEDIUM', dueDate: draft.dueDate, contactId: id, companyId: record.companyId ?? null, dealId: deals.data?.[0]?.id ?? null, owner: record.owner ?? 'Current user' });
      await createActivity({ type: 'TASK_CREATED', title: 'Task created', description: String(created.title ?? (draft.title || 'Follow up task')), entityType: 'contacts', entityId: id, metadata: { ...baseMetadata, taskId: String(created.id) } });
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'meeting') {
      const created = await createModuleRecord('meetings', { title: draft.title || `Meeting with ${record.name ?? 'contact'}`, startDateTime: draft.startDateTime, endDateTime: draft.endDateTime, location: draft.location || 'Zoom', status: 'SCHEDULED', contactId: id, companyId: record.companyId ?? null, dealId: deals.data?.[0]?.id ?? null, organizer: 'Current user' });
      await createActivity({ type: 'MEETING_CREATED', title: 'Meeting scheduled', description: String(created.title ?? (draft.title || 'Meeting scheduled')), entityType: 'contacts', entityId: id, metadata: { ...baseMetadata, meetingId: String(created.id) } });
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'note') {
      const noteText = draft.notes.trim();
      await createActivity({ type: 'NOTE', title: 'Note added', description: noteText, entityType: 'contacts', entityId: id, metadata: { ...baseMetadata } });
      refreshTimeline();
      setQuickAction(null);
    }
  };

  if (contact.isLoading) return <div className="p-6 text-sm text-slate-500">Loading contact...</div>;
  if (contact.error || !record) return <div className="space-y-4 p-6"><h1 className="text-2xl font-semibold">Contact not found</h1><button type="button" className="button-secondary" onClick={() => navigate('/crm/contacts')}><ArrowLeft size={16} /> Back to contacts</button></div>;
  const fields = Object.entries(record).filter(([key]) => !['id', 'module', 'createdAt', 'updatedAt', 'companyId', 'owner'].includes(key));
  const renderFieldValue = (key: string, value: unknown) => {
    if (typeof value === 'string' && value.startsWith('data:image/')) {
      return <img src={value} alt={key} className="h-24 w-24 rounded-xl object-cover border border-slate-200 bg-slate-50" />;
    }
    return value == null || value === '' ? 'Not provided' : String(value);
  };

  return <div className="space-y-5 p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="back-button" onClick={() => navigate('/crm/contacts')}><ArrowLeft size={17} /> Contacts</button><button type="button" className="button-secondary" onClick={() => navigate(`/modules/contacts/${id}/edit`, { state: { returnTo: `/crm/contacts/${id}` } })}><Pencil size={16} /> Edit</button></div>
    <div><p className="form-eyebrow">CRM / Contacts</p><h1 className="text-3xl font-semibold">{String(record.name ?? (`${record.firstName ?? ''} ${record.lastName ?? ''}`.trim() || 'Contact'))}</h1></div>
    <section className="form-card p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex-1"><p className="text-sm text-slate-500">Contact summary</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="button-secondary" onClick={() => setQuickAction('call')}><Phone size={16} /> Call</button>
          <button type="button" className="button-secondary" onClick={() => setQuickAction('email')}><Mail size={16} /> Email</button>
          <button type="button" className="button-secondary" onClick={() => setQuickAction('task')}><CheckSquare size={16} /> Task</button>
          <button type="button" className="button-secondary" onClick={() => setQuickAction('meeting')}><CalendarDays size={16} /> Meeting</button>
          <button type="button" className="button-secondary" onClick={() => setQuickAction('note')}><MessageSquareText size={16} /> Note</button>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Email</div><div className="mt-2 text-sm font-medium">{String(record.email ?? 'Not provided')}</div></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Phone</div><div className="mt-2 text-sm font-medium">{String(record.phone ?? 'Not provided')}</div></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Company</div><div className="mt-2 text-sm font-medium">{company.data ? <button type="button" onClick={() => navigate(`/crm/companies/${company.data.id}`)} className="text-left underline">{String(company.data.name ?? 'Company')}</button> : 'No company'}</div></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Owner</div><div className="mt-2 text-sm font-medium">{String(record.owner ?? 'Unassigned')}</div></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Status</div><div className="mt-2 text-sm font-medium">{String(record.status ?? 'NEW')}</div></div>
      </div>
    </section>
    <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
      <div className="form-card p-6">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">Overview</h2>{record.companyId && <button type="button" className="button-secondary" disabled={removeCompany.isPending} onClick={() => removeCompany.mutate()}><Unlink size={16} /> Remove from company</button>}</div>
        <div className="grid gap-4 md:grid-cols-2">{fields.map(([key, value]) => <div key={key} className="border-b border-slate-100 pb-3"><dt className="text-xs uppercase tracking-wide text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</dt><dd className="mt-1 text-sm">{renderFieldValue(key, value)}</dd></div>)}</div>
      </div>
      <div className="form-card p-6">
        <div className="mb-5 flex items-center justify-between"><h2 className="flex items-center gap-2 text-lg font-semibold"><Building2 size={18} /> Company</h2></div>
        {company.isLoading ? <p className="text-sm text-slate-500">Loading company...</p> : company.data ? <button type="button" className="text-left text-sm underline" onClick={() => navigate(`/crm/companies/${company.data.id}`)}>{String(company.data.name ?? 'Company')}</button> : <p className="text-sm text-slate-500">No company assigned.</p>}
      </div>
    </section>
    <section className="form-card p-6"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">Deals ({deals.data?.length ?? 0})</h2><button type="button" className="button-secondary" onClick={() => navigate('/crm/deals/new')}><BriefcaseBusiness size={16} /> New deal</button></div>{deals.isLoading ? <p className="text-sm text-slate-500">Loading deals...</p> : deals.data?.length ? <div className="space-y-3">{deals.data.map((deal) => <button type="button" className="block w-full rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50" key={String(deal.id)} onClick={() => navigate(`/crm/deals/${deal.id}`)}><div className="flex items-center justify-between gap-3"><span className="font-medium">{String(deal.name)}</span><span className="text-xs uppercase tracking-[0.14em] text-slate-500">{String(deal.stage ?? 'NEW')}</span></div><div className="mt-2 text-sm text-slate-600">₹{String(deal.amount ?? '0')} · {String(deal.status ?? 'Open')}</div></button>)}</div> : <p className="text-sm text-slate-500">No deals associated with this contact.</p>}</section>
    <section className="form-card p-6"><div className="mb-4"><h2 className="text-lg font-semibold">Activity</h2></div>{<ActivityTimeline items={timeline.data ?? []} loading={timeline.isLoading} error={timeline.isError ? 'Unable to load contact activity.' : null} emptyMessage="No activity recorded for this contact yet." />}</section>
    {quickAction && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4" onClick={() => setQuickAction(null)}><div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}><div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-semibold">{quickActionLabel}</h3><button type="button" className="button-secondary" onClick={() => setQuickAction(null)}>Close</button></div>
        {quickAction === 'call' && <div className="space-y-3"><label className="block text-sm">Call type<input value={draft.type} onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">Outcome<input value={draft.outcome} onChange={(event) => setDraft((current) => ({ ...current, outcome: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Duration<input value={draft.duration} onChange={(event) => setDraft((current) => ({ ...current, duration: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">Date/time<input type="datetime-local" value={draft.callDate} onChange={(event) => setDraft((current) => ({ ...current, callDate: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><label className="block text-sm">Notes<textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} rows={4} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><button type="button" className="button-primary" onClick={() => createAction('call')}><Save size={16} /> Save call</button></div>}
        {quickAction === 'email' && <div className="space-y-3"><label className="block text-sm">To<input value={String(record.email ?? '')} readOnly className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2" /></label><label className="block text-sm">Subject<input value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Following up" /></label><label className="block text-sm">Message<textarea value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} rows={6} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Write your message here..." /></label><button type="button" className="button-primary" onClick={() => createAction('email')}><Send size={16} /> Send email</button></div>}
        {quickAction === 'task' && <div className="space-y-3"><label className="block text-sm">Title<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Follow up with customer" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Status<select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"><option value="TODO">TODO</option><option value="IN_PROGRESS">IN_PROGRESS</option><option value="COMPLETED">COMPLETED</option></select></label><label className="block text-sm">Due date<input type="date" value={draft.dueDate} onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><button type="button" className="button-primary" onClick={() => createAction('task')}><Save size={16} /> Save task</button></div>}
        {quickAction === 'meeting' && <div className="space-y-3"><label className="block text-sm">Title<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Discovery call" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Start<input type="datetime-local" value={draft.startDateTime} onChange={(event) => setDraft((current) => ({ ...current, startDateTime: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">End<input type="datetime-local" value={draft.endDateTime} onChange={(event) => setDraft((current) => ({ ...current, endDateTime: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><label className="block text-sm">Location<input value={draft.location} onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><button type="button" className="button-primary" onClick={() => createAction('meeting')}><CalendarDays size={16} /> Save meeting</button></div>}
        {quickAction === 'note' && <div className="space-y-3"><label className="block text-sm">Note<textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} rows={6} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Add context for this contact..." /></label><button type="button" className="button-primary" onClick={() => createAction('note')}><Save size={16} /> Save note</button></div>}
      </div></div>}
  </div>;
}
