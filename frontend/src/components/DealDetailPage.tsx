import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ArrowLeft, CalendarDays, CheckSquare, Mail, MessageSquareText, Pencil, Phone, Save, Send, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { ActivityTimeline } from './ActivityTimeline';
import { addDealNote, createActivity, createModuleRecord, deleteModuleRecord, fetchDealRelated, fetchModuleRecord, fetchTimeline, sendEmail, updateDealStage } from '../lib/crmApi';
import { ConfirmDialog } from './ConfirmDialog';

const stages = ['NEW', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];
export function DealDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id = '' } = useParams();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingStage, setPendingStage] = useState<string | null>(null);
  const [quickAction, setQuickAction] = useState<'email' | 'task' | 'note' | 'call' | 'meeting' | null>(null);
  const [draft, setDraft] = useState({ title: '', notes: '', subject: '', body: '', status: 'TODO', dueDate: new Date().toISOString().slice(0, 10), callType: 'Outbound', outcome: 'Connected', duration: '15', callDate: new Date().toISOString().slice(0, 16), startDateTime: new Date().toISOString().slice(0, 16), endDateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16), location: '' });
  const deal = useQuery({ queryKey: ['module-record', 'deals', id], queryFn: () => fetchModuleRecord('deals', id), enabled: Boolean(id) });
  const related = useQuery({ queryKey: ['deal-related', id], queryFn: () => fetchDealRelated(id), enabled: Boolean(id) });
  const timeline = useQuery({ queryKey: ['timeline', 'deals', id], queryFn: () => fetchTimeline('deals', id), enabled: Boolean(id) });
  const company = useQuery({ queryKey: ['module-record', 'companies', String(deal.data?.companyId ?? '')], queryFn: () => fetchModuleRecord('companies', String(deal.data?.companyId)), enabled: Boolean(deal.data?.companyId) });
  const contact = useQuery({ queryKey: ['module-record', 'contacts', String(deal.data?.contactId ?? '')], queryFn: () => fetchModuleRecord('contacts', String(deal.data?.contactId)), enabled: Boolean(deal.data?.contactId) });
  const stageMutation = useMutation({ mutationFn: (stage: string) => updateDealStage(id, stage), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['module-record', 'deals', id] }); queryClient.invalidateQueries({ queryKey: ['deal-related', id] }); queryClient.invalidateQueries({ queryKey: ['timeline', 'deals', id] }); queryClient.invalidateQueries({ queryKey: ['pipeline'] }); queryClient.invalidateQueries({ queryKey: ['module', 'deals'] }); queryClient.invalidateQueries({ queryKey: ['dashboard'] }); queryClient.invalidateQueries({ queryKey: ['reports-dashboard'] }); setPendingStage(null); } });
  const noteMutation = useMutation({ mutationFn: (note: string) => addDealNote(id, note), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['deal-related', id] }); queryClient.invalidateQueries({ queryKey: ['timeline', 'deals', id] }); } });
  const deletion = useMutation({ mutationFn: () => deleteModuleRecord('deals', id), onSuccess: () => navigate('/crm/deals', { state: { toast: 'Deal deleted successfully.' } }) });

  const handleQuickAction = async (type: Exclude<typeof quickAction, null>) => {
    if (!deal.data) return;
    const baseMetadata = { dealId: id, companyId: deal.data.companyId ? String(deal.data.companyId) : null, contactId: deal.data.contactId ? String(deal.data.contactId) : null };
    if (type === 'email') {
      const to = String(contact.data?.email ?? company.data?.email ?? 'team@example.com');
      const sent = await sendEmail({ to, subject: draft.subject || `Following up regarding ${deal.data.name ?? 'deal'}`, body: draft.body || `Hi,\n\nFollowing up on ${deal.data.name ?? 'this deal'}.\n\nThank you,\n`, dealId: id, companyId: deal.data.companyId ? String(deal.data.companyId) : null, contactId: deal.data.contactId ? String(deal.data.contactId) : null });
      await createActivity({ type: 'EMAIL_SENT', title: 'Email sent', description: draft.subject || 'Email sent for deal', entityType: 'deals', entityId: id, metadata: { ...baseMetadata, status: sent.status } });
      queryClient.invalidateQueries({ queryKey: ['timeline', 'deals', id] });
      setQuickAction(null);
      return;
    }
    if (type === 'task') {
      const created = await createModuleRecord('tasks', { title: draft.title || `Follow up on ${deal.data.name ?? 'deal'}`, status: draft.status, priority: 'MEDIUM', dueDate: draft.dueDate, dealId: id, companyId: deal.data.companyId ?? null, contactId: deal.data.contactId ?? null });
      await createActivity({ type: 'TASK_CREATED', title: 'Task created', description: String(created.title ?? 'Task created'), entityType: 'deals', entityId: id, metadata: { ...baseMetadata, taskId: String(created.id) } });
      queryClient.invalidateQueries({ queryKey: ['timeline', 'deals', id] });
      setQuickAction(null);
      return;
    }
    if (type === 'note') {
      await createActivity({ type: 'NOTE', title: 'Note added', description: draft.notes, entityType: 'deals', entityId: id, metadata: { ...baseMetadata } });
      queryClient.invalidateQueries({ queryKey: ['timeline', 'deals', id] });
      setQuickAction(null);
      return;
    }
    if (type === 'call') {
      await createModuleRecord('calls', { contact: contact.data?.name ?? 'Contact', contactId: deal.data.contactId ?? null, companyId: deal.data.companyId ?? null, dealId: id, callDate: draft.callDate, callType: draft.callType, outcome: draft.outcome, duration: draft.duration, notes: draft.notes, owner: 'Current user' });
      await createActivity({ type: 'CALL', title: 'Call logged', description: draft.notes || 'Call recorded', entityType: 'deals', entityId: id, metadata: { ...baseMetadata, callType: draft.callType, outcome: draft.outcome } });
      queryClient.invalidateQueries({ queryKey: ['timeline', 'deals', id] });
      setQuickAction(null);
      return;
    }
    if (type === 'meeting') {
      const created = await createModuleRecord('meetings', { title: draft.title || `Deal meeting: ${deal.data.name ?? 'Opportunity'}`, startDateTime: draft.startDateTime, endDateTime: draft.endDateTime, location: draft.location || 'Zoom', status: 'SCHEDULED', dealId: id, companyId: deal.data.companyId ?? null, contactId: deal.data.contactId ?? null, organizer: 'Current user' });
      await createActivity({ type: 'MEETING_CREATED', title: 'Meeting scheduled', description: String(created.title ?? 'Meeting scheduled'), entityType: 'deals', entityId: id, metadata: { ...baseMetadata, meetingId: String(created.id) } });
      queryClient.invalidateQueries({ queryKey: ['timeline', 'deals', id] });
      setQuickAction(null);
    }
  };

  if (deal.isLoading) return <div className="p-6 text-sm text-slate-500">Loading deal...</div>;
  if (deal.error || !deal.data) return <div className="space-y-4 p-6"><h1 className="text-2xl font-semibold">Deal not found</h1><button type="button" className="button-secondary" onClick={() => navigate('/crm/deals')}><ArrowLeft size={16} /> Back to deals</button></div>;

  const record = deal.data;
  const fields = Object.entries(record).filter(([key]) => !['id', 'module', 'createdAt', 'updatedAt', 'companyId', 'contactId', 'stage'].includes(key));
  const operationError = stageMutation.error || noteMutation.error || deletion.error;
  const requestStageChange = (stage: string) => { if (stage === 'WON' || stage === 'LOST') setPendingStage(stage); else stageMutation.mutate(stage); };

  return <div className="space-y-5 p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="back-button" onClick={() => navigate('/crm/deals')}><ArrowLeft size={17} /> Deals</button><div className="flex gap-2"><button type="button" className="button-secondary" onClick={() => navigate(`/modules/deals/${id}/edit`, { state: { returnTo: `/crm/deals/${id}` } })}><Pencil size={16} /> Edit</button><button type="button" className="button-secondary" disabled={deletion.isPending} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> {deletion.isPending ? 'Deleting...' : 'Delete'}</button></div></div>
    <div><p className="form-eyebrow">CRM / Deals</p><h1 className="text-3xl font-semibold">{String(record.name ?? 'Deal')}</h1></div>
    {operationError && <p className="form-error">{operationError instanceof Error ? operationError.message : 'Unable to complete the deal operation.'}</p>}
    <section className="form-card p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Deal Information</h2><div className="flex flex-wrap items-center gap-2"><button type="button" className="button-secondary" onClick={() => setQuickAction('email')}><Mail size={16} /> Email</button><button type="button" className="button-secondary" onClick={() => setQuickAction('call')}><Phone size={16} /> Call</button><button type="button" className="button-secondary" onClick={() => setQuickAction('task')}><CheckSquare size={16} /> Task</button><button type="button" className="button-secondary" onClick={() => setQuickAction('meeting')}><CalendarDays size={16} /> Meeting</button><button type="button" className="button-secondary" onClick={() => setQuickAction('note')}><MessageSquareText size={16} /> Note</button></div><label className="flex items-center gap-2 text-sm">Stage<select value={String(record.stage ?? 'NEW').toUpperCase()} disabled={stageMutation.isPending} onChange={(event) => requestStageChange(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2">{stages.map((stage) => <option key={stage}>{stage}</option>)}</select></label></div>
      <div className="grid gap-4 md:grid-cols-2">{fields.map(([key, value]) => <div key={key} className="border-b border-slate-100 pb-3"><dt className="text-xs uppercase tracking-wide text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</dt><dd className="mt-1 text-sm">{value == null || value === '' ? 'Not provided' : String(value)}</dd></div>)}</div>
    </section>
    <section className="grid gap-5 md:grid-cols-2"><div className="form-card p-6"><h2 className="mb-4 text-lg font-semibold">Company</h2>{company.data ? <button type="button" className="underline" onClick={() => navigate(`/crm/companies/${company.data?.id}`)}>{String(company.data.name)}</button> : <p className="text-sm text-slate-500">No company assigned.</p>}</div><div className="form-card p-6"><h2 className="mb-4 text-lg font-semibold">Contact</h2>{contact.data ? <button type="button" className="underline" onClick={() => navigate(`/crm/contacts/${contact.data?.id}`)}>{String(contact.data.name ?? contact.data.email)}</button> : <p className="text-sm text-slate-500">No contact assigned.</p>}</div></section>
    <section className="form-card p-6"><h2 className="mb-4 text-lg font-semibold">Notes</h2><NoteForm pending={noteMutation.isPending} onSave={(note) => noteMutation.mutate(note)} />{related.data?.notes?.length ? <div className="mt-4 space-y-3">{related.data.notes.map((note) => <p key={String(note.id)} className="border-b border-slate-100 pb-2 text-sm">{String(note.note)}</p>)}</div> : <p className="mt-4 text-sm text-slate-500">No notes recorded.</p>}</section>
    <section className="form-card p-6"><div className="mb-4"><h2 className="text-lg font-semibold">Activity Timeline</h2></div>{<ActivityTimeline items={timeline.data ?? []} loading={timeline.isLoading} error={timeline.isError ? 'Unable to load deal activity.' : null} emptyMessage="No deal activity recorded yet." />}</section>
    {confirmDelete && <ConfirmDialog title="Delete deal?" message="This deal will be permanently deleted from the CRM." confirmLabel="Delete deal" pending={deletion.isPending} onCancel={() => setConfirmDelete(false)} onConfirm={() => deletion.mutate()} />}
    {pendingStage && <ConfirmDialog title={`Mark deal as ${pendingStage === 'WON' ? 'won' : 'lost'}?`} message="This stage change will update pipeline, dashboard, and report metrics." confirmLabel="Update stage" pending={stageMutation.isPending} onCancel={() => setPendingStage(null)} onConfirm={() => stageMutation.mutate(pendingStage)} />}
    {quickAction && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4" onClick={() => setQuickAction(null)}><div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}><div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-semibold">{quickAction === 'email' ? 'Send email' : quickAction === 'task' ? 'Create task' : quickAction === 'note' ? 'Add note' : quickAction === 'call' ? 'Log call' : 'Schedule meeting'}</h3><button type="button" className="button-secondary" onClick={() => setQuickAction(null)}>Close</button></div>
      {quickAction === 'email' && <div className="space-y-3"><label className="block text-sm">To<input value={String(contact.data?.email ?? company.data?.email ?? 'team@example.com')} readOnly className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2" /></label><label className="block text-sm">Subject<input value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Following up" /></label><label className="block text-sm">Message<textarea value={draft.body} onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))} rows={6} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Write your message here..." /></label><button type="button" className="button-primary" onClick={() => handleQuickAction('email')}><Send size={16} /> Send email</button></div>}
      {quickAction === 'task' && <div className="space-y-3"><label className="block text-sm">Title<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Follow up on deal" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Status<select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"><option value="TODO">TODO</option><option value="IN_PROGRESS">IN_PROGRESS</option><option value="COMPLETED">COMPLETED</option></select></label><label className="block text-sm">Due date<input type="date" value={draft.dueDate} onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><button type="button" className="button-primary" onClick={() => handleQuickAction('task')}><Save size={16} /> Save task</button></div>}
      {quickAction === 'note' && <div className="space-y-3"><label className="block text-sm">Note<textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} rows={6} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Add context for this deal..." /></label><button type="button" className="button-primary" onClick={() => handleQuickAction('note')}><Save size={16} /> Save note</button></div>}
      {quickAction === 'call' && <div className="space-y-3"><label className="block text-sm">Call type<input value={draft.callType} onChange={(event) => setDraft((current) => ({ ...current, callType: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">Outcome<input value={draft.outcome} onChange={(event) => setDraft((current) => ({ ...current, outcome: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Duration<input value={draft.duration} onChange={(event) => setDraft((current) => ({ ...current, duration: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">Date/time<input type="datetime-local" value={draft.callDate} onChange={(event) => setDraft((current) => ({ ...current, callDate: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><label className="block text-sm">Notes<textarea value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} rows={4} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><button type="button" className="button-primary" onClick={() => handleQuickAction('call')}><Save size={16} /> Save call</button></div>}
      {quickAction === 'meeting' && <div className="space-y-3"><label className="block text-sm">Title<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" placeholder="Deal review" /></label><div className="grid gap-3 md:grid-cols-2"><label className="block text-sm">Start<input type="datetime-local" value={draft.startDateTime} onChange={(event) => setDraft((current) => ({ ...current, startDateTime: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><label className="block text-sm">End<input type="datetime-local" value={draft.endDateTime} onChange={(event) => setDraft((current) => ({ ...current, endDateTime: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label></div><label className="block text-sm">Location<input value={draft.location} onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" /></label><button type="button" className="button-primary" onClick={() => handleQuickAction('meeting')}><CalendarDays size={16} /> Save meeting</button></div>}
    </div></div>}
  </div>;
}

function NoteForm({ pending, onSave }: { pending: boolean; onSave: (note: string) => void }) { const [note, setNote] = useState(''); return <div className="flex gap-2"><textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} className="min-w-0 flex-1 rounded-lg border border-slate-200 p-2" placeholder="Add a note" /><button type="button" className="button-primary self-end" disabled={pending || !note.trim()} onClick={() => { onSave(note.trim()); setNote(''); }}><Save size={16} /> Save note</button></div>; }
