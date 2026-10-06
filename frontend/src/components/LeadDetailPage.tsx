import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Pencil, RefreshCw, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { convertLead, deleteModuleRecord, fetchModuleRecord, updateLeadStatus } from '../lib/crmApi';
import { useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';

const statuses = ['New', 'Contacted', 'Qualified', 'Unqualified', 'Converted', 'Lost'];

export function LeadDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id = '' } = useParams();
  const [confirmation, setConfirmation] = useState<'convert' | 'delete' | null>(null);
  const detail = useQuery({ queryKey: ['module-record', 'leads', id], queryFn: () => fetchModuleRecord('leads', id), enabled: Boolean(id) });
  const statusMutation = useMutation({ mutationFn: (status: string) => updateLeadStatus(id, status), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['module-record', 'leads', id] }); queryClient.invalidateQueries({ queryKey: ['module', 'leads'] }); } });
  const convertMutation = useMutation({ mutationFn: () => convertLead(id), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['module-record', 'leads', id] }); queryClient.invalidateQueries({ queryKey: ['module', 'leads'] }); } });
  const deleteMutation = useMutation({ mutationFn: () => deleteModuleRecord('leads', id), onSuccess: () => navigate('/crm/leads', { state: { toast: 'Lead deleted successfully.' } }) });

  if (detail.isLoading) return <div className="p-6 text-sm text-slate-500">Loading lead...</div>;
  if (detail.error || !detail.data) return <div className="space-y-4 p-6"><h1 className="text-2xl font-semibold">Lead not found</h1><button type="button" className="button-secondary" onClick={() => navigate('/crm/leads')}><ArrowLeft size={16} /> Back to leads</button></div>;

  const lead = detail.data;
  const displayName = String(lead.name ?? 'Lead');
  const status = String(lead.status ?? '');
  const fields = Object.entries(lead).filter(([key]) => !['id', 'module', 'createdAt', 'updatedAt', 'status'].includes(key));
  const error = detail.error ?? statusMutation.error ?? convertMutation.error ?? deleteMutation.error;
  const renderFieldValue = (key: string, value: unknown) => {
    if (typeof value === 'string' && value.startsWith('data:image/')) {
      return <img src={value} alt={key} className="h-24 w-24 rounded-xl object-cover border border-slate-200 bg-slate-50" />;
    }
    return value == null || value === '' ? 'Not provided' : String(value);
  };
  return <div className="space-y-5 p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="back-button" onClick={() => navigate('/crm/leads')}><ArrowLeft size={17} /> Leads</button><div className="flex gap-2"><button type="button" className="button-secondary" onClick={() => navigate(`/modules/leads/${id}/edit`, { state: { returnTo: `/crm/leads/${id}` } })}><Pencil size={16} /> Edit</button><button type="button" className="button-primary" disabled={convertMutation.isPending || status === 'Converted'} onClick={() => setConfirmation('convert')}><Check size={16} /> {convertMutation.isPending ? 'Converting...' : 'Convert'}</button><button type="button" className="button-secondary" disabled={deleteMutation.isPending} onClick={() => setConfirmation('delete')}><X size={16} /> Delete</button></div></div>
    <div><p className="form-eyebrow">CRM / Leads</p><h1 className="text-3xl font-semibold">{displayName}</h1><p className="text-sm text-slate-500">Lead details from the current workspace.</p></div>
    {error && <p className="form-error">{error instanceof Error ? error.message : 'Unable to complete the lead operation.'}</p>}
    <section className="form-card p-6"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Lead Information</h2><label className="flex items-center gap-2 text-sm">Status<select value={status} onChange={(event) => statusMutation.mutate(event.target.value)} disabled={statusMutation.isPending} className="rounded-lg border border-slate-200 bg-white px-3 py-2">{status && !statuses.includes(status) && <option value={status}>{status}</option>}{statuses.map((option) => <option key={option} value={option}>{option}</option>)}</select></label></div><div className="grid gap-4 md:grid-cols-2">{fields.map(([key, value]) => <div key={key} className="border-b border-slate-100 pb-3"><dt className="text-xs uppercase tracking-wide text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</dt><dd className="mt-1 text-sm text-slate-900">{renderFieldValue(key, value)}</dd></div>)}</div><div className="mt-5 flex items-center gap-2 text-xs text-slate-500"><RefreshCw size={14} /> Updated {lead.updatedAt ? new Date(String(lead.updatedAt)).toLocaleString() : 'Not provided'}</div></section>{confirmation && <ConfirmDialog title={confirmation === 'convert' ? 'Convert lead?' : 'Delete lead?'} message={confirmation === 'convert' ? 'This will create or link the lead contact and company.' : 'This lead will be permanently deleted from the CRM.'} confirmLabel={confirmation === 'convert' ? 'Convert lead' : 'Delete lead'} pending={confirmation === 'convert' ? convertMutation.isPending : deleteMutation.isPending} onCancel={() => setConfirmation(null)} onConfirm={() => { if (confirmation === 'convert') convertMutation.mutate(); else deleteMutation.mutate(); }} />}
  </div>;
}