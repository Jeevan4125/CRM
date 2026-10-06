import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles, UserRound } from 'lucide-react';
import { login, register } from '../lib/crmApi';

type AuthPageProps = {
  onAuthenticated: () => void;
};

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    organizationName: '',
    role: 'SALES_REP',
  });

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setError('');
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
      } else {
        const [firstName, ...lastNameParts] = form.fullName.trim().split(/\s+/);
        await register({
          firstName,
          lastName: lastNameParts.join(' ') || firstName,
          email: form.email,
          password: form.password,
          organizationName: form.organizationName,
          role: form.role,
        });
      }
      onAuthenticated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to continue.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-story">
        <div className="auth-brand"><span>N</span> NEXORA</div>
        <div className="auth-story-copy">
          <div className="eyebrow"><Sparkles size={15} /> Revenue operations, made visible</div>
          <h1>Turn every customer conversation into momentum.</h1>
          <p>One calm workspace for your pipeline, people, deals, and customer relationships.</p>
        </div>
        <div className="auth-story-footer"><span className="status-dot" /> Trusted workspace for modern revenue teams</div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-top">
          <span className="mobile-brand">NEXORA CRM</span>
          <span className="secure-label"><LockKeyhole size={14} /> Secure workspace</span>
        </div>
        <div className="auth-card">
          <div className="auth-heading">
            <p className="auth-kicker">{mode === 'register' ? 'Start your workspace' : 'Welcome back'}</p>
            <h2>{mode === 'register' ? 'Get started free.' : 'Sign in to Nexora.'}</h2>
            <p>{mode === 'register' ? 'No credit card required. Set up your team in minutes.' : 'Pick up exactly where your team left off.'}</p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            {mode === 'register' && (
              <label>
                Full name
                <span className="field-wrap"><UserRound size={17} /><input required value={form.fullName} onChange={(event) => updateField('fullName', event.target.value)} placeholder="Alex Morgan" /></span>
              </label>
            )}
            <label>
              Work email
              <span className="field-wrap"><Mail size={17} /><input required type="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} placeholder="you@company.com" /></span>
            </label>
            <label>
              Password
              <span className="field-wrap"><LockKeyhole size={17} /><input required minLength={8} type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => updateField('password', event.target.value)} placeholder="At least 8 characters" /><button type="button" className="password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
            </label>
            {mode === 'register' && (
              <label>
                Company or workspace name
                <span className="field-wrap"><Sparkles size={17} /><input required value={form.organizationName} onChange={(event) => updateField('organizationName', event.target.value)} placeholder="Northwind Studio" /></span>
              </label>
            )}
            {mode === 'register' && (
              <label>
                Role
                <span className="field-wrap"><UserRound size={17} /><select required value={form.role} onChange={(event) => updateField('role', event.target.value)}><option value="SALES_REP">Sales Representative</option><option value="SALES_MANAGER">Sales Manager</option><option value="MARKETING_MANAGER">Marketing Manager</option></select></span>
              </label>
            )}
            {error && <p className="auth-error">{error}</p>}
            <button className="auth-submit" disabled={busy} type="submit">{busy ? 'Connecting...' : mode === 'register' ? 'Create workspace' : 'Sign in'} <ArrowRight size={18} /></button>
          </form>

          <p className="auth-switch">
            {mode === 'register' ? 'Already have an account?' : 'New to Nexora?'}{' '}
            <button type="button" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); }}>
              {mode === 'register' ? 'Sign in' : 'Create a workspace'}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
