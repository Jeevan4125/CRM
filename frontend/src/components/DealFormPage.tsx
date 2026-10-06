import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, ChevronDown, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createModuleRecord, fetchCompanyContacts, fetchModulePage } from '../lib/crmApi';

const stages = ['NEW', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'];
const statuses = ['OPEN', 'WON', 'LOST'];

type DealForm = Record<string, string>;

export function DealFormPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<DealForm>({ stage: 'NEW', status: 'OPEN', probability: '10', currency: 'INR' });
  const [companySearch, setCompanySearch] = useState('');
  const [error, setError] = useState('');
  const companies = useQuery({
    queryKey: ['module', 'companies', 'deal-selector', companySearch],
    queryFn: () => fetchModulePage('companies', 0, 20, companySearch),
  });
  const contacts = useQuery({
    queryKey: ['company-contacts', form.companyId],
    queryFn: () => fetchCompanyContacts(form.companyId),
    enabled: Boolean(form.companyId),
  });
  const companyOptions = companies.data?.data ?? [];
  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => createModuleRecord('deals', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['module', 'deals'] });
      queryClient.invalidateQueries({ queryKey: ['pipeline'] });
    },
  });

  function setValue(key: string, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const amount = Number(form.amount);
    const probability = Number(form.probability);
    if (!form.name?.trim()) return setError('Deal name is required.');
    if (!Number.isFinite(amount) || amount < 0) return setError('Enter a valid positive amount.');
    if (!Number.isFinite(probability) || probability < 0 || probability > 100) return setError('Probability must be between 0 and 100.');
    if (!form.companyId) return setError('Select a company for this deal.');
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, value]) => value.trim() !== ''));
      await mutation.mutateAsync(payload);
      navigate('/crm/deals', { state: { toast: 'Deal saved successfully.' } });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save deal.');
    }
  }

  return <div className="form-page">
    <div className="form-page-header">
      <div>
        <button type="button" className="back-button" onClick={() => navigate('/crm/deals')}><ArrowLeft size={17} /> Deals</button>
        <p className="form-eyebrow">CRM / Deals</p>
        <h1>Create Deal</h1>
        <p>Create a sales opportunity from real CRM relationships.</p>
      </div>
      <div className="form-header-actions">
        <button type="button" className="button-secondary" onClick={() => navigate('/crm/deals')}>Cancel</button>
        <button type="submit" form="deal-form" className="button-primary" disabled={mutation.isPending}><Save size={16} /> {mutation.isPending ? 'Saving...' : 'Save deal'}</button>
      </div>
    </div>

    <form id="deal-form" className="form-layout" onSubmit={save}>
      <main className="form-card">
        <section className="form-section lead-identity"><div className="lead-avatar"><Check size={25} /></div><div><h2>Deal Information</h2><p>Capture the opportunity details and connect it to real CRM records.</p></div><div className="record-badge">New record</div></section>
        <section className="form-section"><SectionTitle number="01" title="Opportunity details" /><div className="field-grid">
          <Field label="Deal Name" value={form.name ?? ''} required onChange={(value) => setValue('name', value)} />
          <Field label="Amount" value={form.amount ?? ''} type="number" min="0" required onChange={(value) => setValue('amount', value)} />
          <Field label="Currency" value={form.currency ?? ''} onChange={(value) => setValue('currency', value)} />
          <Field label="Probability (%)" value={form.probability ?? ''} type="number" min="0" max="100" onChange={(value) => setValue('probability', value)} />
          <Field label="Expected Close Date" value={form.expectedCloseDate ?? ''} type="date" onChange={(value) => setValue('expectedCloseDate', value)} />
          <Field label="Source" value={form.source ?? ''} onChange={(value) => setValue('source', value)} />
          <SelectField label="Stage" value={form.stage} options={stages} onChange={(value) => setValue('stage', value)} />
          <SelectField label="Status" value={form.status} options={statuses} onChange={(value) => setValue('status', value)} />
        </div></section>
        <section className="form-section"><SectionTitle number="02" title="Customer relationship" /><div className="field-grid">
          <Field label="Search companies" value={companySearch} placeholder="Type a company name" onChange={setCompanySearch} />
          <SelectField label="Company" value={form.companyId ?? ''} options={companyOptions.map((company) => String(company.id))} optionLabels={companyOptions.map((company) => String(company.name ?? company.id))} required onChange={(value) => { setValue('companyId', value); setValue('contactId', ''); }} />
          <SelectField label="Contact" value={form.contactId ?? ''} options={(contacts.data ?? []).map((contact) => String(contact.id))} optionLabels={(contacts.data ?? []).map((contact) => String(contact.name ?? contact.email ?? contact.id))} onChange={(value) => setValue('contactId', value)} />
          {companies.isLoading && <p className="field-help">Loading companies...</p>}
          {companies.error && <p className="form-error">Unable to load companies. Please try again.</p>}
          {!companies.isLoading && !companies.error && companyOptions.length === 0 && <p className="field-help">No companies found. Create a company first, then return here.</p>}
          {!form.companyId && companyOptions.length > 0 && <p className="field-help">Select a company to load its contacts.</p>}
        </div></section>
        <section className="form-section"><SectionTitle number="03" title="Description" /><label className="wide-field">Description<textarea rows={6} value={form.description ?? ''} onChange={(event) => setValue('description', event.target.value)} placeholder="Add context, objectives, and next steps..." /></label></section>
      </main>
      <aside className="form-aside"><div className="aside-card"><span className="aside-icon"><Check size={17} /></span><h3>Deal checklist</h3><p>Complete the opportunity details, connect the customer records, then save.</p><div className="checklist-item"><Check size={14} /> Deal name and amount</div><div className="checklist-item"><Check size={14} /> Company relationship</div><div className="checklist-item"><Check size={14} /> Stage and probability</div></div>{error && <p className="form-error">{error}</p>}</aside>
    </form>
    <div className="form-bottom-actions"><button type="button" className="button-secondary" onClick={() => navigate('/crm/deals')}>Cancel</button><button type="submit" form="deal-form" className="button-primary" disabled={mutation.isPending}><Save size={16} /> {mutation.isPending ? 'Saving...' : 'Save deal'}</button></div>
  </div>;
}

function SectionTitle({ number, title }: { number: string; title: string }) { return <div className="section-title"><span>{number}</span><h2>{title}</h2></div>; }
function Field({ label, value, type = 'text', min, max, required = false, placeholder, onChange }: { label: string; value: string; type?: string; min?: string; max?: string; required?: boolean; placeholder?: string; onChange: (value: string) => void }) { return <label className="wide-field">{label}<input required={required} min={min} max={max} type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>; }
function SelectField({ label, value, options, optionLabels = options, required = false, onChange }: { label: string; value: string; options: string[]; optionLabels?: string[]; required?: boolean; onChange: (value: string) => void }) { return <label className="wide-field">{label}<span className="select-wrap"><select required={required} value={value} onChange={(event) => onChange(event.target.value)}><option value="">Select {label.toLowerCase()}</option>{options.map((option, index) => <option key={option} value={option.includes('::') ? option.split('::')[0] : option}>{optionLabels[index]}</option>)}</select><ChevronDown size={15} /></span></label>; }
