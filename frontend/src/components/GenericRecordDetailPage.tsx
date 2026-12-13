import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { deleteModuleRecord, fetchModuleRecord } from '../lib/crmApi';
import { ConfirmDialog } from './ConfirmDialog';
import { CollaborationPanel } from './CollaborationPanel';

function titleFor(module: string) {
  return module.replace(/[-_]/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

export function GenericRecordDetailPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { module = '', id = '' } = useParams();
  const title = titleFor(module);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const detail = useQuery({
    queryKey: ['module-record', module, id],
    queryFn: () => fetchModuleRecord(module, id),
    enabled: Boolean(module && id),
  });
  const deleteMutation = useMutation({
    mutationFn: () => deleteModuleRecord(module, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['module', module] });
      navigate(`/crm/${module}`, { replace: true, state: { toast: `${title} deleted successfully.` } });
    },
  });

  if (detail.isLoading) return <div className="p-6 text-sm text-slate-500">Loading {title.toLowerCase()}...</div>;
  if (detail.error || !detail.data) {
    return <div className="space-y-4 p-6"><h1 className="text-2xl font-semibold">{title} record not found</h1><p className="text-sm text-slate-500">The record may have been deleted or you may not have access to it.</p><button type="button" className="button-secondary" onClick={() => navigate(`/crm/${module}`)}><ArrowLeft size={16} /> Back to {title}</button></div>;
  }

  const record = detail.data;
  const name = String(record.name ?? record.title ?? record.subject ?? `${title} record`);
  const fields = Object.entries(record).filter(([key]) => !['id', 'module'].includes(key));
  return <div className="space-y-5 p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <button type="button" className="back-button" onClick={() => navigate(`/crm/${module}`)}><ArrowLeft size={17} /> {title}</button>
      <div className="flex gap-2">
        <button type="button" className="button-secondary" onClick={() => navigate(`/modules/${module}/${id}/edit`, { state: { returnTo: `/crm/${module}/${id}` } })}><Pencil size={16} /> Edit</button>
        <button type="button" className="button-secondary" disabled={deleteMutation.isPending} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> {deleteMutation.isPending ? 'Deleting...' : 'Delete'}</button>
      </div>
    </div>
    <div><p className="form-eyebrow">CRM / {title}</p><h1 className="text-3xl font-semibold">{name}</h1><p className="text-sm text-slate-500">Record details from the current workspace.</p></div>
    {deleteMutation.error && <p className="form-error">{deleteMutation.error instanceof Error ? deleteMutation.error.message : `Unable to delete ${title.toLowerCase()}.`}</p>}
    <section className="form-card p-6"><div className="grid gap-4 md:grid-cols-2">{fields.map(([key, value]) => <div key={key} className="border-b border-slate-100 pb-3"><dt className="text-xs uppercase tracking-wide text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</dt><dd className="mt-1 text-sm text-slate-900">{value == null || value === '' ? 'Not provided' : String(value)}</dd></div>)}</div></section>
    <CollaborationPanel entityType={module} entityId={id} />
    {confirmDelete && <ConfirmDialog title={`Delete ${title.toLowerCase()}?`} message="This record will be permanently deleted from the CRM." confirmLabel={`Delete ${title.toLowerCase()}`} pending={deleteMutation.isPending} onCancel={() => setConfirmDelete(false)} onConfirm={() => deleteMutation.mutate()} />}
  </div>;
}
