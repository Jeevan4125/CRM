import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, ChevronDown, Save, Trash2, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { createModuleRecord } from '../lib/crmApi';
import { SuccessToast } from './SuccessToast';

const fields = [
  ['firstName', 'First Name', 'text'],
  ['lastName', 'Last Name', 'text'],
  ['title', 'Title', 'text'],
  ['company', 'Company', 'text'],
  ['phone', 'Phone', 'tel'],
  ['mobile', 'Mobile', 'tel'],
  ['email', 'Email', 'email'],
  ['fax', 'Fax', 'text'],
  ['website', 'Website', 'url'],
  ['annualRevenue', 'Annual Revenue', 'text'],
  ['employees', 'No. of Employees', 'number'],
  ['skypeId', 'Skype ID', 'text'],
  ['secondaryEmail', 'Secondary Email', 'email'],
  ['twitter', 'Twitter', 'text'],
] as const;

const selects = [
  ['leadSource', 'Lead Source', ['-None-', 'Web Form', 'Referral', 'Cold Call', 'Partner']],
  ['industry', 'Industry', ['-None-', 'Technology', 'Finance', 'Healthcare', 'Retail', 'Manufacturing']],
  ['leadStatus', 'Lead Status', ['-None-', 'New', 'Contacted', 'Qualified', 'Unqualified', 'Converted']],
  ['rating', 'Rating', ['-None-', 'Hot', 'Warm', 'Cold']],
  ['country', 'Country / Region', ['-None-', 'United States', 'India', 'United Kingdom', 'Canada']],
  ['state', 'State / Province', ['-None-', 'Alabama', 'California', 'New York', 'Texas']],
] as const;

type FormState = Record<string, string>;

export function LeadFormPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>({ rating: '', leadStatus: '', leadSource: '', industry: '', country: '', state: '', image: '' });
  const [emailOptOut, setEmailOptOut] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => createModuleRecord('leads', payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['module', 'leads'] }),
  });

  function setValue(key: string, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function clearForm() {
    setForm({ rating: '', leadStatus: '', leadSource: '', industry: '', country: '', state: '', image: '' });
    setEmailOptOut(false);
  }

  async function saveLead() {
    createMutation.reset();
    setError('');
    setSaved(false);
    try {
      const payload = Object.fromEntries(Object.entries({ ...form, emailOptOut, name: `${form.firstName ?? ''} ${form.lastName ?? ''}`.trim(), status: form.leadStatus })
        .filter(([, value]) => value !== '' && value !== '-None-'));
      await createMutation.mutateAsync(payload);
      navigate('/crm/leads', { state: { toast: 'Lead saved successfully.' } });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save lead');
    }
  }

  return (
    <div className="form-page">
      <div className="form-page-header">
        <button type="button" className="back-button" onClick={() => navigate('/crm/leads')}><ArrowLeft size={17} /> Leads</button>
        <div><p className="form-eyebrow">CRM / Leads</p><h1>Create Lead</h1><p>Capture a complete lead profile and route it to your sales team.</p></div>
        <div className="form-header-actions"><button type="button" className="button-secondary" onClick={() => navigate('/crm/leads')}>Back to leads</button><button type="button" className="button-primary" disabled={createMutation.isPending} onClick={saveLead}><Save size={16} /> {createMutation.isPending ? 'Saving...' : 'Save lead'}</button></div>
      </div>

      <div className="form-layout">
        <main className="form-card">
          <section className="form-section lead-identity"><div className="lead-avatar"><UserRound size={27} /></div><div><h2>Lead Information</h2><p>Build a useful record for every future conversation.</p></div></section>
          <section className="form-section"><SectionTitle number="01" title="Lead details" /><div className="field-grid">{fields.slice(0, 10).map(([key, label, type]) => <Field key={key} label={label} value={form[key] ?? ''} type={type} onChange={(value) => setValue(key, value)} />)}{selects.slice(0, 4).map(([key, label, options]) => <SelectField key={key} label={label} value={form[key] ?? options[0]} options={options} onChange={(value) => setValue(key, value)} />)}</div></section>
          <section className="form-section"><SectionTitle number="02" title="Contact details" /><div className="field-grid">{fields.slice(10).map(([key, label, type]) => <Field key={key} label={label} value={form[key] ?? ''} type={type} onChange={(value) => setValue(key, value)} />)}<label className="checkbox-field"><input type="checkbox" checked={emailOptOut} onChange={(event) => setEmailOptOut(event.target.checked)} /><span><b>Email Opt Out</b><small>Do not send marketing messages to this lead</small></span></label></div></section>
          <section className="form-section"><SectionTitle number="03" title="Address information" /><div className="field-grid">{selects.slice(4).map(([key, label, options]) => <SelectField key={key} label={label} value={form[key] ?? options[0]} options={options} onChange={(value) => setValue(key, value)} />)}<Field label="Flat / House No. / Building / Apartment Name" value={form.building ?? ''} onChange={(value) => setValue('building', value)} /><Field label="Street Address" value={form.street ?? ''} onChange={(value) => setValue('street', value)} /><Field label="City" value={form.city ?? ''} onChange={(value) => setValue('city', value)} /><Field label="Zip / Postal Code" value={form.zip ?? ''} onChange={(value) => setValue('zip', value)} /><Field label="Coordinates" value={form.coordinates ?? ''} onChange={(value) => setValue('coordinates', value)} /></div></section>
          <section className="form-section"><SectionTitle number="04" title="Description information" /><label className="wide-field">Description<textarea rows={5} value={form.description ?? ''} onChange={(event) => setValue('description', event.target.value)} placeholder="Add context, needs, and next steps..." /></label></section>
        </main>
        <aside className="form-aside"><div className="aside-card"><span className="aside-icon"><Check size={17} /></span><h3>Standard View</h3><p>Use the standard lead form to capture the essentials and create a clean CRM record.</p></div><button type="button" className="clear-button" onClick={clearForm}><Trash2 size={15} /> Clear all fields</button>{error && <p className="form-error">{error}</p>}</aside>
      </div>
      <div className="form-bottom-actions"><button type="button" className="button-secondary" onClick={() => navigate('/crm/leads')}>Cancel</button><button type="button" className="button-primary" onClick={saveLead}><Save size={16} /> Save lead</button></div>
      {saved && <SuccessToast message="Lead saved successfully. You can continue editing this form." onClose={() => setSaved(false)} />}
    </div>
  );
}

function SectionTitle({ number, title }: { number: string; title: string }) { return <div className="section-title"><span>{number}</span><h2>{title}</h2></div>; }
function Field({ label, value, type = 'text', onChange }: { label: string; value: string; type?: string; onChange: (value: string) => void }) { return <label className="wide-field">{label}<input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>; }
function SelectField({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) { return <label className="wide-field">{label}<span className="select-wrap"><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select><ChevronDown size={15} /></span></label>; }
