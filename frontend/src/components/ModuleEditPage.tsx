import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { fetchModulePage, fetchModuleRecord, updateModuleRecord } from '../lib/crmApi';
import { crmRoutes } from '../crmRoutes';

function inputType(key: string) {
  if (key.toLowerCase().includes('email')) return 'email';
  if (key.toLowerCase().includes('date')) return 'date';
  if (key.toLowerCase().includes('amount') || key.toLowerCase().includes('price') || key.toLowerCase().includes('budget') || key.toLowerCase().includes('total')) return 'number';
  return 'text';
}

export function ModuleEditPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { module = '', id = '' } = useParams();
  const route = Object.values(crmRoutes).find((entry) => entry.module === module) ?? crmRoutes.leads;
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [companySearch, setCompanySearch] = useState('');
  const companiesQuery = useQuery({ queryKey: ['module', 'companies', 'contact-edit-selector', companySearch], queryFn: () => fetchModulePage('companies', 0, 20, companySearch), enabled: module === 'contacts' });
  const { isLoading, error } = useQuery({
    queryKey: ['module-record', module, id],
    queryFn: async () => {
      const record = await fetchModuleRecord(module, id);
      setForm(Object.fromEntries(
        Object.entries(record)
          .filter(([key]) => !['id', 'module', 'createdAt', 'updatedAt'].includes(key))
          .map(([key, value]) => [key, value == null ? '' : String(value)]),
      ));
      return record;
    },
    enabled: Boolean(module && id),
  });
  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => updateModuleRecord(module, id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['module', module] });
      if (module === 'payments' || module === 'invoices') {
        queryClient.invalidateQueries({ queryKey: ['module', 'payments'] });
        queryClient.invalidateQueries({ queryKey: ['module', 'invoices'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['reports-dashboard'] });
      }
      const returnTo = (location.state as { returnTo?: string } | null)?.returnTo ?? `/modules/${module}`;
      navigate(returnTo, { state: { toast: 'Record updated successfully.' } });
    },
  });

  if (error) return <div className="p-6 text-sm text-rose-600">{error instanceof Error ? error.message : 'Unable to load record.'}</div>;
  if (isLoading || !form) return <div className="p-6 text-sm text-slate-500">Loading record...</div>;

  const fields = route.columns.filter((column) => String(column.key) !== 'id');
  const singularTitle = route.title.endsWith('s') ? route.title.slice(0, -1) : route.title;
  return (
    <div className="form-page">
      <div className="form-page-header">
        <div>
          <button type="button" className="back-button" onClick={() => navigate(-1)}><ArrowLeft size={17} /> Back to {route.title}</button>
          <p className="form-eyebrow">Operations / {route.title}</p>
          <h1>Edit {singularTitle}</h1>
          <p>Update this record and keep your workspace current.</p>
        </div>
        <button type="submit" form="module-edit-form" className="button-primary" disabled={updateMutation.isPending}><Save size={16} /> {updateMutation.isPending ? 'Saving...' : 'Save changes'}</button>
      </div>
      <form id="module-edit-form" className="form-card p-6" onSubmit={(event) => { event.preventDefault(); updateMutation.mutate(form); }}>
        <div className="field-grid">
          {fields.map((column) => {
            const key = String(column.key);
            if (module === 'contacts' && key === 'companyId') {
              return <label className="wide-field" key={key}>Company search<input value={companySearch} onChange={(event) => setCompanySearch(event.target.value)} placeholder="Search companies" /><select value={form[key] ?? ''} onChange={(event) => setForm((current) => ({ ...current!, [key]: event.target.value }))}><option value="">No company</option>{(companiesQuery.data?.data ?? []).map((company) => <option key={String(company.id)} value={String(company.id)}>{String(company.name ?? company.id)}</option>)}</select></label>;
            }
            return <label className="wide-field" key={key}>{column.label}<input type={inputType(key)} value={form[key] ?? ''} onChange={(event) => setForm((current) => ({ ...current!, [key]: event.target.value }))} /></label>;
          })}
        </div>
        {updateMutation.error && <p className="form-error">{updateMutation.error instanceof Error ? updateMutation.error.message : 'Unable to update record.'}</p>}
      </form>
    </div>
  );
}
