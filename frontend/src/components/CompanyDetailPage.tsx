import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BriefcaseBusiness, CalendarDays, CheckSquare, Eye, Mail, MessageSquareText, Pencil, Phone, Save, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ActivityTimeline } from './ActivityTimeline';
import { ConfirmDialog } from './ConfirmDialog';
import { createActivity, createModuleRecord, deleteModuleRecord, fetchCompanyContacts, fetchModuleRecord, fetchRelatedDeals, fetchTimeline, sendEmail } from '../lib/crmApi';

type QuickAction = 'call' | 'email' | 'task' | 'meeting' | 'note' | 'deal' | null;

export function CompanyDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id = '' } = useParams();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [quickAction, setQuickAction] = useState<QuickAction>(null);
  const [draft, setDraft] = useState({ title: '', notes: '', subject: '', body: '', type: 'Outbound', outcome: 'Connected', duration: '15', callDate: new Date().toISOString().slice(0, 16), status: 'TODO', dueDate: new Date().toISOString().slice(0, 10), startDateTime: new Date().toISOString().slice(0, 16), endDateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16), location: '', name: '' });
  const company = useQuery({ queryKey: ['module-record', 'companies', id], queryFn: () => fetchModuleRecord('companies', id), enabled: Boolean(id) });
  const contacts = useQuery({ queryKey: ['company-contacts', id], queryFn: () => fetchCompanyContacts(id), enabled: Boolean(id) });
  const deals = useQuery({ queryKey: ['company-deals', id], queryFn: () => fetchRelatedDeals('companies', id), enabled: Boolean(id) });
  const timeline = useQuery({ queryKey: ['timeline', 'companies', id], queryFn: () => fetchTimeline('companies', id), enabled: Boolean(id) });
  const deletion = useMutation({ mutationFn: () => deleteModuleRecord('companies', id), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['module', 'companies'] }); navigate('/crm/companies', { state: { toast: 'Company deleted successfully.' } }); } });

  const refreshTimeline = () => { queryClient.invalidateQueries({ queryKey: ['timeline', 'companies', id] }); queryClient.invalidateQueries({ queryKey: ['notifications'] }); };

  const handleAction = async (type: Exclude<QuickAction, null>) => {
    if (!company.data) return;
    const baseMetadata = { companyId: id, contactId: contacts.data?.[0]?.id ? String(contacts.data[0].id) : null, dealId: deals.data?.[0]?.id ? String(deals.data[0].id) : null };
    if (type === 'call') {
      const created = await createModuleRecord('calls', { contact: company.data.name ?? 'Company', companyId: id, contactId: contacts.data?.[0]?.id ?? null, dealId: deals.data?.[0]?.id ?? null, callDate: draft.callDate, callType: draft.type, outcome: draft.outcome, duration: draft.duration, notes: draft.notes, owner: 'Current user' });
      await createActivity({ type: 'CALL', title: 'Call logged', description: draft.notes || 'Call recorded for the company.', entityType: 'companies', entityId: id, metadata: { ...baseMetadata, callType: draft.type, outcome: draft.outcome, duration: draft.duration } });
      queryClient.setQueryData(['timeline', 'companies', id], (current: any[] = []) => [{ id: String(created.id), type: 'CALL', title: 'Call logged', description: draft.notes || 'Call logged', userEmail: 'you', metadata: { ...baseMetadata }, createdAt: new Date().toISOString() }, ...current]);
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'email') {
      const selectedContact = contacts.data?.find((contact) => String(contact.email ?? '').length > 0) ?? contacts.data?.[0];
      const toAddress = selectedContact?.email ?? company.data.email ?? 'team@example.com';
      const sent = await sendEmail({ to: String(toAddress), subject: draft.subject || `Following up with ${company.data.name ?? 'company'}`, body: draft.body || `Hello,\n\nWe are following up regarding ${company.data.name ?? 'your company'}.\n\nBest,\n`, companyId: id, contactId: selectedContact?.id ? String(selectedContact.id) : null, dealId: deals.data?.[0]?.id ? String(deals.data[0].id) : null });
      await createActivity({ type: 'EMAIL_SENT', title: 'Email sent', description: draft.subject || 'Email sent', entityType: 'companies', entityId: id, metadata: { ...baseMetadata, subject: draft.subject || 'Following up', status: sent.status } });
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'task') {
      const created = await createModuleRecord('tasks', { title: draft.title || 'Follow up with company', status: draft.status, priority: 'MEDIUM', dueDate: draft.dueDate, companyId: id, contactId: contacts.data?.[0]?.id ?? null, dealId: deals.data?.[0]?.id ?? null, owner: 'Current user' });
      await createActivity({ type: 'TASK_CREATED', title: 'Task created', description: String(created.title ?? 'Follow up task'), entityType: 'companies', entityId: id, metadata: { ...baseMetadata, taskId: String(created.id) } });
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'meeting') {
      const created = await createModuleRecord('meetings', { title: draft.title || `Meeting with ${company.data.name ?? 'company'}`, startDateTime: draft.startDateTime, endDateTime: draft.endDateTime, location: draft.location || 'Zoom', status: 'SCHEDULED', companyId: id, contactId: contacts.data?.[0]?.id ?? null, dealId: deals.data?.[0]?.id ?? null, organizer: 'Current user' });
      await createActivity({ type: 'MEETING_CREATED', title: 'Meeting scheduled', description: String(created.title ?? (draft.title || 'Meeting scheduled')), entityType: 'companies', entityId: id, metadata: { ...baseMetadata, meetingId: String(created.id) } });
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'note') {
      await createActivity({ type: 'NOTE', title: 'Note added', description: draft.notes, entityType: 'companies', entityId: id, metadata: { ...baseMetadata } });
      refreshTimeline();
      setQuickAction(null);
      return;
    }
    if (type === 'deal') {
      const created = await createModuleRecord('deals', { name: draft.name || `${company.data.name ?? 'Company'} opportunity`, amount: '0', stage: 'NEW', companyId: id, contactId: contacts.data?.[0]?.id ?? null, status: 'OPEN', owner: 'Current user' });
      await createActivity({ type: 'DEAL_CREATED', title: 'Deal created', description: String(created.name ?? (draft.name || 'Opportunity created')), entityType: 'companies', entityId: id, metadata: { ...baseMetadata, dealId: String(created.id) } });
      refreshTimeline();
      setQuickAction(null);
    }
  };

  if (company.isLoading) return <div className="p-6 text-sm text-slate-500">Loading company...</div>;
  if (company.error || !company.data) return <div className="space-y-4 p-6"><h1 className="text-2xl font-semibold">Company not found</h1><button type="button" className="button-secondary" onClick={() => navigate('/crm/companies')}><ArrowLeft size={16} /> Back to companies</button></div>;
  const record = company.data;
  const fields = Object.entries(record).filter(([key]) => !['id', 'module', 'createdAt', 'updatedAt'].includes(key));
  const renderFieldValue = (key: string, value: unknown) => {
    if (typeof value === 'string' && value.startsWith('data:image/')) {
      return <img src={value} alt={key} className="h-24 w-24 rounded-xl object-cover border border-slate-200 bg-slate-50" />;
    }
    return value == null || value === '' ? 'Not provided' : String(value);
  };
  return <div className="space-y-5 p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="back-button" onClick={() => navigate('/crm/companies')}><ArrowLeft size={17} /> Companies</button><div className="flex gap-2"><button type="button" className="button-secondary" onClick={() => navigate(`/modules/companies/${id}/edit`, { state: { returnTo: `/crm/companies/${id}` } })}><Pencil size={16} /> Edit</button><button type="button" className="button-secondary" disabled={deletion.isPending} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Delete</button></div></div>
    <div><p className="form-eyebrow">CRM / Companies</p><h1 className="text-3xl font-semibold">{String(record.name ?? 'Company')}</h1></div>
    {deletion.error && <p className="form-error">{deletion.error instanceof Error ? deletion.error.message : 'Unable to delete company.'}</p>}
    <section className="form-card p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3"><div className="flex-1"><p className="text-sm text-slate-500">Company overview</p></div><div className="flex flex-wrap gap-2"><button type="button" className="button-secondary" onClick={() => setQuickAction('email')}><Mail size={16} /> Email</button><button type="button" className="button-secondary" onClick={() => setQuickAction('call')}><Phone size={16} /> Call</button><button type="button" className="button-secondary" onClick={() => setQuickAction('meeting')}><CalendarDays size={16} /> Meeting</button><button type="button" className="button-secondary" onClick={() => setQuickAction('task')}><CheckSquare size={16} /> Task</button><button type="button" className="button-secondary" onClick={() => setQuickAction('note')}><MessageSquareText size={16} /> Note</button><button type="button" className="button-secondary" onClick={() => setQuickAction('deal')}><BriefcaseBusiness size={16} /> Deal</button></div></div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Email</div><div className="mt-2 text-sm font-medium">{String(record.email ?? 'Not provided')}</div></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Phone</div><div className="mt-2 text-sm font-medium">{String(record.phone ?? 'Not provided')}</div></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Contacts</div><div className="mt-2 text-sm font-medium">{String(contacts.data?.length ?? 0)}</div></div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Deals</div><div className="mt-2 text-sm font-medium">{String(deals.data?.length ?? 0)}</div></div>
      </div>
    </section>
    <section className="form-card p-6"><h2 className="mb-5 text-lg font-semibold">Company Information</h2><div className="grid gap-4 md:grid-cols-2">{fields.map(([key, value]) => <div key={key} className="border-b border-slate-100 pb-3"><dt className="text-xs uppercase tracking-wide text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</dt><dd className="mt-1 text-sm">{renderFieldValue(key, value)}</dd></div>)}</div></section>
    <section className="form-card p-6"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">Contacts ({contacts.data?.length ?? 0})</h2><button type="button" className="button-primary" onClick={() => navigate('/crm/contacts/new', { state: { companyId: id } })}>Add contact</button></div>{contacts.isLoading ? <p className="text-sm text-slate-500">Loading contacts...</p> : contacts.error ? <p className="form-error">Unable to load company contacts.</p> : contacts.data?.length ? <div className="space-y-3">{contacts.data.map((contact) => <div key={String(contact.id)} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3"><div><p className="font-medium">{String(contact.name ?? (`${contact.firstName ?? ''} ${contact.lastName ?? ''}`.trim() || 'Contact'))}</p><p className="text-sm text-slate-500">{String(contact.email ?? 'Not provided')} · {String(contact.phone ?? 'Not provided')}</p></div><button type="button" className="button-secondary" onClick={() => navigate(`/crm/contacts/${contact.id}`)}><Eye size={16} /> View</button></div>)}</div> : <p className="text-sm text-slate-500">No contacts associated with this company.</p>}</section>
    <section className="form-card p-6"><h2 className="mb-4 text-lg font-semibold">Deals ({deals.data?.length ?? 0})</h2>{deals.isLoading ? <p className="text-sm text-slate-500">Loading deals...</p> : deals.data?.length ? deals.data.map((deal) => <button type="button" className="mr-3 border-b border-slate-100 pb-2 text-left text-sm underline" key={String(deal.id)} onClick={() => navigate(`/crm/deals/${deal.id}`)}>{String(deal.name)} · {String(deal.amount ?? '0')} · {String(deal.stage ?? 'NEW')}</button>) : <p className="text-sm text-slate-500">No deals associated with this company.</p>}</section>
    <section className="form-card p-6"><div className="mb-4"><h2 className="text-lg font-semibold">Activity timeline</h2></div>{<ActivityTimeline items={timeline.data ?? []} loading={timeline.isLoading} error={timeline.isError ? 'Unable to load company activity.' : null} emptyMessage="No activity recorded for this company yet." />}</section>
    {confirmDelete && <ConfirmDialog title="Delete company?" message="Related contacts must be removed or reassigned first." confirmLabel="Delete company" pending={deletion.isPending} onCancel={() => setConfirmDelete(false)} onConfirm={() => deletion.mutate()} />}
    {quickAction && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4" onClick={() => setQuickAction(null)}><div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}><div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-semibold">{quickAction === 'deal' ? 'Create deal' : quickAction === 'call' ? 'Log call' : quickAction === 'email' ? 'Send email' : quickAction === 'task' ? 'Create task' : quickAction === 'meeting' ? 'Schedule meeting' : 'Add note'}</h3><button type="button" className="button-secondary" onClick={() => setQuickAction(null)}>Close</button></div>
      {quickAction === 'call' && <div className="space-y-3"><label className="block text-sm">Call type<input value={draft.type} onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">Outcome<input value={draft.outcome} onChange={(event) => setDraft((current) => ({ ...current, outcome: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Duration<input value={draft.duration} onChange={(event) => setDraft((current) => ({ ...current, duration: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">Date/time<input type="datetime-local" value={draft.callDate} onChange={(event) => setDraft((current) => ({ ...current, callDate: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><label className="block text-sm">Notes<textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} rows={4} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><button type="button" className="button-primary" onClick={() => handleAction('call')}><Save size={16} /> Save call</button></div>}
      {quickAction === 'email' && <div className="space-y-3"><label className="block text-sm">To<input value={String((contacts.data?.find((contact) => String(contact.email ?? '').length > 0) ?? contacts.data?.[0])?.email ?? record.email ?? '')} readOnly className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2" /></label><label className="block text-sm">Subject<input value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Following up" /></label><label className="block text-sm">Message<textarea value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} rows={6} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Write your message here..." /></label><button type="button" className="button-primary" onClick={() => handleAction('email')}><Send size={16} /> Send email</button></div>}
      {quickAction === 'task' && <div className="space-y-3"><label className="block text-sm">Title<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Follow up with company" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Status<select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"><option value="TODO">TODO</option><option value="IN_PROGRESS">IN_PROGRESS</option><option value="COMPLETED">COMPLETED</option></select></label><label className="block text-sm">Due date<input type="date" value={draft.dueDate} onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><button type="button" className="button-primary" onClick={() => handleAction('task')}><Save size={16} /> Save task</button></div>}
      {quickAction === 'meeting' && <div className="space-y-3"><label className="block text-sm">Title<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Strategy review" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Start<input type="datetime-local" value={draft.startDateTime} onChange={(event) => setDraft((current) => ({ ...current, startDateTime: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">End<input type="datetime-local" value={draft.endDateTime} onChange={(event) => setDraft((current) => ({ ...current, endDateTime: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><label className="block text-sm">Location<input value={draft.location} onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><button type="button" className="button-primary" onClick={() => handleAction('meeting')}><CalendarDays size={16} /> Save meeting</button></div>}
      {quickAction === 'note' && <div className="space-y-3"><label className="block text-sm">Note<textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} rows={6} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Add context for this company..." /></label><button type="button" className="button-primary" onClick={() => handleAction('note')}><Save size={16} /> Save note</button></div>}
      {quickAction === 'deal' && <div className="space-y-3"><label className="block text-sm">Deal name<input value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Expansion opportunity" /></label><button type="button" className="button-primary" onClick={() => handleAction('deal')}><BriefcaseBusiness size={16} /> Create deal</button></div>}
    </div></div>}
  </div>;
}
