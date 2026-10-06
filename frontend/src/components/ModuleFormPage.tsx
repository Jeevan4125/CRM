import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { ArrowLeft, Check, Save } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Column } from './DataTable';
import { createModuleRecord } from '../lib/crmApi';
import { SuccessToast } from './SuccessToast';

type ModuleFormPageProps = {
  module: string;
  title: string;
  columns: Column<Record<string, any>>[];
};

function inputType(key: string) {
  if (key.toLowerCase().includes('email')) return 'email';
  if (key.toLowerCase().includes('date')) return 'date';
  if (key.toLowerCase().includes('amount') || key.toLowerCase().includes('price') || key.toLowerCase().includes('budget') || key.toLowerCase().includes('total')) return 'number';
  return 'text';
}

export function ModuleFormPage({ module, title, columns }: ModuleFormPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const requestedDate = (location.state as { date?: string } | null)?.date;
  const [form, setForm] = useState<Record<string, string>>(() => ({ image: '', ...(requestedDate && module === 'meetings' ? { startDateTime: `${requestedDate}T09:00` } : {}), ...(requestedDate && module === 'tasks' ? { dueDate: requestedDate } : {}), ...(requestedDate && module === 'calls' ? { callDate: requestedDate } : {}) }));
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const singularTitle = title.endsWith('s') ? title.slice(0, -1) : title;
  const fields = columns.filter((column) => String(column.key) !== 'id');
  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => createModuleRecord(module, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['module', module] });
      if (module === 'payments' || module === 'invoices') {
        queryClient.invalidateQueries({ queryKey: ['module', 'payments'] });
        queryClient.invalidateQueries({ queryKey: ['module', 'invoices'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['reports-dashboard'] });
      }
    },
  });

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.reset();
    setError('');
    setSaved(false);
    try {
      await createMutation.mutateAsync(form);
      const listPath = module === 'leads'
        ? '/crm/leads'
        : module === 'contacts'
          ? '/crm/contacts'
          : module === 'companies'
            ? '/crm/companies'
            : module === 'deals'
              ? '/crm/deals'
              : module === 'tasks'
                ? '/crm/tasks'
                : module === 'calls'
                  ? '/crm/calls'
                  : module === 'products'
                    ? '/crm/products'
                    : module === 'quotes'
                      ? '/crm/quotes'
                      : module === 'invoices'
                        ? '/crm/invoices'
                        : module === 'payments'
                          ? '/crm/payments'
                          : module === 'tickets'
                            ? '/crm/tickets'
                            : module === 'campaigns'
                              ? '/crm/campaigns'
                              : module === 'meetings'
                                ? '/crm/meetings'
                              : module === 'reports'
                                ? '/reports'
                                : '/settings/profile';
      navigate(listPath, { state: { toast: `${singularTitle} saved successfully.` } });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Unable to create ${singularTitle.toLowerCase()}`);
    }
  }

  return (
    <div className="form-page">
      <div className="form-page-header">
        <div>
          <button type="button" className="back-button" onClick={() => navigate(-1)}><ArrowLeft size={17} /> Back to {title}</button>
          <p className="form-eyebrow">Operations / {title}</p>
          <h1>Create {singularTitle}</h1>
          <p>Enter the details below to add a new {singularTitle.toLowerCase()} to your workspace.</p>
        </div>
        <div className="form-header-actions">
          <button type="button" className="button-secondary" onClick={() => navigate(-1)}>Cancel</button>
          <button type="submit" form="module-create-form" className="button-primary" disabled={createMutation.isPending}><Save size={16} /> {createMutation.isPending ? 'Saving...' : `Save ${singularTitle.toLowerCase()}`}</button>
        </div>
      </div>

      <form id="module-create-form" onSubmit={save} className="form-layout">
        <main className="form-card">
          <section className="form-section lead-identity">
            <div className="lead-avatar"><Check size={25} /></div>
            <div><h2>{singularTitle} Information</h2><p>Keep this record complete so your team can act on it.</p></div>
            <div className="record-badge">New record</div>
          </section>
          <section className="form-section">
            <div className="section-title"><span>01</span><h2>Details</h2></div>
            <div className="field-grid">
              {fields.map((column) => {
                const key = String(column.key);
                return <label className="wide-field" key={key}>{column.label}<input required={key === 'name' || key === 'title' || key === 'subject'} type={inputType(key)} value={form[key] ?? ''} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} /></label>;
              })}
            </div>
          </section>
          <section className="form-section">
            <div className="section-title"><span>02</span><h2>Additional information</h2></div>
            <label className="wide-field">Description<textarea rows={6} value={form.description ?? ''} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder={`Add notes about this ${singularTitle.toLowerCase()}...`} /></label>
          </section>
        </main>
        <aside className="form-aside">
          <div className="aside-card"><span className="aside-icon"><Check size={17} /></span><h3>Standard form</h3><p>This record will be created in the {title.toLowerCase()} module and available to your team immediately.</p></div><div className="aside-card muted"><h3>Record checklist</h3><p>Complete the key fields, add useful context, then save. You can update this record later.</p><div className="checklist-item"><Check size={14} /> Data stays in your workspace</div><div className="checklist-item"><Check size={14} /> Full edit history starts here</div></div>
          {error && <p className="form-error">{error}</p>}
        </aside>
      </form>
      <div className="form-bottom-actions"><button type="button" className="button-secondary" onClick={() => navigate(-1)}>Cancel</button><button type="submit" form="module-create-form" className="button-primary"><Save size={16} /> Save {singularTitle.toLowerCase()}</button></div>
      {saved && <SuccessToast message={`${singularTitle} saved successfully. You can continue editing this form.`} onClose={() => setSaved(false)} />}
    </div>
  );
}
