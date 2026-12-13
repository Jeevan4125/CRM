import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { ArrowLeft, ChevronDown, Save, Trash2, UserRound } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createModuleRecord, fetchModulePage } from '../lib/crmApi';
import { SuccessToast } from './SuccessToast';
import { City, Country, State } from 'country-state-city';
import { FieldLabel } from './FieldLabel';

type ContactForm = Record<string, string>;

function uniqueNames(names: string[]) {
  return [...new Set(names.filter((name) => name.trim()).map((name) => name.trim()))];
}

const contactFields = [
  ['firstName', 'First Name', 'text'],
  ['lastName', 'Last Name', 'text'],
  ['accountName', 'Account Name', 'text'],
  ['vendorName', 'Vendor Name', 'text'],
  ['email', 'Email', 'email'],
  ['phone', 'Phone', 'tel'],
  ['otherPhone', 'Other Phone', 'tel'],
  ['mobile', 'Mobile', 'tel'],
  ['title', 'Title', 'text'],
  ['department', 'Department', 'text'],
  ['homePhone', 'Home Phone', 'tel'],
  ['fax', 'Fax', 'text'],
  ['dateOfBirth', 'Date of Birth', 'date'],
  ['assistantPhone', 'Asst Phone', 'tel'],
  ['skypeId', 'Skype ID', 'text'],
  ['secondaryEmail', 'Secondary Email', 'email'],
  ['twitter', 'Twitter', 'text'],
] as const;

const options = {
  leadSource: ['-None-', 'Web Form', 'Referral', 'Cold Call', 'Partner'],
  country: ['-None-', ...uniqueNames(Country.getAllCountries().map((country) => country.name))],
} as const;

export function ContactFormPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ContactForm>({ leadSource: '-None-', country: '-None-', state: '-None-', companyId: String((location.state as { companyId?: string } | null)?.companyId ?? ''), image: '' });
  const [companySearch, setCompanySearch] = useState('');
  const [emailOptOut, setEmailOptOut] = useState(false);
  const [copyAddress, setCopyAddress] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => createModuleRecord('contacts', payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['module', 'contacts'] }),
  });
  const companiesQuery = useQuery({ queryKey: ['module', 'companies', 'contact-selector', companySearch], queryFn: () => fetchModulePage('companies', 0, 20, companySearch), });

  function setValue(key: string, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  function setAddressValue(prefix: string, key: string, value: string) {
    setForm((current) => {
      const next = { ...current, [`${prefix}${key}`]: value };
      if (key === 'Country') {
        next[`${prefix}State`] = '-None-';
        next[`${prefix}City`] = '-None-';
      }
      if (key === 'State') next[`${prefix}City`] = '-None-';
      return next;
    });
    setSaved(false);
  }

  function clearAll() {
    setForm({ leadSource: '-None-', country: '-None-', state: '-None-' });
    setEmailOptOut(false);
    setCopyAddress(false);
  }

  async function saveContact(event?: FormEvent) {
    event?.preventDefault();
    createMutation.reset();
    setError('');
    try {
      await createMutation.mutateAsync({
        ...form,
        emailOptOut,
        name: `${form.firstName ?? ''} ${form.lastName ?? ''}`.trim(),
        status: form.status,
      });
      navigate('/crm/contacts', { state: { toast: 'Contact saved successfully.' } });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save contact');
    }
  }

  return (
    <div className="form-page create-form-page">
      <div className="form-page-header">
        <div>
          <button type="button" className="back-button" onClick={() => navigate('/crm/contacts')}><ArrowLeft size={17} /> Contacts</button>
          <h1>Create Contact</h1>
          <p>Capture the person, company relationship, and communication details in one record.</p>
        </div>
      </div>

      <form className="form-layout" onSubmit={saveContact}>
        <main className="form-card">
          {error && <p className="form-error" role="alert">{error}</p>}
          <section className="form-section contact-image-section"><h2>Contact Image</h2><div className="contact-image-placeholder"><UserRound size={30} /></div></section>
          <section className="form-section"><SectionTitle number="01" title="Contact Information" /><div className="field-grid">{contactFields.slice(0, 14).map(([key, label, type]) => <Field key={key} label={label} value={form[key] ?? ''} type={type} marked={key === 'lastName'} onChange={(value) => setValue(key, value)} />)}<label className="wide-field"><FieldLabel>Company search</FieldLabel><input value={companySearch} onChange={(event) => setCompanySearch(event.target.value)} placeholder="Search companies" /></label><label className="wide-field"><FieldLabel>Company</FieldLabel><select value={form.companyId ?? ''} onChange={(event) => setValue('companyId', event.target.value)}><option value="">No company</option>{(companiesQuery.data?.data ?? []).map((company) => <option key={String(company.id)} value={String(company.id)}>{String(company.name ?? company.id)}</option>)}</select></label><SelectField label="Lead Source" value={form.leadSource} options={options.leadSource} onChange={(value) => setValue('leadSource', value)} /><label className="checkbox-field"><input type="checkbox" checked={emailOptOut} onChange={(event) => setEmailOptOut(event.target.checked)} /><span><b>Email Opt Out</b><small>Do not send marketing messages to this contact</small></span></label></div></section>
          <section className="form-section"><SectionTitle number="02" title="Communication and Reporting" /><div className="field-grid">{contactFields.slice(14).map(([key, label, type]) => <Field key={key} label={label} value={form[key] ?? ''} type={type} onChange={(value) => setValue(key, value)} />)}<Field label="Reporting To" value={form.reportingTo ?? ''} onChange={(value) => setValue('reportingTo', value)} /></div></section>
          <section className="form-section">
            <SectionTitle number="03" title="Address Information" />
            <div className="address-copy-row"><label><input type="checkbox" checked={copyAddress} onChange={(event) => setCopyAddress(event.target.checked)} /> Copy Mailing Address to Other Address</label></div>
            <div className="address-panels">
              <fieldset className="address-panel"><legend>Mailing Address</legend><div className="address-field-grid"><AddressFields prefix="mailing" form={form} setValue={setAddressValue} selectOptions={options} /></div><button type="button" className="clear-button" onClick={() => ['Country', 'Building', 'City', 'State', 'Zip', 'Coordinates'].forEach((key) => setAddressValue('mailing', key, ''))}><Trash2 size={14} /> Clear All</button></fieldset>
              <fieldset className="address-panel"><legend>Other Address</legend><div className="address-field-grid"><AddressFields prefix="other" form={form} setValue={setAddressValue} selectOptions={options} /></div><button type="button" className="clear-button" onClick={() => ['Country', 'Building', 'City', 'State', 'Zip', 'Coordinates'].forEach((key) => setAddressValue('other', key, ''))}><Trash2 size={14} /> Clear All</button></fieldset>
            </div>
          </section>
          <section className="form-section"><SectionTitle number="04" title="Description" /><label className="wide-field"><FieldLabel>Description</FieldLabel><textarea rows={4} value={form.description ?? ''} onChange={(event) => setValue('description', event.target.value)} placeholder="Add context, relationship notes, and next steps..." /></label></section>
        </main>
      </form>
      <div className="form-footer-actions"><button type="button" className="button-secondary" onClick={() => navigate('/crm/contacts')}>Cancel</button><button type="button" className="button-secondary" onClick={clearAll}>Clear all</button><button type="button" className="button-primary" disabled={createMutation.isPending} onClick={() => saveContact()}><Save size={16} /> {createMutation.isPending ? 'Saving...' : 'Save contact'}</button></div>
      {saved && <SuccessToast message="Contact saved successfully. You can continue editing this form." onClose={() => setSaved(false)} />}
    </div>
  );
}

function SectionTitle({ number, title }: { number: string; title: string }) { return <div className="section-title"><span>{number}</span><h2>{title}</h2></div>; }
function Field({ label, value, type = 'text', marked = false, onChange }: { label: string; value: string; type?: string; marked?: boolean; onChange: (value: string) => void }) { return <label className="wide-field"><FieldLabel marked={marked}>{label}</FieldLabel><input type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>; }
function SelectField({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) { return <label className="wide-field"><FieldLabel>{label}</FieldLabel><span className="select-wrap"><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select><ChevronDown size={15} /></span></label>; }
function AddressFields({ prefix, form, setValue, selectOptions }: { prefix: string; form: ContactForm; setValue: (prefix: string, key: string, value: string) => void; selectOptions: typeof options }) {
  const country = form[`${prefix}Country`] ?? '-None-';
  const countryRecord = Country.getAllCountries().find((item) => item.name === country);
  const states = countryRecord ? State.getStatesOfCountry(countryRecord.isoCode).filter((item, index, all) => all.findIndex((candidate) => candidate.name.trim() === item.name.trim()) === index) : [];
  const state = form[`${prefix}State`] ?? '-None-';
  const stateRecord = countryRecord && states.find((item) => item.name === state);
  const cities = countryRecord && stateRecord ? City.getCitiesOfState(countryRecord.isoCode, stateRecord.isoCode).filter((item, index, all) => all.findIndex((candidate) => candidate.name.trim() === item.name.trim()) === index) : [];
  const stateOptions = ['-None-', ...uniqueNames(states.map((item) => item.name))];
  const cityOptions = ['-None-', ...uniqueNames(cities.map((item) => item.name))];

  return <>
    <SelectField label="Country / Region" value={country} options={selectOptions.country} onChange={(value) => setValue(prefix, 'Country', value)} />
    <SelectField label="State / Province" value={state} options={stateOptions} onChange={(value) => setValue(prefix, 'State', value)} />
    <SelectField label="City" value={form[`${prefix}City`] ?? '-None-'} options={cityOptions} onChange={(value) => setValue(prefix, 'City', value)} />
    <Field label="Flat / House No. / Building / Apartment Name" value={form[`${prefix}Building`] ?? ''} onChange={(value) => setValue(prefix, 'Building', value)} type="text" />
    <Field label="Street Address" value={form[`${prefix}Street`] ?? ''} onChange={(value) => setValue(prefix, 'Street', value)} type="text" />
    <Field label="Zip / Postal Code" value={form[`${prefix}Zip`] ?? ''} onChange={(value) => setValue(prefix, 'Zip', value)} type="text" />
    <Field label="Coordinates" value={form[`${prefix}Coordinates`] ?? ''} onChange={(value) => setValue(prefix, 'Coordinates', value)} type="text" />
  </>;
}
