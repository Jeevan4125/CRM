import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, ChevronRight, KeyRound, LogOut, Palette, Save, ShieldCheck, UserRound, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fetchProfile, updateProfile } from '../lib/crmApi';

type SettingsTab = 'profile' | 'workspace' | 'notifications' | 'security' | 'appearance';

export function SettingsPage({ onLogout }: { onLogout: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [workspace, setWorkspace] = useState('');
  const [compact, setCompact] = useState(localStorage.getItem('nexora.compact') === 'true');
  const [theme, setTheme] = useState<'light' | 'black'>(localStorage.getItem('nexora.theme') === 'black' ? 'black' : 'light');
  const profile = useQuery({ queryKey: ['auth-profile'], queryFn: fetchProfile });
  const saveProfile = useMutation({
    mutationFn: () => updateProfile({ firstName, lastName, organizationName: workspace }),
    onSuccess: (data) => {
      queryClient.setQueryData(['auth-profile'], data);
      localStorage.setItem('nexora.email', data.email);
      localStorage.setItem('nexora.role', data.role ?? '');
      setSaved(true);
      setError('');
      window.setTimeout(() => setSaved(false), 2200);
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : 'Unable to save profile.'),
  });

  useEffect(() => {
    if (!profile.data) return;
    setFirstName(profile.data.firstName);
    setLastName(profile.data.lastName);
    setWorkspace(profile.data.organizationName ?? '');
  }, [profile.data]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('nexora.theme', theme);
  }, [theme]);

  function saveSettings() {
    if (tab === 'profile' || tab === 'workspace') saveProfile.mutate();
    if (tab === 'appearance') {
      localStorage.setItem('nexora.compact', String(compact));
      localStorage.setItem('nexora.theme', theme);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2200);
    }
  }

  const tabs = [['profile', 'My profile', UserRound], ['workspace', 'Workspace', UsersRound], ['notifications', 'Notifications', Bell], ['security', 'Security', ShieldCheck], ['appearance', 'Appearance', Palette] ] as const;
  const fullName = `${firstName} ${lastName}`.trim();

  return <div className="settings-page"><div className="settings-heading"><div><p className="form-eyebrow">Workspace control</p><h1>Settings</h1><p>Manage your identity, workspace preferences, and account security.</p></div></div><div className="settings-layout"><nav className="settings-nav">{tabs.map(([key, label, Icon]) => <button key={key} type="button" className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon size={17} />{label}<ChevronRight size={15} /></button>)}<button type="button" className="logout-setting" onClick={onLogout}><LogOut size={17} />Sign out</button></nav><main className="settings-card">
  {profile.isLoading && <p className="text-sm text-slate-500">Loading profile...</p>}
  {profile.error && <p className="form-error">Unable to load your profile. Please try again.</p>}
  {!profile.isLoading && !profile.error && tab === 'profile' && <><SettingTitle icon={<UserRound size={18} />} title="My profile" description="Your identity as stored in the CRM account." /><div className="profile-banner"><div className="profile-avatar">{(fullName || profile.data?.email || '?').slice(0, 1).toUpperCase()}</div><div><h3>{fullName || 'Profile'}</h3><p>{profile.data?.email} · {profile.data?.role ?? 'Role not assigned'}</p></div></div><div className="settings-fields"><label>First name<input value={firstName} onChange={(event) => setFirstName(event.target.value)} /></label><label>Last name<input value={lastName} onChange={(event) => setLastName(event.target.value)} /></label><label>Work email<input value={profile.data?.email ?? ''} readOnly type="email" /></label><label>Role<input value={profile.data?.role ?? ''} readOnly /></label></div></>}
  {!profile.isLoading && !profile.error && tab === 'workspace' && <><SettingTitle icon={<UsersRound size={18} />} title="Workspace" description="Workspace information stored with your user account." /><div className="settings-fields"><label>Workspace name<input value={workspace} onChange={(event) => setWorkspace(event.target.value)} /></label><label>Created date<input value={profile.data?.createdAt ? new Date(profile.data.createdAt).toLocaleDateString() : 'Not provided'} readOnly /></label></div></>}
  {tab === 'notifications' && <><SettingTitle icon={<Bell size={18} />} title="Notifications" description="Notification delivery is not configured for this account yet." /><p className="text-sm text-slate-500">No notification preferences are stored by the CRM backend, so these controls are unavailable.</p></>}
  {tab === 'security' && <><SettingTitle icon={<ShieldCheck size={18} />} title="Security" description="Keep access to your workspace under control." /><div className="security-row"><KeyRound size={20} /><div><h3>Password</h3><p>Password changes are managed through authenticated account services.</p></div></div></>}
  {tab === 'appearance' && <><SettingTitle icon={<Palette size={18} />} title="Appearance" description="Tune the workspace for your daily rhythm." /><Toggle label="Compact tables" description="Fit more records into module list views." checked={compact} onChange={setCompact} /><div className="theme-choice"><div><h3>Color theme</h3><p>Choose the workspace color used across CRM pages.</p></div><div className="theme-options"><button type="button" className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}><span className="theme-swatch theme-swatch-light" />Light{theme === 'light' && <Check size={15} />}</button><button type="button" className={theme === 'black' ? 'active' : ''} onClick={() => setTheme('black')}><span className="theme-swatch theme-swatch-black" />Black{theme === 'black' && <Check size={15} />}</button></div></div></>}
  {error && <p className="form-error">{error}</p>}{saved && <p className="saved-notice"><Check size={15} /> {tab === 'appearance' ? 'Appearance saved' : 'Profile saved'}</p>}<div className="settings-bottom-actions"><button type="button" className="button-secondary" onClick={() => navigate('/dashboard')}>Cancel</button><button type="button" className="button-primary" disabled={saveProfile.isPending || profile.isLoading || tab === 'notifications' || tab === 'security'} onClick={saveSettings}><Save size={16} /> {saveProfile.isPending ? 'Saving...' : saved ? 'Saved' : 'Save changes'}</button></div></main></div></div>;
}

function SettingTitle({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) { return <div className="setting-title"><span>{icon}</span><div><h2>{title}</h2><p>{description}</p></div></div>; }
function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (value: boolean) => void }) { return <label className="toggle-row"><span><b>{label}</b><small>{description}</small></span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><i /></label>; }
